import { createRoot } from 'react-dom/client'
import { NACHTSCHICHT, ROSA, SINGEN, GOLD, KLASSE } from '../demo/beispiele'
import { Plakat } from '../plakat/Plakat'
import '../plakat/schriften.css'
import './investoren.css'
import { rechne, schwelle, type Nacht } from './rechnung'

// Die Texte dieser Seite stehen in investoren/index.html und hier. Sie ist eine eigene, nirgends verlinkte Seite und gehört nicht zur App.

const $ = (id: string) => document.getElementById(id)!
const regler = (id: string) => $(id) as HTMLInputElement
const euro = (x: number) => (x < 0 ? '−' : '') + Math.abs(Math.round(x)).toLocaleString('de-AT').replace(/\u00a0/g, '.') + ' €'
const cent = (x: number) => x.toLocaleString('de-AT', { minimumFractionDigits: 2 }) + ' €'
const html = (id: string, liste: string[]) => { $(id).innerHTML = liste.join('') }

createRoot($('plakate')).render(<>{[SINGEN, NACHTSCHICHT, ROSA, GOLD, KLASSE].map((i) => <li key={i.titel}><Plakat inhalt={i} /></li>)}</>)

html('andere', [
  ['Burwoodland', 'Themenpartys mit aufgelegter Musik, gestartet 2015 in einem Keller in Brooklyn. Nach eigenen Angaben über 2 Mio. Tickets bei 5.000 Abenden in mehr als 250 Städten. Ihre Jobs kündigten die Gründer erst 2022.', 'Aufgelegte Musik rund um ein Thema funktioniert in vielen Städten. Bei uns wählt das Publikum das Thema.'],
  ['MyMusicTaste', 'Fans stimmten über Konzerte ab. Über 22 Mio. $ Kapital, Anfang 2026 standen laut Medienbericht Verkauf oder Auflösung im Raum. Ein Grund waren hohe Fixkosten der Konzerte.', 'Die Musik wird aufgelegt. Gagen, Agenturen und Tourpläne fallen weg.'],
  ['Queremos', 'Fans in Rio finanzierten Konzerte vor, 36 Events bis 2012. Heute veranstaltet die Firma ein Festival.', 'Wir sind von Anfang an Veranstalter.'],
  ['Through the Noise', 'Klassik in britischen Clubs, nur bei genug Vorbestellungen: 81 Abende in einem Halbjahr, 97 % ausverkauft.', 'Einen Termin gibt es erst, wenn genug Stimmen da sind.'],
  ['Posh', 'Begann mit Studentenpartys und verkauft heute Tickets für Veranstalter. 37 Mio. $ in der Runde von 2026.', 'Wer Partys in einer Stadt füllt, kann weiterziehen. Mit dem Ticketverkauf für andere konkurrieren wir nicht.'],
].map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`))

html('ziele', [
  ['Line-ups mit mindestens 60 Stimmen', '3', 'unter 2', 'Es gibt genug Leute, die selbst etwas bauen und teilen.'],
  ['Stimmende, die einen Platz nehmen', '50 %', '25 %', 'Stimmen sagen echte Nachfrage voraus.'],
  ['Vergebene Plätze, die auch genutzt werden', '70 %', '50 %', 'Bei Gratis-Events fehlen im Median 28 %.'],
  ['Gäste je Nacht', '200', '100', 'Mit 1 € Extras je Gast trägt sich eine Nacht ab etwa 141 Gästen.'],
  ['Zahlende Gäste, die über den Creator kommen', '30 %', '10 %', 'Die Gratis-Plätze lohnen sich.'],
  ['Barumsatz je Gast', '20 €', '12 €', 'Der Club will uns wieder.'],
  ['Gäste, die binnen 90 Tagen wiederkommen', '40 %', '15 %', 'Der Abend war gut genug.'],
].map(([a, b, c, d]) => `<tr><th scope="row">${a}</th><td class="z" data-l="Ziel">${b}</td><td data-l="Grenze">${c}</td><td>${d}</td></tr>`))

const q = (u: string, t: string) => `<a href="${u}">${t}</a>`
html('quellen', [
  `Einnahmen, Verluste und Kaufkraft: ${q('https://miz.org/de/studien/clubkultur-berlin-2026', 'Clubkultur Berlin 2026')}`,
  `Menschen zwischen 18 und 27 in Linz: ${q('https://www.linz.at/zahlen/040_Bevoelkerung/040_Bevoelkerungsstruktur/2-1JSCH.pdf', 'Stadt Linz, 1. Jänner 2026')}`,
  `MyMusicTaste: ${q('https://globalventuring.com/blog/2017/11/13/mymusictaste-books-11m-series-c/', 'Global Venturing 2017')} und ${q('https://newstomato.com/ReadNews.aspx?no=1289241', 'Newstomato, Jänner 2026')}`,
  `Queremos: ${q('https://techcrunch.com/2012/09/10/queremos/', 'TechCrunch 2012')} und ${q('https://billboard.com.br/festival-carioca-queremos-chega-em-2024-tentando-manter-viva-a-vibe-de-festival/', 'Billboard Brasil')}`,
  `Through the Noise: ${q('https://prsfoundation.com/grantees/through-the-noise-cic-tdn-2024/', 'PRS Foundation 2024')}, nur als Suchauszug gelesen`,
  `Posh: ${q('https://fortune.com/2026/03/19/exclusive-posh-lands-37m-series-b-what-are-we-doing-tonight-problem/', 'Fortune, März 2026')}`,
  `Nicht erschienene Gäste: ${q('https://pheedloop.com/blog/event-data-lab-report-5', 'PheedLoop, 389 Gratis-Events')}`,
  `Gratis-Plakatflächen: ${q('https://www.tips.at/nachrichten/linz/land-leute/708877-30-kostenfreie-plakatflaechen-im-linzer-stadtgebiet', 'Tips 2025')}`,
  `Burwoodland: ${q('https://www.hypebot.com/in-the-trenches-with-gimme-gimme-disco/', 'Hypebot')} und ${q('https://www.spinmagazine.com/2026/11/burwoodland-wants-you-to-find-your-people/', 'Spin, November 2026')}, Angaben der Firma`,
  `Preise in Linz: ${q('https://cdnc.heyzine.com/flip-book/pdf/23032548f0290575b3280f6cf40be42d2bb5e428.pdf', 'Mensafest der JKU, Oktober 2025')} und ${q('https://club.stwst.at/', 'Stadtwerkstatt, Jänner 2027')}`,
  `Musikrechte: 12 % vom Eintritt plus Zuschläge für Einzelabende nach dem ${q('https://www.akm.at/wp-content/uploads/2026/02/GV_AKM_VVAT_2026.pdf', 'Gesamtvertrag der AKM 2026')}, der für Mitglieder des Verbands gilt. Löhne nach der ${q('https://www.wko.at/kollektivvertrag/lohnordnung-gastronomie-hotellerie-oberoesterreich-2026', 'Lohnordnung Oberösterreich ab Oktober 2026')}.`,
  'Geschätzt für 200 Gäste: DJ 400 €, Werbung 250 €, Ticketkontrolle 104 €, Haftpflicht und Reserve 110 €. Ein handyfreier Abend kostet rund 290 € mehr. Bei mehr Gästen steigen diese Posten. Ticketkosten: 1,55 % und 0,25 € je Ticket. Vom Eintritt gehen 20 % Umsatzsteuer weg.',
].map((t) => `<li>${t}</li>`))

type Zahl = Exclude<keyof Nacht, 'handyfrei'>
const REGLER: [Zahl, string, number, number, number, (x: number) => string | number][] = [
  ['gaeste', 'Gäste', 60, 600, 10, (x) => x],
  ['eintritt', 'Eintritt', 5, 20, 1, euro],
  ['liste', 'Creator und Gästeliste, gratis', 0, 30, 1, (x) => x],
  ['frei', 'Die Ersten, gratis', 0, 50, 5, (x) => x],
  ['extra', 'Freiwillige Extras je Gast', 0, 3, 0.5, cent],
  ['bar', 'Prämie vom Club je Gast', 0, 3, 0.5, cent],
  ['sponsor', 'Sponsor je Nacht', 0, 1000, 100, euro],
]
const VORLAGEN: [string, Record<Zahl, number>][] = [
  ['Testnacht', { gaeste: 200, eintritt: 10, liste: 10, frei: 10, extra: 0, bar: 0, sponsor: 0 }],
  ['Zielnacht', { gaeste: 400, eintritt: 10, liste: 10, frei: 10, extra: 1, bar: 1, sponsor: 0 }],
  ['Großer Abend', { gaeste: 500, eintritt: 10, liste: 10, frei: 10, extra: 1, bar: 1, sponsor: 300 }],
]
const START = VORLAGEN[1][1]
html('wahl', VORLAGEN.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`))
html('regler', REGLER.map(([id, n, a, b, s]) => `<div class="regler"><label for="${id}">${n}</label><output id="o-${id}" for="${id}"></output><input id="${id}" type="range" min="${a}" max="${b}" step="${s}" value="${START[id]}"></div>`))

