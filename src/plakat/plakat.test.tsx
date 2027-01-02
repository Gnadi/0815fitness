import { de } from '../locales/de'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BEISPIELE } from '../demo/beispiele'
import type { Inhalt } from '../shared/lineup'
import { FARBEN_JE_STIL, STIL_IDS } from '../shared/stile'
import { FARBEN, kontrast } from './farben'
import { MOTIVE } from './motive'
import { H, Plakat, W } from './Plakat'
import { setzeLineup } from './satz'
import { FETT } from './schrift'
import { TeilBild } from './TeilBild'

const VOR = 'Die Musik von:', HINWEIS = 'Aufgelegt, keine Live-Auftritte'
const texte = (html: string) => [...html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1])
const lang = { ...BEISPIELE[0], artists: Array.from({ length: 8 }, (_, k) => ({ name: `Ein sehr langer Name mit Nummer ${k}`, headliner: k < 2 })) }

describe('Hinweis auf jedem Plakat', () => {
  for (const stil of STIL_IDS) for (const [art, inhalt] of [['normal', BEISPIELE[0]], ['leer', { ...BEISPIELE[0], artists: [], titel: '' }], ['voll', lang]] satisfies [string, Inhalt][]) {
    it(`${stil}, ${art}`, () => {
      const t = texte(renderToStaticMarkup(<Plakat inhalt={{ ...inhalt, stil }} datum="2027-03-13" />))
      expect(t).toContain(VOR)
      // Als Letztes gezeichnet, also kann nichts darüber liegen.
      expect(t.at(-1)).toBe(HINWEIS)
    })
  }
  it('steht auch auf geteilten Bildern', () => {
    for (const format of ['hoch', 'quer'] as const) {
      const t = texte(renderToStaticMarkup(<TeilBild inhalt={BEISPIELE[0]} datum={null} findetStatt={false} pfad="/nacht/x" format={format} />))
      expect(t).toEqual(expect.arrayContaining([VOR, HINWEIS]))
    }
  })
})

describe('Plakatstile', () => {
  it('haben je drei Farben mit lesbarer Schrift', () => {
    for (const stil of STIL_IDS) {
      expect(FARBEN[stil]).toHaveLength(FARBEN_JE_STIL)
      for (const f of FARBEN[stil]) {
        const flaeche = stil === 'haende' ? f.laut : f.grund
        // Beim Stil Echo steht die Fußzeile in der lauten Farbe auf der dunklen.
        const [a, b] = stil === 'echo' ? [f.laut, f.tinte] : [f.tinte, flaeche]
        expect(kontrast(a, b), `${stil} ${f.grund}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('finden ihre Motive', () => {
    for (let k = 0; k < FARBEN_JE_STIL; k++) for (const n of ['haende-licht', 'haende-menge', 'chrom', 'tor', 'aura']) expect(MOTIVE[`${n}-${k}`], `${n}-${k}`).toBeTruthy()
  })
  it('sprengen ihr Feld auch mit acht langen Namen nicht', () => {
    for (let n = 1; n <= 8; n++) {
      const s = setzeLineup(lang.artists.slice(0, n), W - 112, 700, FETT, { max: 330, trenner: ' · ', verhaeltnis: 0.52 })
      expect(s.hoehe).toBeLessThanOrEqual(700.01)
      expect(s.zeilen.map((z) => z.text).join(' ').replaceAll(' · ', ' ')).toBe(lang.artists.slice(0, n).map((a) => a.name).join(' '))
    }
    expect(H).toBeGreaterThan(W)
  })
})

it('zeigt auf der Seite keine offenen Notizen', () => {
  expect(JSON.stringify(de)).not.toMatch(/TODO/)
})
