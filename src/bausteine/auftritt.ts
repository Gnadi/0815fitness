// Name und Lack des Betriebs. Auf der Startseite kann man beides ausprobieren; es bleibt nur in diesem Browser.
import { useSyncExternalStore, type CSSProperties } from 'react'
import { LACK, tauglicherLack } from '../shared/farbe'
import { BETRIEB } from '../demo/betrieb'

export interface Auftritt { name: string; lack: string }
const SCHLUESSEL = 'taksi-muster'
export const VORGABE: Auftritt = { name: BETRIEB.name, lack: LACK }

function lies(): Auftritt {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Partial<Auftritt> | null
    return { name: typeof roh?.name === 'string' && roh.name.trim() ? roh.name.slice(0, 32) : VORGABE.name, lack: tauglicherLack(String(roh?.lack ?? LACK)) }
  } catch { return VORGABE }
}

let auftritt = lies()
const hoerer = new Set<() => void>()

export function setzeAuftritt(neu: Auftritt) {
  auftritt = { name: neu.name.trim() ? neu.name : VORGABE.name, lack: tauglicherLack(neu.lack) }
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(auftritt)) } catch { /* Ohne Speicher gilt es bis zum Neuladen. */ }
  for (const h of hoerer) h()
}

export const useAuftritt = () => useSyncExternalStore((h) => { hoerer.add(h); return () => hoerer.delete(h) }, () => auftritt)
export const lackStil = (lack: string) => ({ '--lack': lack }) as CSSProperties
