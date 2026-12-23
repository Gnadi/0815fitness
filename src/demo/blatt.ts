import { useEffect, useRef, useState } from 'react'

/** Misst das Blatt über der Karte, damit die Karte Strecke und Auto daneben oder darüber zeigt. */
export function useBlatt(breit: boolean, bildschirm: string) {
  const ref = useRef<HTMLElement>(null)
  const [hoehe, setHoehe] = useState(320)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Auf 40 px gerundet, damit die Karte nicht bei jeder kleinen Änderung nachrückt.
    const beobachter = new ResizeObserver(() => setHoehe(Math.round(el.offsetHeight / 40) * 40))
    beobachter.observe(el)
    return () => beobachter.disconnect()
  }, [])
  // Neuer Schritt, neuer Inhalt: wieder oben anfangen.
  useEffect(() => { ref.current?.scrollTo(0, 0) }, [bildschirm])
  const rand = breit ? { top: 70, bottom: 70, left: 430, right: 110 } : { top: 60, bottom: hoehe + 40, left: 40, right: 95 }
  return { ref, rand }
}
