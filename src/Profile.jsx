import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { login, logout, loadProfile, saveProfile } from './firebase.js'
import { MyBookings } from './Booking.jsx'

const AGES = ['30–34', '35–39', '40–44', '45–49', '50+']
const STATUS = [
  'Egyedülálló vagyok, és tudatosan keresem a páromat',
  'Most ismerkedem valakivel',
  'Nemrég ért véget egy kapcsolatom',
  'Pihentetem a párkeresést, de szeretnék újra nyitni',
]
const CHILDREN = ['Igen, szeretnék gyermeket', 'Már van gyermekem', 'Még nem tudom', 'Nem tervezek gyermeket']
const VALUES = ['Érzelmi biztonság', 'Hűség és megbízhatóság', 'Mély beszélgetések', 'Közös nevetés', 'Családalapítás', 'Közös kalandok', 'Kölcsönös tisztelet', 'Gyengédség és érintés', 'Közös értékek, hit']
const OBSTACLES = [
  'Nem találkozom minőségi férfiakkal',
  'Mindig ugyanazokba a mintákba futok bele',
  'Kiégtem a társkeresőkön',
  'Félek újra csalódni',
  'Az ismerkedések 2–3 randi után elhalnak',
  'Nincs időm és energiám ismerkedni',
]
const EMPTY = { name: '', age: '', status: '', children: '', values: [], obstacle: '', sunday: '', consent: false }

function Choice({ options, value, onChange, name }) {
  return (
    <div className="choices">
      {options.map(o => (
        <label key={o} className={'choice' + (value === o ? ' on' : '')}>
          <input type="radio" name={name} checked={value === o} onChange={() => onChange(o)} />{o}
        </label>
      ))}
    </div>
  )
}

export function LoginCard() {
  const [err, setErr] = useState('')
  const go = async () => {
    setErr('')
    try { await login() } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') setErr('A belépés nem sikerült. Próbáld újra! (' + e.code + ')')
    }
  }
  return (
    <section className="page">
      <div className="wrap narrow">
        <motion.div className="auth-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
          <span className="eyebrow">Saját profil</span>
          <h1>Lépj be, és meséld el, hol tartasz most</h1>
          <p>A profilodban néhány kérdésen keresztül összefoglalhatod, mit keresel egy párkapcsolatban, és mi akaszt meg most a legjobban. Így a konzultáción már a lényeggel tudunk kezdeni.</p>
          <button className="btn google" onClick={go}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Belépés Google-fiókkal
          </button>
          {err && <p className="form-err">{err}</p>}
        </motion.div>
      </div>
    </section>
  )
}

export default function Profile({ user }) {
  const [form, setForm] = useState(null)
  const [isNew, setIsNew] = useState(true)
  const [state, setState] = useState('') // '', 'saving', 'saved', 'error'
  const [err, setErr] = useState('')

  useEffect(() => {
    let live = true
    loadProfile(user.uid).then(p => {
      if (!live) return
      setIsNew(!p)
      setForm({ ...EMPTY, name: user.displayName?.split(' ').slice(-1)[0] || '', ...(p || {}) })
    }).catch(e => { if (live) { setForm({ ...EMPTY }); setErr('A profil betöltése nem sikerült (' + (e.code || e.message) + ').') } })
    return () => { live = false }
  }, [user.uid])

  if (!form) return <section className="page"><div className="wrap narrow"><p className="loading">Profil betöltése…</p></div></section>

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setState('') }
  const toggleValue = v => set('values', form.values.includes(v) ? form.values.filter(x => x !== v) : form.values.length < 3 ? [...form.values, v] : form.values)

  const submit = async e => {
    e.preventDefault()
    setErr('')
    if (!form.name.trim()) return setErr('Kérlek, add meg, hogyan szólíthatlak.')
    if (!form.consent) return setErr('A mentéshez szükség van a hozzájárulásodra.')
    setState('saving')
    try {
      const { name, age, status, children, values, obstacle, sunday, consent } = form
      await saveProfile(user.uid, { name: name.trim().slice(0, 60), age, status, children, values, obstacle, sunday: sunday.slice(0, 400), consent }, isNew)
      setIsNew(false); setState('saved')
    } catch (e2) { setState('error'); setErr('A mentés nem sikerült (' + (e2.code || e2.message) + ').') }
  }

  return (
    <section className="page">
      <div className="wrap narrow">
        <div className="profile-head">
          {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
          <div>
            <span className="eyebrow">Saját profil</span>
            <h1>Szia{form.name ? `, ${form.name}` : ''}!</h1>
            <p className="muted">{user.email} · <button className="link" onClick={logout}>Kijelentkezés</button></p>
          </div>
        </div>

        <MyBookings user={user} />

        <h2 className="form-title">Az én történetem</h2>
        <form className="profile-form" onSubmit={submit}>
          <fieldset>
            <legend>Hogyan szólíthatlak?</legend>
            <input type="text" maxLength={60} value={form.name} onChange={e => set('name', e.target.value)} placeholder="Keresztneved" />
          </fieldset>

          <fieldset>
            <legend>Melyik korosztályba tartozol?</legend>
            <Choice name="age" options={AGES} value={form.age} onChange={v => set('age', v)} />
          </fieldset>

          <fieldset>
            <legend>Hol tartasz most a párkeresésben?</legend>
            <Choice name="status" options={STATUS} value={form.status} onChange={v => set('status', v)} />
          </fieldset>

          <fieldset>
            <legend>Mi a három legfontosabb dolog számodra egy párkapcsolatban?</legend>
            <p className="hint">Legfeljebb hármat választhatsz ({form.values.length}/3).</p>
            <div className="chips">
              {VALUES.map(v => (
                <button type="button" key={v} className={'chip' + (form.values.includes(v) ? ' on' : '')} onClick={() => toggleValue(v)}
                  disabled={!form.values.includes(v) && form.values.length >= 3}>{v}</button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Mi akaszt meg most a legjobban?</legend>
            <Choice name="obstacle" options={OBSTACLES} value={form.obstacle} onChange={v => set('obstacle', v)} />
          </fieldset>

          <fieldset>
            <legend>Hogyan látod a családalapítást?</legend>
            <Choice name="children" options={CHILDREN} value={form.children} onChange={v => set('children', v)} />
          </fieldset>

          <fieldset>
            <legend>Milyen lenne egy átlagos vasárnap délelőttöd a párod mellett?</legend>
            <p className="hint">Írd le pár mondatban, minél konkrétabban. Ez a vágyott jövőd első vázlata.</p>
            <textarea rows={4} maxLength={400} value={form.sunday} onChange={e => set('sunday', e.target.value)} placeholder="Például: későn kelünk, ő főzi a kávét, közben a hétvégi tervekről beszélgetünk…" />
            <p className="hint right">{form.sunday.length}/400</p>
          </fieldset>

          <label className="consent">
            <input type="checkbox" checked={form.consent} onChange={e => set('consent', e.target.checked)} />
            <span>Hozzájárulok, hogy a RévbeÉrve a fenti adataimat a pártalálási támogatásom érdekében kezelje. A hozzájárulásomat bármikor visszavonhatom.</span>
          </label>

          {err && <p className="form-err">{err}</p>}
          <div className="form-actions">
            <button className="btn" type="submit" disabled={state === 'saving'}>{state === 'saving' ? 'Mentés…' : 'Profil mentése'}</button>
            {state === 'saved' && <motion.span className="saved" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>✓ Elmentve</motion.span>}
          </div>
        </form>
      </div>
    </section>
  )
}
