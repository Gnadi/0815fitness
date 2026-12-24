import { describe, expect, it } from 'vitest'
import { wende, zeigtStandort, type Aktion, type Fahrt } from './fahrt'
import { gehtSichAus, grobeWartezeit, wartezeitText } from './verteilung'

const preis = { betrag: 1000, tarifVersion: 't1', nachttarif: false, grundlage: 'staffel' as const }
const neu = (aenderung: Partial<Fahrt> = {}): Fahrt => ({
  id: 'F1', art: 'sofort', status: 'angefragt', startId: 'a', zielId: 'b', preis, personen: 1,
  gast: { name: '', telefon: '1', notiz: '' }, bestelltUm: 0, abholung: 0, wartetAuf: ['x', 'y'], ablehnungen: [], verlauf: [], ...aenderung,
})
const folge = (f: Fahrt, ...aktionen: Aktion[]) => aktionen.reduce<Fahrt | null>((s, a) => s && wende(s, a, 1), f)

describe('Ablauf', () => {
  it('führt von der Anfrage bis zum Ende', () => {
    const f = folge(neu(), { typ: 'annehmen', fahrerId: 'x' }, { typ: 'losfahren', fahrerId: 'x' }, { typ: 'angekommen', fahrerId: 'x' },
      { typ: 'einsteigen', fahrerId: 'x' }, { typ: 'beenden', fahrerId: 'x', zahlungsart: 'bar' })
    expect(f).toMatchObject({ status: 'fertig', fahrerId: 'x', zahlungsart: 'bar' })
    expect(f?.verlauf).toHaveLength(5)
  })
  it('lässt nur einen annehmen', () => {
    const f = folge(neu(), { typ: 'annehmen', fahrerId: 'x' })!
    expect(wende(f, { typ: 'annehmen', fahrerId: 'y' }, 1)).toBeNull()
  })
  it('lässt nur gefragte Fahrer antworten und nur den eigenen Fahrer weitermachen', () => {
    expect(wende(neu(), { typ: 'annehmen', fahrerId: 'z' }, 1)).toBeNull()
    expect(folge(neu(), { typ: 'annehmen', fahrerId: 'x' }, { typ: 'losfahren', fahrerId: 'y' })).toBeNull()
  })
  it('ist erst abgelehnt, wenn alle abgelehnt haben', () => {
    const eins = folge(neu(), { typ: 'ablehnen', fahrerId: 'x', grund: 'Zu weit weg' })!
    expect(eins).toMatchObject({ status: 'angefragt', wartetAuf: ['y'] })
    expect(wende(eins, { typ: 'ablehnen', fahrerId: 'y', grund: 'Zu weit weg' }, 1)?.status).toBe('abgelehnt')
  })
  it('macht aus einem bestätigten Vorschlag eine geplante Fahrt mit neuem Preis', () => {
    const teurer = { ...preis, betrag: 1200 }
    const f = folge(neu(), { typ: 'vorschlagen', fahrerId: 'x', abholung: 99, preis: teurer })!
    expect(f).toMatchObject({ status: 'vorschlag', preis: { betrag: 1000 } })
    expect(wende(f, { typ: 'annehmen', fahrerId: 'y' }, 1)).toBeNull()
    expect(wende(f, { typ: 'vorschlagBestaetigen' }, 1)).toMatchObject({ status: 'geplant', fahrerId: 'x', abholung: 99, preis: { betrag: 1200 } })
  })
  it('storniert bis zum Einsteigen, danach nicht mehr', () => {
    const da = folge(neu(), { typ: 'annehmen', fahrerId: 'x' }, { typ: 'losfahren', fahrerId: 'x' }, { typ: 'angekommen', fahrerId: 'x' })!
    expect(wende(da, { typ: 'stornieren' }, 1)?.status).toBe('storniert')
    expect(folge(da, { typ: 'einsteigen', fahrerId: 'x' }, { typ: 'stornieren' })).toBeNull()
  })
})

describe('Weitergabe', () => {
  const meine = folge(neu(), { typ: 'annehmen', fahrerId: 'x' })!
  it('lässt die Fahrt beim ersten Fahrer, bis jemand übernimmt', () => {
    const angeboten = wende(meine, { typ: 'weitergeben', fahrerId: 'x', an: 'y' }, 1)!
    expect(angeboten).toMatchObject({ fahrerId: 'x', status: 'angenommen' })
    expect(wende(angeboten, { typ: 'uebernehmen', fahrerId: 'z' }, 1)).toBeNull()
    expect(wende(angeboten, { typ: 'uebernehmen', fahrerId: 'x' }, 1)).toBeNull()
    expect(wende(angeboten, { typ: 'uebernehmen', fahrerId: 'y' }, 1)).toMatchObject({ fahrerId: 'y', status: 'angenommen', preis, weitergabe: undefined })
  })
  it('gibt es nicht mehr, sobald der Fahrgast eingestiegen ist', () => {
    expect(folge(meine, { typ: 'losfahren', fahrerId: 'x' }, { typ: 'angekommen', fahrerId: 'x' }, { typ: 'einsteigen', fahrerId: 'x' },
      { typ: 'weitergeben', fahrerId: 'x', an: 'alle' })).toBeNull()
  })
})

it('zeigt den Standort erst ab der Anfahrt', () => {
  expect((['angefragt', 'angenommen', 'geplant', 'fertig', 'storniert'] as const).some((status) => zeigtStandort(neu({ status })))).toBe(false)
  expect((['unterwegs', 'da', 'fahrt'] as const).every((status) => zeigtStandort(neu({ status })))).toBe(true)
})

it('nennt Wartezeiten nur in Fünferschritten', () => {
  expect(wartezeitText(grobeWartezeit(0))).toBe('unter 5\u00a0min')
  expect(wartezeitText(grobeWartezeit(5 * 60_000))).toBe('unter 5\u00a0min')
  expect(wartezeitText(grobeWartezeit(5 * 60_000 + 1))).toBe('5–10\u00a0min')
})

it('lässt vor einer Vorbestellung 15 Minuten Luft', () => {
  const dauer = { anfahrt: 5 * 60_000, fahrt: 10 * 60_000, wegZurVorbestellung: 10 * 60_000 }
  expect(gehtSichAus(0, dauer, 40 * 60_000)).toBe(true)
  expect(gehtSichAus(0, dauer, 39 * 60_000)).toBe(false)
})
