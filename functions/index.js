// RévbeÉrve foglalási rendszer – szerveroldal (Firebase Cloud Functions, 2nd gen)
//
// bookSlot       (callable): időpont foglalása. Ha a díjmentes konzultáció még nincs felhasználva,
//                            azonnal véglegesít; különben Stripe Checkout fizetési oldalt nyit.
// stripeWebhook  (https):    a Stripe értesítése alapján véglegesít (fizetve) vagy felszabadít (lejárt).
//
// Titkok (Secret Manager): STRIPE_SECRET, STRIPE_WEBHOOK_SECRET, GMAIL_APP_PASSWORD

const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { setGlobalOptions, logger } = require('firebase-functions/v2')
const { defineSecret } = require('firebase-functions/params')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore')
const Stripe = require('stripe')
const nodemailer = require('nodemailer')
const { bookingEmail, adminEmail, icsFile } = require('./emails')

initializeApp()
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 })
const db = getFirestore()

const STRIPE_SECRET = defineSecret('STRIPE_SECRET')
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET')
const GMAIL_APP_PASSWORD = defineSecret('GMAIL_APP_PASSWORD')

const ADMIN_EMAIL = 'aniko@revbeerve.hu'
const MAIL_FROM = 'aniko@revbeerve.hu'
const SITE = 'https://mianika13.github.io/revbeerve/'
const PRICE_LOOKUP_KEY = 'revbeerve_konzultacio_60' // a Stripe-ban ezzel a kulccsal keressük az árat
const HOLD_MINUTES = 35 // ennyi ideig tartjuk fenn a helyet fizetés közben
const CHECKOUT_MINUTES = 31 // a Stripe Checkout lejárata (minimum 30 perc)

const stripeClient = () => new Stripe(STRIPE_SECRET.value())

// közös időpontszámítás (src/availability.js másolata, predeploy másolja)
const av = import('./availability.mjs')

// Későbbre: Google Meet link automatikus létrehozása (Google Calendar API).
// Ha visszaad egy linket, az bekerül a foglalásba és az e-mailbe.
async function createMeetLink(/* booking */) {
  return null
}

async function confirmAndNotify(bookingId) {
  const ref = db.collection('bookings').doc(bookingId)
  const booking = (await ref.get()).data()
  if (!booking || booking.emailSentAt) return
  let meetLink = booking.meetLink || null
  try { meetLink = meetLink || (await createMeetLink(booking)) } catch (e) { logger.error('Meet link hiba', e) }
  if (meetLink && !booking.meetLink) await ref.update({ meetLink })
  const b = { ...booking, id: bookingId, meetLink }
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: MAIL_FROM, pass: GMAIL_APP_PASSWORD.value().replace(/\s/g, '') },
  })
  const from = `"Miskei Anikó – RévbeÉrve" <${MAIL_FROM}>`
  await transport.sendMail({
    from, to: b.email, replyTo: MAIL_FROM,
    subject: `Foglalásod visszaigazolása – ${b.startLabel}`,
    ...bookingEmail(b, SITE),
    icalEvent: { method: 'REQUEST', filename: 'revbeerve-konzultacio.ics', content: icsFile(b, MAIL_FROM) },
  })
  await transport.sendMail({ from, to: ADMIN_EMAIL, subject: `Új foglalás: ${b.name} – ${b.startLabel}`, ...adminEmail(b, SITE) })
  await ref.update({ emailSentAt: FieldValue.serverTimestamp() })
}

