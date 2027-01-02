import { expect, it } from 'vitest'
import { rechne, schwelle, type Nacht } from './rechnung'

const TEST: Nacht = { gaeste: 200, eintritt: 10, liste: 10, frei: 10, extra: 0, bar: 0, sponsor: 0, handyfrei: false }
const rund = (n: Partial<Nacht>) => Math.round(rechne({ ...TEST, ...n }).bleibt)

// Dieselben Werte stehen im Businessplan.
it('rechnet wie der Businessplan', () => {
  expect([200, 300, 400, 500].map((gaeste) => rund({ gaeste }))).toEqual([214, 423, 786, 1150])
  expect([200, 300, 400].map((gaeste) => rund({ gaeste, handyfrei: true }))).toEqual([-75, 114, 352])
  expect(rund({ gaeste: 400, extra: 1, bar: 1 })).toBe(1586)
  expect(schwelle(TEST)).toBe(165)
  expect(schwelle({ ...TEST, extra: 1 })).toBe(141)
  expect(schwelle({ ...TEST, eintritt: 0 })).toBeNull()
})
it('verteilt jeden Gast genau einmal', () => {
  for (const gaeste of [5, 15, 60, 400]) {
    const r = rechne({ ...TEST, gaeste })
    expect(r.liste + r.frei + r.zahlend).toBe(gaeste)
  }
})
