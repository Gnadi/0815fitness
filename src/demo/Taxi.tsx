import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import lage from './taxi/lage.json'
import { aufEcken, standbild, szene, type Punkt } from './szene'
import { grafikwunsch, tue } from './speicher'
import { dauerVon } from './fahrt/strecke'
import type { Buehne } from './fahrt/buehne'
import type { Welt } from './welt'

const BILDER = import.meta.glob<string>('./taxi/*.avif', { eager: true, query: '?url', import: 'default' })
const NAMEN = ['standplatz', 'laeutet', 'fahrt', 'abholung', 'einstieg', 'ziel'] as const
const FORMAT = 3 / 2
const RUHIG = window.matchMedia('(prefers-reduced-motion: reduce)')
type Ecken = [Punkt, Punkt, Punkt, Punkt]

/** Größe eines Elements in Pixeln. 0, solange noch nicht gemessen ist. */
function useGroesse() {
  const ref = useRef<HTMLDivElement>(null)
  const [groesse, setGroesse] = useState({ b: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const waechter = new ResizeObserver(() => setGroesse({ b: el.clientWidth, h: el.clientHeight }))
    waechter.observe(el)
    return () => waechter.disconnect()
  }, [])
  return [ref, groesse] as const
}

/** Die 3D-Szene kommt nur, wenn niemand weniger Bewegung oder weniger Daten verlangt. */
const mitGrafik = () => grafikwunsch !== 'aus' && typeof DecompressionStream === 'function'
  && !RUHIG.matches && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/**
 * Der Blick vom Fahrersitz. Das Handy in der Halterung ist die echte App. Zum Drücken kommt es groß nach vorn,
 * beim Fahren steckt es klein in der Halterung und nimmt nichts an. Rundherum läuft die 3D-Szene, man kann sich umschauen.
 * Bis sie geladen ist, und auf Geräten, die sie nicht schaffen, steht dort ein Standbild.
 */
