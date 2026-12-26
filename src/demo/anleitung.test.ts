import { describe, expect, it } from 'vitest'
import { ABLEHNGRUENDE, ANTWORTFRIST, type Status } from '../shared/fahrt'
import { dauerVon } from './fahrt/strecke'
import { anleitung, SCHRITTE, type Knopf } from './anleitung'
import { aktiveFahrt, anfragenFuer, bestelle, fahrerVon, fahrtVon, handle, neueWelt, rollt, schritt, setzeDienst, tausche, testbestellung, vorschlagIn, vorspulen, warteAufFahrgast, type Bestellung, type Welt } from './welt'

const START = Date.parse('2026-11-24T09:00:00Z')
const auftrag: Bestellung = { startId: 'hauptplatz', zielId: 'klinikum', personen: 1, gast: { name: 'Maria', telefon: '1', notiz: '' } }
const warte = (w: Welt, sekunden: number, bis?: (w: Welt) => boolean) => {
  for (let i = 0; i < sekunden * 10 && !bis?.(w); i++) w = schritt(w, 100)
  return w
}
const gast = (w: Welt) => fahrtVon(w, w.gastFahrtId)!
const sage = (w: Welt) => anleitung(w, 'ziel')
const druecke = (w: Welt, k: Knopf): Welt => {
  const neu = k.tat === 'warten' ? warteAufFahrgast(w) : k.tat === 'testbestellung' ? testbestellung(w) : k.tat === 'vorspulen' ? vorspulen(w, k.fahrtId!)
    : k.tat === 'einsteigen' ? handle(w, k.fahrtId!, { typ: 'einsteigen', fahrerId: fahrtVon(w, k.fahrtId)!.fahrerId! })
      : k.tat === 'frei' ? setzeDienst(w, w.ich, 'frei') : k.tat === 'neu' ? { ...w, gastFahrtId: undefined } : tausche(w, w.rolle === 'gast' ? 'fahrer' : 'gast')
  expect(neu, k.text).not.toBeNull()
  return neu!
}

describe('Als Fahrgast', () => {
  it('kommt man nach dem Bestellen bis ans Ziel, ohne den Fahrer zu spielen', () => {
    let w = bestelle(neueWelt(START, 'gast'), auftrag)!
    const gesehen = new Set<Status>()
    w = warte(w, 240, (x) => { gesehen.add(gast(x).status); expect(sage(x).text).toBeTruthy(); return gast(x).status === 'fertig' })
    expect([...gesehen]).toEqual(['angefragt', 'angenommen', 'unterwegs', 'da', 'fahrt', 'fertig'])
    // Es kommt das Auto, das man auf der Startseite gewählt hat.
    expect(gast(w).fahrerId).toBe('ayla')
    expect(sage(w).schritt).toBeGreaterThan(SCHRITTE)
  })
  it('steigt man selbst ein und kann das Warten überspringen', () => {
    let w = warte(bestelle(neueWelt(START, 'gast'), auftrag)!, 20, (x) => gast(x).status === 'unterwegs')
    w = warte(druecke(w, sage(w).knoepfe[0]), 2)
    expect(gast(w).status).toBe('da')
    expect(gast(warte(w, 20)).status).toBe('da')
    w = druecke(w, sage(w).knoepfe[0])
    expect(gast(w).status).toBe('fahrt')
    expect(gast(warte(druecke(w, sage(w).knoepfe[0]), 3)).status).toBe('fertig')
  })
  it('bleibt man auch mit einer Vorbestellung nicht stehen', () => {
    let w = warte(bestelle(neueWelt(START, 'gast'), { ...auftrag, abholung: START + 26 * 3_600_000 })!, 10, (x) => gast(x).status === 'geplant')
    w = warte(druecke(w, sage(w).knoepfe[0]), 2)
    expect(gast(w).status).toBe('unterwegs')
    expect(Math.abs(w.uhr - (START + 26 * 3_600_000))).toBeLessThan(30 * 60_000)
  })
})

