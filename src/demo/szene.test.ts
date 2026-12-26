import { describe, expect, it } from 'vitest'
import { anleitung } from './anleitung'
import { aufEcken, standbild, szene } from './szene'
import { fahrerVon, handle, neueWelt, rollt, schritt, testbestellung, vorschlagIn, vorspulen, fahrtVon, type Welt } from './welt'

const START = Date.parse('2026-11-24T09:00:00Z')
const wer = { fahrerId: 'ayla' }
const steht = (w: Welt) => schritt(vorspulen(w, 'F1')!, 100)

describe('Der Blick vom Fahrersitz', () => {
  it('zeigt eine ganze Fahrt vom Standplatz bis ans Ziel', () => {
    const lagen: Welt[] = [neueWelt(START)]
    const weiter = (f: (w: Welt) => Welt | null) => lagen.push(f(lagen.at(-1)!)!)
    weiter(testbestellung)
    weiter((w) => handle(w, 'F1', { typ: 'annehmen', ...wer }))
    weiter((w) => handle(w, 'F1', { typ: 'losfahren', ...wer }))
    weiter(steht)
    weiter((w) => handle(w, 'F1', { typ: 'angekommen', ...wer }))
    weiter((w) => handle(w, 'F1', { typ: 'einsteigen', ...wer }))
    weiter(steht)
    weiter((w) => handle(w, 'F1', { typ: 'beenden', ...wer, zahlungsart: 'bar' }))
    expect(lagen.map((w) => { const s = szene(w); return [s.innen, s.faehrt === undefined ? s.halt : 'fährt', s.handy] })).toEqual([
      ['ruhe', 'standplatz', false], ['gelb', 'standplatz', true], ['ruhe', 'standplatz', true], ['ruhe', 'fährt', false], ['ruhe', 'abholung', true],
      ['tuer', 'abholung', true], ['gast', 'fährt', false], ['gast', 'ziel', true], ['ruhe', 'ziel', false],
    ])
    expect(lagen.map((w) => szene(w).gast)).toEqual(['keiner', 'keiner', 'keiner', 'wartet', 'wartet', 'steigt', 'sitzt', 'sitzt', 'geht'])
    expect(lagen.map((w) => standbild(szene(w)))).toEqual(['standplatz', 'laeutet', 'standplatz', 'fahrt', 'abholung', 'einstieg', 'fahrt', 'ziel', 'ziel'])
    // Steht in der Anleitung kein Knopf, muss das Handy vorn sein oder das Auto fahren.
    for (const w of lagen) expect(anleitung(w, 'ziel').knoepfe.length > 0 || szene(w).handy || rollt(fahrerVon(w, 'ayla')!)).toBe(true)
  })
  it('hält das Handy bereit, wenn man eine Zeit ausgemacht hat', () => {
    let w = testbestellung(neueWelt(START))!
    w = handle(w, 'F1', { typ: 'vorschlagen', ...wer, ...vorschlagIn(w, fahrtVon(w, 'F1')!, 25) })!
    expect(szene(w).handy).toBe(true)
    for (let i = 0; i < 40; i++) w = schritt(w, 100)
    expect(fahrtVon(w, 'F1')!.status).toBe('geplant')
    expect(szene(w).handy).toBe(true)
  })
  it('legt das Handy genau auf die vier Ecken der Halterung', () => {
    const ecken = [{ x: 20, y: 10 }, { x: 90, y: 14 }, { x: 88, y: 160 }, { x: 15, y: 150 }] as const
    const m = aufEcken(380, 760, ecken).slice(9, -1).split(',').map(Number)
    for (const [i, [x, y]] of [[0, 0], [380, 0], [380, 760], [0, 760]].entries()) {
      const teiler = m[3] * x + m[7] * y + m[15]
      expect((m[0] * x + m[4] * y + m[12]) / teiler).toBeCloseTo(ecken[i].x, 1)
      expect((m[1] * x + m[5] * y + m[13]) / teiler).toBeCloseTo(ecken[i].y, 1)
    }
  })
})
