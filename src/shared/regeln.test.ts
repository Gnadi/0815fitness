import { describe, expect, it } from 'vitest'
import { nimmZurueck, stimme, werteAus, type Stand, type Termin } from './abstimmung'
import { pruefeInhalt, type Inhalt, type Lineup } from './lineup'
import { abmelden, abschliessen, anmelden, belegt, einchecken, timetable, type Nacht } from './nacht'
import { STIL_IDS } from './stile'
import { abend, anmeldeschluss, plusTage, samstagNach, STUNDE, tagVon, uhrVon, zeitpunkt } from './zeit'

const JETZT = zeitpunkt('2027-02-01', '18:00')
const namen = (n: number, h = 0) => Array.from({ length: n }, (_, i) => ({ name: `Artist ${i + 1}`, headliner: i < h }))
const inhalt = (x: Partial<Inhalt> = {}): Inhalt => ({ titel: 'Nachtschicht', satz: '', genres: ['Techno'], artists: namen(5, 1), crew: ['Lena'], stil: STIL_IDS[0], farbe: 0, ...x })
const lineup = (id: string, stimmen: number, x: Partial<Lineup> = {}): Lineup => ({
  ...inhalt(), id, von: `c-${id}`, status: 'offen', terminId: 't1', stimmen: Array.from({ length: stimmen }, (_, i) => `${id}-${i}`), eingereichtAm: 1, erreichtAm: null, ...x,
})
const termin = (id: string, datum: string, x: Partial<Termin> = {}): Termin => ({
  id, datum, einlass: '21:00', ende: '03:00', endetAm: zeitpunkt(plusTage(datum, -14), '20:00'), ziel: 150, mindestens: 60, lineupId: null, ...x,
})
const stand = (...lineups: Lineup[]): Stand => ({ termine: [termin('t1', '2027-03-13'), termin('t2', '2027-04-10')], lineups })
const holen = (s: Stand, id: string) => s.lineups.find((l) => l.id === id)!
const ok = <T,>(e: { ok: true; wert: T } | { ok: false; fehler: string }): T => { if (!e.ok) throw new Error(e.fehler); return e.wert }

describe('Line-up', () => {
  it('nimmt 4 bis 8 Artists und höchstens 2 Headliner', () => {
    expect(pruefeInhalt(inhalt({ artists: namen(4) }))).toEqual([])
    expect(pruefeInhalt(inhalt({ artists: namen(8, 2) }))).toEqual([])
    expect(pruefeInhalt(inhalt({ artists: namen(3) }))).toContain('zu_wenig_artists')
    expect(pruefeInhalt(inhalt({ artists: namen(9) }))).toContain('zu_viele_artists')
    expect(pruefeInhalt(inhalt({ artists: namen(6, 3) }))).toContain('zu_viele_headliner')
  })
  it('erkennt doppelte Namen in anderer Schreibweise und eine zu große Crew', () => {
    expect(pruefeInhalt(inhalt({ artists: [...namen(4), { name: ' artist 1', headliner: false }] }))).toContain('doppelt')
    expect(pruefeInhalt(inhalt({ crew: ['A', 'B', 'C', 'D', 'E'] }))).toContain('crew')
  })
})

