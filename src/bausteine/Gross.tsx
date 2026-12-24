import { useLayoutEffect, useRef, type CSSProperties } from 'react'

/**
 * Das große Wort am Schild. Kurze Wörter laufen breit, lange schmal (Breitenachse der Schrift), damit jedes
 * dieselbe Fläche füllt wie die Schrift auf einem echten Dachschild.
 */
export function Gross({ text, als: Als = 'p', vorlesen }: { text: string; als?: 'h1' | 'h2' | 'p'; vorlesen?: string }) {
  const wort = useRef<HTMLSpanElement>(null)
  // Buchstaben mit geradem Stamm stehen in der Schrift weiter innen als runde. Hier beginnen alle an derselben Kante.
  const rueck = /^[BDFHLNR1]/.test(text) ? -0.08 : /^J/.test(text) ? -0.02 : -0.045
  const breite = Math.round(Math.min(125, Math.max(62, 640 / Math.max(3, text.length))))

  // Breite je Schriftgröße messen; das Einpassen selbst macht dann CSS, auch wenn sich das Fenster ändert.
  useLayoutEffect(() => {
    const el = wort.current
    if (!el) return
    let weg = false
    const miss = () => {
      if (weg) return
      const jeEm = el.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize)
      if (jeEm > 0) el.parentElement!.style.setProperty('--passt', `${(97 / jeEm).toFixed(2)}cqi`)
    }
    miss()
    void document.fonts.ready.then(miss)
    return () => { weg = true }
  }, [text, breite])

  return (
    <Als className="gross" style={{ '--breite': `${breite}%`, '--rueck': `${rueck}em` } as CSSProperties}>
      <span ref={wort} aria-hidden={vorlesen ? true : undefined}>{text}</span>
      {vorlesen && <span className="nur-vorlesen">{vorlesen}</span>}
    </Als>
  )
}
