// Fotografiert die 3D-Szene für Geräte, die sie nicht zeigen, und für die Zeit, bis sie geladen ist.
// Zuerst `npx vite --port 5199`, dann: node scripts/fahrt/standbilder.mjs <ordner für png>. Braucht Playwright.
// packen.py macht daraus AVIF. Die Ecken des Handys stehen danach in src/demo/taxi/lage.json.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

const ziel = process.argv[2]
const B = 1500, H = 1000
const SZENEN = {
  standplatz: { halt: 0 },
  laeutet: { halt: 0, laeutet: true },
  fahrt: { halt: 0, anteil: .5 },
  abholung: { halt: 1, gast: 'steigt' },
  einstieg: { halt: 1, gast: 'sitzt', innenlicht: true },
  ziel: { halt: 2, gast: 'sitzt' },
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const seite = await browser.newPage({ viewport: { width: B, height: H } })
await seite.goto('http://localhost:5199/scripts/fahrt/standbilder.html')
await seite.waitForFunction('window.fertig', null, { timeout: 90000 })
for (const [name, stand] of Object.entries(SZENEN)) {
  const { bild, ecken } = await seite.evaluate((s) => {
    const b = window.b
    let ecken
    b.beiBild = (e) => { ecken = e }
    b.setze({ gast: 'keiner', laeutet: false, innenlicht: false, handy: false, ...s })
    for (let i = 0; i < 8; i++) b.zeichne(.1)
    return { bild: b.maler.domElement.toDataURL('image/png'), ecken }
  }, stand)
  writeFileSync(`${ziel}/still_${name}.png`, Buffer.from(bild.split(',')[1], 'base64'))
  if (name === 'standplatz') writeFileSync(new URL('../../src/demo/taxi/lage.json', import.meta.url), `${JSON.stringify({ handy: ecken.map((e) => [+(e.x / B).toFixed(4), +(e.y / H).toFixed(4)]) })}\n`)
  console.log(name)
}
await browser.close()
