import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ladeSchriften } from '../plakat/schrift'
import type { StilId } from '../shared/stile'
import { Abend, farben, Logo, Stapel, Stile } from './Landing'

let name = ''
let stil: StilId | undefined
const inseln: Record<string, () => ReactNode> = {
  logo: () => <Logo name={name} />,
  plakat: () => <Stapel name={name} stil={stil} />,
  abend: () => <Abend name={name} />,
  stile: () => <Stile name={name} stil={stil} waehle={waehle} />,
}
const wurzeln = new Map<Element, Root>()

function zeichne(wahl: string) {
  for (const e of document.querySelectorAll<HTMLElement>(wahl)) {
    let w = wurzeln.get(e)
    // Das fertige HTML ist hier nur ein Standbild. React ersetzt es beim ersten Zeichnen in einem Schritt.
    if (!w) wurzeln.set(e, w = createRoot(e))
    w.render(inseln[e.dataset.insel!]())
  }
}

/** Zeichnet Logo, Plakat, Stile und Timetable mit dem eingetippten Namen. */
export async function zeige(neu: string) {
  name = neu
  await ladeSchriften()
  if (name === neu) zeichne('[data-insel]')
}

export async function stile() {
  await ladeSchriften()
  zeichne('[data-insel="stile"]')
}

/** Der ausgesuchte Stil gilt für das Plakat und färbt die ganze Seite um. */
function waehle(neu: StilId) {
  stil = neu
  const seite = document.querySelector<HTMLElement>('.landing')
  for (const [k, v] of Object.entries(farben(stil))) seite?.style.setProperty(k, v)
  zeichne('[data-insel="plakat"], [data-insel="stile"]')
}
