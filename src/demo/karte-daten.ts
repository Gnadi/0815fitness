// Orte und vorberechnete Straßenrouten der Demo (scripts/demo-daten.mjs).
import orteJson from './orte.json'
import routenJson from './routen.json'

export type Punkt = [lng: number, lat: number]
export interface Ort { id: string; name: string; zusatz: string; lng: number; lat: number; inLinz: boolean }
interface Rohroute { meter: number; sekunden: number; linie: Punkt[] }

export const ORTE = orteJson as Ort[]
const ROUTEN = routenJson as unknown as Record<string, Rohroute>
/** OSRM rechnet mit leeren Straßen; in der Stadt dauert es erfahrungsgemäß länger. */
const VERKEHR = 1.35

export const ort = (id: string): Ort => {
  const o = ORTE.find((x) => x.id === id)
  if (!o) throw new Error(`Unbekannter Ort: ${id}`)
  return o
}

export interface Route { meter: number; dauer: number; linie: Punkt[] }

export function route(von: string, nach: string): Route {
  if (von === nach) return { meter: 0, dauer: 0, linie: [[ort(von).lng, ort(von).lat]] }
  const r = ROUTEN[`${von}>${nach}`]
  if (!r) throw new Error(`Keine Route ${von} → ${nach}`)
  return { meter: r.meter, dauer: r.sekunden * 1000 * VERKEHR, linie: r.linie }
}

const laengen = new Map<Punkt[], number[]>()
/** Zurückgelegte Strecke bis zu jedem Punkt, in Grad (Länge auf Linz gestaucht). Reicht für gleichmäßiges Fahren. */
function summen(linie: Punkt[]): number[] {
  let s = laengen.get(linie)
  if (!s) {
    s = [0]
    for (let i = 1; i < linie.length; i++) {
      s.push(s[i - 1] + Math.hypot((linie[i][0] - linie[i - 1][0]) * 0.665, linie[i][1] - linie[i - 1][1]))
    }
    laengen.set(linie, s)
  }
  return s
}

export interface Lage { lng: number; lat: number; kurs: number }

/** Lage auf der Linie nach `anteil` (0–1) der Strecke, mit Fahrtrichtung in Grad (0 = Norden). */
export function lageAuf(linie: Punkt[], anteil: number): Lage {
  if (linie.length < 2) return { lng: linie[0][0], lat: linie[0][1], kurs: 0 }
  const s = summen(linie)
  const ziel = Math.min(1, Math.max(0, anteil)) * s[s.length - 1]
  let i = 1
  while (i < s.length - 1 && s[i] < ziel) i++
  const teil = s[i] === s[i - 1] ? 0 : (ziel - s[i - 1]) / (s[i] - s[i - 1])
  const [a, b] = [linie[i - 1], linie[i]]
  return {
    lng: a[0] + (b[0] - a[0]) * teil,
    lat: a[1] + (b[1] - a[1]) * teil,
    kurs: ((Math.atan2((b[0] - a[0]) * 0.665, b[1] - a[1]) * 180) / Math.PI + 360) % 360,
  }
}
