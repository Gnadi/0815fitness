import { describe, expect, it } from 'vitest'
import { ANTWORTFRIST } from '../shared/fahrt'
import { aktiveFahrt, anfragenFuer, bestelle, fahrerVon, fahrtVon, handle, lage, neueWelt, rollt, schritt, setzeDienst, telefonfahrt, wartezeit, wiederFreiUm, type Bestellung, type Welt } from './welt'
import { ORTE, route } from './karte-daten'

const START = Date.parse('2026-11-24T09:00:00Z')
const auftrag: Bestellung = { startId: 'hauptplatz', zielId: 'klinikum', personen: 1, gast: { name: 'Maria', telefon: '1', notiz: '' } }
const lauf = (w: Welt, sekunden: number, bis?: (w: Welt) => boolean) => {
  for (let i = 0; i < sekunden * 10 && !bis?.(w); i++) w = schritt(w, 100)
  return w
}
const mitAuftrag = () => bestelle(neueWelt(START), auftrag)!
const status = (w: Welt) => fahrtVon(w, w.gastFahrtId)?.status

it('hat für jedes Ortspaar eine Route, die bei beiden Orten endet', () => {
  for (const a of ORTE) for (const b of ORTE) {
    if (a === b) continue
    const { linie, meter } = route(a.id, b.id)
    expect(meter).toBeGreaterThan(300)
    for (const [o, p] of [[a, linie[0]], [b, linie[linie.length - 1]]] as const) {
      expect(Math.hypot((o.lng - p[0]) * 0.665, o.lat - p[1]), `${a.id} → ${b.id}`).toBeLessThan(0.004) // rund 400 m
    }
  }
})

describe('Eigene Fahrt', () => {
  it('sperrt den Fahrer, solange das Auto rollt', () => {
    let w = handle(mitAuftrag(), 'F1', { typ: 'annehmen', fahrerId: 'ayla' })!
    w = handle(w, 'F1', { typ: 'losfahren', fahrerId: 'ayla' })!
    expect(rollt(fahrerVon(w, 'ayla')!)).toBe(true)
    expect(handle(w, 'F1', { typ: 'angekommen', fahrerId: 'ayla' })).toBeNull()
    w = lauf(w, 120, (x) => !rollt(fahrerVon(x, 'ayla')!))
    expect(fahrerVon(w, 'ayla')!.ortId).toBe('hauptplatz')
    w = handle(w, 'F1', { typ: 'angekommen', fahrerId: 'ayla' })!
    expect(status(w)).toBe('da')
  })
  it('bewegt das Auto entlang der Route', () => {
    let w = handle(handle(mitAuftrag(), 'F1', { typ: 'annehmen', fahrerId: 'ayla' })!, 'F1', { typ: 'losfahren', fahrerId: 'ayla' })!
    const vorher = lage(fahrerVon(w, 'ayla')!)
    w = lauf(w, 5)
    expect(lage(fahrerVon(w, 'ayla')!)).not.toEqual(vorher)
  })
  it('läuft nach der Antwortfrist ab', () => {
    const w = lauf(mitAuftrag(), ANTWORTFRIST / 1000 + 1)
    expect(status(w)).toBe('abgelaufen')
  })
  it('erlaubt nur eine aktive Fahrt', () => {
    let w = bestelle(telefonfahrt(neueWelt(START), 'jku', 'bahnhof')!, auftrag)!
    expect(fahrtVon(w, 'F2')!.wartetAuf).not.toContain('ayla')
    w = mitAuftrag()
    w = telefonfahrt(w, 'jku', 'bahnhof')!
    expect(handle(w, 'F1', { typ: 'annehmen', fahrerId: 'ayla' })).toBeNull()
  })
})

describe('Kollegen', () => {
  it('übernehmen und fahren fertig, wenn man selbst Pause macht', () => {
    let w = bestelle(setzeDienst(neueWelt(START), 'ayla', 'pause'), auftrag)!
    w = lauf(w, 300, (x) => status(x) === 'fertig')
    expect(status(w)).toBe('fertig')
    expect(fahrtVon(w, 'F1')!.fahrerId).not.toBe('ayla')
  })
  it('mischen sich nicht ein, solange man selbst gefragt ist', () => {
    expect(status(lauf(mitAuftrag(), 60))).toBe('angefragt')
  })
  it('übernehmen eine weitergegebene Fahrt zum selben Preis', () => {
    let w = handle(mitAuftrag(), 'F1', { typ: 'annehmen', fahrerId: 'ayla' })!
    const { preis } = fahrtVon(w, 'F1')!
    w = handle(w, 'F1', { typ: 'weitergeben', fahrerId: 'ayla', an: 'christa' })!
    expect(anfragenFuer(w, 'bogdan')).toHaveLength(0)
    w = lauf(w, 6, (x) => fahrtVon(x, 'F1')!.fahrerId === 'christa')
    expect(fahrtVon(w, 'F1')).toMatchObject({ fahrerId: 'christa', preis })
    expect(aktiveFahrt(w, 'ayla')).toBeUndefined()
  })
})

describe('Fahrersuche', () => {
  it('fragt nur Wagen mit genug Plätzen', () => {
    expect(fahrtVon(bestelle(neueWelt(START), { ...auftrag, personen: 6 })!, 'F1')!.wartetAuf).toEqual(['bogdan'])
  })
  it('verrät mit „wieder frei“ nicht, wohin ein besetzter Wagen fährt', () => {
    const allein = ['bogdan', 'christa', 'deniz'].reduce((w, id) => setzeDienst(w, id, 'pause'), neueWelt(START))
    expect(wiederFreiUm(allein)).toBeNull()
    const zeit = wiederFreiUm(telefonfahrt(allein, 'jku', 'flughafen')!)!
    expect(zeit).toBeGreaterThan(START)
    expect(zeit % (15 * 60_000)).toBe(0)
  })
  it('fragt niemanden, bei dem gerade jemand eingestiegen ist', () => {
    const w = bestelle(setzeDienst(neueWelt(START), 'ayla', 'besetzt'), auftrag)!
    expect(fahrtVon(w, 'F1')!.wartetAuf).not.toContain('ayla')
  })
  it('nimmt keine Sofortbestellung an, wenn niemand frei ist, aber eine Vorbestellung', () => {
    const zu = ['ayla', 'bogdan', 'christa', 'deniz'].reduce((w, id) => setzeDienst(w, id, 'feierabend'), neueWelt(START))
    expect(wartezeit(zu, 'hauptplatz')).toBeNull()
    expect(bestelle(zu, auftrag)).toBeNull()
    expect(fahrtVon(bestelle(zu, { ...auftrag, abholung: START + 3_600_000 })!, 'F1')).toMatchObject({ art: 'vorbestellung', status: 'angefragt' })
  })
})