describe('Als Fahrer', () => {
  /** Drückt den Knopf, den die Anleitung nennt. */
  const folge = (w: Welt): Welt => {
    const { knoepfe } = sage(w)
    if (knoepfe.length) return druecke(w, knoepfe[0])
    if (w.meldetSich !== undefined) return warte(w, 5, (x) => x.meldetSich === undefined)
    const fahrerId = w.ich
    const f = aktiveFahrt(w, fahrerId) ?? anfragenFuer(w, fahrerId)[0] ?? gast(w)
    const typ = { angefragt: 'annehmen', angenommen: 'losfahren', geplant: 'losfahren', unterwegs: 'angekommen', da: 'einsteigen' }[f.status as string]
    return handle(w, f.id, typ ? { typ, fahrerId } as Parameters<typeof handle>[2] : { typ: 'beenden', fahrerId, zahlungsart: 'bar' })!
  }
  it('führt die Anleitung Schritt für Schritt durch die ganze Fahrt', () => {
    let w = neueWelt(START, 'fahrer')
    const schritte = [sage(w).schritt]
    while (schritte.at(-1)! <= SCHRITTE && schritte.length < 20) { w = folge(w); schritte.push(sage(w).schritt) }
    expect(schritte).toEqual([1, 1, 2, 3, 4, 4, 5, 6, 6, SCHRITTE + 1])
  })
  it('bestätigt der Fahrgast eine vorgeschlagene Zeit von selbst', () => {
    let w = testbestellung(neueWelt(START))!
    w = handle(w, 'F1', { typ: 'vorschlagen', fahrerId: 'ayla', ...vorschlagIn(w, gast(w), 25) })!
    expect(sage(w).text).toMatch(/antwortet gleich/)
    w = warte(w, 4)
    expect(gast(w).status).toBe('geplant')
    expect(sage(w).text).toMatch(/Dein Tag/)
  })
  it('gibt es nach Ablehnen, Fristablauf und Pause immer einen Weg weiter', () => {
    const w = testbestellung(neueWelt(START))!
    const abgelehnt = handle(w, 'F1', { typ: 'ablehnen', fahrerId: 'ayla', grund: ABLEHNGRUENDE[0] })!
    expect(sage(abgelehnt).text).toMatch(/abgelehnt/)
    expect(sage(warte(abgelehnt, 5)).knoepfe[0].tat).toBe('testbestellung')
    expect(sage(warte(w, ANTWORTFRIST / 1000 + 1)).knoepfe[0].tat).toBe('testbestellung')
    const pause = setzeDienst(neueWelt(START), 'ayla', 'pause')
    expect(sage(druecke(pause, sage(pause).knoepfe[0])).knoepfe[0].tat).toBe('warten')
  })
  it('läutet es beim Warten von selbst, aber nur, solange man frei ist', () => {
    const w = warteAufFahrgast(neueWelt(START))
    expect(sage(w).knoepfe).toEqual([])
    expect(gast(warte(w, 4)).status).toBe('angefragt')
    const pause = warte(setzeDienst(w, 'ayla', 'pause'), 10)
    expect(pause.fahrten).toHaveLength(0)
    expect(sage(pause).knoepfe[0].tat).toBe('frei')
    expect(warte(setzeDienst(pause, 'ayla', 'frei'), 4).fahrten).toHaveLength(1)
    expect(warte(tausche(w, 'gast'), 10).fahrten).toHaveLength(0)
  })
  it('dauert keine Fahrt länger als fünf Sekunden', () => {
    for (let n = 1; n <= 4; n++) {
      let w = handle(testbestellung({ ...neueWelt(START), naechsteNr: n })!, `F${n}`, { typ: 'annehmen', fahrerId: 'ayla' })!
      w = handle(w, `F${n}`, { typ: 'losfahren', fahrerId: 'ayla' })!
      expect(rollt(fahrerVon(warte(w, 5.1), 'ayla')!)).toBe(false)
    }
  })
  it('dauert jede Fahrt in der 3D-Szene genau so lange wie ihr Weg durch die Stadt', () => {
    for (let n = 1; n <= 4; n++) {
      const sekunden = dauerVon(n - 1)
      expect(sekunden).toBeLessThan(15)
      let w = handle(testbestellung({ ...neueWelt(START), naechsteNr: n, fahrzeit: sekunden * 1000 })!, `F${n}`, { typ: 'annehmen', fahrerId: 'ayla' })!
      w = handle(w, `F${n}`, { typ: 'losfahren', fahrerId: 'ayla' })!
      expect(rollt(fahrerVon(warte(w, sekunden - .5), 'ayla')!)).toBe(true)
      expect(rollt(fahrerVon(warte(w, sekunden + .3), 'ayla')!)).toBe(false)
    }
  })
  it('hat jede Testbestellung eine echte Strecke', () => {
    let w = neueWelt(START)
    for (let i = 0; i < 4; i++) w = testbestellung(w)!
    expect(w.fahrten).toHaveLength(4)
  })
})

it('läuft die Fahrt weiter, wenn man mittendrin die Seite wechselt', () => {
  let w = tausche(testbestellung(neueWelt(START))!, 'gast')
  w = warte(w, 20, (x) => gast(x).status === 'unterwegs')
  w = tausche(w, 'fahrer')
  expect(w.ich).toBe(gast(w).fahrerId)
  w = warte(w, 120, (x) => !rollt(fahrerVon(x, x.ich)!))
  expect(gast(warte(w, 10)).status).toBe('unterwegs')
  expect(sage(w).text).toMatch(/Bin da/)
})
