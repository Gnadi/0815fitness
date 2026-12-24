import { expect, it } from 'vitest'
import { kontrast, LICHT, LACK, tauglicherLack } from './farbe'
import { abholungFuer, aufViertel } from './verteilung'
import { MINUTE, uhrzeit, wann } from './zeit'

const um = (iso: string) => Date.parse(iso)

it('rechnet von der Ankunft auf die Abholung zurück, mit Reserve und immer auf den früheren Fünfer', () => {
  const dort = um('2026-11-24T14:00:00Z')
  expect(uhrzeit(abholungFuer(dort, 12 * MINUTE))).toBe('14:35')
  expect(uhrzeit(abholungFuer(dort, 15 * MINUTE))).toBe('14:35')
  expect(uhrzeit(abholungFuer(dort, 15 * MINUTE + 1))).toBe('14:30')
})

it('rundet „wieder frei“ auf die nächste Viertelstunde auf', () => {
  expect(uhrzeit(aufViertel(um('2026-11-24T13:31:00Z')))).toBe('14:45')
  expect(uhrzeit(aufViertel(um('2026-11-24T13:45:00Z')))).toBe('14:45')
})

it('nennt den Tag nur, wenn es nicht heute ist', () => {
  const abends = um('2026-12-31T22:30:00Z')
  expect(wann(abends + 10 * MINUTE, abends)).toBe('23:40')
  expect(wann(abends + 60 * MINUTE, abends)).toBe('morgen, 00:30')
  expect(wann(abends + 3 * 24 * 60 * MINUTE, abends)).toContain('3.1.')
})

it('lässt nur Lackfarben zu, auf denen man lesen kann', () => {
  expect(tauglicherLack(LACK)).toBe(LACK)
  expect(tauglicherLack('kaputt')).toBe(LACK)
  for (const wunsch of ['#ffffff', '#ffc400', '#ff0000', '#00ff00', '#7fb2ff', '#000000']) {
    const lack = tauglicherLack(wunsch)
    expect(kontrast(lack, '#ffffff'), wunsch).toBeGreaterThanOrEqual(7)
    expect(kontrast(lack, LICHT), wunsch).toBeGreaterThanOrEqual(4.5)
  }
})
