// Verbindet die Demo-Welt mit React. Beide Ansichten lesen denselben Zustand.
import { useSyncExternalStore } from 'react'
import { neueWelt, rollt, schritt, type Rolle, type Welt } from './welt'

/** /demo?als=fahrer oder ?als=fahrgast. Wer über einen QR-Code mit Abholort kommt, ist Fahrgast. */
export function rolleAusAdresse(): Rolle | undefined {
  const suche = new URLSearchParams(window.location.search)
  const als = suche.get('als')
  return als === 'fahrer' ? 'fahrer' : als === 'fahrgast' || suche.has('ab') ? 'gast' : undefined
}

/** Wer den Fahrer spielt, sitzt im Taxi. Mit ?szene=aus sieht man nur das Handy. */
export const mitSzene = () => new URLSearchParams(window.location.search).get('szene') !== 'aus'

/** Mit ?grafik=aus bleibt es bei Standbildern, mit ?grafik=an kommt die 3D-Szene auch ohne Grafikchip. */
export const grafikwunsch = new URLSearchParams(window.location.search).get('grafik')

/** Beim Neuladen bleibt man in derselben Rolle und Ansicht. */
export const merkeAdresse = (rolle: Rolle, szene: boolean) =>
  window.history.replaceState(null, '', `?als=${rolle === 'gast' ? 'fahrgast' : 'fahrer'}${szene ? '' : '&szene=aus'}${grafikwunsch ? `&grafik=${encodeURIComponent(grafikwunsch)}` : ''}`)

let welt: Welt = neueWelt(Date.now(), rolleAusAdresse())
const hoerer = new Set<() => void>()
let uhr: ReturnType<typeof setInterval> | undefined
let zuletzt = 0

const melde = () => { for (const h of hoerer) h() }

function tick() {
  // Schläft der Browser-Tab, holt die Demo höchstens eine Sekunde nach.
  const echt = Math.min(1000, performance.now() - zuletzt)
  // Steht alles, reicht ein ruhiger Takt für Uhr und Fristen.
  if (echt < 500 && !welt.fahrer.some(rollt)) return
  zuletzt = performance.now()
  welt = schritt(welt, echt)
  melde()
}

function abonniere(h: () => void) {
  hoerer.add(h)
  if (!uhr) {
    zuletzt = performance.now()
    uhr = setInterval(tick, 100)
  }
  return () => {
    hoerer.delete(h)
    if (!hoerer.size) {
      clearInterval(uhr)
      uhr = undefined
    }
  }
}

export const useWelt = () => useSyncExternalStore(abonniere, () => welt)

/** Ändert die Welt. Gibt false zurück, wenn die Aktion nicht erlaubt war. */
export function tue(aenderung: (w: Welt) => Welt | null): boolean {
  const neu = aenderung(welt)
  if (!neu) return false
  welt = neu
  melde()
  return true
}

export const vonVorn = () => tue((w) => neueWelt(Date.now(), w.rolle))
