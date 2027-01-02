import { useEffect, useRef, useState } from 'react'
import { BETREIBER } from '../config/betreiber'
import { breitenVon, GRUNDFORM, STAPEL, stapel, zeile as inZeile, ZEILE_MASS } from './marke'

/** Lässt die Buchstaben zur neuen Breite gleiten. */
function useGleiten(ziel: readonly number[]): readonly number[] {
  const [jetzt, setze] = useState(ziel)
  const stand = useRef(ziel)
  const schluessel = ziel.join()
  useEffect(() => {
    const von = stand.current
    if (von.join() === schluessel) return
    const nimm = (b: readonly number[]) => { stand.current = b; setze(b) }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { nimm(ziel); return }
    const start = performance.now()
    let bild = requestAnimationFrame(function weiter(zeit) {
      const k = Math.min(1, Math.max(0, (zeit - start) / 380))
      const e = 1 - (1 - k) ** 4
      nimm(k === 1 ? ziel : ziel.map((b, i) => von[i] + (b - von[i]) * e))
      if (k < 1) bild = requestAnimationFrame(weiter)
    })
    return () => cancelAnimationFrame(bild)
  }, [schluessel])
  return jetzt
}

/** Das Logo in der Schriftfarbe. Mit `namen` richten sich die Buchstaben nach dem Line-up, `zeile` setzt alle acht nebeneinander. */
export function Marke({ namen, zeile, className }: { namen?: readonly string[]; zeile?: boolean; className?: string }) {
  const breiten = useGleiten(namen ? breitenVon(namen) : GRUNDFORM)
  const m = zeile ? ZEILE_MASS : STAPEL
  return <svg className={className} viewBox={`0 0 ${m.b} ${m.h}`} role="img" aria-label={BETREIBER.name}><path fill="currentColor" fillRule="evenodd" d={(zeile ? inZeile : stapel)(breiten)} /></svg>
}
