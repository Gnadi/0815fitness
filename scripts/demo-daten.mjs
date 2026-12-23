// Erzeugt src/demo/routen.json: echte Straßenrouten zwischen den Orten der Demo.
// Einmalig von Hand laufen lassen (`npm run demo:daten`), nicht im Build. Der öffentliche OSRM-Server
// erlaubt höchstens eine Anfrage pro Sekunde und ist nicht für den Betrieb gedacht.
import { readFile, writeFile } from 'node:fs/promises'

const orte = JSON.parse(await readFile(new URL('../src/demo/orte.json', import.meta.url), 'utf8'))
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms))
const routen = {}

/** Douglas-Peucker: lässt Punkte weg, die weniger als rund 5 m neben der Linie liegen. */
function vereinfache(punkte, toleranz = 0.000045) {
  if (punkte.length < 3) return punkte
  const [a, b] = [punkte[0], punkte[punkte.length - 1]]
  const [dx, dy] = [(b[0] - a[0]) * 0.665, b[1] - a[1]]
  const laenge = Math.hypot(dx, dy)
  let weit = 0
  let index = 0
  for (let i = 1; i < punkte.length - 1; i++) {
    const [px, py] = [(punkte[i][0] - a[0]) * 0.665, punkte[i][1] - a[1]]
    const abstand = laenge ? Math.abs(px * dy - py * dx) / laenge : Math.hypot(px, py)
    if (abstand > weit) [weit, index] = [abstand, i]
  }
  if (weit <= toleranz) return [a, b]
  return [...vereinfache(punkte.slice(0, index + 1), toleranz).slice(0, -1), ...vereinfache(punkte.slice(index), toleranz)]
}

for (const a of orte) {
  for (const b of orte) {
    if (a.id === b.id) continue
    const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`
    const antwort = await fetch(url, { headers: { 'User-Agent': 'demo-routen-einmalig' } })
    if (!antwort.ok) throw new Error(`${a.id} → ${b.id}: HTTP ${antwort.status}`)
    const { routes: [r] } = await antwort.json()
    const linie = vereinfache(r.geometry.coordinates).map(([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))])
    routen[`${a.id}>${b.id}`] = { meter: Math.round(r.distance), sekunden: Math.round(r.duration), linie }
    await warte(1100)
  }
}
await writeFile(new URL('../src/demo/routen.json', import.meta.url), JSON.stringify(routen))
console.log(`${Object.keys(routen).length} Routen geschrieben`)
