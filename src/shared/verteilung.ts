// Fahrersuche innerhalb eines Unternehmens. Niemand wird automatisch zugeteilt: Alle freien Fahrer sehen die
// Anfrage gleichzeitig, wer zuerst annimmt, fährt.
import { MINUTE } from './zeit'

/** `besetzt`: Jemand ist am Standplatz oder auf der Straße eingestiegen, taksi kennt Ziel und Dauer nicht. */
export type Dienst = 'frei' | 'besetzt' | 'pause' | 'feierabend'

/** Wartezeiten vor der Annahme nur in Fünferschritten: Genaue Zeiten würden den Standort des Fahrers verraten. */
export function grobeWartezeit(ms: number): { von: number; bis: number } {
  const bis = Math.max(5, Math.ceil(ms / MINUTE / 5) * 5)
  return { von: Math.max(0, bis - 5), bis }
}

export const wartezeitText = ({ von, bis }: { von: number; bis: number }) => (von ? `${von}–${bis}\u00a0min` : `unter ${bis}\u00a0min`)

/** Auf den nächsten Fünfer aufgerundeter Zeitpunkt, z. B. für „wieder frei ca. 14:50“. */
export const aufFuenf = (zeitpunkt: number) => Math.ceil(zeitpunkt / (5 * MINUTE)) * 5 * MINUTE

/**
 * Wann der Betrieb wieder jemanden frei hat, auf die Viertelstunde aufgerundet. Bewusst eine Zeit für den ganzen
 * Betrieb: Hinge sie vom Abholort ab, ließe sich mit ein paar Abfragen das Ziel eines fremden Fahrgasts bestimmen.
 */
export const aufViertel = (zeitpunkt: number) => Math.ceil(zeitpunkt / (15 * MINUTE)) * 15 * MINUTE

export const PUFFER = 15 * MINUTE

/** Geht sich eine Sofortfahrt vor der nächsten Vorbestellung aus? Alle Dauern in Millisekunden. */
export function gehtSichAus(jetzt: number, dauer: { anfahrt: number; fahrt: number; wegZurVorbestellung: number }, vorbestellung: number): boolean {
  return jetzt + dauer.anfahrt + dauer.fahrt + dauer.wegZurVorbestellung + PUFFER <= vorbestellung
}

/** Luft zwischen Ankunft und Termin, wenn jemand sagt, wann er dort sein muss. */
export const RESERVE = 10 * MINUTE

/**
 * Späteste Abholzeit, damit man zu `dortUm` am Ziel ist: Fahrzeit und Reserve zurückgerechnet und auf den Fünfer
 * abgerundet. Lieber fünf Minuten zu früh als eine zu spät.
 */
export const abholungFuer = (dortUm: number, fahrzeit: number) =>
  Math.floor((dortUm - fahrzeit - RESERVE) / (5 * MINUTE)) * 5 * MINUTE
