// Orte und Straßenrouten der Demo. Zwischen den zehn Orten aus orte.json sind die Routen vorberechnet
// (scripts/demo-daten.mjs), alle anderen holt strecken.ts und legt sie hier ab.
import { luftlinie } from '../shared/adressen'
import orteJson from './orte.json'
import routenJson from './routen.json'
import zieleJson from './ziele.json'

export type Punkt = [lng: number, lat: number]
export interface Ort { id: string; name: string; zusatz: string; lng: number; lat: number; inLinz: boolean; /** So viel erfahren Kollegen: die Straße, nicht die Hausnummer. */ grob?: string }
interface Rohroute { meter: number; sekunden: number; linie: Punkt[] }

export const ORTE = orteJson as Ort[]
const ROUTEN = routenJson as unknown as Record<string, Rohroute>
/** OSRM rechnet mit leeren Straßen; in der Stadt dauert es erfahrungsgemäß länger. */
const VERKEHR = 1.35

/** Bekannte Ziele, die man über die Suche mit ihrem Namen findet. */
export const BEKANNTE: Ort[] = [...ORTE, ...(zieleJson as Ort[])]
const orte = new Map(BEKANNTE.map((o) => [o.id, o]))

/** Merkt sich einen frei gewählten Ort (Adresse, Standort, Punkt auf der Karte) und gibt seine Kennung zurück. */
export function merkeOrt(o: Omit<Ort, 'id'>): string {
  const id = `${o.lng.toFixed(5)},${o.lat.toFixed(5)}`
  orte.set(id, { ...o, id })
  return id
}

export const ort = (id: string): Ort => {
  const o = orte.get(id)
  if (!o) throw new Error(`Unbekannter Ort: ${id}`)
  return o
}

export interface Route {
  meter: number; dauer: number; linie: Punkt[]
  /** false, solange nur die Luftlinie geschätzt ist. Einen Fixpreis gibt es erst mit der echten Strecke. */
  genau: boolean
}

const geholt = new Map<string, Route>()
const geschaetzt = new Map<string, Route>()

export function merkeStrecke(von: string, nach: string, meter: number, sekunden: number) {
  const { linie } = route(von, nach)
  geholt.set(`${von}>${nach}`, { meter: Math.round(meter), dauer: sekunden * 1000 * VERKEHR, linie, genau: true })
}

/** Länge und Dauer bleiben, wie sie sind: Ein schon genannter Preis darf sich nicht mehr bewegen. */
export function merkeLinie(von: string, nach: string, linie: Punkt[]) {
  const r = geholt.get(`${von}>${nach}`)
  if (r && linie.length > 1) geholt.set(`${von}>${nach}`, { ...r, linie })
}

/** Für die Anzeige, bis die echte Strecke da ist: Umweg 1,4, in der Stadt 30 km/h, über Land schneller. */
function schaetze(von: string, nach: string): Route {
  const [a, b] = [ort(von), ort(nach)]
  const meter = Math.round(luftlinie(a, b) * 1.4)
  return { meter, dauer: (Math.min(meter, 8000) / 8.3 + Math.max(0, meter - 8000) / 20) * 1000 * VERKEHR, linie: [[a.lng, a.lat], [b.lng, b.lat]], genau: false }
}

export function route(von: string, nach: string): Route {
  if (von === nach) return { meter: 0, dauer: 0, linie: [[ort(von).lng, ort(von).lat]], genau: true }
  const schluessel = `${von}>${nach}`
  const fest = ROUTEN[schluessel]
  if (fest) return { meter: fest.meter, dauer: fest.sekunden * 1000 * VERKEHR, linie: fest.linie, genau: true }
  const da = geholt.get(schluessel) ?? geschaetzt.get(schluessel)
  if (da) return da
  const neu = schaetze(von, nach)
  geschaetzt.set(schluessel, neu)
  return neu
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
