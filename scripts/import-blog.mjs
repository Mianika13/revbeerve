// A revbeerve.hu WordPress blogbejegyzéseinek áthozása: src/posts.json
// Futtatás: node scripts/import-blog.mjs
import { writeFileSync } from 'node:fs'

const API = 'https://revbeerve.hu/wp-json/wp/v2/posts?per_page=100&_embed=wp:featuredmedia'

const decode = s => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')

const keepAttr = { a: ['href'], img: ['src', 'alt'] }

function clean(html, featured) {
  let h = html
    .replace(/<form[\s\S]*?<\/form>/gi, '')
    .replace(/<(script|style|button|noscript|svg)[\s\S]*?<\/\1>/gi, '')
    .replace(/<h1[\s\S]*?<\/h1>/gi, '')
    .replace(/<\/?(div|section|span|figure|figcaption)[^>]*>/gi, '')
  // attribútumok szűrése
  h = h.replace(/<(\w+)((?:\s[^>]*)?)>/g, (_, tag, attrs) => {
    const allowed = keepAttr[tag.toLowerCase()] || []
    const kept = [...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].filter(([, k]) => allowed.includes(k)).map(([, k, v]) => ` ${k}="${v}"`).join('')
    return `<${tag.toLowerCase()}${kept}>`
  })
  // A kiemelt kép a cikk tetején borítóként jelenik meg, ezért a szövegben nem ismételjük.
  // Ha a cikk egy másik képpel kezdődik, az a kiemelt kép eredeti helyére kerül.
  const same = src => src.replace(/-\d+x\d+(?=\.\w+$)/, '').replace(/\.(jpe?g|png|webp)$/i, '') === featured.replace(/\.(jpe?g|png|webp)$/i, '')
  const imgs = [...h.matchAll(/<img src="([^"]*)"[^>]*>/g)]
  const feat = imgs.find(m => same(m[1]))
  const lead = imgs[0] && h.slice(0, imgs[0].index).replace(/<[^>]+>|\s/g, '') === '' ? imgs[0] : null
  if (feat && lead && lead !== feat) h = h.replace(lead[0], '').replace(feat[0], lead[0])
  else if (feat) h = h.replace(feat[0], '')
  h = h.replace(/<a href="[^"]*">\s*<\/a>/g, '')
  h = h.replace(/<(p|h2|h3|li)>\s*(&nbsp;|\s)*<\/\1>/g, '')
  // a cikkek végi szerzői bemutatkozás külön dobozba
  h = h.replace(/<img src="([^"]*Miskei_Aniko[^"]*)"[^>]*>\s*<p>([\s\S]*?)<\/p>/, '<aside class="author"><img src="$1" alt="Miskei Anikó"><p>$2</p></aside>')
  return h.replace(/[\t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').replace(/\n<\//g, '</').trim()
}

// CSUPA NAGYBETŰS cím → mondat-írásmód
const sentence = t => t.toLocaleLowerCase('hu').replace(/(^|[.!?]\s+)([„"“]?)(\p{L})/gu, (_, a, q, c) => a + q + c.toLocaleUpperCase('hu'))

const res = await fetch(API)
if (!res.ok) throw new Error('WP API hiba: ' + res.status)
const posts = (await res.json()).map(p => {
  const image = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || ''
  return {
    slug: p.slug,
    title: sentence(decode(p.title.rendered).trim()),
    date: p.date.slice(0, 10),
    image,
    excerpt: decode(p.excerpt.rendered.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').replace(/\s*\[…\]|…$/, '').trim(),
    html: clean(p.content.rendered, image),
  }
}).sort((a, b) => b.date.localeCompare(a.date))

writeFileSync(new URL('../src/posts.json', import.meta.url), JSON.stringify(posts, null, 1) + '\n')
console.log(`${posts.length} bejegyzés mentve: src/posts.json`)
