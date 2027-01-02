import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { vorbau } from './scripts/landing/vorbau.ts'

// `npm run preview` schickt dieselben Header wie Vercel. So fällt eine zu strenge CSP hier auf und nicht erst online.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}
const kopfzeilen = Object.fromEntries(vercel.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map(({ key, value }) => [key, value])))

const ALT = /^\/(erstellen|plakatwand|ich|einlass|club|so-gehts|nacht\/[^/?]+)(?=\?|$)/

/** Macht lokal, was `redirects` und `rewrites` in vercel.json online machen: alte Adressen umleiten und alles unter /demo an die App geben. */
function seiten(): Plugin {
  const um = (req: IncomingMessage, res: ServerResponse, weiter: () => void) => {
    const url = req.url ?? '/'
    if (ALT.test(url)) { res.writeHead(307, { Location: `/demo${url}` }).end(); return }
    if (/^\/demo(\/[^.]*)?(\?|$)/.test(url)) req.url = '/demo/index.html'
    const eigene = /^\/(investoren|warteliste|datenschutz)(?=\?|$)/.exec(url)
    if (eigene) req.url = `/${eigene[1]}/index.html`
    weiter()
  }
  return { name: 'seiten', configureServer: (s) => { s.middlewares.use(um) }, configurePreviewServer: (s) => { s.middlewares.use(um) } }
}

export default defineConfig(({ mode }) => ({
  appType: 'mpa',
  plugins: [react(), seiten(), vorbau()],
  preview: { headers: kopfzeilen },
  build: { rollupOptions: { input: mode === 'vorschau' ? ['index.html'] : ['index.html', 'demo/index.html', 'investoren/index.html', 'warteliste/index.html', 'datenschutz/index.html'] } },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'] },
}))
