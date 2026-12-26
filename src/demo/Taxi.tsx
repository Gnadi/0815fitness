import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import lage from './taxi/lage.json'
import { aufEcken, szene, type Halt, type Innen } from './szene'
import type { Welt } from './welt'
import film from './taxi/fahrt.mp4'
import filmWebm from './taxi/fahrt.webm'

const BILDER = import.meta.glob<string>('./taxi/*.avif', { eager: true, query: '?url', import: 'default' })
const bild = (name: string) => BILDER[`./taxi/${name}.avif`]
const FORMAT = 3 / 2
const INNEN: Innen[] = ['ruhe', 'gelb', 'tuer', 'gast']
const HALTE: Halt[] = ['standplatz', 'abholung', 'ziel']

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

/**
 * Der Blick vom Fahrersitz. Das Handy in der Halterung ist die echte App. Zum Drücken kommt es groß nach vorn,
 * beim Fahren steckt es klein in der Halterung und nimmt nichts an.
 */
export function Taxi({ w, melde, children }: { w: Welt; melde: (text: string) => void; children: ReactNode }) {
  const s = szene(w)
  const rollt = s.faehrt !== undefined
  const [ref, { b, h }] = useGroesse()
  const [genommen, setGenommen] = useState(false)
  const [nah, setNah] = useState(false)
  const soll = s.handy || (genommen && !rollt)
  const laeutet = s.innen === 'gelb'
  useEffect(() => {
    if (!soll) return setNah(false)
    // Beim Läuten sieht man zuerst, wie es im Auto gelb wird. Nach dem Einparken schaut man zuerst hinaus.
    const t = setTimeout(() => setNah(true), genommen ? 0 : laeutet ? 1500 : 600)
    return () => clearTimeout(t)
  }, [soll, laeutet, genommen])
  useEffect(() => { if (rollt) setGenommen(false) }, [rollt])

  // Das Bild füllt die Fläche. Am schmalen Handy sieht man das halbe Lenkrad und die ganze Halterung.
  const breite = Math.max(b, h * FORMAT)
  const links = Math.max(0, Math.min(breite - b, Math.max(breite * .72 - b, (breite - b) * .3)))
  const oben = (h - breite / FORMAT) * .4
  const ecken = lage.handy.map(([x, y]) => ({ x: x * breite - links, y: y * breite / FORMAT + oben })) as unknown as Parameters<typeof aufEcken>[2]
  // Hat man das Handy selbst genommen, steht darunter der Knopf zum Zurückstecken.
  const unten = !s.handy ? 54 : 0
  const [hb, hh] = nah ? [Math.min(b - 10, 430), Math.min(h - unten - (h > 620 ? 60 : h > 500 ? 28 : 8), 860)] : [380, 760]
  const hx = b > 760 ? Math.min(b * .6 - hb / 2, b - hb - 24) : (b - hb) / 2
  const hy = h - hh - unten - (b > 760 ? 24 : 4)
  const matrix = nah ? `matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,${hx},${hy},0,1)` : aufEcken(hb, hh, ecken)
  const knopf: CSSProperties = { left: Math.min(ecken[0].x, ecken[3].x), top: ecken[0].y, width: ecken[1].x - ecken[3].x, height: ecken[2].y - ecken[0].y }

  return (
    <div className="taxi" ref={ref} data-innen={s.innen} data-nah={nah ? '' : undefined}>
      {b > 0 && <>
        <div className="blick" aria-hidden="true" style={{ width: breite, height: breite / FORMAT, left: -links, top: oben }}>
          <Draussen halt={s.halt} faehrt={s.faehrt} />
          {INNEN.map((i) => <img key={i} className={i === s.innen || i === 'ruhe' ? 'zeigt' : undefined} src={bild(i)} alt="" decoding="async" />)}
        </div>
        <div className="schleier" />
        <div className="taxihandy" inert={!nah} style={{ width: hb, height: hh, transform: matrix }}><div className={laeutet && !nah ? 'laeutet' : undefined}>{children}</div></div>
        {!nah && <button type="button" className="nimm" style={knopf} aria-label="Handy nehmen" onClick={() => (rollt ? melde('Während der Fahrt gibt es am Handy nichts zu drücken.') : setGenommen(true))} />}
        {nah && !s.handy && <button type="button" className="steck" onClick={() => setGenommen(false)}>Handy zurückstecken</button>}
      </>}
    </div>
  )
}

/** Bewegtes Bild nur, wenn niemand weniger Bewegung oder weniger Daten verlangt. */
const mitFilm = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/** Was hinter der Scheibe liegt: ein Standbild am Straßenrand, beim Fahren die Schleife. */
function Draussen({ halt, faehrt }: { halt: Halt; faehrt?: number }) {
  const [bewegt] = useState(mitFilm)
  const video = useRef<HTMLVideoElement>(null)
  const rollt = faehrt !== undefined
  // Anfahren und Bremsen: Am Anfang und am Ende läuft die Schleife langsamer.
  const tempo = !rollt ? 0 : faehrt < .12 || faehrt > .9 ? .4 : faehrt < .22 || faehrt > .8 ? .7 : 1
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (tempo) {
      v.playbackRate = tempo
      // Verbietet der Browser das Abspielen, bleibt das erste Bild stehen.
      void v.play().catch(() => {})
      return
    }
    const t = setTimeout(() => v.pause(), 500)
    return () => clearTimeout(t)
  }, [tempo])
  return (
    <div className="draussen">
      {HALTE.map((x) => <img key={x} className={x === halt ? 'zeigt' : undefined} src={bild(x)} alt="" decoding="async" />)}
      <img className={rollt ? 'zeigt' : undefined} src={bild('fahrt')} alt="" decoding="async" />
      {bewegt && <video ref={video} className={rollt ? 'zeigt' : undefined} muted loop playsInline disablePictureInPicture preload="auto"><source src={film} type="video/mp4" /><source src={filmWebm} type="video/webm" /></video>}
    </div>
  )
}
