// Das Auto auf der Startseite: Ziehen dreht es, ein Doppelklick schickt es zum Parken ans Ende der Seite.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import type { Wagen } from '../shared/auto'
import type { Phase, Steuerung } from './steuerung'

/** Mit ?grafik=aus bleibt es beim Bild, mit ?grafik=an dreht es sich auch ohne Grafikchip. */
const WUNSCH = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('grafik')
function kann3d() {
  if (WUNSCH === 'aus') return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: WUNSCH !== 'an' })
    if (!gl) return false
    // Manche Browser melden die Berechnung ohne Grafikchip nur im Namen
    const name = gl.getExtension('WEBGL_debug_renderer_info')
    const software = !!name && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return (!software || WUNSCH === 'an') && 'DecompressionStream' in window
  } catch { return false }
}

export function useDrehauto(wagen: Wagen) {
  const seite = useRef<HTMLElement>(null), kopf = useRef<HTMLDivElement>(null), bahn = useRef<HTMLDivElement>(null), bucht = useRef<HTMLDivElement>(null), tafel = useRef<SVGSVGElement>(null)
  const steuerung = useRef<Steuerung>(undefined)
  const [lage, setLage] = useState<{ phase: Phase; dreht: boolean }>({ phase: 'oben', dreht: false })
  const [geht, setGeht] = useState(false)
  const [gedreht, setGedreht] = useState(false)
  const [laedt, setLaedt] = useState(false)
  const jetzt = useRef(wagen)
  useEffect(() => { jetzt.current = wagen })

  useEffect(() => { setGeht(kann3d()); return () => { steuerung.current?.schliesse(); steuerung.current = undefined } }, [])

  // Ein anderes Auto: oben zeigt wieder das Bild, unten wird umgeparkt
  useEffect(() => {
    const s = steuerung.current
    if (!s) return
    s.verstecke()
    void s.bereite(wagen).catch(() => undefined)
  }, [wagen.modell, wagen.farbe]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Holt Programm und 3D-Modell erst, wenn jemand nach dem Auto greift. */
  const hole = async () => {
    if (!steuerung.current) {
      const { Steuerung } = await import('./steuerung')
      steuerung.current ??= new Steuerung(
        () => seite.current && kopf.current && bahn.current ? { seite: seite.current, kopf: kopf.current, bahn: bahn.current, bucht: bucht.current } : undefined,
        (phase, dreht, gleich) => { const setze = () => setLage({ phase, dreht }); if (gleich) flushSync(setze); else setze() },
        () => tafel.current,
      )
    }
    await steuerung.current.bereite(jetzt.current)
    return steuerung.current
  }
  const nimm = async () => {
    setLaedt(true)
    try { const s = await hole(); return s.zeige() ? s : undefined } catch { setGeht(false); return undefined } finally { setLaedt(false) }
  }
  const fahre = async (nach: 'oben' | 'unten', vonUnten = false) => {
    const s = await nimm()
    if (!s || (nach === 'oben' ? s.phase !== 'unten' : s.phase !== 'oben')) return
    // Zuerst die Parklücke auf die Seite stellen, dann den Weg dorthin messen
    if (nach === 'unten') flushSync(() => setLage({ phase: 'hinunter', dreht: true }))
    s.losfahren(nach, vonUnten)
  }

  const zug = useRef<{ x: number; y: number; zuletzt: number; zeit: number; beginn: number; weit: boolean; bereit?: Steuerung; offen: number }>(undefined)
  const tipp = useRef({ zeit: 0, x: 0, y: 0 })
  const griff = {
    role: 'slider', tabIndex: 0, 'aria-label': 'Auto drehen', 'aria-valuemin': 0, 'aria-valuemax': 359, 'aria-valuenow': 0, 'aria-busy': laedt,
    onPointerEnter: () => { void hole().catch(() => undefined) },
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button || !e.isPrimary) return
      const griffEl = e.currentTarget
      griffEl.setPointerCapture(e.pointerId)
      const z = zug.current = { x: e.clientX, y: e.clientY, zuletzt: e.clientX, zeit: e.timeStamp, beginn: e.timeStamp, weit: false, bereit: undefined as Steuerung | undefined, offen: 0 }
      void nimm().then((s) => {
        if (!s) return
        z.bereit = s
        s.greife()
        // Was beim Laden schon gezogen wurde, gilt auch, selbst wenn der Finger schon weg ist
        if (z.offen) { s.drehe(z.offen, breite(griffEl)); setGedreht(true) }
        if (zug.current !== z) s.lasseLos(true)
      })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const z = zug.current
      if (!z) return
      const dx = e.clientX - z.zuletzt, dt = (e.timeStamp - z.zeit) / 1000
      if (Math.hypot(e.clientX - z.x, e.clientY - z.y) > 8) z.weit = true
      z.zuletzt = e.clientX
      z.zeit = e.timeStamp
      if (!z.bereit) { z.offen += dx; return }
      if (z.weit && !gedreht) setGedreht(true)
      z.bereit.drehe(dx, breite(e.currentTarget), Math.max(dt, .004))
      e.currentTarget.setAttribute('aria-valuenow', String(z.bereit.grad))
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const z = zug.current
      zug.current = undefined
      if (!z) return
      z.bereit?.lasseLos(e.timeStamp - z.zeit > 80)
      // Zweimal kurz an dieselbe Stelle tippen, mit Maus oder Finger
      const t = tipp.current
      if (z.weit || e.timeStamp - z.beginn > 400) { t.zeit = 0; return }
      if (t.zeit && z.beginn - t.zeit < 450 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 40) { t.zeit = 0; void fahre(lage.phase === 'unten' ? 'oben' : 'unten') }
      else tipp.current = { zeit: e.timeStamp, x: e.clientX, y: e.clientY }
    },
    onPointerCancel: () => { zug.current?.bereit?.lasseLos(true); zug.current = undefined },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const ziel = e.currentTarget, w = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (e.key === 'Enter') { e.preventDefault(); void fahre(lage.phase === 'unten' ? 'oben' : 'unten') }
      if (!w) return
      e.preventDefault()
      void nimm().then((s) => { if (!s) return; s.greife(); s.drehe(w * breite(ziel) / 26, breite(ziel)); setGedreht(true); ziel.setAttribute('aria-valuenow', String(s.grad)) })
    },
    onKeyUp: () => steuerung.current?.lasseLos(true),
  } as const

  return { ...lage, geht, gedreht, laedt, seite, kopf, bahn, bucht, tafel, griff, fahre }
}
const breite = (e: HTMLElement) => Math.min(e.clientWidth || 1, 760)
