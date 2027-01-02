// Misst im Browser, wie breit die Namen auf den Plakaten der Landingpage sind, und schreibt src/landing/masse.json.
// Nötig nach Änderungen an den Plakaten, ihren Schriften oder den Namen dort: node scripts/landing/messen.ts
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const wurzel = new URL('../../', import.meta.url)
const server = await createServer({ configFile: false, root: wurzel.pathname, plugins: [react()], logLevel: 'error', server: { port: 5199 } })
await server.listen()
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
try {
  const seite = await browser.newPage()
  seite.on('pageerror', (e: Error) => console.error(e.message))
  await seite.goto(`${server.resolvedUrls!.local[0]}scripts/landing/messen.html`)
  await seite.waitForFunction('window.masse', null, { timeout: 30_000 })
  const masse = await seite.evaluate('window.masse') as Record<string, number>
  const zeilen = Object.keys(masse).sort().map((k) => `  ${JSON.stringify(k)}: ${masse[k]}`)
  writeFileSync(new URL('src/landing/masse.json', wurzel), `{\n${zeilen.join(',\n')}\n}\n`)
  console.log(`${zeilen.length} Maße geschrieben`)
} finally {
  await browser.close()
  await server.close()
}
