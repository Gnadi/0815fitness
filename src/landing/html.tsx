import { renderToStaticMarkup } from 'react-dom/server'
import { nimmMasse } from '../plakat/satz'
import { Landing } from './Landing'
import masse from './masse.json'
import { Recht, Warteliste } from './Seiten'

const SEITEN = { landing: Landing, warteliste: Warteliste, datenschutz: Recht }
export type Seite = keyof typeof SEITEN

/** Eine Seite als fertiges HTML. Fehlt ein Maß, wären die Namen auf den Plakaten falsch gesetzt, deshalb bricht der Bau dann ab. */
export function html(seite: Seite = 'landing'): string {
  const fehlend = nimmMasse(masse)
  const Inhalt = SEITEN[seite]
  const aus = renderToStaticMarkup(<Inhalt />)
  if (fehlend.size) throw new Error(`In src/landing/masse.json fehlen ${fehlend.size} Maße, zum Beispiel „${[...fehlend][0]}“. Hilfe: node scripts/landing/messen.ts`)
  return aus
}
