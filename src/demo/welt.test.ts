import { describe, expect, it } from 'vitest'
import { ANTWORTFRIST } from '../shared/fahrt'
import { aktiveFahrt, anfragenFuer, bestelle, fahrerVon, fahrtVon, gleichDa, handle, lage, neueWelt, preisFuer, rollt, schritt, setzeDienst, telefonfahrt, wartezeit, wiederFreiUm, type Bestellung, type Welt } from './welt'
import { BEKANNTE, merkeOrt, merkeStrecke, ORTE, ort, route } from './karte-daten'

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
    expect(gleichDa(fahrerVon(w, 'ayla')!)).toBe(false)
    expect(handle(w, 'F1', { typ: 'angekommen', fahrerId: 'ayla' })).toBeNull()
    w = lauf(w, 120, (x) => !rollt(fahrerVon(x, 'ayla')!))
    expect(fahrerVon(w, 'ayla')!.ortId).toBe('hauptplatz')
    // Das Auto steht, „Bin da“ fehlt noch: Der Fahrgast soll trotzdem weiter zum Abholort gehen.
    expect(gleichDa(fahrerVon(w, 'ayla')!)).toBe(true)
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

describe('Frei gewählte Orte', () => {
  const hier = merkeOrt({ name: 'Bei Landstraße 12', zusatz: '4020 Linz', lng: 14.2887, lat: 48.3033, inLinz: true })
  const dort = merkeOrt({ name: 'Ruflinger Straße 10', zusatz: '4060 Leonding', lng: 14.24, lat: 48.28, inLinz: false })

  it('schätzt Zeiten sofort, nimmt aber ohne echte Strecke keine Bestellung an', () => {
    const r = route(hier, dort)
    expect(r.genau).toBe(false)
    expect(r.dauer).toBeGreaterThan(0)
    expect(bestelle(neueWelt(START), { ...auftrag, startId: hier, zielId: dort })).toBeNull()
    expect(telefonfahrt(neueWelt(START), hier, dort)).toBeNull()
  })

  it('fährt mit echter Strecke bis ans Ziel, auch von und zu frei gewählten Punkten', () => {
    merkeStrecke(hier, dort, 5400, 600)
    let w = bestelle(neueWelt(START), { ...auftrag, startId: hier, zielId: dort })!
    expect(fahrtVon(w, 'F1')!.preis).toMatchObject({ grundlage: 'staffel' })
    w = handle(w, 'F1', { typ: 'ablehnen', fahrerId: 'ayla', grund: 'Zu weit weg' })!
    w = lauf(w, 400, (x) => status(x) === 'fertig')
    expect(status(w)).toBe('fertig')
    const f = fahrerVon(w, fahrtVon(w, 'F1')!.fahrerId)!
    expect(lage(f)).toMatchObject({ lng: ort(dort).lng, lat: ort(dort).lat })
  })

  it('rechnet neben dem Bahnhof dieselbe Pauschale wie am Bahnhof', () => {
    const { lng, lat } = ort('bahnhof')
    const daneben = merkeOrt({ name: 'Bei Bahnhofplatz 3', zusatz: '4020 Linz', lng: lng + 0.001, lat, inLinz: true })
    expect(preisFuer({ startId: daneben, zielId: 'flughafen', personen: 1 }, START)).toMatchObject({ grundlage: 'pauschale', betrag: 3400 })
    expect(preisFuer({ startId: hier, zielId: 'flughafen', personen: 1 }, START).grundlage).toBe('staffel')
  })

  it('legt bekannte Ziele ins Einsatzgebiet und vergibt keine Kennung doppelt', () => {
    expect(new Set(BEKANNTE.map((o) => o.id)).size).toBe(BEKANNTE.length)
    for (const o of BEKANNTE) expect(Math.hypot(o.lng - 14.29, o.lat - 48.3), o.name).toBeLessThan(0.25)
  })
})