export function Taxi({ w, melde, children }: { w: Welt; melde: (text: string) => void; children: ReactNode }) {
  const s = szene(w)
  const rollt = s.faehrt !== undefined
  const [ref, { b, h }] = useGroesse()
  const leinwand = useRef<HTMLDivElement>(null)
  const [will, setWill] = useState(mitGrafik)
  const [buehne, setBuehne] = useState<Buehne>()
  const [genommen, setGenommen] = useState(false)
  const [nah, setNah] = useState(false)
  const [hatGeschaut, setHatGeschaut] = useState(false)
  const [weggeschaut, setWeggeschaut] = useState(false)
  const soll = s.handy || (genommen && !rollt)
  const laeutet = s.innen === 'gelb'

  // Jede Fahrt führt zum nächsten Halteplatz. „Von vorn“ beginnt wieder beim ersten.
  const [halt, setHalt] = useState(0)
  const [rollte, setRollte] = useState(rollt)
  if (rollte !== rollt) {
    setRollte(rollt)
    if (!rollt) setHalt(w.fahrten.length ? halt + 1 : 0)
  } else if (!rollt && !w.fahrten.length && halt) setHalt(0)

  useEffect(() => {
    if (!soll) return setNah(false)
    // Beim Läuten sieht man zuerst, wie es im Auto gelb wird. Nach dem Einparken schaut man zuerst hinaus.
    const t = setTimeout(() => setNah(true), genommen ? 0 : laeutet ? 1500 : buehne ? 1300 : 600)
    return () => clearTimeout(t)
  }, [soll, laeutet, genommen, buehne])
  useEffect(() => { if (rollt) setGenommen(false) }, [rollt])

  // ── 3D-Szene ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const platz = leinwand.current
    if (!will || !platz) return
    // Eine Leinwand gehört für immer zu ihrer Szene. Jeder neue Versuch braucht eine frische.
    const el = document.createElement('canvas')
    platz.append(el)
    let weg = false, fertig: Buehne | undefined
    import('./fahrt/buehne').then((m) => m.Buehne.lade(el, { software: grafikwunsch === 'an' })).then((neu) => {
      if (weg) return neu.schliesse()
      fertig = neu
      neu.beiFehler = (grund) => { console.warn(`3D-Szene aus: ${grund}`); setWill(false) }
      setBuehne(neu)
    }).catch(() => { if (!weg) setWill(false) })
    return () => {
      weg = true
      setBuehne(undefined)
      fertig?.schliesse()
      el.remove()
    }
  }, [will])
  const dauer = dauerVon(halt)
  useEffect(() => {
    const zeit = buehne ? Math.round(dauer * 1000) : undefined
    if (!rollt && w.fahrzeit !== zeit) tue((x) => ({ ...x, fahrzeit: zeit }))
  }, [buehne, dauer, rollt, w.fahrzeit])
  useEffect(() => () => { tue((x) => ({ ...x, fahrzeit: undefined })) }, [])
  useEffect(() => { buehne?.setze({ halt, anteil: s.faehrt, dauer, gast: s.gast, laeutet, innenlicht: s.innen === 'tuer', handy: nah }) }, [buehne, halt, s.faehrt, dauer, s.gast, laeutet, s.innen, nah])
  useEffect(() => { buehne?.groesse(b, h) }, [buehne, b, h])

  // ── Das Handy ──────────────────────────────────────────────────────────────
  // Das Standbild füllt die Fläche. Am schmalen Handy sieht man das halbe Lenkrad und die ganze Halterung.
  const breite = Math.max(b, h * FORMAT)
  const links = Math.max(0, Math.min(breite - b, Math.max(breite * .72 - b, (breite - b) * .3)))
  const oben = (h - breite / FORMAT) * .4
  // Hat man das Handy selbst genommen, steht darunter der Knopf zum Zurückstecken.
  const unten = !s.handy ? 54 : 0
  const [hb, hh] = [Math.min(b - 10, 430), Math.min(h - unten - (h > 620 ? 60 : h > 500 ? 28 : 8), 860)]
  const hx = b > 760 ? Math.min(b * .6 - hb / 2, b - hb - 24) : (b - hb) / 2
  const hy = h - hh - unten - (b > 760 ? 24 : 4)

  const handy = useRef<HTMLDivElement>(null)
  const nimm = useRef<HTMLButtonElement>(null)
  /** Wo das Handy steckt, wie weit es schon nach vorn gekommen ist und wie sehr die 3D-Szene schon zählt. */
  const flug = useRef({ nah: 0, szene: 0, zeit: 0, steckt: null as Ecken | null })
  const masse = useRef({ nah, hb, hh, hx, hy, still: [] as unknown as Ecken })
  masse.current = { nah, hb, hh, hx, hy, still: lage.handy.map(([x, y]) => ({ x: x! * breite - links, y: y! * breite / FORMAT + oben })) as Ecken }

  const lege = useCallback((ecken: Ecken | null, jetzt: number) => {
    const el = handy.current, f = flug.current, m = masse.current
    if (!el || m.hb < 20) return
    const dt = RUHIG.matches ? 1 : Math.min(.1, (jetzt - f.zeit) / 1000)
    f.zeit = jetzt
    f.nah = m.nah ? Math.min(1, f.nah + dt / .5) : Math.max(0, f.nah - dt / .5)
    f.szene = Math.min(1, f.szene + dt / .6)
    if (ecken) f.steckt = ecken
    const mische = (a: Ecken, c: Ecken, t: number) => a.map((p, i) => ({ x: p.x + (c[i]!.x - p.x) * t, y: p.y + (c[i]!.y - p.y) * t })) as Ecken
    const steckt = mische(m.still, f.steckt ?? m.still, f.steckt ? f.szene : 0)
    const weich = 1 - (1 - f.nah) ** 3
    // In der Halterung hat die App die Form des Handys, groß nutzt sie den ganzen Platz.
    const [eb, eh] = f.nah ? [m.hb, m.hh] : [380, 760]
    const vorn: Ecken = [{ x: m.hx, y: m.hy }, { x: m.hx + m.hb, y: m.hy }, { x: m.hx + m.hb, y: m.hy + m.hh }, { x: m.hx, y: m.hy + m.hh }]
    const e = mische(steckt, vorn, weich)
    el.style.width = `${eb}px`
    el.style.height = `${eh}px`
    el.style.transform = f.nah === 1 ? `translate(${m.hx}px,${m.hy}px)` : aufEcken(eb, eh, e)
    el.style.visibility = ecken || f.nah || !f.steckt ? '' : 'hidden'
    if (nimm.current) Object.assign(nimm.current.style, { left: `${Math.min(e[0].x, e[3].x)}px`, top: `${e[0].y}px`, width: `${e[1].x - e[3].x}px`, height: `${e[2].y - e[0].y}px`, visibility: ecken || !f.steckt ? '' : 'hidden' })
  }, [])

  useEffect(() => {
    if (!buehne) return
    flug.current.szene = 0
    buehne.beiBild = (ecken, weg) => {
      lege(ecken, performance.now())
      setWeggeschaut(weg > 35)
    }
    buehne.starte()
    return () => { buehne.halteAn(); flug.current.steckt = null }
  }, [buehne, lege])
  // Ohne 3D-Szene gibt es keinen Takt je Bild. Dann bewegt sich nur das Handy, und nur, solange es unterwegs ist.
  useLayoutEffect(() => {
    if (buehne) return
    let lauf = 0
    flug.current.zeit = performance.now()
    const bild = (t: number) => {
      lege(null, t)
      if (flug.current.nah !== (nah ? 1 : 0)) lauf = requestAnimationFrame(bild)
    }
    bild(performance.now())
    return () => cancelAnimationFrame(lauf)
  }, [buehne, lege, nah, b, h, unten])

  // ── Umschauen ──────────────────────────────────────────────────────────────
  const zug = useRef<{ id: number; x: number; y: number; zieht: boolean } | null>(null)
  const greife = (e: PointerEvent) => {
    if (!buehne || e.button || (nah && handy.current?.contains(e.target as Node)) || (e.target as Element).closest('.schaltflaeche')) return
    zug.current = { id: e.pointerId, x: e.clientX, y: e.clientY, zieht: false }
  }
  const ziehe = (e: PointerEvent) => {
    const z = zug.current
    if (!z || z.id !== e.pointerId || !buehne) return
    const dx = e.clientX - z.x, dy = e.clientY - z.y
    // Ein Antippen des Handys zittert ein wenig und soll nicht als Umschauen zählen.
    if (!z.zieht) {
      if (Math.hypot(dx, dy) < 7) return
      z.zieht = true
      ref.current?.setPointerCapture(e.pointerId)
      setHatGeschaut(true)
    }
    z.x = e.clientX
    z.y = e.clientY
    buehne.schaue(dx, dy)
  }
  const lasse = () => {
    if (zug.current?.zieht) buehne?.lasseLos()
    zug.current = null
  }
  const taste = (e: KeyboardEvent) => {
    const weg = ({ ArrowLeft: [14, 0], ArrowRight: [-14, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] } as Record<string, [number, number]>)[e.key]
    if (!weg || !buehne || e.target !== e.currentTarget) return
    e.preventDefault()
    buehne.drehe(...weg)
    setHatGeschaut(true)
  }

  const bild = standbild(s)
  return (
    <div className="taxi" ref={ref} data-nah={nah ? '' : undefined} data-grafik={buehne ? '' : undefined} tabIndex={buehne ? 0 : undefined} role="group"
      aria-label={buehne ? 'Im Taxi. Mit den Pfeiltasten schaust du dich um.' : 'Im Taxi'} onPointerDown={greife} onPointerMove={ziehe} onPointerUp={lasse} onPointerCancel={lasse} onKeyDown={taste}>
      <div className="blick" aria-hidden="true" style={{ width: breite, height: breite / FORMAT, left: -links, top: oben }}>
        {NAMEN.map((n) => <img key={n} className={n === bild ? 'zeigt' : undefined} src={BILDER[`./taxi/${n}.avif`]} alt="" decoding="async" draggable={false} />)}
      </div>
      <div className="leinwand" ref={leinwand} aria-hidden="true" />
      <div className="schleier" />
      {b > 0 && <>
        <div className="taxihandy" ref={handy} inert={!nah}><div className={laeutet && !nah ? 'laeutet' : undefined}>{children}</div></div>
        {!nah && <button type="button" className="nimm" ref={nimm} aria-label="Handy nehmen" onClick={() => (rollt ? melde('Während der Fahrt gibt es am Handy nichts zu drücken.') : setGenommen(true))} />}
        {nah && !s.handy && <button key="steck" type="button" className="steck schaltflaeche" onClick={() => setGenommen(false)}>Handy zurückstecken</button>}
        {!nah && buehne && weggeschaut && <button key="vorn" type="button" className="steck schaltflaeche" onClick={() => buehne.nachVorn()}>Nach vorn schauen</button>}
        {!nah && will && !weggeschaut && !hatGeschaut && <p className="schauhinweis">{buehne ? 'Zieh das Bild zur Seite, um dich umzuschauen.' : 'Die Straße wird geladen …'}</p>}
      </>}
    </div>
  )
}
