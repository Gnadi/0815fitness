// Holt Strecken für frei gewählte Orte. In der Demo vom öffentlichen OSRM-Server, der höchstens eine Anfrage pro
// Sekunde erlaubt und nicht für den Betrieb gedacht ist. Ab Phase 3 rechnet eine Function (docs/PLAN.md, Abschnitt 3).
import { useEffect } from 'react'
import { istAktiv, istOffen } from '../shared/fahrt'
import { merkeLinie, merkeStrecke, ort, route, type Punkt } from './karte-daten'
import { fahrerVon, type Welt } from './welt'

const SERVER = 'https://router.project-osrm.org'
const ABSTAND = 1050
const warte = (ms: number) => new Promise((fertig) => setTimeout(fertig, ms))

/** Alle Anfragen der Reihe nach, mit Abstand zwischen den Starts. */
let schlange: Promise<unknown> = Promise.resolve()
let zuletzt = -Infinity
function frage<T>(pfad: string): Promise<T> {
  const antwort = schlange.then(async () => {
    await warte(Math.max(0, zuletzt + ABSTAND - performance.now()))
    zuletzt = performance.now()
    const r = await fetch(SERVER + pfad, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`Routendienst: ${r.status}`)
    return await r.json() as T
  })
  schlange = antwort.catch(() => undefined)
  return antwort
}

const punkte = (ids: string[]) => ids.map((id) => `${ort(id).lng.toFixed(5)},${ort(id).lat.toFixed(5)}`).join(';')

interface Matrix { distances: (number | null)[][]; durations: (number | null)[][] }

const laeuft = new Set<string>()
const gescheitert = new Set<string>()
const matrixSchluessel = (ids: string[]) => [...new Set(ids)].sort().join('|')
const fehltEtwas = (ids: string[]) => ids.some((a) => ids.some((b) => !route(a, b).genau))

/** Länge und Dauer zwischen allen genannten Orten. Bekannte Strecken kosten keine Anfrage. */
export async function holeStrecken(alle: string[]): Promise<boolean> {
  const ids = [...new Set(alle)]
  if (ids.length < 2 || !fehltEtwas(ids)) return true
  const schluessel = matrixSchluessel(ids)
  if (laeuft.has(schluessel)) return false
  laeuft.add(schluessel)
  gescheitert.delete(schluessel)
  try {
    const m = await frage<Matrix>(`/table/v1/driving/${punkte(ids)}?annotations=duration,distance`)
    ids.forEach((von, i) => ids.forEach((nach, j) => {
      const [meter, sekunden] = [m.distances[i][j], m.durations[i][j]]
      if (von !== nach && !route(von, nach).genau && meter !== null && sekunden !== null) merkeStrecke(von, nach, meter, sekunden)
    }))
    return !fehltEtwas(ids)
  } catch {
    gescheitert.add(schluessel)
    return false
  } finally {
    laeuft.delete(schluessel)
  }
}

const linien = new Set<string>()
/** Verlauf auf der Straße, damit das Auto nicht quer durch Häuser fährt. */
async function holeLinie(von: string, nach: string) {
  const schluessel = `${von}>${nach}`
  const r = route(von, nach)
  if (von === nach || !r.genau || r.linie.length > 2 || linien.has(schluessel)) return
  linien.add(schluessel)
  try {
    const a = await frage<{ routes: { geometry: { coordinates: Punkt[] } }[] }>(`/route/v1/driving/${punkte([von, nach])}?overview=full&geometries=geojson`)
    merkeLinie(von, nach, a.routes[0].geometry.coordinates)
  } catch {
    // Ohne Verlauf fährt das Auto auf der Luftlinie. Preis und Zeiten stimmen trotzdem.
  }
}

const halte = (w: Welt) => w.fahrer.map((f) => f.weg?.nach ?? f.ortId)

/** Orte, zwischen denen die Demo gerade Zeiten braucht: Autos, offene Fahrten und was der Fahrgast ansieht. */
export function useStrecken(w: Welt, auswahl: string[]): { fehler: boolean; nochmal: () => void } {
  const ids = auswahl.length ? [...new Set([...auswahl, ...halte(w), ...w.fahrten.filter(istOffen).flatMap((f) => [f.startId, f.zielId])])] : []
  const schluessel = matrixSchluessel(ids)
  useEffect(() => { if (schluessel) void holeStrecken(schluessel.split('|')) }, [schluessel])
  return { fehler: gescheitert.has(schluessel) && !laeuft.has(schluessel), nochmal: () => void holeStrecken(ids) }
}

/** Straßenverlauf für alles, was gleich gefahren wird. */
export function useLinien(w: Welt) {
  const wege = w.fahrten.filter(istAktiv).flatMap((f) => {
    const fahrer = fahrerVon(w, f.fahrerId)
    const hin = fahrer && f.status !== 'fahrt' && f.status !== 'da' ? [`${fahrer.weg?.von ?? fahrer.ortId}>${f.startId}`] : []
    return [...hin, `${f.startId}>${f.zielId}`]
  }).filter((x) => { const [von, nach] = x.split('>'); return route(von, nach).genau })
  const schluessel = wege.join('|')
  useEffect(() => { for (const x of schluessel ? schluessel.split('|') : []) { const [von, nach] = x.split('>'); void holeLinie(von, nach) } }, [schluessel])
}
