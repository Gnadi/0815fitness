import { useEffect, useRef } from 'react'

/** Neuer Schritt, neuer Inhalt: wieder oben anfangen, auch mit der Tastatur, wenn der gedrückte Knopf verschwunden ist. */
export function useOben(schritt: string) {
  const ref = useRef<HTMLDivElement>(null)
  const hatte = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const merke = () => { hatte.current = true }
    const vergiss = (e: FocusEvent) => { if (e.relatedTarget && !el.contains(e.relatedTarget as Node)) hatte.current = false }
    el.addEventListener('focusin', merke)
    el.addEventListener('focusout', vergiss)
    return () => { el.removeEventListener('focusin', merke); el.removeEventListener('focusout', vergiss) }
  }, [])
  useEffect(() => {
    ref.current?.scrollTo(0, 0)
    if (hatte.current && document.activeElement === document.body) ref.current?.focus({ preventScroll: true })
  }, [schritt])
  return ref
}

/** Hält den Bildschirm an, solange jemand auf das Auto wartet. Manche Browser können das nicht, dann eben nicht. */
export function useWach(an: boolean) {
  useEffect(() => {
    if (!an || !('wakeLock' in navigator)) return
    let sperre: WakeLockSentinel | undefined
    let weg = false
    const hole = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then((s) => { if (weg) void s.release(); else sperre = s }).catch(() => {})
    }
    hole()
    // Beim Wechsel in eine andere App gibt das Handy die Sperre von selbst frei.
    document.addEventListener('visibilitychange', hole)
    return () => {
      weg = true
      document.removeEventListener('visibilitychange', hole)
      void sperre?.release()
    }
  }, [an])
}

/** Was im Tab steht, während man in einer anderen App ist. Danach steht dort wieder der alte Titel. */
export function useTitel(text: string | undefined) {
  useEffect(() => {
    if (!text) return
    const vorher = document.title
    document.title = text
    return () => { document.title = vorher }
  }, [text])
}
