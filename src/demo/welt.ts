import { nimmZurueck, stimme, werteAus, type StimmFehler, type Termin } from '../shared/abstimmung'
import { GRENZEN, pruefeInhalt, type Inhalt, type InhaltFehler, type Lineup } from '../shared/lineup'
import { abmelden, abschliessen, anmelden, einchecken, frei, VORSPRUNG, type AnmeldeFehler, type Antwort, type Nacht } from '../shared/nacht'
import { abend, anmeldeschluss, plusTage, samstagNach, STUNDE, TAG, tagVon, zeitpunkt } from '../shared/zeit'

// Die Welt des Showcase: ein Club mit erfundenen Mitgliedern und eigener Uhr, ohne Server. Jede Aktion geht durch
// `handle` und damit durch dieselben Regeln, die später am Server laufen.

export type Rolle = 'gast' | 'einlass' | 'club'
export type PostArt = 'freigegeben' | 'zehn' | 'halbzeit' | 'findet_statt' | 'datum_fix' | 'anmeldung_offen' | 'ticket' | 'warteliste' | 'nachgerueckt' | 'gefehlt' | 'danke'
export interface Post { id: number; art: PostArt; lineupId: string; am: number; gelesen: boolean }

export interface Welt {
  version: number
  jetzt: number
  zufall: number
  name: string
  rolle: Rolle
  entwurf: Inhalt
  termine: Termin[]
  lineups: Lineup[]
  naechte: Nacht[]
  post: Post[]
  /** Letzte Antwort am Einlass, damit das Ergebnis groß stehen bleibt. */
  antwort: { nachtId: string; antwort: Antwort } | null
  /** Warum die letzte Aktion nicht ging, als Schlüssel für die Texte. */
  fehler: StimmFehler | AnmeldeFehler | InhaltFehler | 'zu_viele_offene' | null
}

export type Aktion =
  | { art: 'entwurf'; inhalt: Inhalt }
  | { art: 'name'; name: string }
  | { art: 'rolle'; rolle: Rolle }
  | { art: 'einreichen' }
  | { art: 'freigeben'; id: string }
  | { art: 'ablehnen'; id: string }
  | { art: 'stimme'; id: string }
  | { art: 'zurueck'; id: string }
  | { art: 'veroeffentlichen'; id: string; kapazitaet: number; plusEins: boolean }
  | { art: 'anmelden'; id: string; begleitung: string }
  | { art: 'abmelden'; id: string }
  | { art: 'einchecken'; id: string; schluessel: string; allein?: boolean }
  | { art: 'antwort_weg' }
  | { art: 'abschliessen'; id: string }
  | { art: 'gelesen' }
  | { art: 'stunde' }
  | { art: 'tag' }
  | { art: 'abend'; id: string }

export const ICH = 'ich'
export const KAPAZITAET = 150

