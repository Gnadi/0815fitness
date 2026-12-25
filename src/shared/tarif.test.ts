import { describe, expect, it } from 'vitest'
import { erlaubt, euro, fixpreis, istNachttarif, nachStaffel, type Betriebstarif, type TagNacht } from './tarif'
import { alsEingabe, ausEingabe, istFeiertag, naechsteTage } from './zeit'

const staffel = { grund: 700, je100m: 20, weitAb: 5000, je100mWeit: 15 }
const beide: TagNacht = { tag: staffel, nacht: { ...staffel, grund: 800 } }
const tarif: Betriebstarif = { version: 't1', staffel: beide, pauschalen: [{ orte: ['a', 'flug'], betrag: 3000 }], grossraum: 500 }
// Dienstag, 10 Uhr in Österreich (Winterzeit)
const TAGS = Date.parse('2026-11-24T09:00:00Z')
const strecke = (meter: number, startId = 'a', zielId = 'b') => ({ startId, zielId, meter })

describe('Staffel', () => {
  it('enthält den ersten Kilometer', () => {
    expect(nachStaffel(staffel, 0)).toBe(700)
    expect(nachStaffel(staffel, 1000)).toBe(700)
  })
  it('zählt angefangene 100 m und wechselt auf den Langstreckensatz', () => {
    expect(nachStaffel(staffel, 1001)).toBe(720)
    expect(nachStaffel(staffel, 5000)).toBe(700 + 40 * 20)
    expect(nachStaffel(staffel, 5050)).toBe(700 + 40 * 20 + 15)
  })
})

describe('Fixpreis', () => {
  it('rechnet nach dem Betriebstarif', () => {
    expect(fixpreis(tarif, { art: 'frei' }, strecke(3000), TAGS)).toEqual({ betrag: 1100, tarifVersion: 't1', nachttarif: false, grundlage: 'staffel' })
  })
  it('nimmt die Pauschale in beide Richtungen und addiert den Großraumzuschlag', () => {
    expect(fixpreis(tarif, { art: 'frei' }, strecke(9000, 'flug', 'a'), TAGS).betrag).toBe(3000)
    expect(fixpreis(tarif, { art: 'frei' }, strecke(9000, 'a', 'flug'), TAGS, true).betrag).toBe(3500)
  })
  it('hebt auf das Mindestentgelt an und unterschreitet es auch durch Runden nie', () => {
    const teurer: TagNacht = { tag: { ...staffel, grund: 901 }, nacht: staffel }
    const p = fixpreis(tarif, { art: 'mindest', staffel: teurer }, strecke(1000), TAGS)
    expect(p).toMatchObject({ betrag: 910, angepasst: 'mindestentgelt' })
  })
  it('bleibt im Preisband', () => {
    const vergleich = (grund: number): TagNacht => ({ tag: { ...staffel, grund }, nacht: staffel })
    const hoch = fixpreis(tarif, { art: 'band', prozent: 20, vergleich: vergleich(500) }, strecke(1000), TAGS)
    expect(hoch).toMatchObject({ betrag: 600, angepasst: 'hoechstentgelt' })
    const tief = fixpreis(tarif, { art: 'band', prozent: 20, vergleich: vergleich(1000) }, strecke(1000), TAGS)
    expect(tief).toMatchObject({ betrag: 800, angepasst: 'mindestentgelt' })
    expect(erlaubt({ art: 'band', prozent: 20, vergleich: vergleich(1000) }, 1000, false)).toEqual({ min: 800, max: 1200 })
  })
})

describe('Nachttarif', () => {
  it.each([
    ['2026-11-24T19:59:00Z', false], // 20:59
    ['2026-11-24T20:00:00Z', true], // 21:00
    ['2026-11-24T04:59:00Z', true], // 05:59
    ['2026-11-24T05:00:00Z', false], // 06:00
    ['2026-11-29T11:00:00Z', true], // Sonntag
    ['2026-12-08T11:00:00Z', true], // Feiertag am Dienstag
    ['2026-07-14T19:00:00Z', true], // Sommerzeit: 21:00
    ['2026-07-14T18:59:00Z', false],
  ])('%s → %s', (zeit, erwartet) => { expect(istNachttarif(Date.parse(zeit))).toBe(erwartet) })

  it('kennt die beweglichen Feiertage', () => {
    // 2027: Ostermontag 29.3., Christi Himmelfahrt 6.5., Pfingstmontag 17.5., Fronleichnam 27.5.
    for (const [monat, tag] of [[3, 29], [5, 6], [5, 17], [5, 27]]) expect(istFeiertag({ jahr: 2027, monat, tag })).toBe(true)
    expect(istFeiertag({ jahr: 2027, monat: 3, tag: 30 })).toBe(false)
  })
})

it('rechnet Eingabefelder in österreichische Zeit um', () => {
  expect(alsEingabe(TAGS)).toBe('2026-11-24T10:00')
  for (const t of [TAGS, Date.parse('2026-07-14T21:30:00Z'), Date.parse('2027-03-28T01:30:00Z'), Date.parse('2026-12-31T23:15:00Z')]) {
    expect(ausEingabe(alsEingabe(t))).toBe(t)
  }
  expect(ausEingabe('2026-11-')).toBeNull()
})

it('zeigt Euro österreichisch', () => { expect(euro(1840).replace(/\s/g, ' ')).toBe('€ 18,40') })

it('zählt die nächsten Tage in österreichischer Zeit, auch über den Jahreswechsel', () => {
  // 23:30 UTC am 30. ist in Linz schon der 31.
  const tage = naechsteTage(Date.UTC(2026, 11, 30, 23, 30), 3)
  expect(tage.map((t) => t.wert)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
  expect(tage.slice(0, 2).map((t) => t.name)).toEqual(['Heute', 'Morgen'])
})
