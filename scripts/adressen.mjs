// Erzeugt src/adressen/linz.txt, umland.txt und gemeinden.txt aus dem Österreichischen Adressregister (CC BY 4.0).
// Vorher „Adresse Relationale Tabellen – Stichtagsdaten“ von https://data.bev.gv.at laden und entpacken, dann:
//   node scripts/adressen.mjs <Ordner mit ADRESSE.csv, STRASSE.csv, GEMEINDE.csv, Aktualitaetsstand.txt>
//
// Aufbau: erste Zeile Stichtag. „=Gemeinde“ beginnt eine Gemeinde, danach je Straße eine Zeile
// „Name|PLZ|Nummer dx dy;…“. dx und dy sind Hunderttausendstel Grad zur Adresse davor, in Basis 36.
// gemeinden.txt: „Name|Bundesland|Länge|Breite“, der Punkt ist die Mitte aller Adressen (Median).
import { createReadStream } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { join } from 'node:path'

const ordner = process.argv[2]
if (!ordner) throw new Error('Bitte den entpackten Ordner angeben')

const GEBIETE = { linz: (gkz) => gkz === '40101', umland: (gkz) => gkz.startsWith('410') || gkz.startsWith('416') }

async function* zeilen(datei) {
  let kopf
  for await (const zeile of createInterface({ input: createReadStream(join(ordner, datei)), crlfDelay: Infinity })) {
    const werte = zeile.replace(/^\uFEFF/, '').split(';').map((x) => x.replace(/^"|"$/g, ''))
    if (!kopf) kopf = werte
    else yield Object.fromEntries(kopf.map((k, i) => [k, werte[i]]))
  }
}

const MERIDIAN = { 31254: 10 + 1 / 3, 31255: 13 + 1 / 3, 31256: 16 + 1 / 3 }
const LAND = ['', 'Burgenland', 'Kärnten', 'Niederösterreich', 'Oberösterreich', 'Salzburg', 'Steiermark', 'Tirol', 'Vorarlberg', 'Wien']

/** Gauß-Krüger (EPSG:31254 bis 31256) nach WGS84: Bessel-Ellipsoid zurückrechnen, dann Helmert mit den amtlichen Werten. */
function nachWgs84(rw, hw, epsg) {
  const grad = Math.PI / 180
  const [a, f] = [6377397.155, 1 / 299.1528128]
  const e2 = f * (2 - f)
  const n = f / (2 - f)
  const m = (hw + 5000000) / (a * (1 - n) * (1 - n * n) * (1 + (9 / 4) * n * n + (225 / 64) * n ** 4))
  const p = m + (3 / 2 * n - 27 / 32 * n ** 3) * Math.sin(2 * m) + (21 / 16 * n * n - 55 / 32 * n ** 4) * Math.sin(4 * m) + (151 / 96) * n ** 3 * Math.sin(6 * m)
  const ep2 = e2 / (1 - e2)
  const [c, t] = [ep2 * Math.cos(p) ** 2, Math.tan(p) ** 2]
  const nu = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2)
  const rho = (a * (1 - e2)) / (1 - e2 * Math.sin(p) ** 2) ** 1.5
  const d = rw / nu
  const breite = p - ((nu * Math.tan(p)) / rho) * (d ** 2 / 2 - ((5 + 3 * t + 10 * c - 4 * c * c - 9 * ep2) * d ** 4) / 24)
  const laenge = MERIDIAN[epsg] * grad + (d - ((1 + 2 * t + c) * d ** 3) / 6 + ((5 - 2 * c + 28 * t) * d ** 5) / 120) / Math.cos(p)

  const nb = a / Math.sqrt(1 - e2 * Math.sin(breite) ** 2)
  const [x, y, z] = [nb * Math.cos(breite) * Math.cos(laenge), nb * Math.cos(breite) * Math.sin(laenge), nb * (1 - e2) * Math.sin(breite)]
  const s = grad / 3600
  const [rx, ry, rz, k] = [5.137 * s, 1.474 * s, 5.297 * s, 1 + 2.4232e-6]
  const [X, Y, Z] = [577.326 + k * (x - rz * y + ry * z), 90.129 + k * (rz * x + y - rx * z), 463.919 + k * (-ry * x + rx * y + z)]
  const [A, F] = [6378137, 1 / 298.257223563]
  const E2 = F * (2 - F)
  const r = Math.hypot(X, Y)
  let b = Math.atan2(Z, r * (1 - E2))
  for (let i = 0; i < 5; i++) b = Math.atan2(Z + E2 * (A / Math.sqrt(1 - E2 * Math.sin(b) ** 2)) * Math.sin(b), r)
  return [Math.atan2(Y, X) / grad, b / grad]
}