const fmt = d => new Intl.DateTimeFormat('hu-HU', { timeZone: 'Europe/Budapest', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(d)

exports.bookSlot = onCall({ secrets: [STRIPE_SECRET, GMAIL_APP_PASSWORD] }, async req => {
  const { isValidStart, isBlocking, overlaps, DEFAULT_SETTINGS } = await av
  const auth = req.auth
  if (!auth) throw new HttpsError('unauthenticated', 'A foglaláshoz be kell lépned.')
  const startMs = Number(req.data?.start)
  const eventTypeId = String(req.data?.eventTypeId || '')
  if (!Number.isFinite(startMs) || !eventTypeId) throw new HttpsError('invalid-argument', 'Hiányzó időpont vagy alkalomtípus.')
  const email = auth.token.email
  if (!email) throw new HttpsError('failed-precondition', 'A fiókodhoz nem tartozik e-mail cím.')

  const [settingsSnap, typeSnap, profileSnap] = await Promise.all([
    db.collection('settings').doc('availability').get(),
    db.collection('eventTypes').doc(eventTypeId).get(),
    db.collection('profiles').doc(auth.uid).get(),
  ])
  const settings = { ...DEFAULT_SETTINGS, ...(settingsSnap.data() || {}) }
  const evType = typeSnap.data()
  if (!evType || !evType.active) throw new HttpsError('not-found', 'Ez az alkalomtípus már nem foglalható.')
  const start = new Date(startMs)
  if (!isValidStart(settings, start)) throw new HttpsError('failed-precondition', 'Ez az időpont már nem foglalható. Válassz egy másikat!')
  const duration = settings.duration || 60
  const end = new Date(startMs + duration * 60e3)

  const name = (profileSnap.data()?.name || auth.token.name || email).slice(0, 80)
  const bookingRef = db.collection('bookings').doc()
  const slotRef = db.collection('slots').doc()
  const entRef = db.collection('entitlements').doc(auth.uid)
  const title = evType.name || 'Konzultáció'

  const result = await db.runTransaction(async tx => {
    // átfedő, még érvényes zárak keresése (a 24 órás sávon belül)
    const near = await tx.get(db.collection('slots')
      .where('start', '>', Timestamp.fromMillis(startMs - 24 * 3600e3))
      .where('start', '<', Timestamp.fromMillis(end.getTime())))
    const nowMs = Date.now()
    if (near.docs.some(d => isBlocking(d.data(), nowMs) && overlaps(startMs, end.getTime(), d.data().start.toMillis(), d.data().end.toMillis())))
      throw new HttpsError('already-exists', 'Ezt az időpontot közben már lefoglalták. Válassz egy másikat!')
    const entSnap = await tx.get(entRef)
    const free = !entSnap.exists || !entSnap.data().freeConsultationUsed
    const base = {
      slotId: slotRef.id, uid: auth.uid, name, email, eventTypeId, title,
      start: Timestamp.fromDate(start), end: Timestamp.fromDate(end), duration,
      startLabel: fmt(start),
      type: free ? 'free' : 'paid', amount: free ? 0 : null, currency: 'huf',
      createdAt: FieldValue.serverTimestamp(), meetLink: null,
    }
    const lock = { start: base.start, end: base.end, duration, title, eventTypeId, bookingId: bookingRef.id, createdAt: FieldValue.serverTimestamp() }
    if (free) {
      tx.set(bookingRef, { ...base, status: 'confirmed', confirmedAt: FieldValue.serverTimestamp() })
      tx.set(slotRef, { ...lock, status: 'booked', heldUntil: null })
      tx.set(entRef, { freeConsultationUsed: true, freeBookingId: bookingRef.id, usedAt: FieldValue.serverTimestamp() }, { merge: true })
      return { free: true, start }
    }
    tx.set(bookingRef, { ...base, status: 'pending' })
    tx.set(slotRef, { ...lock, status: 'held', heldUntil: Timestamp.fromMillis(nowMs + HOLD_MINUTES * 60e3) })
    return { free: false, start }
  })

  if (result.free) {
    try { await confirmAndNotify(bookingRef.id) } catch (e) { logger.error('E-mail küldési hiba', e) }
    return { status: 'confirmed', bookingId: bookingRef.id }
  }

  try {
    const stripe = stripeClient()
    const prices = await stripe.prices.list({ lookup_keys: [PRICE_LOOKUP_KEY], active: true, limit: 1 })
    const price = prices.data[0]
    if (!price) throw new Error('Nincs ár a Stripe-ban: ' + PRICE_LOOKUP_KEY)
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: price.id, quantity: 1 }],
      custom_text: { submit: { message: `${title} · ${fmt(result.start)} · ${duration} perc` } },
      customer_email: email,
      client_reference_id: bookingRef.id,
      metadata: { bookingId: bookingRef.id, slotId: slotRef.id, uid: auth.uid },
      payment_intent_data: { description: `RévbeÉrve – ${title} – ${fmt(result.start)}`, metadata: { bookingId: bookingRef.id, slotId: slotRef.id } },
      expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
      locale: 'hu',
      success_url: `${SITE}?fizetes=siker&foglalas=${bookingRef.id}#/foglalas`,
      cancel_url: `${SITE}?fizetes=megszakitva&foglalas=${bookingRef.id}#/foglalas`,
    })
    await bookingRef.update({ stripeSessionId: session.id, amount: price.unit_amount / 100 })
    return { status: 'payment_required', bookingId: bookingRef.id, url: session.url }
  } catch (e) {
    logger.error('Stripe Checkout hiba', e)
    await db.runTransaction(async tx => {
      const s = await tx.get(slotRef)
      if (s.exists && s.data().status === 'held') tx.update(slotRef, { status: 'released', heldUntil: null })
      tx.update(bookingRef, { status: 'cancelled', error: String(e.message || e).slice(0, 300) })
    })
    throw new HttpsError('internal', 'A fizetési oldal megnyitása nem sikerült. Próbáld újra később!')
  }
})

