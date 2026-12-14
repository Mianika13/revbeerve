// HTML e-mail sablonok (táblázatos, inline stílusú – így a legtöbb levelezőben jól jelenik meg)

const PINK = '#d9529f', PLUM = '#2a1a2e', CREAM = '#fff8fb', INK = '#4a3d4f'
const LOGO = 'https://revbeerve.hu/wp-content/uploads/2026/02/cropped-RevbeErve-Logo-150x150.jpg'

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const huf = n => new Intl.NumberFormat('hu-HU').format(n) + ' Ft'
const firstName = n => String(n || '').trim().split(/\s+/).slice(-1)[0]

function row(label, value) {
  return `<tr><td style="padding:10px 0;color:${INK};opacity:.75;font-size:14px;width:150px;vertical-align:top">${label}</td>
<td style="padding:10px 0;color:${PLUM};font-size:15px;font-weight:600">${value}</td></tr>`
}

function layout(inner) {
  return `<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${CREAM};font-family:Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #f0e3ec">
<tr><td style="background:linear-gradient(135deg,${PLUM},#4b2650);background-color:${PLUM};padding:28px 32px" align="left">
<img src="${LOGO}" width="44" height="44" alt="RévbeÉrve" style="border-radius:50%;vertical-align:middle">
<span style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#ffffff;vertical-align:middle;margin-left:10px">RévbeÉrve</span>
</td></tr>
<tr><td style="padding:36px 32px 32px">${inner}</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #f3e6ee;font-size:12px;color:${INK};opacity:.7;text-align:center">
Miskei Anikó · RévbeÉrve – pártalálás 30 feletti nőknek<br>Kérdésed van? Válaszolj erre a levélre.
</td></tr></table></td></tr></table></body></html>`
}

function meetBlock(b) {
  if (b.meetLink) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 8px"><tr><td style="background:${PINK};border-radius:999px">
<a href="${esc(b.meetLink)}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-weight:bold;text-decoration:none;font-size:15px">Csatlakozás a Google Meet híváshoz →</a>
</td></tr></table><p style="font-size:13px;opacity:.75;margin:6px 0 0">Link: <a href="${esc(b.meetLink)}" style="color:${PINK}">${esc(b.meetLink)}</a></p>`
  }
  return `<p style="background:${CREAM};border-radius:14px;padding:14px 18px;font-size:14px;margin:24px 0 0">
Az online találkozó csatlakozási linkjét a konzultáció előtt e-mailben küldöm el neked.</p>`
}

exports.bookingEmail = function (b, site) {
  const price = b.type === 'free' ? 'Díjmentes (az első konzultációd)' : `${huf(b.amount)} – kifizetve`
  const inner = `
<p style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:${PINK};font-weight:bold;margin:0 0 10px">Foglalás visszaigazolva</p>
<h1 style="font-family:Georgia,serif;color:${PLUM};font-size:28px;line-height:1.2;margin:0 0 18px">Kedves ${esc(firstName(b.name))}, várlak szeretettel!</h1>
<p style="font-size:15px;line-height:1.7;margin:0 0 22px">Köszönöm, hogy időpontot foglaltál. Ez az első lépés afelé, hogy tisztán lásd, mit keresel, és hogyan juthatsz el hozzá. Az alábbi időpontot lefoglaltam neked:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #f3e6ee;border-bottom:1px solid #f3e6ee">
${row('Időpont', esc(b.startLabel))}
${row('Időtartam', `${b.duration || 60} perc`)}
${row('Alkalom', esc(b.title || 'Konzultáció'))}
${row('Díj', price)}
</table>
${meetBlock(b)}
<p style="font-size:15px;line-height:1.7;margin:26px 0 0"><b style="color:${PLUM}">Hogyan készülj?</b> Ha még nem tetted meg, töltsd ki a <a href="${site}#/profil" style="color:${PINK}">profilodat</a> – így a beszélgetést már a lényeggel tudjuk kezdeni. Gondold végig azt is: milyen lenne egy átlagos vasárnap délelőttöd a párod mellett?</p>
<p style="font-size:15px;line-height:1.7;margin:22px 0 0">Ölelés,<br><b style="color:${PLUM};font-family:Georgia,serif;font-size:17px">Anikó</b></p>`
  const text = `Kedves ${firstName(b.name)}!\n\nFoglalásod visszaigazolva.\nIdőpont: ${b.startLabel}\nIdőtartam: ${b.duration || 60} perc\nDíj: ${price}\n${b.meetLink ? 'Google Meet: ' + b.meetLink + '\n' : 'A csatlakozási linket a konzultáció előtt küldöm.\n'}\nÖlelés,\nAnikó – RévbeÉrve`
  return { html: layout(inner), text }
}

exports.adminEmail = function (b, site) {
  const inner = `
<h1 style="font-family:Georgia,serif;color:${PLUM};font-size:24px;margin:0 0 18px">Új foglalás érkezett</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row('Név', esc(b.name))}
${row('E-mail', `<a href="mailto:${esc(b.email)}" style="color:${PINK}">${esc(b.email)}</a>`)}
${row('Időpont', esc(b.startLabel))}
${row('Típus', b.type === 'free' ? 'Díjmentes első konzultáció' : `Fizetős – ${huf(b.amount)}`)}
</table>
<p style="margin:24px 0 0"><a href="${site}#/admin" style="color:${PINK};font-weight:bold">Megnyitás az admin felületen →</a></p>`
  return { html: layout(inner), text: `Új foglalás: ${b.name} (${b.email}) – ${b.startLabel}` }
}

exports.icsFile = function (b, organizer) {
  const d = t => t.toDate().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const escIcs = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RevbeErve//Foglalas//HU', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${b.id}@revbeerve`, `DTSTAMP:${d({ toDate: () => new Date() })}`, `DTSTART:${d(b.start)}`, `DTEND:${d(b.end)}`,
    `SUMMARY:${escIcs('RévbeÉrve konzultáció – Miskei Anikó')}`,
    `DESCRIPTION:${escIcs(b.meetLink ? 'Google Meet: ' + b.meetLink : 'A csatlakozási linket e-mailben küldöm.')}`,
    b.meetLink ? `LOCATION:${escIcs(b.meetLink)}` : 'LOCATION:Online',
    `ORGANIZER;CN=Miskei Anikó:mailto:${organizer}`, `ATTENDEE;CN=${escIcs(b.name)};RSVP=FALSE:mailto:${b.email}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
}
