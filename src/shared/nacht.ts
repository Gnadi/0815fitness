import { gut, nein, type Ergebnis } from './abstimmung'
import type { Artist, Lineup } from './lineup'
import { abend, anmeldeschluss, STUNDE } from './zeit'

export type AnmeldeStatus = 'angemeldet' | 'warteliste' | 'abgemeldet' | 'eingecheckt'

export interface Anmeldung {
  uid: string
  name: string
  /** Name der Begleitperson, leer ohne +1. */
  begleitung: string
  status: AnmeldeStatus
  am: number
  /** Zufälliger Schlüssel im QR-Code. Leer, solange es kein Ticket gibt. */
  schluessel: string
  creator: boolean
  eingechecktAm: number | null
}

export interface Nacht {
  id: string
  lineupId: string
  datum: string
  einlass: string
  ende: string
  kapazitaet: number
  plusEins: boolean
  status: 'entwurf' | 'veroeffentlicht' | 'abgeschlossen' | 'abgesagt'
  /** Bis dahin können sich nur Leute anmelden, die abgestimmt haben. */
  vorsprungBis: number
  anmeldungen: Anmeldung[]
}

export const VORSPRUNG = 48 * STUNDE

export type AnmeldeFehler = 'nicht_offen' | 'zu_spaet' | 'nur_mit_stimme' | 'schon_angemeldet' | 'kein_plus_eins'

const plaetze = (a: Anmeldung) => (a.begleitung ? 2 : 1)
const hatPlatz = (a: Anmeldung) => a.status === 'angemeldet' || a.status === 'eingecheckt'
export const belegt = (n: Nacht) => n.anmeldungen.filter(hatPlatz).reduce((s, a) => s + plaetze(a), 0)
export const frei = (n: Nacht) => Math.max(0, n.kapazitaet - belegt(n))
export const anmeldungVon = (n: Nacht, uid: string) => n.anmeldungen.find((a) => a.uid === uid && a.status !== 'abgemeldet')

export function darfAnmelden(n: Nacht, l: Lineup, uid: string, jetzt: number): AnmeldeFehler | null {
  if (n.status !== 'veroeffentlicht' || l.status !== 'geplant') return 'nicht_offen'
  if (jetzt >= anmeldeschluss(n.datum)) return 'zu_spaet'
  if (jetzt < n.vorsprungBis && !l.stimmen.includes(uid) && l.von !== uid) return 'nur_mit_stimme'
  return anmeldungVon(n, uid) ? 'schon_angemeldet' : null
}

/** `schluessel` kommt von außen, damit diese Datei ohne Zufall auskommt. Zwei Plätze werden nie geteilt: beide oder Warteliste. */
export function anmelden(n: Nacht, l: Lineup, wer: { uid: string; name: string; begleitung?: string }, jetzt: number, schluessel: string): Ergebnis<Nacht, AnmeldeFehler> {
  const f = darfAnmelden(n, l, wer.uid, jetzt)
  if (f) return nein(f)
  const begleitung = wer.begleitung?.trim() ?? ''
  if (begleitung && !n.plusEins) return nein('kein_plus_eins')
  const wartende = n.anmeldungen.some((a) => a.status === 'warteliste')
  const passt = frei(n) >= (begleitung ? 2 : 1) && !wartende
  const neu: Anmeldung = {
    uid: wer.uid, name: wer.name, begleitung, status: passt ? 'angemeldet' : 'warteliste', am: jetzt,
    schluessel: passt ? schluessel : '', creator: l.von === wer.uid, eingechecktAm: null,
  }
  return gut({ ...n, anmeldungen: [...n.anmeldungen.filter((a) => a.uid !== wer.uid), neu] })
}

