import { useEffect, useRef, useState } from 'react'
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

type Punkt = [number, number]
export interface Auto { id: string; lng: number; lat: number; kurs: number; kuerzel?: string; matt?: boolean; ich?: boolean; lack?: string }
export interface Nadel { id: string; lng: number; lat: number; name: string; art: 'start' | 'ziel' | 'wahl' }

interface Eigenschaften {
  stil: 'hell' | 'dunkel'
  beschreibung: string
  linie: Punkt[]
  autos: Auto[]
  nadeln: Nadel[]
  /** Ändert sich dieser Wert, rückt die Karte `rahmen` ins Bild. Sonst bleibt sie, wo man sie hingeschoben hat. */
  rahmenSchluessel: string
  rahmen: Punkt[]
  rand: { top: number; bottom: number; left: number; right: number }
  beiNadel?: (id: string) => void
}

const STIL = { hell: 'https://tiles.openfreemap.org/styles/positron', dunkel: 'https://tiles.openfreemap.org/styles/dark' }
const LINIENFARBE = { hell: '#161a1d', dunkel: '#ffc400' }

const linieAls = (linie: Punkt[]): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linie.length > 1 ? linie : [] } })

const AUTO_SVG = `<svg viewBox="0 0 24 44" width="24" height="44"><rect x="2" y="1" width="20" height="42" rx="7" class="lack"/><path d="M5 13q7-4 14 0l-1.500 6h-11z M6.500 33h11l1 4q-6.500 2.500-13 0z" class="glas"/><rect x="8" y="22" width="8" height="5" rx="1.500" class="schild"/></svg>`

/** Der dunkle Kartenstil ist im Auto kaum zu lesen: Straßen und Wasser heben sich hier deutlicher ab. */
function helleStrassen(m: MapLibre) {
  const farben: Record<string, [eigenschaft: 'background-color' | 'fill-color' | 'line-color', wert: string]> = {
    background: ['background-color', '#14181c'],
    water: ['fill-color', '#1c3140'],
    highway_minor: ['line-color', '#323a42'],
    highway_major_inner: ['line-color', '#4a545e'],
    highway_major_subtle: ['line-color', '#3c454d'],
    highway_motorway_inner: ['line-color', '#66727d'],
    highway_motorway_subtle: ['line-color', '#4a545e'],
  }
  for (const [ebene, [eigenschaft, wert]] of Object.entries(farben)) {
    if (m.getLayer(ebene)) m.setPaintProperty(ebene, eigenschaft, wert)
  }
}

interface AutoAufKarte { marker: Marker; ist: Auto; soll: Auto; dreh: HTMLElement }

