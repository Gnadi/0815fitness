import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ladeSchriften } from '../plakat/schrift'
import { Abend, Logo, Stapel } from './Landing'

const inseln: Record<string, (name: string) => ReactNode> = { logo: (n) => <Logo name={n} />, plakat: (n) => <Stapel name={n} />, abend: (n) => <Abend name={n} /> }
const wurzeln = new Map<Element, Root>()
let letzter = ''

/** Zeichnet Logo, Plakat und Timetable mit dem eingetippten Namen. */
export async function zeige(name: string) {
  letzter = name
  await ladeSchriften()
  if (letzter !== name) return
  for (const e of document.querySelectorAll<HTMLElement>('[data-insel]')) {
    let w = wurzeln.get(e)
    // Das fertige HTML ist hier nur ein Standbild. React ersetzt es beim ersten Zeichnen in einem Schritt.
    if (!w) wurzeln.set(e, w = createRoot(e))
    w.render(inseln[e.dataset.insel!](name))
  }
}
