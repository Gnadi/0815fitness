import { describe, expect, it } from 'vitest'
import { NACHTSCHICHT } from '../demo/beispiele'
import { kontrast, TINTE } from '../plakat/farben'
import { STIL_IDS } from '../shared/stile'
import { html } from './html'
import { farben } from './Landing'

describe('Landingpage', () => {
  // html() wirft, wenn in masse.json etwas fehlt. Dann: node scripts/landing/messen.ts
  const seite = html()
  it('kennt alle Maße und zeigt das ganze Line-up', () => {
    for (const a of NACHTSCHICHT.artists) expect(seite).toContain(`<span>${a.name}</span>`)
  })
  it('sagt auf jedem Plakat und beim Abend, dass niemand live auftritt', () => {
    const plakate = seite.split('<svg').filter((s) => s.startsWith(' class="plakat'))
    expect(plakate).toHaveLength(5)
    for (const p of plakate) expect(p).toMatch(/>Die Musik von:<[\s\S]*>Aufgelegt, keine Live-Auftritte</)
    expect(seite).toMatch(/class="l-hinweis">[^<]*Aufgelegt, keine Live-Auftritte/)
  })
  it('führt in die Demo und verrät die Investorenseite nicht', () => {
    expect(seite).toContain('action="/demo"')
    expect(seite).not.toContain('investoren')
  })
  it('bleibt mit jedem ausgesuchten Stil lesbar', () => {
    for (const s of [undefined, ...STIL_IDS]) {
      const f = farben(s)
      for (const [a, b] of [[f['--anfang'], f['--auf-anfang']], [f['--grund'], f['--auf-grund']], [f['--laut'], f['--auf-laut']], [f['--hell'], TINTE], [f['--hell'], '#0b0524']]) expect(kontrast(a, b), `${s} ${a} ${b}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