const stichtag = (await readFile(join(ordner, 'Aktualitaetsstand.txt'), 'latin1')).match(/\d{2}\.\d{2}\.\d{4}/)?.[0]
if (!stichtag) throw new Error('Kein Stichtag gefunden')
const gemeinden = new Map()
for await (const g of zeilen('GEMEINDE.csv')) gemeinden.set(g.GKZ, g.GEMEINDENAME)
const strassen = new Map()
for await (const s of zeilen('STRASSE.csv')) strassen.set(s.SKZ, s.STRASSENNAME)

const gebiete = Object.fromEntries(Object.keys(GEBIETE).map((g) => [g, new Map()]))
const mitten = new Map()
for await (const a of zeilen('ADRESSE.csv')) {
  if (a.RW && MERIDIAN[a.EPSG]) (mitten.get(a.GKZ) ?? mitten.set(a.GKZ, []).get(a.GKZ)).push([Number(a.RW), Number(a.HW), a.EPSG])
  const gebiet = Object.keys(GEBIETE).find((g) => GEBIETE[g](a.GKZ))
  const nummer = a.HNR_ADR_ZUSAMMEN.trim()
  const strasse = strassen.get(a.SKZ)
  if (!gebiet || !nummer || !strasse || !a.RW || a.EPSG !== '31255') continue
  if (/[|;\n]/.test(nummer + strasse)) throw new Error(`Trennzeichen in ${strasse} ${nummer}`)
  const [lng, lat] = nachWgs84(Number(a.RW), Number(a.HW), a.EPSG).map((x) => Math.round(x * 1e5))
  const gemeinde = gebiete[gebiet].get(a.GKZ) ?? gebiete[gebiet].set(a.GKZ, new Map()).get(a.GKZ)
  const schluessel = `${strasse}|${a.PLZ}`
  const nummern = gemeinde.get(schluessel) ?? gemeinde.set(schluessel, new Map()).get(schluessel)
  if (!nummern.has(nummer)) nummern.set(nummer.replace(/ /g, ''), [lng, lat])
}

const median = (zahlen) => zahlen.sort((x, y) => x - y)[Math.floor(zahlen.length / 2)]
const liste = [...mitten].map(([gkz, p]) => {
  // Wien ist in Bezirke geteilt, die alle „Wien“ heißen. Liegt eine Gemeinde auf zwei Streifen, zählt der erste.
  const gleich = p.filter((x) => x[2] === p[0][2])
  const [lng, lat] = nachWgs84(median(gleich.map((x) => x[0])), median(gleich.map((x) => x[1])), p[0][2])
  return `${gemeinden.get(gkz)}|${LAND[gkz[0]]}|${lng.toFixed(4)}|${lat.toFixed(4)}`
})
await writeFile(new URL('../src/adressen/gemeinden.txt', import.meta.url), liste.join('\n') + '\n')
console.log(`${liste.length} Gemeinden`)

const folge = new Intl.Collator('de', { numeric: true }).compare
for (const [gebiet, daten] of Object.entries(gebiete)) {
  let [lx, ly, anzahl] = [0, 0, 0]
  const text = [stichtag]
  for (const [gkz, strassenListe] of daten) {
    text.push(`=${gemeinden.get(gkz)}`)
    for (const [kopf, nummern] of [...strassenListe].sort((a, b) => folge(a[0], b[0]))) {
      const teile = [...nummern].sort((a, b) => folge(a[0], b[0])).map(([nr, [x, y]]) => {
        const teil = `${nr} ${(x - lx).toString(36)} ${(y - ly).toString(36)}`
        ;[lx, ly] = [x, y]
        anzahl++
        return teil
      })
      text.push(`${kopf}|${teile.join(';')}`)
    }
  }
  await writeFile(new URL(`../src/adressen/${gebiet}.txt`, import.meta.url), text.join('\n') + '\n')
  console.log(`${gebiet}: ${anzahl} Adressen`)
}