describe('Abstimmung', () => {
  it('zählt eine zweite Stimme derselben Person nicht', () => {
    const s = ok(stimme(stand(lineup('a', 10)), 'a', 'ich', JETZT))
    expect(stimme(s, 'a', 'ich', JETZT)).toEqual({ ok: false, fehler: 'schon_abgestimmt' })
    expect(holen(s, 'a').stimmen).toHaveLength(11)
  })
  it('vergibt den Abend beim Ziel genau einmal', () => {
    const s1 = ok(stimme(stand(lineup('a', 149), lineup('b', 149)), 'a', 'x', JETZT))
    const s2 = ok(stimme(s1, 'a', 'y', JETZT + 1))
    expect(s2.termine[0].lineupId).toBe('a')
    expect(holen(s2, 'a')).toMatchObject({ status: 'erreicht', erreichtAm: JETZT })
    // b war beim selben Termin knapp dahinter und kämpft jetzt mit allen Stimmen um den nächsten.
    expect(holen(s2, 'b')).toMatchObject({ status: 'offen', terminId: 't2' })
    const s3 = ok(stimme(s2, 'b', 'z', JETZT + 2))
    expect(s3.termine.map((t) => t.lineupId)).toEqual(['a', 'b'])
  })
  it('lässt eine Stimme zurücknehmen, ohne einen vergebenen Abend zu kippen', () => {
    const s = ok(stimme(stand(lineup('a', 149)), 'a', 'x', JETZT))
    const z = ok(nimmZurueck(s, 'a', 'x', JETZT))
    expect(holen(z, 'a').stimmen).toHaveLength(149)
    expect(holen(z, 'a').status).toBe('erreicht')
  })
  it('gibt den Abend am Ende dem beliebtesten Line-up mit genug Stimmen', () => {
    const ende = stand().termine[0].endetAm
    const s = werteAus(stand(lineup('a', 80), lineup('b', 95), lineup('c', 20)), ende)
    expect(s.termine[0].lineupId).toBe('b')
    expect(holen(s, 'a').terminId).toBe('t2')
    const leer = werteAus(stand(lineup('a', 59)), ende)
    expect(leer.termine[0].lineupId).toBeNull()
    expect(holen(leer, 'a').status).toBe('abgelaufen')
    expect(stimme(leer, 'a', 'x', ende)).toEqual({ ok: false, fehler: 'zu' })
  })
})

describe('Zeit in Wien', () => {
  it('hält den Anmeldeschluss auf die Sekunde, auch bei Zeitumstellung', () => {
    // 28.03.2027 und 31.10.2027 sind die Tage der Umstellung.
    for (const datum of ['2027-03-13', '2027-03-28', '2027-03-29', '2027-10-31', '2027-11-01']) {
      const zu = anmeldeschluss(datum)
      expect([tagVon(zu - 1000), uhrVon(zu - 1000)]).toEqual([plusTage(datum, -1), '23:59'])
      expect([tagVon(zu), uhrVon(zu)]).toEqual([datum, '00:00'])
    }
  })
  it('rechnet Abende über Mitternacht und über die Umstellung', () => {
    const normal = abend('2027-03-13', '21:00', '03:00')
    expect((normal.bis - normal.von) / STUNDE).toBe(6)
    const kurz = abend('2027-03-27', '21:00', '05:00')
    expect((kurz.bis - kurz.von) / STUNDE).toBe(7)
  })
  it('findet den nächsten Samstag', () => {
    expect(samstagNach('2027-02-01', 3)).toBe('2027-02-06')
    expect(samstagNach('2027-02-06', 0)).toBe('2027-02-06')
  })
})

const nacht = (x: Partial<Nacht> = {}): Nacht => ({
  id: 'n', lineupId: 'a', datum: '2027-03-13', einlass: '21:00', ende: '03:00', kapazitaet: 3, plusEins: true, status: 'veroeffentlicht', vorsprungBis: 0, anmeldungen: [], ...x,
})
const geplant = lineup('a', 150, { status: 'geplant' })
const rein = (n: Nacht, uid: string, begleitung = '', t = JETZT) => ok(anmelden(n, geplant, { uid, name: uid, begleitung }, t, `k-${uid}`))

