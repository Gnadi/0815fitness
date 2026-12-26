import { describe, expect, it } from 'vitest'
import { BORD, BREIT, dauerVon, HALTE, halteBei, LANG, lageAb, runde, UMFANG, wegBei } from './strecke'

/** Abstand zur Mittellinie der nächsten Straße. */
const zurMitte = (x: number, y: number) => Math.min(Math.abs(x), Math.abs(x - LANG), Math.abs(y), Math.abs(y + BREIT))

describe('Weg des Taxis', () => {
  it('hält an den Plätzen, die in der Stadt frei sind', () => {
    const orte = [0, 1, 2, 3].map((n) => lageAb(n, 0))
    expect(orte.map((o) => [Math.round(o.x * 10) / 10, Math.round(o.y * 10) / 10])).toEqual([[44, -4.3], [99.7, -38], [60, -71.7], [4.3, -38]].map(([x, y]) => [x, y].map((q) => expect.closeTo(q!, 0))))
    for (const o of orte) expect(zurMitte(o.x, o.y)).toBeCloseTo(4.35, 1)
  })
  it('schließt die Runde', () => {
    expect(runde(UMFANG, 1.6, 6.4).x).toBeCloseTo(runde(0, 1.6, 6.4).x, 5)
    expect(halteBei(4)).toBeCloseTo(HALTE[0] + UMFANG, 5)
    expect([...HALTE]).toEqual([...HALTE].sort((a, b) => a - b))
  })
  it('kommt am Ende genau dort an, wo die nächste Fahrt beginnt', () => {
    for (let n = 0; n < 6; n++) {
      const a = lageAb(n, wegBei(n, 1)), b = lageAb(n + 1, 0)
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(.02)
      expect(Math.cos(a.dreh - b.dreh)).toBeGreaterThan(.999)
    }
  })
  it('fährt nur vorwärts, ruckelt nicht und bleibt auf der Fahrbahn', () => {
    for (let n = 0; n < 4; n++) {
      let vor = lageAb(n, 0), weg = 0
      for (let i = 1; i <= 400; i++) {
        const w = wegBei(n, i / 400), l = lageAb(n, w)
        expect(w).toBeGreaterThanOrEqual(weg)
        const schritt = Math.hypot(l.x - vor.x, l.y - vor.y)
        expect(schritt).toBeLessThan(13.5 * dauerVon(n) / 400 + .05)
        expect(Math.abs(Math.atan2(Math.sin(l.dreh - vor.dreh), Math.cos(l.dreh - vor.dreh)))).toBeLessThan(.12)
        // Auf der rechten Straßenhälfte, die Räder unter dem Bordstein
        expect(zurMitte(l.x, l.y)).toBeLessThan(BORD - .9)
        weg = w
        vor = l
      }
    }
  })
  it('dauert so lange wie eine kurze Fahrt in der Stadt', () => {
    for (let n = 0; n < 4; n++) expect(dauerVon(n)).toBeGreaterThan(9), expect(dauerVon(n)).toBeLessThan(20)
  })
})
