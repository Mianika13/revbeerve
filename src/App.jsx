import React, { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import posts from './posts.json'
import Profile, { LoginCard } from './Profile.jsx'
import { BookingPage, AdminPage } from './Booking.jsx'
import { watchUser, isAdmin } from './firebase.js'

const SITE = 'https://revbeerve.hu'
const T = SITE + '/wp-content/uploads/elementor/thumbs/'
const IMG = {
  logo: SITE + '/wp-content/uploads/2026/02/cropped-RevbeErve-Logo-150x150.jpg',
  hero: T + 'aniko-48-scaled-qwv1kdipmtodvjcyf39cqsoqlzpkytw9mrrt6zl424.jpg',
  fordulat: T + 'aniko-6-1-scaled-rdl88wk001l4zk5qjxbhavp04k8d7nbi5zpoh4ir7w.jpg',
  siker: T + 'aniko-31-scaled-qwv1k7vohtgnxvl5c0tlbu3z1ohdon9vlzuwbbth3g.jpg',
  ero: T + 'aniko-66-scaled-qwv1kfee0hqyira8442lvs7nsrgbe83qb12s5jibpo.jpg',
}
const TITLE = document.title
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
const BOOK = '#/foglalas' // saját foglalási rendszer

const chapters = [
  { n: '01', tag: 'Fordulat', img: IMG.fordulat, title: '„Az én személyiségem túlságosan egészséges ahhoz, hogy benne maradjak ebben az ismerkedésben.”',
    p: ['Igazán szürreális volt az élmény, ahogy a srác minden szavamat kiforgatta, engem téve felelőssé az összes vitánkért és egy szörnyű személynek tüntetett fel. Hála a megingathatatlan önismeretemnek, nem tudott elbizonytalanítani magamban. Tudtam, hogy én nem az a nő vagyok, akit ő láttatni akart.',
      'Bár ő az egyedüli ember, akit szívesen kiradíroznék a múltamból és sokáig nehezteltem rá, enélkül a megtapasztalás nélkül most nem lenne a RévbeÉrve sem. Az Életnek fura humora van időnként, nem igaz? A valódi transzformáció ekkor kezdődött el bennem.',
      'De ha visszanézek az utam elejére, több esemény is volt, ami arra utalt, hogy egyszer a pártalálás lesz a szívügyem. Maga a pszichológia már tinikorom óta szerelem volt számomra. Az egyetemet úgy éltem meg, mint amikor egy gyereket beengednek a cukrászdába és bármelyik sütiből bármennyit ehet. Így lubickoltam az izgalmas információkban és biztos szakmai alapokra tettem szert.',
      'Ennek köszönhetően sok területen szereztem tapasztalatot. Kiválasztásban több ezer állásinterjút vittem végig. Dolgoztam pszichiátriai betegek járóbeteg-ellátásában egyéniben és csoportokkal egyaránt. Tartottam előadásokat és egész napos tréningeket több száz embernek karrier témában. A szakdolgozatomból pedig közös publikáció lett Prof. Dr. Bagdy Emőkével.'] },
  { n: '02', tag: 'Siker', img: IMG.siker, title: 'A szakmai siker nem pótolja, aki otthon vár',
    p: ['Egy idő után jöttek a szakmai sikerek és a mai napig azt érzem, erre a hivatásra születtem. De óriási volt a kontraszt az életemben, amikor egy workshop megtartása után felvillanyozva hazaértem és csak az ordító üresség fogadott. Percek alatt jutottam le addig az érzelmi mélységig, ahol azt is megkérdőjeleztem, van-e egyáltalán értelme bármilyen szakmai sikernek, ha nem vár otthon az a férfi, akivel az örömeimet megoszthatom.',
      'Ezért is vált átalakító erejűvé számomra az a rosszul sikerült ismerkedés. Mert egyvalamire kegyetlenül rávilágított, hogy sok téves elképzelésem van a férfiakkal kapcsolatban és a női működésem a korábbi sebzettségekből fakad. Így elindultam azon az úton, hogy mindez helyrekerüljön bennem.'] },
  { n: '03', tag: 'Férfi erő', img: IMG.ero, title: 'Amikor a férfiakat valóban látni kezded',
    p: ['Rengeteg férfival beszéltem azzal az őszinte kíváncsisággal, hogy valóban lássam őt. Voltak mondataik, amik szívenütöttek és a mai napig élénken élnek bennem. Sok férfi nem ismeri azt az érzést, amikor egy nő hazavárja. A férfiakban fájó hiányként él, hogy nem látják a lelküket. De ezt soha nem fogod hallani tőlük.',
      'Ahogy én változtam, a férfiakkal való kapcsolódásom is teljesen megváltozott. Rájöttem, hogy a párkapcsolatataimban korábban megjelent ezernyi „Miért?” kérdésemnek valójában semmi értelme nincs. Az, hogy milyen egyértelmű és egyszerű irányvonalak mentén működnek a férfiak egyszerre volt számomra felszabadító és tiszteletreméltó.',
      'A végső lökést egy párját kereső kliensemmel való ülés adta. Pontosan tudta „mi a baj vele”, mik a szülői mintái, de egy lépéssel sem került közelebb a boldog párkapcsolathoz. Amikor megmutatta az online társkeresőn használt bemutatkozóját, a szöveg visszatükrözte a negatív képét a férfiakról és a frusztráltságát. Azonnal tudtam, hogy a párkereső nőknek mire lenne szükségük.'] },
]

const fade = { hidden: { opacity: 0, y: 40 }, show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } } }
const Reveal = ({ children, className, delay = 0 }) => (
  <motion.div className={className} variants={fade} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }} transition={{ delay }}>{children}</motion.div>
)

