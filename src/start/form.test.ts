import { describe, expect, it } from 'vitest'
import { MODELLE, type Modell } from '../shared/auto'
import { leseForm } from './form'

const INHALT = import.meta.glob<string>('./formen/*.bin', { eager: true, query: '?url&inline', import: 'default' })
const lies = async (modell: Modell) => leseForm(await new Response((await fetch(INHALT[`./formen/${modell}.bin`]!)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const formen = new Map(await Promise.all((Object.keys(MODELLE) as Modell[]).map(async (m) => [m, await lies(m)] as const)))

describe.each(Object.keys(MODELLE) as Modell[])('3D-Form %s', (modell) => {
  const f = formen.get(modell)!, { ort, richtung, stoff, rad, frei, dreiecke } = f.punkte, n = stoff.length

  it('ist vollständig', () => {
    expect([ort.length, richtung.length, rad.length, frei.length]).toEqual([3 * n, 3 * n, n, n])
    expect(dreiecke.length % 3).toBe(0)
    expect(dreiecke.length / 3).toBeLessThan(60_000)
    expect(Math.max(...Array.from({ length: Math.ceil(dreiecke.length / 1000) }, (_, i) => Math.max(...dreiecke.subarray(i * 1000, i * 1000 + 1000))))).toBeLessThan(n)
    // Reifen, Schild, Schrift und Kennzeichen müssen da sein
    expect([4, 8, 9, 10].filter((s) => !stoff.includes(s))).toEqual([])
  })

  it('steht mit vier Rädern am Boden und zeigt nach vorn', () => {
    expect(f.raeder.map(([x, y]) => [Math.sign(x), Math.sign(y)])).toEqual([[1, 1], [1, -1], [-1, 1], [-1, -1]])
    for (const [, , z, r] of f.raeder) expect(Math.abs(z - r)).toBeLessThan(.04)
    expect([1, 2, 3, 4].filter((r) => !rad.includes(r))).toEqual([])
  })

  it('dreht nur, was zum Rad gehört, und genau um die Achse', () => {
    f.raeder.forEach(([x, , z, r], k) => {
      let innen = 0, aussen = 0
      const grenzen = [Infinity, -Infinity, Infinity, -Infinity]
      for (let i = 0; i < n; i++) {
        if (rad[i] !== k + 1) continue
        const px = ort[i * 3]! / 10000, pz = ort[i * 3 + 2]! / 10000
        if (Math.hypot(px - x, pz - z) < r * 1.05) innen++
        else aussen++
        grenzen[0] = Math.min(grenzen[0]!, px); grenzen[1] = Math.max(grenzen[1]!, px); grenzen[2] = Math.min(grenzen[2]!, pz); grenzen[3] = Math.max(grenzen[3]!, pz)
      }
      const mitteX = (grenzen[0]! + grenzen[1]!) / 2, mitteZ = (grenzen[2]! + grenzen[3]!) / 2
      expect(innen).toBeGreaterThan(200)
      expect(aussen).toBe(0)
      expect(Math.hypot(mitteX - x, mitteZ - z)).toBeLessThan(.03)
      // Der Reifen gehört ganz dazu
      expect(grenzen[1]! - grenzen[0]!).toBeGreaterThan(r * 1.9)
    })
  })

  it('hat Richtungen von Länge 1', () => {
    for (let i = 0; i < n; i += 97) expect(Math.hypot(richtung[i * 3]!, richtung[i * 3 + 1]!, richtung[i * 3 + 2]!) / 1000).toBeCloseTo(1, 1)
  })
})
