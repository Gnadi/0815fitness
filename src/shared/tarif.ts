// Fixpreis und Preisregeln. Alle Beträge in ganzen Cent.
//
// Zwei Dinge sind getrennt: Der *Betriebstarif* ist, was das Unternehmen verlangt. Die *Gebietsregel* ist, was
// die Tarifverordnung erlaubt. Der Preis kommt aus dem Betriebstarif und wird gegen die Gebietsregel geprüft.
import { istFeiertag, wandzeit } from './zeit'

/** Grundpreis samt erstem Kilometer, dann je angefangene 100 m, mit günstigerem Satz auf der Langstrecke. */
export interface Staffel {
  grund: number
  je100m: number
  /** Ab dieser Strecke (Meter) gilt `je100mWeit`. */
  weitAb: number
  je100mWeit: number
}

export interface TagNacht { tag: Staffel; nacht: Staffel }

export type Gebietsregel =
  | { art: 'mindest'; staffel: TagNacht }                      // Linz, Graz, Innsbruck: nur eine Untergrenze
  | { art: 'band'; prozent: number; vergleich: TagNacht }      // Wien: ±20 % um die Vergleichsfahrt
  | { art: 'frei' }                                            // kein Tarifgebiet

export interface Betriebstarif {
  version: string
  staffel: TagNacht
  /** Pauschalen zwischen zwei Orten, in beide Richtungen. */
  pauschalen: { orte: [string, string]; betrag: number }[]
  /** Zuschlag für Großraumwagen (mehr als vier Fahrgäste). */
  grossraum: number
}

export interface Strecke { startId: string; zielId: string; meter: number }

export interface Preis {
  betrag: number
  tarifVersion: string
  nachttarif: boolean
  /** Wie der Preis zustande kam – fürs Protokoll und für den Fahrer. */
  grundlage: 'staffel' | 'pauschale'
  /** Gesetzt, wenn die Gebietsregel den Betriebspreis verschoben hat. */
  angepasst?: 'mindestentgelt' | 'hoechstentgelt'
}

/** Nachttarif gilt von 21 bis 6 Uhr und den ganzen Sonntag und Feiertag. */
export function istNachttarif(zeitpunkt: number): boolean {
  const w = wandzeit(zeitpunkt)
  return w.stunde >= 21 || w.stunde < 6 || w.wochentag === 0 || istFeiertag(w)
}

export function nachStaffel(s: Staffel, meter: number): number {
  const hundert = (m: number) => Math.ceil(Math.max(0, m) / 100)
  const nah = Math.min(meter, s.weitAb) - 1000
  return s.grund + hundert(nah) * s.je100m + hundert(meter - s.weitAb) * s.je100mWeit
}

/** Erlaubter Bereich nach der Gebietsregel; `max` fehlt, wenn es keine Obergrenze gibt. */
export function erlaubt(regel: Gebietsregel, meter: number, nacht: boolean): { min: number; max?: number } {
  const zeit = nacht ? 'nacht' : 'tag'
  switch (regel.art) {
    case 'frei': return { min: 0 }
    case 'mindest': return { min: nachStaffel(regel.staffel[zeit], meter) }
    case 'band': {
      const mitte = nachStaffel(regel.vergleich[zeit], meter)
      return { min: Math.ceil((mitte * (100 - regel.prozent)) / 100), max: Math.floor((mitte * (100 + regel.prozent)) / 100) }
    }
  }
}

const aufZehner = (cent: number) => Math.ceil(cent / 10) * 10
const abZehner = (cent: number) => Math.floor(cent / 10) * 10

/** Fixpreis für eine Fahrt zum Abholzeitpunkt, immer innerhalb der Gebietsregel. */
export function fixpreis(tarif: Betriebstarif, regel: Gebietsregel, strecke: Strecke, abholung: number, grossraum = false): Preis {
  const nacht = istNachttarif(abholung)
  const pauschale = tarif.pauschalen.find(({ orte: [a, b] }) =>
    (a === strecke.startId && b === strecke.zielId) || (b === strecke.startId && a === strecke.zielId))
  const roh = (pauschale?.betrag ?? nachStaffel(tarif.staffel[nacht ? 'nacht' : 'tag'], strecke.meter)) + (grossraum ? tarif.grossraum : 0)
  const basis = { tarifVersion: tarif.version, nachttarif: nacht, grundlage: pauschale ? 'pauschale' as const : 'staffel' as const }
  const { min, max } = erlaubt(regel, strecke.meter, nacht)
  const betrag = aufZehner(roh)
  if (betrag < min) return { ...basis, betrag: aufZehner(min), angepasst: 'mindestentgelt' }
  if (max !== undefined && betrag > max) return { ...basis, betrag: abZehner(max), angepasst: 'hoechstentgelt' }
  return { ...basis, betrag }
}

export const euro = (cent: number) =>
  new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(cent / 100)
