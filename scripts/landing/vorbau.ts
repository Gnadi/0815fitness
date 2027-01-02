import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, type Plugin, type ResolvedConfig, type Rollup } from 'vite'

/** Schriften, die im ersten Bildschirm der Landingpage stehen. */
const VORLADEN = ['special-gothic-latin-standard', 'instrument-serif-latin']
const MARKE = /<!--(landing|warteliste|datenschutz)-->/
type Modul = { html: (seite: string) => string }

/**
 * Setzt Landingpage, Warteliste und Datenschutz als fertiges HTML ein, beim Entwickeln wie beim Bauen. Sie sind dadurch sofort
 * da und brauchen weder React noch ein Skript. Die Maße der Plakatnamen kommen aus src/landing/masse.json.
 */
export function vorbau(): Plugin {
  let konfig: ResolvedConfig
  let fertig: Promise<Modul> | undefined
  const baue = async () => {
    const aus = await build({
      configFile: false, root: konfig.root, mode: konfig.mode, logLevel: 'warn', plugins: [react()],
      build: { ssr: 'src/landing/html.tsx', write: false },
    }) as Rollup.RollupOutput
    const ziel = new URL('../../node_modules/.vorbau/', pathToFileURL(konfig.root + '/scripts/landing/'))
    mkdirSync(ziel, { recursive: true })
    const datei = new URL(`html-${Date.now()}.mjs`, ziel)
    writeFileSync(datei, (aus.output[0] as Rollup.OutputChunk).code)
    return await import(datei.href) as Modul
  }
  return {
    name: 'landing-vorbau',
    configResolved(k) { konfig = k },
    transformIndexHtml: {
      order: 'post',
      async handler(seite, { server, bundle }) {
        const name = MARKE.exec(seite)?.[1]
        if (!name) return
        if (server) {
          const { html } = await server.ssrLoadModule('/src/landing/html.tsx') as Modul
          return seite.replace(MARKE, () => html(name))
        }
        fertig ??= baue()
        const inhalt = (await fertig).html(name)
        const namen = Object.keys(bundle ?? {})
        for (const [, datei] of inhalt.matchAll(/="\/(assets\/[^"]+)"/g)) if (!namen.includes(datei)) throw new Error(`Landingpage: ${datei} fehlt im Bau`)
        const laden = (name === 'landing' ? VORLADEN : VORLADEN.slice(0, 1)).map((v) => namen.find((n) => n.startsWith(`assets/${v}`) && n.endsWith('.woff2'))).filter((n) => n !== undefined)
          .map((n) => `<link rel="preload" href="${konfig.base}${n}" as="font" type="font/woff2" crossorigin />`).join('\n    ')
        return seite.replace('</title>', `</title>\n    ${laden}`).replace(MARKE, () => inhalt.replaceAll('="/assets/', `="${konfig.base}assets/`))
      },
    },
  }
}
