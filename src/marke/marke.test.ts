import { expect, it } from 'vitest'
import gestapelt from '../../docs/logo/creators.svg?raw'
import inZeile from '../../docs/logo/creators-zeile.svg?raw'
import icon from '../../public/icon.svg?raw'
import { BEISPIELE } from '../demo/beispiele'
import { breitenVon, GRUNDFORM, stapel, symbol, zeile } from './marke'

const summe = (b: number[]) => b.reduce((a, x) => a + x, 0)

it('braucht mit jedem Line-up gleich viel Platz', () => {
  for (const namen of [[], ['Cyberkeks'], ['A', 'Ein sehr langer Name mit vielen Zeichen'], ...BEISPIELE.map((b) => b.artists.map((a) => a.name))]) {
    const b = breitenVon(namen)
    expect(b).toHaveLength(8)
    expect(Math.min(...b)).toBeGreaterThanOrEqual(62)
    expect(summe(b.slice(0, 4))).toBeCloseTo(summe(GRUNDFORM.slice(0, 4)))
    expect(summe(b.slice(4))).toBeCloseTo(summe(GRUNDFORM.slice(4)))
  }
})

it('macht den Buchstaben des längsten Namens am breitesten', () => {
  const b = breitenVon(['Plan Zeh', 'Mein Cousin DJ Fränky', 'Hartholz', 'Seeblick']).slice(0, 4)
  expect(b.indexOf(Math.max(...b))).toBe(1)
})

it('stimmt mit den abgelegten Dateien überein', () => {
  expect(icon).toContain(symbol())
  expect(gestapelt).toContain(stapel())
  expect(inZeile).toContain(zeile())
})
