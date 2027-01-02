import { useSyncExternalStore } from 'react'
import { vergissMasse, type Schrift } from './satz'

// Kap- und Zeilenhöhen stammen aus den Schriftdateien, siehe docs/QUELLEN.md.
const gothic = { familie: 'Special Gothic', kap: 0.71 }
export const FETT: Schrift = { ...gothic, gewicht: 700, weite: 100, dehnbar: [75, 125], zeile: 0.8, form: 'gross', lauf: -0.012 }
export const BREIT: Schrift = { ...gothic, gewicht: 700, weite: 125, dehnbar: [92, 125], zeile: 0.86, form: 'gross', lauf: -0.02 }
export const RUHIG: Schrift = { ...gothic, gewicht: 600, weite: 100, zeile: 0.94, form: 'klein', lauf: -0.045 }
export const KLEIN: Schrift = { ...gothic, gewicht: 600, weite: 100, zeile: 1.2 }
export const BLOCK: Schrift = { familie: 'Boldonse', gewicht: 400, weite: 100, kap: 1.19, zeile: 1.36, form: 'gross', lauf: -0.01 }
export const EXTREM: Schrift = { familie: 'Anybody', gewicht: 850, weite: 150, dehnbar: [70, 150], kap: 0.675, zeile: 0.82, form: 'gross', lauf: -0.02 }
export const SERIFE: Schrift = { familie: 'Instrument Serif', gewicht: 400, weite: 100, kap: 0.72, zeile: 0.88, lauf: -0.025 }

const alle = [['700', 'Special Gothic'], ['400', 'Boldonse'], ['900', 'Anybody'], ['400', 'Instrument Serif']]
let stand = 0
let laeuft = false
/** Lädt alle Schriften der Plakate. */
export const ladeSchriften = () => Promise.allSettled(alle.map(([g, f]) => document.fonts.load(`${g} 40px "${f}"`, 'AÄš')))
const hoerer = new Set<() => void>()

/** Zählt hoch, sobald die Schriften da sind. Davor gemessene Breiten wären falsch. 0 heißt: noch nicht geladen. */
export function useSchriften(): number {
  return useSyncExternalStore((h) => {
    hoerer.add(h)
    if (!laeuft) {
      laeuft = true
      ladeSchriften().then(() => {
        vergissMasse()
        stand++
        hoerer.forEach((x) => x())
      })
    }
    return () => hoerer.delete(h)
  }, () => stand, () => 1)
}
