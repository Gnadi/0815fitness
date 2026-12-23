// Fahrersuche innerhalb eines Unternehmens. Niemand wird automatisch zugeteilt: Alle freien Fahrer sehen die
// Anfrage gleichzeitig, wer zuerst annimmt, fährt.
import { MINUTE } from './zeit'

export type Dienst = 'frei' | 'pause' | 'feierabend'

/** Wartezeiten vor der Annahme nur in Fünferschritten: Genaue Zeiten würden den Standort des Fahrers verraten. */
export function grobeWartezeit(ms: number): { von: number; bis: number } {
  const bis = Math.max(5, Math.ceil(ms / MINUTE / 5) * 5)
  return { von: Math.max(0, bis - 5), bis }
}

export const wartezeitText = ({ von, bis }: { von: number; bis: number }) => (von ? `${von}–${bis}\u00a0min` : `unter ${bis}\u00a0min`)

/** Auf den nächsten Fünfer aufgerundeter Zeitpunkt, z. B. für „wieder frei ca. 14:50“. */
export const aufFuenf = (zeitpunkt: number) => Math.ceil(zeitpunkt / (5 * MINUTE)) * 5 * MINUTE

export const PUFFER = 15 * MINUTE

/** Geht sich eine Sofortfahrt vor der nächsten Vorbestellung aus? Alle Dauern in Millisekunden. */
export function gehtSichAus(jetzt: number, dauer: { anfahrt: number; fahrt: number; wegZurVorbestellung: number }, vorbestellung: number): boolean {
  return jetzt + dauer.anfahrt + dauer.fahrt + dauer.wegZurVorbestellung + PUFFER <= vorbestellung
}