export function Karte(p: Eigenschaften) {
  const flaeche = useRef<HTMLDivElement>(null)
  const karte = useRef<MapLibre | null>(null)
  const autos = useRef(new Map<string, AutoAufKarte>())
  const nadeln = useRef(new Map<string, Marker>())
  const [bereit, setBereit] = useState(false)
  const [fehler, setFehler] = useState(false)
  const beiNadel = useRef(p.beiNadel)
  useEffect(() => { beiNadel.current = p.beiNadel })

  useEffect(() => {
    let m: MapLibre
    try {
      m = new MapLibre({
        container: flaeche.current!, style: STIL[p.stil], center: [14.29, 48.3], zoom: 11.5,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxPitch: 0,
      })
    } catch {
      // Ohne WebGL gibt es keine Karte; bestellen und fahren geht trotzdem.
      setFehler(true)
      return
    }
    karte.current = m
    m.touchZoomRotate.disableRotation()
    m.on('load', () => {
      if (p.stil === 'dunkel') helleStrassen(m)
      m.addSource('strecke', { type: 'geojson', data: linieAls([]) })
      m.addLayer({ id: 'strecke-rand', type: 'line', source: 'strecke', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.stil === 'hell' ? '#ffffff' : '#14181c', 'line-width': 9 } })
      m.addLayer({ id: 'strecke', type: 'line', source: 'strecke', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LINIENFARBE[p.stil], 'line-width': 4.5 } })
      setBereit(true)
    })

    // Zwischen zwei Positionen gleiten die Autos, statt zu springen.
    let bild = 0
    const gleite = () => {
      for (const a of autos.current.values()) {
        const [dx, dy] = [a.soll.lng - a.ist.lng, a.soll.lat - a.ist.lat]
        if (Math.abs(dx) + Math.abs(dy) < 1e-7) continue
        // Weiter weg als rund 2 km: neue Demo oder anderer Fahrer, also hinsetzen statt quer durch die Stadt fliegen.
        const t = Math.hypot(dx, dy) > 0.02 ? 1 : 0.18
        const drehung = ((a.soll.kurs - a.ist.kurs + 540) % 360) - 180
        a.ist = { ...a.soll, lng: a.ist.lng + dx * t, lat: a.ist.lat + dy * t, kurs: a.ist.kurs + drehung * t }
        a.marker.setLngLat([a.ist.lng, a.ist.lat])
        a.dreh.style.transform = `rotate(${a.ist.kurs}deg)`
      }
      bild = requestAnimationFrame(gleite)
    }
    bild = requestAnimationFrame(gleite)

    const autoMarker = autos.current
    const nadelMarker = nadeln.current
    return () => {
      cancelAnimationFrame(bild)
      autoMarker.clear()
      nadelMarker.clear()
      karte.current = null
      setBereit(false)
      m.remove()
    }
  }, [p.stil])

  useEffect(() => {
    if (bereit) karte.current?.getSource<GeoJSONSource>('strecke')?.setData(linieAls(p.linie))
  }, [bereit, p.linie])

  useEffect(() => {
    const m = karte.current
    if (!m) return
    const da = new Set(p.autos.map((a) => a.id))
    for (const [id, a] of autos.current) if (!da.has(id)) { a.marker.remove(); autos.current.delete(id) }
    for (const auto of p.autos) {
      let a = autos.current.get(auto.id)
      if (!a) {
        const element = document.createElement('div')
        element.innerHTML = `<span class="auto-dreh">${AUTO_SVG}</span><span class="auto-name"></span>`
        a = { marker: new Marker({ element }).setLngLat([auto.lng, auto.lat]).addTo(m), ist: auto, soll: auto, dreh: element.querySelector('.auto-dreh')! }
        a.dreh.style.transform = `rotate(${auto.kurs}deg)`
        autos.current.set(auto.id, a)
      }
      a.soll = auto
      const element = a.marker.getElement()
      element.classList.add('auto')
      element.style.setProperty('--autolack', auto.lack ?? '#fff')
      element.classList.toggle('matt', Boolean(auto.matt))
      element.classList.toggle('ich', Boolean(auto.ich))
      element.querySelector('.auto-name')!.textContent = auto.kuerzel ?? ''
    }
  }, [p.autos, bereit])

  useEffect(() => {
    const m = karte.current
    if (!m) return
    for (const n of nadeln.current.values()) n.remove()
    nadeln.current.clear()
    for (const n of p.nadeln) {
      const element = document.createElement(n.art === 'wahl' ? 'button' : 'div')
      element.className = `nadel ${n.art}`
      if (n.art === 'wahl') {
        element.setAttribute('aria-label', n.name)
        element.title = n.name
        element.addEventListener('click', () => beiNadel.current?.(n.id))
      } else element.innerHTML = `<i></i><b></b>`
      if (n.art !== 'wahl') element.querySelector('b')!.textContent = n.name
      nadeln.current.set(n.id + n.art, new Marker({ element }).setLngLat([n.lng, n.lat]).addTo(m))
    }
  }, [p.nadeln, bereit])

  const { top, bottom, left, right } = p.rand
  useEffect(() => {
    const m = karte.current
    if (!m || !p.rahmen.length) return
    const grenzen = p.rahmen.reduce((b, x) => b.extend(x), new LngLatBounds(p.rahmen[0], p.rahmen[0]))
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Auf kleinen Bildschirmen darf der Rand die Karte nicht ganz aufbrauchen.
    const { clientHeight: h, clientWidth: b } = m.getContainer()
    const passt = { top: Math.min(top, h * 0.1), bottom: Math.min(bottom, h * 0.74), left: Math.min(left, b * 0.68), right: Math.min(right, b * 0.25) }
    m.fitBounds(grenzen, { padding: passt, maxZoom: 14.5, duration: ruhig ? 0 : 700 })
    // Der Rahmen selbst ändert sich mit jeder Position; neu ausrichten soll nur ein neuer Schlüssel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.rahmenSchluessel, top, bottom, left, right, bereit])

  return (
    <div className="karte" role="region" aria-label={p.beschreibung}>
      <div ref={flaeche} className="karte-flaeche" />
      {fehler && <p className="karte-fehler">Die Karte lässt sich hier nicht anzeigen. Bestellen funktioniert trotzdem.</p>}
    </div>
  )
}
