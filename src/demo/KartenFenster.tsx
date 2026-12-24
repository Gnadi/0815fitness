import { lazy, Suspense, useState, type ComponentProps } from 'react'
import type { Karte as KarteTyp } from '../bausteine/Karte'

// Die Karte ist Beiwerk und wiegt am meisten: Sie lädt erst, wenn jemand sie sehen will.
const Karte = lazy(() => import('../bausteine/Karte').then((m) => ({ default: m.Karte })))
const RAND = { top: 40, bottom: 40, left: 40, right: 95 }

export function KartenFenster({ titel, ...p }: { titel: string } & Omit<ComponentProps<typeof KarteTyp>, 'rand'>) {
  const [offen, setOffen] = useState(false)
  return (
    <div className="kartenfenster">
      <button type="button" className="knopf still breit" aria-expanded={offen} onClick={() => setOffen(!offen)}>{offen ? 'Karte schließen' : titel}</button>
      {offen && <div className={`fenster ${p.stil}`}><Suspense fallback={<p className="laedt">Karte wird geladen …</p>}><Karte {...p} rand={RAND} /></Suspense></div>}
    </div>
  )
}