function zeige() {
  const w = { ...Object.fromEntries(REGLER.map(([id]) => [id, +regler(id).value])), handyfrei: regler('handyfrei').checked } as unknown as Nacht
  const n = rechne(w), ab = schwelle(w)
  for (const [id, , , , , text] of REGLER) $('o-' + id).textContent = String(text(w[id]))
  $('wort').textContent = n.bleibt < 0 ? 'So viel fehlt nach einer Nacht' : 'So viel bleibt nach einer Nacht'
  $('ergebnis').textContent = euro(Math.abs(n.bleibt))
  $('schwelle').textContent = ab ? `Mit diesen Einstellungen trägt sich die Nacht ab etwa ${ab} Gästen.` : 'Mit diesen Preisen trägt sich die Nacht auch mit 800 Gästen nicht.'
  const arten: [string, string, number, string][] = [['l', '#fff', n.liste, 'über den Creator'], ['f', '#d4ff3f', n.frei, 'Erste, gratis'], ['v', '#ff9ccf', n.zahlend, 'zahlen Eintritt']]
  html('leute', arten.map(([k, , z]) => `<i class="${k}"></i>`.repeat(z)))
  html('art', arten.filter((x) => x[2]).map(([, f, z, t]) => `<li style="--f:${f}">${z} ${t}</li>`))
  const max = Math.max(...n.einnahmen.map((k) => k[1]), ...n.kosten.map((k) => k[1]))
  const zeile = (t: string, k: number, c: string) => `<li class="${c}"><em>${t}</em><span style="width:${(Math.abs(k) / max) * 100}%"></span><b>${euro(k)}</b></li>`
  html('kosten', [...n.einnahmen.filter((x) => x[1]).map(([t, k]) => zeile(t, k, 'ein')), ...n.kosten.map(([t, k]) => zeile(t, -k, ''))])
  for (const b of $('wahl').querySelectorAll('button')) b.setAttribute('aria-pressed', String(REGLER.every(([k]) => w[k] === VORLAGEN[+b.dataset.i!][1][k])))
  const jahr = (s: number) => { const x = s * 48 * n.ein; return x >= 1e6 ? (x / 1e6).toLocaleString('de-AT', { maximumFractionDigits: 1 }) + ' Mio. €' : euro(Math.round(x / 1000) * 1000) }
  html('stadt', ([[1, 'eine Stadt'], [10, '10 Städte'], [50, '50 Städte']] as const).map(([s, t]) => `<li><b>${jahr(s)}</b>Einnahmen im Jahr, ${t}</li>`))
  $('stadtnotiz').textContent = `Rechenbeispiel mit einer Nacht pro Woche an 48 Wochen und den Werten aus dem Rechner, gerade ${w.gaeste} Gäste je Nacht. Ohne Steuer, vor allen Kosten. Das ist keine Prognose.`
}
$('regler').addEventListener('input', zeige)
$('handyfrei').addEventListener('input', zeige)
$('wahl').addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button')
  if (!b) return
  for (const [id] of REGLER) regler(id).value = String(VORLAGEN[+b.dataset.i!][1][id])
  zeige()
})
zeige()
