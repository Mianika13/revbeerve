// Elérhetőség → foglalható időpontok. Közös a weboldalon és a szerveren (Cloud Functions):
// a functions/availability.mjs ennek a fájlnak a másolata (firebase.json predeploy másolja).
//
// settings (Firestore: settings/availability):
//   weekly:         { '1': [{ from: '10:00', to: '14:00' }], ... }   1 = hétfő … 7 = vasárnap
//   blockedDates:   ['2026-12-24', ...]                             szabadnapok
//   horizonDays:    28                                              ennyi napra előre lehet foglalni
//   minNoticeHours: 24                                              legalább ennyi órával előtte
//   duration:       60                                              percben

export const TZ = 'Europe/Budapest'
export const WEEKDAYS = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap']
export const DEFAULT_SETTINGS = { weekly: {}, blockedDates: [], horizonDays: 28, minNoticeHours: 24, duration: 60 }

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
})
const WD = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }

// Egy időpont budapesti naptári adatai
export function localParts(date) {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map(x => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday: WD[p.weekday] }
}

const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const fromMin = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

// Budapesti 'YYYY-MM-DD' + 'HH:MM' → valódi (UTC) Date, nyári/téli időszámítással együtt
export function zonedToUtc(dateStr, timeStr) {
  const [y, mo, d] = dateStr.split('-').map(Number)
  const [h, mi] = timeStr.split(':').map(Number)
  const wanted = Date.UTC(y, mo - 1, d, h, mi)
  let t = wanted
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(t))
    const [py, pmo, pd] = p.date.split('-').map(Number)
    const [ph, pmi] = p.time.split(':').map(Number)
    t += wanted - Date.UTC(py, pmo - 1, pd, ph, pmi)
  }
  return new Date(t)
}

const addDays = (dateStr, n) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

// Egy nap kezdési időpontjai (HH:MM) az elérhetőségi sávokból, `duration` lépésközzel
export function dayStarts(settings, dateStr, weekday) {
  const s = { ...DEFAULT_SETTINGS, ...settings }
  if ((s.blockedDates || []).includes(dateStr)) return []
  const out = new Set()
  for (const iv of s.weekly?.[weekday] || s.weekly?.[String(weekday)] || []) {
    if (!iv?.from || !iv?.to) continue
    for (let m = toMin(iv.from); m + s.duration <= toMin(iv.to); m += s.duration) out.add(fromMin(m))
  }
  return [...out].sort()
}

// Az összes jövőbeli foglalható kezdés (Date), a foglalási ablakon belül
export function generateStarts(settings, now = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...settings }
  const earliest = now.getTime() + s.minNoticeHours * 3600e3
  const latest = now.getTime() + s.horizonDays * 86400e3
  const today = localParts(now).date
  const out = []
  for (let i = 0; i <= s.horizonDays + 1; i++) {
    const dateStr = addDays(today, i)
    const wd = localParts(zonedToUtc(dateStr, '12:00')).weekday
    for (const t of dayStarts(s, dateStr, wd)) {
      const d = zonedToUtc(dateStr, t)
      if (d.getTime() >= earliest && d.getTime() <= latest) out.push(d)
    }
  }
  return out
}

// A szerver ezzel ellenőrzi, hogy a kért kezdés tényleg foglalható-e
export function isValidStart(settings, date, now = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...settings }
  const t = date.getTime()
  if (t < now.getTime() + s.minNoticeHours * 3600e3 || t > now.getTime() + s.horizonDays * 86400e3) return false
  const p = localParts(date)
  return dayStarts(s, p.date, p.weekday).includes(p.time)
}

// Egy foglalási zár akkor foglal le időt, ha véglegesített, vagy még érvényes a fizetés alatti tartás
export const isBlocking = (slot, nowMs = Date.now()) =>
  slot.status === 'booked' || (slot.status === 'held' && slot.heldUntil && slot.heldUntil.toMillis() > nowMs)

// Átfedés: [aStart, aEnd) és [bStart, bEnd)
export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd
