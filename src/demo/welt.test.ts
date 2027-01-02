import { describe, expect, it } from 'vitest'
import { pruefeInhalt, type Inhalt } from '../shared/lineup'
import { anmeldungVon, belegt, frei } from '../shared/nacht'
import { naechsterSchritt } from './anleitung'
import { BEISPIELE, LEER, vorschlaege } from './beispiele'
import { neueWelt } from './daten'
import { handle, holeLineup, holeNacht, ICH, meine, type Welt } from './welt'

const START = Date.parse('2027-01-02T10:00:00Z')
const MEINS: Inhalt = { ...BEISPIELE[0], titel: 'Meine Nacht', crew: ['Johanna', 'Max'] }
const mitEntwurf = () => handle(neueWelt(START), { art: 'entwurf', inhalt: MEINS })

/** Folgt der Anleitung, bis der Schritt `bis` dran ist. */
function folge(w: Welt, bis: string): Welt {
  for (let i = 0; i < 60; i++) {
    const s = naechsterSchritt(w)
    if (s.id === bis) return w
    if (s.id === 'einreichen') w = handle(w, { art: 'einreichen' })
    else if (s.id === 'anmelden') w = handle(w, { art: 'anmelden', id: meine(w)[0].id, begleitung: 'Alex' })
    else if (s.id === 'einlass') w = handle(w, { art: 'einchecken', id: meine(w)[0].id, schluessel: anmeldungVon(holeNacht(w, meine(w)[0].id)!, ICH)!.schluessel })
    else if (s.aktion) w = handle(w, s.aktion)
    else throw new Error(`Sackgasse bei ${s.id}`)
  }
  throw new Error(`${bis} nie erreicht, zuletzt ${naechsterSchritt(w).id}`)
}

describe('Beispieldaten', () => {
  it('sind gültige Line-ups', () => {
    for (const l of neueWelt(START).lineups) expect(pruefeInhalt(l), l.titel).toEqual([])
  })
  it('gelten zu jeder Jahreszeit', () => {
    for (let t = 0; t < 366; t += 5) {
      const w = neueWelt(START + t * 86_400_000)
      expect(w.termine.every((x) => x.endetAm > w.jetzt)).toBe(true)
      expect(frei(w.naechte[0])).toBe(0)
      expect(w.naechte[0].anmeldungen.filter((a) => a.status === 'warteliste')).toHaveLength(7)
    }
  })
  it('schlägt nichts vor, was schon am Plakat steht', () => {
    expect(vorschlaege(MEINS, 'zwet')).toEqual([])
    expect(vorschlaege(LEER, 'zwet')).toEqual(['Yung Zwetschke'])
    expect(vorschlaege(MEINS, '')).toHaveLength(6)
  })
})

describe('Durchlauf', () => {
  it('führt vom leeren Plakat bis zur gespielten Nacht', () => {
    expect(naechsterSchritt(neueWelt(START)).id).toBe('bauen')
    let w = folge(mitEntwurf(), 'anmelden')
    const id = meine(w)[0].id
    expect(holeLineup(w, id)!.status).toBe('geplant')
    w = folge(w, 'einlass')
    const n = holeNacht(w, id)!
    expect(frei(n)).toBe(0)
    expect(n.anmeldungen.filter((a) => a.status === 'eingecheckt').length).toBeGreaterThan(20)
    expect(holeLineup(w, 'goldene-stunde')!.status).toBe('gespielt')
    expect(anmeldungVon(n, ICH)).toMatchObject({ status: 'angemeldet', creator: true, begleitung: 'Alex' })
    w = folge(w, 'fertig')
    expect(holeLineup(w, id)!.status).toBe('gespielt')
    expect(w.post[0].art).toBe('danke')
  })
  it('meldet jede Marke genau einmal', () => {
    const w = folge(mitEntwurf(), 'fertig')
    const arten = w.post.map((p) => p.art)
    expect(new Set(arten).size).toBe(arten.length)
    expect(arten).toEqual(expect.arrayContaining(['freigegeben', 'zehn', 'halbzeit', 'findet_statt', 'datum_fix', 'ticket']))
  })
  it('schreibt freundlich, wenn man mit Ticket wegbleibt', () => {
    let w = folge(mitEntwurf(), 'einlass')
    const id = meine(w)[0].id
    w = handle(w, { art: 'abschliessen', id })
    w = handle(w, { art: 'abschliessen', id })
    expect(w.post.filter((p) => p.art === 'gefehlt')).toHaveLength(1)
  })
  it('schließt keinen Abend ab, der noch nicht begonnen hat', () => {
    const w = neueWelt(START)
    expect(holeLineup(handle(w, { art: 'abschliessen', id: 'goldene-stunde' }), 'goldene-stunde')!.status).toBe('geplant')
  })
  it('verliert oder verdoppelt beim Vorspulen keine Stimme', () => {
    let w = mitEntwurf()
    w = handle(w, { art: 'einreichen' })
    for (let i = 0; i < 90; i++) w = handle(w, { art: 'tag' })
    for (const l of w.lineups) expect(new Set(l.stimmen).size, l.id).toBe(l.stimmen.length)
    for (const n of w.naechte) expect(belegt(n)).toBeLessThanOrEqual(n.kapazitaet)
    expect(w.lineups.some((l) => l.status === 'offen' && !l.terminId)).toBe(false)
  })
  it('lehnt ein unfertiges Line-up ab', () => {
    const w = handle(handle(neueWelt(START), { art: 'entwurf', inhalt: { ...MEINS, artists: MEINS.artists.slice(0, 3) } }), { art: 'einreichen' })
    expect(w.fehler).toBe('zu_wenig_artists')
    expect(meine(w)).toHaveLength(0)
  })
  it('stellt auf die Warteliste, wenn eine fremde Nacht voll ist', () => {
    let w = neueWelt(START)
    w = handle(w, { art: 'anmelden', id: 'goldene-stunde', begleitung: '' })
    expect(anmeldungVon(holeNacht(w, 'goldene-stunde')!, ICH)?.status).toBe('warteliste')
    expect(w.post[0].art).toBe('warteliste')
  })
})