function Parallax({ src, alt }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%'])
  return (
    <div className="photo" ref={ref}>
      <motion.img src={src} alt={alt} style={{ y }} loading="lazy" referrerPolicy="no-referrer" />
    </div>
  )
}

const fmtDate = d => new Date(d).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })

// Egyszerű hash-alapú útválasztás: #/blog, #/blog/<slug>, minden más a főoldal (és annak horgonyai)
function useRoute() {
  const get = () => window.location.hash
  const [hash, setHash] = useState(get)
  useEffect(() => {
    const on = () => setHash(get())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const m = hash.match(/^#\/blog(?:\/([^/?#]+))?\/?$/)
  if (m) return m[1] ? { page: 'post', slug: decodeURIComponent(m[1]), hash } : { page: 'blog', hash }
  if (/^#\/profil\/?$/.test(hash)) return { page: 'profile', hash }
  if (/^#\/foglalas\/?$/.test(hash)) return { page: 'booking', hash }
  if (/^#\/admin\/?$/.test(hash)) return { page: 'admin', hash }
  return { page: 'home', hash }
}

function PostCard({ p, i }) {
  return (
    <Reveal delay={(i % 3) * 0.1}>
      <a className="card" href={`#/blog/${p.slug}`}>
        <div className="card-img"><img src={p.image} alt={p.title} loading="lazy" referrerPolicy="no-referrer" /></div>
        <div className="card-body">
          <div><time>{fmtDate(p.date)}</time><h3>{p.title}</h3></div>
          <span>ELOLVASOM →</span>
        </div>
      </a>
    </Reveal>
  )
}

function Cta() {
  return (
    <section style={{ paddingTop: 0 }}>
      <div className="wrap">
        <Reveal className="cta">
          <h2>Foglalj időpontot egy díjmentes konzultációra</h2>
          <p>Mesélj a helyzetedről, és együtt megnézzük, hogyan juthatsz közelebb a boldog párkapcsolathoz.</p>
          <a className="btn" href={BOOK}>Időpontot foglalok →</a>
          <p className="note">Iratkozz fel a Szerelem Csütörtök hírlevélre a <a href={SITE + '/blog/'} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>blogoldalon</a>.</p>
        </Reveal>
      </div>
    </section>
  )
}

function BlogList() {
  return (
    <section className="page">
      <div className="wrap">
        <Reveal><h1 className="sec-title">RévbeÉrve blog</h1></Reveal>
        <Reveal><p className="sec-sub">Egy blog azoknak a családra és kiteljesedett életre vágyó nőknek, akik nem találták még meg életük párját, de egy boldog párkapcsolattal szeretnék megteremteni egy elégedett élet alapjait.</p></Reveal>
        <div className="cards">{posts.map((p, i) => <PostCard key={p.slug} p={p} i={i} />)}</div>
      </div>
    </section>
  )
}

function Post({ slug }) {
  const idx = posts.findIndex(p => p.slug === slug)
  const p = posts[idx]
  if (!p) return (
    <section className="page"><div className="wrap" style={{ textAlign: 'center' }}>
      <h1 className="sec-title">Ez a cikk nem található</h1>
      <a className="btn" href="#/blog">Vissza a bloghoz</a>
    </div></section>
  )
  const more = [...posts.slice(idx + 1), ...posts.slice(0, idx)].slice(0, 3)
  return (
    <>
      <article className="page post">
        <div className="wrap narrow">
          <a className="back" href="#/blog">← Vissza a bloghoz</a>
          <motion.time initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{fmtDate(p.date)}</motion.time>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>{p.title}</motion.h1>
        </div>
        <div className="wrap">
          <motion.div className="post-cover" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
            <img src={p.image} alt={p.title} referrerPolicy="no-referrer" />
          </motion.div>
        </div>
        <div className="wrap narrow">
          <div className="post-body" dangerouslySetInnerHTML={{ __html: p.html }} />
        </div>
      </article>
      <Cta />
      <section className="more">
        <div className="wrap">
          <Reveal><h2 className="sec-title">További cikkek</h2></Reveal>
          <div className="cards">{more.map((m, i) => <PostCard key={m.slug} p={m} i={i} />)}</div>
        </div>
      </section>
    </>
  )
}

function Home() {
  const heroRef = useRef(null)
  const { scrollYProgress: hp } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const heroY = useTransform(hp, [0, 1], [0, 90])
  const blobY = useTransform(hp, [0, 1], [0, -140])
  const words = ['családra vágyó', 'kiteljesedett életre vágyó', 'strukturált folyamat', 'sikerélmény', 'önbecsülés', 'egészséges férfiak', 'RévbeÉrve']

  return (
    <>
      <header className="hero" id="top" ref={heroRef}>
        <motion.div className="blob b1" style={{ y: blobY }} />
        <motion.div className="blob b2" style={{ y: heroY }} />
        <div className="wrap">
          <div>
            <motion.span className="eyebrow" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>Pártalálás 30 feletti nőknek</motion.span>
            <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              Érj <em>révbe</em> a megfelelő férfi mellett
            </motion.h1>
            <motion.p className="lead" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.9 }}>
              Családra és kiteljesedett életre vágyó nőket támogatok abban, hogy strukturált folyamaton keresztül, sikerélményekkel és erősödő önbecsüléssel találják meg az életük párját.
            </motion.p>
            <motion.div className="cta-row" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.9 }}>
              <a className="btn" href={BOOK}>Foglalj időpontot egy díjmentes konzultációra →</a>
              <a className="btn ghost" href="#tortenet">A történetem</a>
            </motion.div>
          </div>
          <motion.div className="portrait" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 1.1, ease: [0.22, 1, 0.36, 1] }} style={{ y: heroY }}>
            <div className="frame"><img src={IMG.hero} alt="Miskei Anikó" referrerPolicy="no-referrer" /></div>
            <motion.div className="badge" animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}>
              <b>Miskei Anikó</b><span>RévbeÉrve alapító · több ezer állásinterjú tapasztalata</span>
            </motion.div>
          </motion.div>
        </div>
      </header>

      <div className="marquee" aria-hidden="true">
        <div className="track">{[...words, ...words].map((w, i) => <span key={i}>{w}</span>)}</div>
      </div>

      <section id="tortenet">
        <div className="wrap">
          <Reveal><h2 className="sec-title">A RévbeÉrve története</h2></Reveal>
          <Reveal><p className="sec-sub">Miskei Anikó útja a rosszul sikerült ismerkedéstől a küldetésig.</p></Reveal>
          {chapters.map(c => (
            <div className="chapter" key={c.n}>
              <Reveal className="ch-img"><Parallax src={c.img} alt={c.tag} /></Reveal>
              <Reveal>
                <div className="num">{c.n}</div>
                <span className="tag">{c.tag}</span>
                <h3>{c.title}</h3>
                {c.p.map((t, i) => <p key={i}>{t}</p>)}
              </Reveal>
            </div>
          ))}
        </div>
      </section>

      <section className="mission" id="kuldetes">
        <div className="wrap">
          <Reveal><h2>Küldetésem, hogy a 30 feletti, családra vágyó nőket támogassam a pártalálásban</h2></Reveal>
          <Reveal delay={0.1}><p>Ahhoz, hogy végre révbe érhessenek a megfelelő férfi mellett, elengedhetetlen, hogy olyan strukturált folyamaton kísérjem őket keresztül, ami terelgeti a szívüket.</p></Reveal>
          <Reveal delay={0.2}><p>Én már tudom, hogy az egészséges férfiakban végtelen kedvesség van. Azt szeretném, ha ezt te is meglátnád bennük és megtapasztalnád nap mint nap egy boldog párkapcsolatban.</p></Reveal>
          <div className="pillars">
            {[['Strukturált', 'Olyan folyamat, ami terelgeti a szívedet.'], ['Megvalósítás fókuszú', 'Elfogulatlan mind a nők, mind a férfiak irányába.'], ['Sikerélmény', 'Minden lépés növeli az önbecsülésedet.']].map(([a, b], i) => (
              <Reveal className="pillar" key={a} delay={i * 0.12}><b>{a}</b>{b}</Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="blog">
        <div className="wrap">
          <Reveal><h2 className="sec-title">RévbeÉrve blog</h2></Reveal>
          <Reveal><p className="sec-sub">Egy blog azoknak a családra és kiteljesedett életre vágyó nőknek, akik nem találták még meg életük párját, de egy boldog párkapcsolattal szeretnék megteremteni egy elégedett élet alapjait.</p></Reveal>
          <div className="cards">{posts.slice(0, 6).map((p, i) => <PostCard key={p.slug} p={p} i={i} />)}</div>
          <Reveal className="all-posts"><a className="btn ghost" href="#/blog">Összes cikk ({posts.length}) →</a></Reveal>
        </div>
      </section>

      <Cta />
    </>
  )
}

export default function App() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 30)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const route = useRoute()
  const prevPage = useRef(null)
  const [user, setUser] = useState(undefined) // undefined = még tölt, null = nincs belépve
  useEffect(() => watchUser(u => setUser(u || null)), [])
  // útvonalváltáskor: cikkre/blogra lapozva fel a tetejére, főoldali horgonynál a szakaszhoz
  useEffect(() => {
    const post = route.page === 'post' && posts.find(p => p.slug === route.slug)
    document.title = post ? `${post.title} | RévbeÉrve` : route.page === 'blog' ? 'Blog | RévbeÉrve' : ({ profile: 'Profilom | RévbeÉrve', booking: 'Időpontfoglalás | RévbeÉrve', admin: 'Admin | RévbeÉrve' })[route.page] || TITLE
    const id = route.hash.startsWith('#/') ? null : route.hash.slice(1)
    const prev = prevPage.current
    prevPage.current = route.page
    if (route.page === 'home') {
      // főoldalon belüli kattintásnál a böngésző maga görget (simán); betöltéskor / aloldalról érkezve mi ugrunk oda
      if (!id || prev === 'home') return
      const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }), 60)
      return () => clearTimeout(t)
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [route.hash])

  return (
    <>
      <motion.div className="progress" style={{ scaleX }} />
      <nav className={'nav' + (scrolled ? ' scrolled' : '')}>
        <div className="wrap">
          <a className="brand" href="#top"><img src={IMG.logo} alt="RévbeÉrve logó" referrerPolicy="no-referrer" />RévbeÉrve</a>
          <div className="links">
            <a href="#tortenet">Történetem</a>
            <a href="#kuldetes">Küldetés</a>
            <a href="#blog">Blog</a>
            {isAdmin(user) && <a href="#/admin">Admin</a>}
            <a className="btn small" href={BOOK}>Időpontfoglalás</a>
            <a className="account" href="#/profil" title={user ? 'Profilom' : 'Belépés'}>
              {user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="acc-ico">{user ? (user.displayName || '?')[0] : '♡'}</span>}
              <span className="acc-label">{user ? 'Profilom' : 'Belépés'}</span>
            </a>
          </div>
        </div>
      </nav>

      {['profile', 'admin', 'booking'].includes(route.page) && user === undefined
        ? <section className="page"><div className="wrap narrow"><p className="loading">Betöltés…</p></div></section>
        : route.page === 'profile' ? (user ? <Profile user={user} /> : <LoginCard />)
        : route.page === 'admin' ? (user ? <AdminPage user={user} /> : <LoginCard />)
        : route.page === 'booking' ? <BookingPage user={user} />
        : route.page === 'post' ? <Post slug={route.slug} /> : route.page === 'blog' ? <BlogList /> : <Home />}

      <footer>
        <div className="soc">
          <a href="https://www.instagram.com/revbe.erve" target="_blank" rel="noreferrer">Instagram</a>
          <a href="https://www.youtube.com/@revbeerve" target="_blank" rel="noreferrer">YouTube</a>
        </div>
        © {new Date().getFullYear()} RévbeÉrve – Miskei Anikó
      </footer>
    </>
  )
}
