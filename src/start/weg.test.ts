import { describe, expect, it } from 'vitest'
import { dauerVon, geschafft, lageBei, wegHinauf, wegHinunter, type Seite, type Stueck } from './weg'

const HANDY: Seite = { breit: 390, abschnitte: [900, 3500, 4700], start: { x: 195, y: 220 }, ziel: { x: 195, y: 6200 }, auto: 160 }
const GROSS: Seite = { breit: 1280, abschnitte: [800, 1600, 2500], start: { x: 930, y: 520 }, ziel: { x: 860, y: 3700 }, auto: 282 }
const lauf = (w: Stueck[], n = 600) => Array.from({ length: n + 1 }, (_, i) => lageBei(w, dauerVon(w) * i / n))

describe.each([['Handy', HANDY], ['großer Bildschirm', GROSS]])('Weg über die Startseite, %s', (_, s) => {
  it('führt vom Kopf der Seite in die Parklücke und bleibt dabei auf der Seite', () => {
    const l = lauf(wegHinunter(s)), ende = l[l.length - 1]!
    expect(l[0]).toMatchObject(s.start)
    expect(ende.x).toBeCloseTo(s.ziel.x)
    expect(ende.y).toBeCloseTo(s.ziel.y)
    // Geparkt schaut es gerade aus der Lücke heraus
    expect(ende.ty).toBeGreaterThan(.99)
    for (const p of l) { expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(s.breit) }
  })

  it('geht immer abwärts, damit die Seite beim Mitscrollen nicht zurückspringt', () => {
    const l = lauf(wegHinunter(s))
    l.forEach((p, i) => { if (i) expect(p.y).toBeGreaterThanOrEqual(l[i - 1]!.y - .01) })
  })

  it('parkt rückwärts aus und kommt oben an, ohne zu springen', () => {
    const w = wegHinauf(s), l = lauf(w, 2000), ende = l[l.length - 1]!
    expect(l[1]!.rueckwaerts).toBe(true)
    expect(l[1]!.y).toBeLessThan(s.ziel.y + .01)
    expect(ende.rueckwaerts).toBe(false)
    expect(Math.hypot(ende.x - s.start.x, ende.y - s.start.y)).toBeLessThan(.01)
    l.forEach((p, i) => { if (i) expect(Math.hypot(p.x - l[i - 1]!.x, p.y - l[i - 1]!.y)).toBeLessThan(25) })
    // Beim Wechsel vom Rückwärts- in den Vorwärtsgang schaut das Auto in dieselbe Richtung
    const vor = lageBei(w, w[0]!.dauer - .001), nach = lageBei(w, w[0]!.dauer + .001)
    expect(-vor.tx * nach.tx - vor.ty * nach.ty).toBeGreaterThan(.97)
  })

  it('lenkt überall in weiten Bögen, ohne sich auf der Stelle zu drehen', () => {
    for (const w of [wegHinunter(s), wegHinauf(s), wegHinauf(s, 1100)]) {
      const l = lauf(w, Math.round(dauerVon(w) * 60))
      l.forEach((p, i) => {
        const v = l[i - 1]
        if (!v || v.rueckwaerts !== p.rueckwaerts) return
        expect(Math.abs(Math.atan2(v.tx * p.ty - v.ty * p.tx, v.tx * p.tx + v.ty * p.ty)) * 180 / Math.PI).toBeLessThan(10)
      })
    }
  })

  it('kommt auf „Zurückholen“ gleich vom unteren Rand', () => {
    const w = wegHinauf(s, 1100)
    expect(dauerVon(w)).toBeLessThan(4)
    expect(lageBei(w, 0).y).toBeCloseTo(1100)
  })
})

it('fährt sanft an und bremst sanft', () => {
  expect(geschafft(0)).toBe(0)
  expect(geschafft(1)).toBe(1)
  let v = 0
  for (let u = .01; u <= 1; u += .01) {
    const neu = (geschafft(u) - geschafft(u - .01)) / .01
    expect(neu).toBeGreaterThanOrEqual(-1e-9)
    expect(Math.abs(neu - v)).toBeLessThan(.12)
    v = neu
  }
})
