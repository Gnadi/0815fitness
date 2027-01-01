// Schreibt das Logo als Dateien: node scripts/logo/bauen.ts
// Die PNGs rendert Chromium über Playwright. Fehlt es, entstehen nur die SVGs.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { HOCH, STAPEL, stapel, symbol, zeile, ZEILE_MASS } from '../../src/marke/marke.ts'

const TINTE = '#16081f'
const wurzel = new URL('../../', import.meta.url)
const svg = (b: number, h: number, inhalt: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}">${inhalt}</svg>\n`
const pfad = (d: string, mehr = '') => `<path fill-rule="evenodd" d="${d}"${mehr}/>`
// Das C steht auf einer Kachel von 200, optisch mittig.
const kachel = (rund: number) => svg(200, 200, `<rect width="200" height="200" rx="${rund}" fill="${TINTE}"/>${pfad(symbol(), ` fill="#fff" transform="translate(45 ${(200 - HOCH) / 2})"`)}`)

const dateien: Record<string, string> = {
  'public/icon.svg': kachel(44),
  'docs/logo/creators.svg': svg(STAPEL.b, STAPEL.h, pfad(stapel(), ` fill="${TINTE}"`)),
  'docs/logo/creators-weiss.svg': svg(STAPEL.b, STAPEL.h, pfad(stapel(), ' fill="#fff"')),
  'docs/logo/creators-zeile.svg': svg(ZEILE_MASS.b, ZEILE_MASS.h, pfad(zeile(), ` fill="${TINTE}"`)),
}
for (const [name, inhalt] of Object.entries(dateien)) writeFileSync(new URL(name, wurzel), inhalt)

try {
  const { chromium } = createRequire(import.meta.url)('playwright')
  const browser = await chromium.launch()
  const male = async (inhalt: string, b: number, h: number, ziel: string) => {
    const seite = await browser.newPage({ viewport: { width: b, height: h } })
    await seite.setContent(`<style>body{margin:0}svg{display:block;width:${b}px;height:${h}px}</style>${inhalt}`)
    await seite.screenshot({ path: new URL(ziel, wurzel).pathname, omitBackground: true })
  }
  // iOS rundet die Ecken selbst, deshalb eine volle Fläche.
  await male(kachel(0), 180, 180, 'public/apple-touch-icon.png')
  await male(dateien['docs/logo/creators.svg'], 1800, Math.round((1800 * STAPEL.h) / STAPEL.b), 'docs/logo/creators.png')
  await browser.close()
} catch (e) {
  console.warn('PNGs nicht erneuert:', (e as Error).message)
}