/** Kleiner Zufallsgenerator (mulberry32), damit sich ein Ablauf in Tests genau wiederholen lässt. */
function wuerfel(w: Welt): () => number {
  return () => {
    w.zufall = (w.zufall + 0x6d2b79f5) | 0
    let t = Math.imul(w.zufall ^ (w.zufall >>> 15), 1 | w.zufall)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const schluesselAus = (z: () => number) => () => Array.from({ length: 22 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(z() * 31)]).join('')

const VORNAMEN = ['Lena', 'Jakob', 'Mira', 'Elias', 'Sophie', 'Noah', 'Hanna', 'Luis', 'Amra', 'Felix', 'Emina', 'Paul', 'Valentina', 'Tobi', 'Zoe', 'Emir', 'Klara', 'Simon', 'Aylin', 'Matteo']
export const gastName = (i: number) => `${VORNAMEN[(i * 7) % VORNAMEN.length]} ${'ABDEFGHKLMPRSTW'[(i * 11) % 15]}.`

export const holeLineup = (w: Welt, id: string) => w.lineups.find((l) => l.id === id)
export const holeNacht = (w: Welt, lineupId: string) => w.naechte.find((n) => n.lineupId === lineupId)
export const meine = (w: Welt) => w.lineups.filter((l) => l.von === ICH)
export const meinName = (w: Welt) => w.name.trim() || 'Du'

const aendere = (w: Welt, id: string, x: Partial<Lineup>): Welt => ({ ...w, lineups: w.lineups.map((l) => (l.id === id ? { ...l, ...x } : l)) })
const mitNacht = (w: Welt, n: Nacht): Welt => ({ ...w, naechte: w.naechte.map((x) => (x.id === n.id ? n : x)) })
const schicke = (w: Welt, art: PostArt, lineupId: string): Welt => (
  w.post.some((p) => p.art === art && p.lineupId === lineupId) ? w
    : { ...w, post: [{ id: w.post.length + 1, art, lineupId, am: w.jetzt, gelesen: false }, ...w.post] })

/** Nachrichten an den Creator, sobald seine Nacht eine Marke erreicht. */
function meldeMarken(w: Welt): Welt {
  for (const l of meine(w)) {
    const ziel = w.termine.find((t) => t.id === l.terminId)?.ziel ?? 150
    if (l.stimmen.length >= 10) w = schicke(w, 'zehn', l.id)
    if (l.stimmen.length >= ziel / 2) w = schicke(w, 'halbzeit', l.id)
    if (l.status === 'erreicht') w = schicke(w, 'findet_statt', l.id)
  }
  return w
}

/** Lässt andere Mitglieder abstimmen, solange der Abend noch frei ist. */
function andereStimmen(w: Welt, anteil: number): Welt {
  const z = wuerfel(w)
  for (const id of w.lineups.map((l) => l.id)) {
    const l = holeLineup(w, id)!
    if (l.status !== 'offen') continue
    // Das eigene Line-up legt schnell zu, sonst müsste man im Showcase wochenlang vorspulen.
    const neu = Math.round((l.von === ICH ? 34 + z() * 14 : 2 + z() * 7) * anteil)
    for (let i = 0; i < neu; i++) {
      const e = stimme(w, id, `g${id}-${l.stimmen.length + i}-${Math.floor(z() * 1e6)}`, w.jetzt)
      if (!e.ok || holeLineup({ ...w, ...e.wert }, id)!.status !== 'offen') { if (e.ok) w = { ...w, ...e.wert }; break }
      w = { ...w, ...e.wert }
    }
  }
  return w
}

function gibFrei(w: Welt, id: string): Welt {
  const l = holeLineup(w, id)
  if (l?.status !== 'eingereicht') return w
  const termin = w.termine.filter((t) => !t.lineupId && t.endetAm > w.jetzt).sort((a, b) => a.datum.localeCompare(b.datum))[0]
  if (!termin) return w
  w = aendere(w, id, { status: 'offen', terminId: termin.id })
  return l.von === ICH ? schicke(w, 'freigegeben', id) : w
}

function veroeffentliche(w: Welt, id: string, kapazitaet: number, plusEins: boolean): Welt {
  const l = holeLineup(w, id)
  const t = w.termine.find((x) => x.lineupId === id)
  if (l?.status !== 'erreicht' || !t) return w
  const nacht: Nacht = {
    id: `n-${id}`, lineupId: id, datum: t.datum, einlass: t.einlass, ende: t.ende, kapazitaet, plusEins,
    status: 'veroeffentlicht', vorsprungBis: w.jetzt + VORSPRUNG, anmeldungen: [],
  }
  w = { ...aendere(w, id, { status: 'geplant' }), naechte: [...w.naechte, nacht] }
  if (l.von === ICH) return schicke(w, 'datum_fix', id)
  return l.stimmen.includes(ICH) ? schicke(w, 'anmeldung_offen', id) : w
}

/** Andere Mitglieder melden sich an, bis `ziel` Plätze vergeben sind, danach füllt sich die Warteliste ein wenig. */
function andereMeldenSichAn(w: Welt, n: Nacht, plaetzeFrei: number, warten: number): Welt {
  const z = wuerfel(w)
  const l = holeLineup(w, n.lineupId)!
  const jetzt = Math.min(w.jetzt, anmeldeschluss(n.datum) - 1000)
  const neu = schluesselAus(z)
  const uids = l.stimmen.filter((u) => u !== ICH && u !== l.von && !n.anmeldungen.some((a) => a.uid === u))
  for (let i = 0; i < 400 && (frei(n) > plaetzeFrei || warten > 0); i++) {
    const uid = uids[i] ?? `x${n.id}-${n.anmeldungen.length}`
    const voll = frei(n) <= plaetzeFrei
    // Der letzte Platz geht an jemanden ohne Begleitung, sonst bliebe er frei.
    const begleitung = !voll && n.plusEins && frei(n) - plaetzeFrei >= 2 && z() < 0.4 ? gastName(Math.floor(z() * 900)) : ''
    const e = anmelden({ ...n, vorsprungBis: 0 }, l, { uid, name: gastName(Math.floor(z() * 900)), begleitung }, jetzt, neu())
    if (!e.ok) break
    if (voll) warten--
    n = { ...e.wert, vorsprungBis: n.vorsprungBis }
    if (voll && plaetzeFrei > 0) break
  }
  return mitNacht(w, n)
}

/** Der Club hat immer mindestens drei freie Abende ausgeschrieben. */
function schreibeTermineAus(w: Welt): Welt {
  while (w.termine.filter((t) => !t.lineupId && t.endetAm > w.jetzt).length < 3) {
    const letzter = [...w.termine.map((t) => t.datum), plusTage(tagVon(w.jetzt), 14)].sort().at(-1)!
    w = { ...w, termine: [...w.termine, { ...neueTermine(samstagNach(letzter, 21), [0])[0], id: `t${w.termine.length + 1}` }] }
  }
  return w
}

/** Der Club schließt fremde Nächte am nächsten Tag selbst ab. Bei der eigenen macht man es im Showcase mit. */
function raeumeAuf(w: Welt): Welt {
  for (const n of w.naechte) {
    const l = holeLineup(w, n.lineupId)!
    if (n.status !== 'veroeffentlicht' || l.von === ICH || w.jetzt < abend(n.datum, n.einlass, n.ende).bis) continue
    const z = wuerfel(w)
    const drin = { ...n, anmeldungen: n.anmeldungen.map((a) => (a.uid !== ICH && a.status === 'angemeldet' && z() < 0.93 ? { ...a, status: 'eingecheckt' as const, eingechecktAm: abend(n.datum, n.einlass, n.ende).von + Math.floor(z() * 120) * 60_000 } : a)) }
    w = schliesseAb(w, drin)
  }
  return w
}

function schliesseAb(w: Welt, n: Nacht): Welt {
  const war = n.anmeldungen.find((x) => x.uid === ICH)?.status
  const e = abschliessen(n)
  w = aendere(mitNacht(w, e.nacht), n.lineupId, { status: 'gespielt' })
  if (e.weggeblieben.some((x) => x.uid === ICH)) return schicke(w, 'gefehlt', n.lineupId)
  return war === 'eingecheckt' ? schicke(w, 'danke', n.lineupId) : w
}

/** Ein Schritt der Uhr: Fristen auswerten, der Club arbeitet, andere stimmen ab und melden sich an. */
function vor(w: Welt, ms: number): Welt {
  const vorher = w.jetzt
  w = schreibeTermineAus({ ...w, jetzt: w.jetzt + ms, fehler: null })
  for (const l of w.lineups) if (l.status === 'eingereicht') w = gibFrei(w, l.id)
  w = andereStimmen(w, ms >= TAG ? 1 : 0.35)
  w = { ...w, ...werteAus(w, w.jetzt) }
  // Der Club veröffentlicht am Tag nach dem Ziel, wenn man es nicht selbst macht.
  for (const l of w.lineups) if (l.status === 'erreicht' && l.erreichtAm! <= vorher && ms >= TAG) w = veroeffentliche(w, l.id, KAPAZITAET, true)
  for (const n of w.naechte) {
    if (n.status !== 'veroeffentlicht' || w.jetzt >= anmeldeschluss(n.datum) || frei(n) <= 8) continue
    w = andereMeldenSichAn(w, n, Math.max(8, frei(n) - (ms >= TAG ? 45 : 14)), 0)
  }
  return raeumeAuf(meldeMarken(w))
}

/** Springt zum Einlass einer Nacht. Bis dahin ist der Abend voll, und die ersten Gäste sind schon drin. */
function zumAbend(w: Welt, lineupId: string): Welt {
  let n = holeNacht(w, lineupId)
  if (!n || n.status !== 'veroeffentlicht') return w
  const { von } = abend(n.datum, n.einlass, n.ende)
  if (w.jetzt >= von) return w
  w = andereMeldenSichAn(w, n, 0, 9)
  w = { ...w, jetzt: von + 50 * 60_000, fehler: null, antwort: null }
  n = holeNacht(w, lineupId)!
  const z = wuerfel(w)
  n = { ...n, anmeldungen: n.anmeldungen.map((a) => (a.uid !== ICH && a.status === 'angemeldet' && z() < 0.55
    ? { ...a, status: 'eingecheckt', eingechecktAm: Math.round(von + z() * 50 * 60_000) } : a)) }
  w = mitNacht(w, n)
  return raeumeAuf({ ...w, ...werteAus(w, w.jetzt) })
}

export function handle(alt: Welt, a: Aktion): Welt {
  let w: Welt = { ...alt, fehler: null }
  switch (a.art) {
    case 'entwurf': return { ...w, entwurf: a.inhalt }
    case 'name': return { ...w, name: a.name.slice(0, GRENZEN.name), entwurf: { ...w.entwurf, crew: [a.name.slice(0, GRENZEN.name), ...w.entwurf.crew.slice(1)] } }
    case 'rolle': return { ...w, rolle: a.rolle, antwort: null }
    case 'einreichen': {
      const f = pruefeInhalt(w.entwurf)
      if (f.length) return { ...w, fehler: f[0] }
      if (meine(w).filter((l) => l.status === 'offen' || l.status === 'eingereicht').length >= GRENZEN.offene) return { ...w, fehler: 'zu_viele_offene' }
      const id = `mein-${w.lineups.filter((l) => l.von === ICH).length + 1}`
      const neu: Lineup = { ...w.entwurf, id, von: ICH, status: 'eingereicht', terminId: null, stimmen: [], eingereichtAm: w.jetzt, erreichtAm: null }
      const leer: Inhalt = { titel: '', satz: '', genres: [], artists: [], crew: [w.entwurf.crew[0]], stil: w.entwurf.stil, farbe: w.entwurf.farbe }
      return { ...w, name: w.entwurf.crew[0], entwurf: leer, lineups: [neu, ...w.lineups] }
    }
    case 'freigeben': return gibFrei(w, a.id)
    case 'ablehnen': return holeLineup(w, a.id)?.status === 'eingereicht' ? aendere(w, a.id, { status: 'abgelehnt' }) : w
    case 'stimme':
    case 'zurueck': {
      const e = (a.art === 'stimme' ? stimme : nimmZurueck)(w, a.id, ICH, w.jetzt)
      return e.ok ? meldeMarken({ ...w, ...e.wert }) : { ...w, fehler: e.fehler }
    }
    case 'veroeffentlichen': return veroeffentliche(w, a.id, a.kapazitaet, a.plusEins)
    case 'anmelden': {
      const n = holeNacht(w, a.id), l = holeLineup(w, a.id)
      if (!n || !l) return { ...w, fehler: 'nicht_offen' }
      const neu = schluesselAus(wuerfel(w))()
      // Creatorinnen und Creators haben einen fixen Platz auf ihrer Nacht, auch wenn sie sonst voll wäre.
      const platz = l.von === ICH && frei(n) < 2 ? { ...n, kapazitaet: n.kapazitaet + 2, anmeldungen: n.anmeldungen.map((x) => ({ ...x })) } : n
      const vorn = l.von === ICH ? { ...platz, anmeldungen: platz.anmeldungen.filter((x) => x.status !== 'warteliste') } : platz
      const e = anmelden(vorn, l, { uid: ICH, name: meinName(w), begleitung: a.begleitung }, w.jetzt, neu)
      if (!e.ok) return { ...w, fehler: e.fehler }
      const wartende = l.von === ICH ? n.anmeldungen.filter((x) => x.status === 'warteliste') : []
      w = mitNacht(w, { ...e.wert, anmeldungen: [...e.wert.anmeldungen, ...wartende] })
      const drauf = holeNacht(w, a.id)!.anmeldungen.find((x) => x.uid === ICH)!.status === 'angemeldet'
      return schicke({ ...w, post: w.post.filter((p) => p.lineupId !== a.id || (p.art !== 'ticket' && p.art !== 'warteliste')) }, drauf ? 'ticket' : 'warteliste', a.id)
    }
    case 'abmelden': {
      const n = holeNacht(w, a.id)
      return n ? mitNacht(w, abmelden(n, ICH, w.jetzt, schluesselAus(wuerfel(w)))) : w
    }
    case 'einchecken': {
      const n = holeNacht(w, a.id)
      if (!n) return w
      const e = einchecken(n, w.naechte, a.schluessel, w.jetzt, a.allein)
      return { ...mitNacht(w, e.nacht), antwort: { nachtId: n.id, antwort: e.antwort } }
    }
    case 'antwort_weg': return { ...w, antwort: null }
    case 'abschliessen': {
      const n = holeNacht(w, a.id)
      if (!n || w.jetzt < abend(n.datum, n.einlass, n.ende).von) return w
      const { bis } = abend(n.datum, n.einlass, n.ende)
      return raeumeAuf(schliesseAb({ ...w, jetzt: Math.max(w.jetzt, bis + 9 * STUNDE), antwort: null }, n))
    }
    case 'gelesen': return { ...w, post: w.post.map((p) => ({ ...p, gelesen: true })) }
    case 'stunde': return vor(w, STUNDE)
    case 'tag': return vor(w, TAG)
    case 'abend': return zumAbend(w, a.id)
  }
}

/** Freie Samstage ab heute, damit der Showcase nie veraltet. */
export function neueTermine(heute: string, tage: number[]): Termin[] {
  return tage.map((datum, i) => {
    const d = plusTage(heute, datum)
    return { id: `t${i + 1}`, datum: d, einlass: '21:00', ende: '03:00', endetAm: zeitpunkt(plusTage(d, -10), '20:00'), ziel: 150, mindestens: 60, lineupId: null }
  })
}

