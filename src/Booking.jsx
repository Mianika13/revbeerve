import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  login, watchSettings, saveSettings, watchEventTypes, saveEventType, deleteEventType, watchBusy,
  watchMyBookings, watchEntitlement, watchBooking, bookSlot, releaseBooking, watchAllBookings, isAdmin,
} from './firebase.js'
import { generateStarts, isBlocking, overlaps, WEEKDAYS, DEFAULT_SETTINGS } from './availability.js'

// A megjelenített ár. A ténylegesen fizetendő összeget a Stripe-ban beállított ár adja (lookup key: revbeerve_konzultacio_60).
export const PRICE_HUF = 1000 // TESZT – élesben: 25000

const TZ = 'Europe/Budapest'
const huf = n => new Intl.NumberFormat('hu-HU').format(n) + ' Ft'
const dayKey = d => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(d)
const dayLabel = d => new Intl.DateTimeFormat('hu-HU', { timeZone: TZ, month: 'long', day: 'numeric', weekday: 'long' }).format(d)
const timeLabel = d => new Intl.DateTimeFormat('hu-HU', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d)
const fullLabel = d => new Intl.DateTimeFormat('hu-HU', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(d)

const STATUS = { confirmed: 'Visszaigazolva', pending: 'Fizetésre vár', expired: 'Lejárt', cancelled: 'Megszakítva', conflict: 'Ütközés – egyeztetés szükséges' }

function groupByDay(dates) {
  const m = new Map()
  for (const d of dates) {
    const k = dayKey(d)
    if (!m.has(k)) m.set(k, { label: dayLabel(d), items: [] })
    m.get(k).items.push(d)
  }
  return [...m.values()]
}

const Page = ({ children }) => <section className="page"><div className="wrap narrow">{children}</div></section>

// ------------------------------------------------------------------ Foglalás
export function BookingPage({ user }) {
  const [settings, setSettings] = useState(null)
  const [types, setTypes] = useState(null)
  const [busy, setBusy] = useState(null)
  const [ent, setEnt] = useState(null)
  const [typeId, setTypeId] = useState(null)
  const [picked, setPicked] = useState(null)
  const [working, setWorking] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const [notice, setNotice] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => watchSettings(setSettings), [])
  useEffect(() => watchEventTypes(setTypes), [])
  useEffect(() => watchBusy(setBusy, () => setBusy([])), [])
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 60000); return () => clearInterval(t) }, [])
  useEffect(() => (user ? watchEntitlement(user.uid, setEnt) : setEnt(null)), [user?.uid])

  // visszatérés a Stripe-ról
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const res = q.get('fizetes'), id = q.get('foglalas')
    if (!res || !id) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    if (res === 'siker') setDone(id)
    else { setNotice('A fizetés megszakadt, a foglalás nem jött létre. Választhatsz újra időpontot.'); releaseBooking(id).catch(() => {}) }
  }, [])

  const active = (types || []).filter(t => t.active)
  const type = active.find(t => t.id === typeId) || (active.length === 1 ? active[0] : null)
  const free = user && ent && !ent.freeConsultationUsed
  const duration = settings?.duration || DEFAULT_SETTINGS.duration

  const days = useMemo(() => {
    if (!settings || !busy) return []
    const now = Date.now()
    const blocking = busy.filter(b => isBlocking(b, now))
    const starts = generateStarts(settings).filter(d => {
      const e = d.getTime() + duration * 60e3
      return !blocking.some(b => overlaps(d.getTime(), e, b.start.toMillis(), b.end.toMillis()))
    })
    return groupByDay(starts)
  }, [settings, busy, tick, duration])

  if (done) return <BookingResult id={done} onBack={() => setDone(null)} />

  const confirm = async () => {
    setErr(''); setWorking(true)
    try {
      const r = await bookSlot(type.id, picked)
      if (r.status === 'payment_required' && r.url) { window.location.href = r.url; return }
      setPicked(null); setDone(r.bookingId)
    } catch (e) { setErr(e.message || 'Hiba történt, próbáld újra.') }
    setWorking(false)
  }

  const loading = settings === null || types === null || busy === null

  return (
    <Page>
      <span className="eyebrow">Időpontfoglalás</span>
      <h1 className="page-title">Foglalj időpontot</h1>
      <div className="price-box">
        <div><b>Az első alkalmad díjmentes.</b><br />Minden további {duration} perces alkalom díja {huf(PRICE_HUF)}, amelyet a foglaláskor bankkártyával fizetsz.</div>
        {user && ent && <span className={'pill' + (free ? ' ok' : '')}>{free ? 'Díjmentes alkalmad elérhető' : 'Díjmentes alkalmad felhasználva'}</span>}
      </div>
      {notice && <p className="notice">{notice}</p>}

      {!user && (
        <div className="auth-inline">
          <p>A foglaláshoz lépj be Google-fiókkal – így tudom elküldeni a visszaigazolást, és így látod a foglalásaidat.</p>
          <button className="btn google" onClick={() => login().catch(() => {})}>Belépés Google-fiókkal</button>
        </div>
      )}

      {loading ? <p className="loading">Időpontok betöltése…</p> : active.length === 0 ? (
        <p className="empty">Jelenleg nincs foglalható alkalom. Nézz vissza hamarosan, vagy írj nekem: <a href="mailto:aniko@revbeerve.hu">aniko@revbeerve.hu</a></p>
      ) : <>
        {active.length > 1 && (
          <div className="types">
            <h2 className="step">1. Válaszd ki az alkalmat</h2>
            {active.map(t => (
              <button key={t.id} className={'type-card' + (type?.id === t.id ? ' on' : '')} onClick={() => { setTypeId(t.id); setPicked(null) }}>
                <b>{t.name}</b>{t.description && <span>{t.description}</span>}<small>{duration} perc</small>
              </button>
            ))}
          </div>
        )}
        {active.length === 1 && <div className="type-single"><b>{type.name}</b>{type.description && <span>{type.description}</span>}</div>}

        {type && (days.length === 0 ? (
          <p className="empty">Jelenleg nincs szabad időpont. Nézz vissza hamarosan, vagy írj nekem: <a href="mailto:aniko@revbeerve.hu">aniko@revbeerve.hu</a></p>
        ) : (
          <div className="days">
            {active.length > 1 && <h2 className="step">2. Válassz időpontot</h2>}
            {days.map(d => (
              <div className="day" key={d.label}>
                <h3>{d.label}</h3>
                <div className="times">
                  {d.items.map(t => (
                    <button key={t.getTime()} className={'time' + (picked?.getTime() === t.getTime() ? ' on' : '')} disabled={!user} onClick={() => { setPicked(t); setErr('') }}>
                      {timeLabel(t)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </>}

      {picked && type && user && (
        <motion.div className="confirm-bar" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <div>
            <b>{fullLabel(picked)}</b>
            <span>{type.name} · {duration} perc · {free ? 'díjmentes' : huf(PRICE_HUF)}</span>
            {err && <span className="form-err">{err}</span>}
          </div>
          <div className="confirm-actions">
            <button className="link" onClick={() => setPicked(null)} disabled={working}>Mégse</button>
            <button className="btn" onClick={confirm} disabled={working}>{working ? 'Egy pillanat…' : free ? 'Foglalás véglegesítése' : 'Tovább a fizetéshez →'}</button>
          </div>
        </motion.div>
      )}
    </Page>
  )
}

function BookingResult({ id, onBack }) {
  const [b, setB] = useState(undefined)
  useEffect(() => watchBooking(id, setB), [id])
  const ok = b?.status === 'confirmed'
  return (
    <Page>
      <motion.div className="auth-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
        {ok ? <>
          <span className="eyebrow">Sikeres foglalás</span>
          <h1>Köszönöm, várlak szeretettel!</h1>
          <p><b>{b.startLabel}</b><br />A visszaigazolást elküldtem a(z) {b.email} címre.</p>
        </> : b && b.status !== 'pending' ? <>
          <span className="eyebrow">Foglalás</span>
          <h1>{STATUS[b.status] || b.status}</h1>
          <p>Ha kérdésed van, írj nekem: aniko@revbeerve.hu</p>
        </> : <>
          <span className="eyebrow">Feldolgozás</span>
          <h1>A fizetés visszaigazolására várunk…</h1>
          <p>Ez általában néhány másodperc. Az oldal magától frissül.</p>
        </>}
        <div className="cta-row center">
          <a className="btn ghost" href="#/profil">Foglalásaim</a>
          <button className="btn" onClick={onBack}>Vissza az időpontokhoz</button>
        </div>
      </motion.div>
    </Page>
  )
}

// ------------------------------------------------------------------ Foglalásaim (a profiloldalon)
export function MyBookings({ user }) {
  const [list, setList] = useState(null)
  const [ent, setEnt] = useState(null)
  useEffect(() => watchMyBookings(user.uid, setList), [user.uid])
  useEffect(() => watchEntitlement(user.uid, setEnt), [user.uid])
  const shown = (list || []).filter(b => b.status === 'confirmed' || b.status === 'pending' || b.status === 'conflict')
  return (
    <div className="my-bookings">
      <h2>Foglalásaim</h2>
      {ent && <p className={'pill' + (!ent.freeConsultationUsed ? ' ok' : '')}>{!ent.freeConsultationUsed ? 'Díjmentes konzultációd még elérhető' : 'Díjmentes konzultációdat már felhasználtad'}</p>}
      {list === null ? <p className="loading">Betöltés…</p> : shown.length === 0 ? <p className="muted">Még nincs foglalásod.</p> : (
        <ul>
          {shown.map(b => (
            <li key={b.id} className={b.start.toMillis() < Date.now() ? 'past' : ''}>
              <b>{fullLabel(b.start.toDate())}</b>
              <span>{b.title ? b.title + ' · ' : ''}{b.type === 'free' ? 'Díjmentes' : b.amount ? huf(b.amount) : 'Fizetős'} · {STATUS[b.status]}</span>
              {b.meetLink && <a href={b.meetLink} target="_blank" rel="noreferrer">Google Meet link →</a>}
            </li>
          ))}
        </ul>
      )}
      <a className="btn small" href="#/foglalas">Új időpont foglalása →</a>
    </div>
  )
}

// ------------------------------------------------------------------ Admin
export function AdminPage({ user }) {
  if (!isAdmin(user)) return <Page><div className="auth-card"><h1>Nincs jogosultságod</h1><p>Az admin felület csak az admin fiókkal érhető el.</p></div></Page>
  return <Admin />
}

function Admin() {
  const [tab, setTab] = useState('bookings')
  const [bookings, setBookings] = useState(null)
  useEffect(() => watchAllBookings(setBookings), [])
  const real = (bookings || []).filter(b => ['confirmed', 'conflict', 'pending'].includes(b.status))
  return (
    <section className="page admin">
      <div className="wrap">
        <span className="eyebrow">Admin</span>
        <h1 className="page-title">Foglalási rendszer</h1>
        <div className="tabs">
          <button className={tab === 'bookings' ? 'on' : ''} onClick={() => setTab('bookings')}>Foglalások ({real.length})</button>
          <button className={tab === 'availability' ? 'on' : ''} onClick={() => setTab('availability')}>Elérhetőség</button>
          <button className={tab === 'types' ? 'on' : ''} onClick={() => setTab('types')}>Alkalomtípusok</button>
        </div>
        {tab === 'bookings' ? <AdminBookings list={bookings} /> : tab === 'availability' ? <AdminAvailability /> : <AdminTypes />}
      </div>
    </section>
  )
}

function AdminBookings({ list }) {
  const [showAll, setShowAll] = useState(false)
  if (list === null) return <p className="loading">Betöltés…</p>
  const rows = list.filter(b => showAll || ['confirmed', 'conflict', 'pending'].includes(b.status))
  return (
    <>
      <label className="toggle"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Lejárt és megszakított foglalások is</label>
      {rows.length === 0 ? <p className="muted">Még nincs foglalás.</p> : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead><tr><th>Időpont</th><th>Alkalom</th><th>Név</th><th>E-mail</th><th>Típus</th><th>Állapot</th><th>Foglalva</th></tr></thead>
            <tbody>
              {rows.map(b => (
                <tr key={b.id} className={(b.start.toMillis() < Date.now() ? 'past ' : '') + 'st-' + b.status}>
                  <td><b>{fullLabel(b.start.toDate())}</b></td>
                  <td>{b.title || 'Konzultáció'}</td>
                  <td>{b.name}</td>
                  <td><a href={`mailto:${b.email}`}>{b.email}</a></td>
                  <td>{b.type === 'free' ? 'Díjmentes' : b.amount ? huf(b.amount) : 'Fizetős'}</td>
                  <td><span className={'st st-' + b.status}>{STATUS[b.status] || b.status}</span></td>
                  <td>{b.createdAt ? fullLabel(b.createdAt.toDate()) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function AdminAvailability() {
  const [s, setS] = useState(null)
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const [blocked, setBlocked] = useState('')
  useEffect(() => watchSettings(d => setS(prev => prev || { ...DEFAULT_SETTINGS, ...d, weekly: { ...(d.weekly || {}) } })), [])
  if (!s) return <p className="loading">Betöltés…</p>

  const upd = patch => { setS({ ...s, ...patch }); setMsg('') }
  const setDay = (wd, list) => upd({ weekly: { ...s.weekly, [wd]: list } })
  const ivs = wd => s.weekly[wd] || []
  const valid = Object.values(s.weekly).every(l => l.every(iv => iv.from && iv.to && iv.from < iv.to))
  const preview = valid ? generateStarts(s).length : 0

  const save = async () => {
    setSaving(true); setMsg('')
    try {
      const weekly = Object.fromEntries(Object.entries(s.weekly).filter(([, l]) => l.length))
      await saveSettings({ weekly, blockedDates: [...s.blockedDates].sort(), horizonDays: +s.horizonDays, minNoticeHours: +s.minNoticeHours, duration: 60 })
      setMsg('Elmentve. A foglalási oldalon azonnal érvénybe lép.')
    } catch (e) { setMsg('Hiba: ' + (e.code || e.message)) }
    setSaving(false)
  }

  return (
    <div className="admin-form">
      <h3>Heti elérhetőség</h3>
      <p className="hint">Add meg, mely napokon és mettől meddig vagy elérhető. A rendszer ebből {s.duration || 60} perces foglalható időpontokat készít (pl. 10:00–13:00 → 10:00, 11:00, 12:00).</p>
      <div className="week">
        {WEEKDAYS.map((name, i) => {
          const wd = String(i + 1), list = ivs(wd)
          return (
            <div className={'weekday' + (list.length ? ' on' : '')} key={wd}>
              <label className="wd-name"><input type="checkbox" checked={list.length > 0} onChange={e => setDay(wd, e.target.checked ? [{ from: '10:00', to: '14:00' }] : [])} />{name}</label>
              <div className="ivs">
                {list.length === 0 ? <span className="muted">Nem vagyok elérhető</span> : list.map((iv, j) => (
                  <div className="iv" key={j}>
                    <input type="time" step="900" value={iv.from} onChange={e => setDay(wd, list.map((x, k) => k === j ? { ...x, from: e.target.value } : x))} />
                    <span>–</span>
                    <input type="time" step="900" value={iv.to} onChange={e => setDay(wd, list.map((x, k) => k === j ? { ...x, to: e.target.value } : x))} />
                    <button className="x" onClick={() => setDay(wd, list.filter((_, k) => k !== j))} aria-label="Sáv törlése">✕</button>
                    {iv.from >= iv.to && <span className="form-err small">A vége legyen később, mint a kezdete.</span>}
                  </div>
                ))}
                {list.length > 0 && <button className="link" onClick={() => setDay(wd, [...list, { from: '16:00', to: '18:00' }])}>+ új sáv</button>}
              </div>
            </div>
          )
        })}
      </div>

      <h3>Foglalási szabályok</h3>
      <div className="grid">
        <label>Ennyi időre előre lehet foglalni
          <select value={s.horizonDays} onChange={e => upd({ horizonDays: +e.target.value })}>
            {[7, 14, 21, 28, 42, 56, 84].map(n => <option key={n} value={n}>{n / 7} hét</option>)}
          </select>
        </label>
        <label>Legalább ennyivel előtte
          <select value={s.minNoticeHours} onChange={e => upd({ minNoticeHours: +e.target.value })}>
            {[2, 6, 12, 24, 48, 72].map(n => <option key={n} value={n}>{n} óra</option>)}
          </select>
        </label>
      </div>

      <h3>Szabadnapok</h3>
      <p className="hint">Ezeken a napokon akkor sem lehet foglalni, ha a heti beosztás szerint elérhető lennél.</p>
      <div className="row">
        <input type="date" value={blocked} onChange={e => setBlocked(e.target.value)} />
        <button className="btn small ghost" disabled={!blocked} onClick={() => { if (!s.blockedDates.includes(blocked)) upd({ blockedDates: [...s.blockedDates, blocked].sort() }); setBlocked('') }}>+ Hozzáad</button>
      </div>
      <div className="chips">{s.blockedDates.map(d => <button key={d} className="chip on" onClick={() => upd({ blockedDates: s.blockedDates.filter(x => x !== d) })}>{d} ✕</button>)}</div>

      <div className="form-actions">
        <button className="btn" disabled={!valid || saving} onClick={save}>{saving ? 'Mentés…' : 'Elérhetőség mentése'}</button>
        <span className="muted">{valid ? `${preview} foglalható időpont a következő ${s.horizonDays / 7} hétben (a már foglaltakat nem számolva)` : ''}</span>
      </div>
      {msg && <p className="notice">{msg}</p>}
    </div>
  )
}

function AdminTypes() {
  const [types, setTypes] = useState(null)
  const [edit, setEdit] = useState(null) // { id?, name, description, active }
  const [msg, setMsg] = useState('')
  useEffect(() => watchEventTypes(setTypes), [])
  if (!types) return <p className="loading">Betöltés…</p>

  const save = async () => {
    if (!edit.name.trim()) return setMsg('Adj nevet az alkalomnak.')
    try {
      const order = edit.id ? edit.order : Math.max(0, ...types.map(t => t.order || 0)) + 1
      await saveEventType(edit.id, { name: edit.name.trim().slice(0, 80), description: (edit.description || '').trim().slice(0, 300), active: !!edit.active, order })
      setEdit(null); setMsg('Elmentve.')
    } catch (e) { setMsg('Hiba: ' + (e.code || e.message)) }
  }
  const toggle = t => saveEventType(t.id, { active: !t.active }).catch(e => setMsg('Hiba: ' + e.code))
  const remove = t => deleteEventType(t.id).catch(e => setMsg('Hiba: ' + e.code))

  return (
    <div className="admin-form">
      <h3>Foglalható alkalmak</h3>
      <p className="hint">Ezen a néven és leírással jelennek meg az alkalmak a foglalási oldalon és a visszaigazoló e-mailben. Ha csak egy aktív alkalom van, a foglaló rögtön az időpontokat látja.</p>
      {types.length === 0 && <p className="muted">Még nincs alkalomtípus. Hozz létre egyet!</p>}
      <div className="type-list">
        {types.map(t => (
          <div className={'type-row' + (t.active ? '' : ' off')} key={t.id}>
            <div><b>{t.name}</b>{t.description && <span>{t.description}</span>}</div>
            <div className="type-actions">
              <label className="toggle"><input type="checkbox" checked={!!t.active} onChange={() => toggle(t)} /> Aktív</label>
              <button className="link" onClick={() => { setEdit({ ...t }); setMsg('') }}>Szerkesztés</button>
              {!t.active && <button className="link danger" onClick={() => remove(t)}>Törlés</button>}
            </div>
          </div>
        ))}
      </div>
      {edit ? (
        <div className="type-edit">
          <label>Név<input type="text" maxLength={80} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} placeholder="pl. Ismerkedő konzultáció" /></label>
          <label>Rövid leírás (nem kötelező)<textarea rows={3} maxLength={300} value={edit.description || ''} onChange={e => setEdit({ ...edit, description: e.target.value })} placeholder="Mit kap a foglaló ezen az alkalmon?" /></label>
          <label className="toggle"><input type="checkbox" checked={!!edit.active} onChange={e => setEdit({ ...edit, active: e.target.checked })} /> Aktív (foglalható)</label>
          <div className="form-actions"><button className="btn" onClick={save}>Mentés</button><button className="link" onClick={() => setEdit(null)}>Mégse</button></div>
        </div>
      ) : <button className="btn small" onClick={() => { setEdit({ name: '', description: '', active: true }); setMsg('') }}>+ Új alkalomtípus</button>}
      {msg && <p className="notice">{msg}</p>}
    </div>
  )
}
