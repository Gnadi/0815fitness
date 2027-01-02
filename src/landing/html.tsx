import { renderToStaticMarkup } from 'react-dom/server'
import { nimmMasse } from '../plakat/satz'
import { Landing } from './Landing'
import masse from './masse.json'

/** Die Landingpage als fertiges HTML. Fehlt ein Maß, wären die Namen falsch gesetzt, deshalb bricht der Bau dann ab. */
export function html(): string {
  const fehlend = nimmMasse(masse)
  const aus = renderToStaticMarkup(<Landing />)
  if (fehlend.size) throw new Error(`In src/landing/masse.json fehlen ${fehlend.size} Maße, zum Beispiel „${[...fehlend][0]}“. Hilfe: node scripts/landing/messen.ts`)
  return aus
}