describe('Anmeldung', () => {
  it('geht erst, wenn die Nacht veröffentlicht ist', () => {
    const wer = { uid: 'x', name: 'X' }
    expect(anmelden(nacht({ status: 'entwurf' }), geplant, wer, JETZT, 'k')).toEqual({ ok: false, fehler: 'nicht_offen' })
    expect(anmelden(nacht(), { ...geplant, status: 'offen' }, wer, JETZT, 'k')).toEqual({ ok: false, fehler: 'nicht_offen' })
  })
  it('klappt am Vortag um 23:59:59 und um 00:00:00 nicht mehr', () => {
    const zu = anmeldeschluss('2027-03-13')
    expect(anmelden(nacht(), geplant, { uid: 'x', name: 'X' }, zu - 1000, 'k').ok).toBe(true)
    expect(anmelden(nacht(), geplant, { uid: 'x', name: 'X' }, zu, 'k')).toEqual({ ok: false, fehler: 'zu_spaet' })
  })
  it('gibt Leuten mit Stimme 48 Stunden Vorsprung', () => {
    const n = nacht({ vorsprungBis: JETZT + 1000 })
    expect(anmelden(n, geplant, { uid: 'fremd', name: 'F' }, JETZT, 'k')).toEqual({ ok: false, fehler: 'nur_mit_stimme' })
    expect(anmelden(n, geplant, { uid: 'a-3', name: 'A' }, JETZT, 'k').ok).toBe(true)
    expect(anmelden(n, geplant, { uid: 'fremd', name: 'F' }, JETZT + 1000, 'k').ok).toBe(true)
  })
  it('teilt den letzten Platz nicht auf und lässt richtig nachrücken', () => {
    let n = rein(rein(nacht(), 'a', 'Freund'), 'b', 'Freundin', JETZT + 1)
    expect(n.anmeldungen[1]).toMatchObject({ status: 'warteliste', schluessel: '' })
    expect(belegt(n)).toBe(2)
    n = rein(n, 'c', '', JETZT + 2)
    expect(n.anmeldungen[2].status).toBe('warteliste')
    n = abmelden(n, 'a', JETZT + 3, () => 'neu')
    expect(n.anmeldungen.map((a) => a.status)).toEqual(['abgemeldet', 'angemeldet', 'angemeldet'])
    expect(belegt(n)).toBe(3)
  })
  it('lässt nach dem Anmeldeschluss niemanden nachrücken', () => {
    const n = rein(rein(nacht({ kapazitaet: 1 }), 'a'), 'b')
    expect(abmelden(n, 'a', anmeldeschluss(n.datum), () => 'neu').anmeldungen[1].status).toBe('warteliste')
  })
  it('vergibt bei 151 Anmeldungen genau 150 Plätze', () => {
    let n = nacht({ kapazitaet: 150 })
    for (let i = 0; i < 151; i++) n = rein(n, `g${i}`)
    expect(belegt(n)).toBe(150)
    expect(n.anmeldungen.filter((a) => a.status === 'warteliste')).toHaveLength(1)
  })
})

describe('Einlass', () => {
  it('lässt jedes Ticket einmal und nur am richtigen Abend hinein', () => {
    const heute = rein(nacht(), 'a', 'Freund')
    const andere = rein(nacht({ id: 'm' }), 'b')
    const eins = einchecken(heute, [heute, andere], 'k-a', JETZT)
    expect(eins.antwort.art).toBe('willkommen')
    expect(einchecken(eins.nacht, [andere], 'k-a', JETZT).antwort.art).toBe('schon_drin')
    expect(einchecken(heute, [heute, andere], 'k-b', JETZT).antwort.art).toBe('falscher_abend')
    expect(einchecken(heute, [heute, andere], 'quatsch', JETZT).antwort.art).toBe('nicht_angemeldet')
    expect(einchecken(heute, [heute, andere], '', JETZT).antwort.art).toBe('nicht_angemeldet')
  })
  it('meldet beim Abschließen nur Weggebliebene mit Ticket, und das einmal', () => {
    let n = nacht({ kapazitaet: 3 })
    for (const u of ['da', 'weg', 'ab', 'wartet']) n = rein(n, u)
    n = einchecken(abmelden({ ...n, anmeldungen: n.anmeldungen }, 'ab', anmeldeschluss(n.datum), () => 'x'), [], 'k-da', JETZT).nacht
    const eins = abschliessen(n)
    expect(eins.weggeblieben.map((a) => a.uid)).toEqual(['weg'])
    expect(abschliessen(eins.nacht).weggeblieben).toEqual([])
  })
})

describe('Timetable', () => {
  it('füllt den ganzen Abend lückenlos, Headliner zuletzt', () => {
    const t = timetable(namen(6, 2), '2027-03-13', '21:00', '03:00')
    expect(uhrVon(t[0].von)).toBe('21:00')
    expect(uhrVon(t.at(-1)!.bis)).toBe('03:00')
    expect(t.at(-1)!.artist.name).toBe('Artist 1')
    t.slice(1).forEach((b, i) => expect(b.von).toBe(t[i].bis))
  })
})