/** Lässt die Warteliste nachrücken: jeweils die erste Anmeldung, deren Plätze sich ausgehen. Nach dem Anmeldeschluss nicht mehr. */
export function nachruecken(n: Nacht, jetzt: number, schluessel: () => string): Nacht {
  if (jetzt >= anmeldeschluss(n.datum)) return n
  const naechste = n.anmeldungen.filter((a) => a.status === 'warteliste').sort((a, b) => a.am - b.am).find((a) => plaetze(a) <= frei(n))
  if (!naechste) return n
  const anmeldungen = n.anmeldungen.map((a) => (a === naechste ? { ...a, status: 'angemeldet' as const, schluessel: schluessel() } : a))
  return nachruecken({ ...n, anmeldungen }, jetzt, schluessel)
}

export function abmelden(n: Nacht, uid: string, jetzt: number, schluessel: () => string): Nacht {
  const a = anmeldungVon(n, uid)
  if (!a || a.status === 'eingecheckt' || n.status !== 'veroeffentlicht') return n
  const anmeldungen = n.anmeldungen.map((x) => (x === a ? { ...x, status: 'abgemeldet' as const, schluessel: '', begleitung: '' } : x))
  return nachruecken({ ...n, anmeldungen }, jetzt, schluessel)
}

export type Antwort = { art: 'willkommen' | 'schon_drin'; anmeldung: Anmeldung } | { art: 'falscher_abend' | 'nicht_angemeldet' }

/** Prüft einen gescannten Schlüssel für `nacht`. `alle` sind die anderen Nächte, um „Falscher Abend“ zu erkennen. */
export function einchecken(nacht: Nacht, alle: Nacht[], schluessel: string, jetzt: number, allein = false): { nacht: Nacht; antwort: Antwort } {
  const a = schluessel ? nacht.anmeldungen.find((x) => x.schluessel === schluessel) : undefined
  if (!a || nacht.status !== 'veroeffentlicht') {
    const woanders = !!schluessel && alle.some((n) => n.id !== nacht.id && n.anmeldungen.some((x) => x.schluessel === schluessel))
    return { nacht, antwort: { art: woanders ? 'falscher_abend' : 'nicht_angemeldet' } }
  }
  if (a.status === 'eingecheckt') return { nacht, antwort: { art: 'schon_drin', anmeldung: a } }
  const drin: Anmeldung = { ...a, status: 'eingecheckt', eingechecktAm: jetzt, begleitung: allein ? '' : a.begleitung }
  return { nacht: { ...nacht, anmeldungen: nacht.anmeldungen.map((x) => (x === a ? drin : x)) }, antwort: { art: 'willkommen', anmeldung: drin } }
}

/** Schließt den Abend ab. Nur beim ersten Mal kommen die Leute zurück, die mit Ticket gefehlt haben. */
export function abschliessen(n: Nacht): { nacht: Nacht; weggeblieben: Anmeldung[] } {
  if (n.status !== 'veroeffentlicht') return { nacht: n, weggeblieben: [] }
  return { nacht: { ...n, status: 'abgeschlossen' }, weggeblieben: n.anmeldungen.filter((a) => a.status === 'angemeldet') }
}

export interface Block { artist: Artist; von: number; bis: number }

/** Vorschlag für die Timetable: hintere Namen zuerst, Headliner spät und eineinhalbmal so lang, gerundet auf fünf Minuten. */
export function timetable(artists: Artist[], datum: string, einlass: string, ende: string): Block[] {
  const { von, bis } = abend(datum, einlass, ende)
  const folge = [...artists.filter((a) => !a.headliner).reverse(), ...artists.filter((a) => a.headliner).reverse()]
  const gewicht = folge.map((a) => (a.headliner ? 1.5 : 1))
  const summe = gewicht.reduce((s, g) => s + g, 0)
  const runde = (ms: number) => Math.round(ms / 300_000) * 300_000
  let bisher = 0
  return folge.map((artist, i) => {
    const start = von + runde(((bis - von) * bisher) / summe)
    bisher += gewicht[i]
    return { artist, von: start, bis: von + runde(((bis - von) * bisher) / summe) }
  })
}