// A felhasználó lemondja a még ki nem fizetett (függő) foglalását, pl. ha visszalépett a fizetési oldalról.
exports.releaseBooking = onCall({ secrets: [STRIPE_SECRET] }, async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Be kell lépned.')
  const bookingRef = db.collection('bookings').doc(String(req.data?.bookingId || ''))
  const snap = await bookingRef.get()
  if (!snap.exists || snap.data().uid !== req.auth.uid) throw new HttpsError('not-found', 'Nincs ilyen foglalás.')
  const b = snap.data()
  if (b.status !== 'pending') return { status: b.status }
  if (b.stripeSessionId) {
    try { await stripeClient().checkout.sessions.expire(b.stripeSessionId) } catch (e) { logger.warn('Session expire', e.message) }
  }
  await releaseIfPending(bookingRef.id, 'cancelled')
  return { status: 'cancelled' }
})

async function releaseIfPending(bookingId, newStatus) {
  const bookingRef = db.collection('bookings').doc(bookingId)
  await db.runTransaction(async tx => {
    const bs = await tx.get(bookingRef)
    if (!bs.exists || bs.data().status !== 'pending') return
    const slotRef = db.collection('slots').doc(bs.data().slotId)
    const ss = await tx.get(slotRef)
    if (ss.exists && ss.data().bookingId === bookingId && ss.data().status === 'held') tx.update(slotRef, { status: 'released', heldUntil: null })
    tx.update(bookingRef, { status: newStatus })
  })
}

exports.stripeWebhook = onRequest({ secrets: [STRIPE_SECRET, STRIPE_WEBHOOK_SECRET, GMAIL_APP_PASSWORD] }, async (req, res) => {
  let event
  try {
    event = stripeClient().webhooks.constructEvent(req.rawBody, req.headers['stripe-signature'], STRIPE_WEBHOOK_SECRET.value())
  } catch (e) {
    logger.warn('Érvénytelen webhook aláírás', e.message)
    return res.status(400).send('Invalid signature')
  }
  const { isBlocking, overlaps } = await av
  const session = event.data.object
  const bookingId = session.metadata?.bookingId
  if (!bookingId) return res.json({ ignored: true })

  try {
    if (event.type === 'checkout.session.completed' && session.payment_status === 'paid') {
      const bookingRef = db.collection('bookings').doc(bookingId)
      const outcome = await db.runTransaction(async tx => {
        const bs = await tx.get(bookingRef)
        if (!bs.exists) return 'missing'
        const b = bs.data()
        if (b.status === 'confirmed') return 'already'
        const slotRef = db.collection('slots').doc(b.slotId)
        const ss = await tx.get(slotRef)
        const slot = ss.exists ? ss.data() : null
        let ours = !!slot && slot.bookingId === bookingId
        if (ours && slot.status !== 'held' && slot.status !== 'booked') {
          // a tartás lejárt/felszabadult: csak akkor véglegesítjük, ha közben más nem foglalta le
          const near = await tx.get(db.collection('slots').where('start', '>', Timestamp.fromMillis(slot.start.toMillis() - 24 * 3600e3)).where('start', '<', slot.end))
          ours = !near.docs.some(d => d.id !== slotRef.id && isBlocking(d.data(), Date.now()) && overlaps(slot.start.toMillis(), slot.end.toMillis(), d.data().start.toMillis(), d.data().end.toMillis()))
        }
        const paid = { paidAt: FieldValue.serverTimestamp(), amount: session.amount_total / 100, currency: session.currency, stripePaymentIntent: session.payment_intent || null }
        if (!ours) {
          // ritka eset: a fizetés a tartási idő lejárta után jött, és közben más foglalta le
          tx.update(bookingRef, { ...paid, status: 'conflict' })
          return 'conflict'
        }
        tx.update(slotRef, { status: 'booked', bookingId, heldUntil: null })
        tx.update(bookingRef, { ...paid, status: 'confirmed', confirmedAt: FieldValue.serverTimestamp() })
        return 'confirmed'
      })
      if (outcome === 'confirmed') await confirmAndNotify(bookingId)
      if (outcome === 'conflict') logger.error('Foglalási ütközés fizetés után – kézi rendezés/visszatérítés kell', { bookingId })
    } else if (event.type === 'checkout.session.expired') {
      await releaseIfPending(bookingId, 'expired')
    }
    res.json({ received: true })
  } catch (e) {
    logger.error('Webhook feldolgozási hiba', e)
    res.status(500).send('error')
  }
})
