import React, { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'

const SITE = 'https://revbeerve.hu'
const T = SITE + '/wp-content/uploads/elementor/thumbs/'
const IMG = {
  logo: SITE + '/wp-content/uploads/2026/02/cropped-RevbeErve-Logo-150x150.jpg',
  hero: T + 'aniko-48-scaled-qwv1kdipmtodvjcyf39cqsoqlzpkytw9mrrt6zl424.jpg',
  fordulat: T + 'aniko-6-1-scaled-rdl88wk001l4zk5qjxbhavp04k8d7nbi5zpoh4ir7w.jpg',
  siker: T + 'aniko-31-scaled-qwv1k7vohtgnxvl5c0tlbu3z1ohdon9vlzuwbbth3g.jpg',
  ero: T + 'aniko-66-scaled-qwv1kfee0hqyira8442lvs7nsrgbe83qb12s5jibpo.jpg',
}
const BOOK = 'https://calendly.com/aniko-miskei/revbe_erve'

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

const posts = [
  ['Félsz újra csalódni? Így hozhatsz jó döntéseket a párválasztásban!', 'felsz-ujra-csalodni-igy-hozhatsz-jo-donteseket-a-parvalasztasban'],
  ['Önismeret: hogyan akadályozza a párkeresést?', 'onismeret-hogyan-akadalyozza-a-parkeresest'],
  ['Hol vannak a minőségi férfiak?', 'hol-vannak-a-minosegi-ferfiak'],
  ['Miért nehéz ma párt találni?', 'miert-nehez-ma-part-talalni'],
  ['„Legyél boldog és rád talál a szerelem” hazugsága', 'legyel-boldog-ea-rad-talal-a-szerelem'],
  ['A társkeresők magányosabbá tesznek, mint valaha', 'a-tarskeresok-maganyosabba-tesznek-mint-valaha'],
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

export default function App() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 30)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const heroRef = useRef(null)
  const { scrollYProgress: hp } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const heroY = useTransform(hp, [0, 1], [0, 90])
  const blobY = useTransform(hp, [0, 1], [0, -140])
  const words = ['családra vágyó', 'kiteljesedett életre vágyó', 'strukturált folyamat', 'sikerélmény', 'önbecsülés', 'egészséges férfiak', 'RévbeÉrve']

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
            <a className="btn small" href={BOOK} target="_blank" rel="noreferrer">Időpontfoglalás</a>
          </div>
        </div>
      </nav>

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
              <a className="btn" href={BOOK} target="_blank" rel="noreferrer">Foglalj időpontot egy díjmentes konzultációra →</a>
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
          <Reveal><p className="sec-sub">Egy blog azoknak a családra és kiteljesedett életre vágyó nőknek, akik nem találták még meg életük párját, de egy boldog párkapcsolattal szeretnék megteremteni egy elégedett életet alapjait.</p></Reveal>
          <div className="cards">
            {posts.map(([t, slug], i) => (
              <Reveal key={slug} delay={(i % 3) * 0.1}>
                <a className="card" href={`${SITE}/${slug}/`} target="_blank" rel="noreferrer">
                  <h3>{t}</h3><span>ELOLVASOM →</span>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Reveal className="cta">
            <h2>Foglalj időpontot egy díjmentes konzultációra</h2>
            <p>Mesélj a helyzetedről, és együtt megnézzük, hogyan juthatsz közelebb a boldog párkapcsolathoz.</p>
            <a className="btn" href={BOOK} target="_blank" rel="noreferrer">Időpontot foglalok →</a>
            <p className="note">Iratkozz fel a Szerelem Csütörtök hírlevélre a <a href={SITE + '/blog/'} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>blogoldalon</a>.</p>
          </Reveal>
        </div>
      </section>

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
