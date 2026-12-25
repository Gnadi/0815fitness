// Name, Lack und Auto des Betriebs. Auf der Startseite kann man alles ausprobieren; es bleibt nur in diesem Browser.
import { useSyncExternalStore, type CSSProperties } from 'react'
import { alsWagen, MODELLE, type Wagen } from '../shared/auto'
import { LACK, tauglicherLack } from '../shared/farbe'
import { BETRIEB, KOLLEGEN } from '../demo/betrieb'

/** `wagen` ist erst gesetzt, wenn jemand ein eigenes Auto gewählt hat. In der Demo fährt es dann die erste Kollegin. */
export interface Auftritt { name: string; lack: string; wagen?: Wagen }
const SCHLUESSEL = 'taksi-muster'
export const VORGABE: Auftritt = { name: BETRIEB.name, lack: LACK }

function lies(): Auftritt {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Partial<Auftritt> | null
    return { name: typeof roh?.name === 'string' && roh.name.trim() ? roh.name.slice(0, 32) : VORGABE.name, lack: tauglicherLack(String(roh?.lack ?? LACK)), wagen: alsWagen(roh?.wagen) }
  } catch { return VORGABE }
}

let auftritt = lies()
const hoerer = new Set<() => void>()

export function setzeAuftritt(neu: Auftritt) {
  auftritt = { name: neu.name.trim() ? neu.name : VORGABE.name, lack: tauglicherLack(neu.lack), wagen: neu.wagen }
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(auftritt)) } catch { /* Ohne Speicher gilt es bis zum Neuladen. */ }
  for (const h of hoerer) h()
}

export const useAuftritt = () => useSyncExternalStore((h) => { hoerer.add(h); return () => hoerer.delete(h) }, () => auftritt)
export const lackStil = (lack: string) => ({ '--lack': lack }) as CSSProperties

const ERSTE = KOLLEGEN[0]
export const musterWagen = (a: Auftritt): Wagen => a.wagen ?? { modell: ERSTE.modell, farbe: ERSTE.farbe }
export function autoVon<F extends Wagen & { id: string; auto: string }>(a: Auftritt, fahrer: F): F {
  return a.wagen && fahrer.id === ERSTE.id ? { ...fahrer, ...a.wagen, auto: MODELLE[a.wagen.modell].name } : fahrer
}
