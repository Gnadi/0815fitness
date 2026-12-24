import { useEffect, useRef, useState } from 'react'
import { Map as MapLibre, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { merkeOrt } from '../demo/karte-daten'
import { beschreibe, EINSATZGEBIET, ladeAdressen, type Adressbuch } from './adressbuch'

setWorkerUrl(workerUrl)

interface Eigenschaften {
  lng: number; lat: number; zoom: number
  satz?: string
  titel: string
  art: 'start' | 'ziel'
  wahl: (id: string) => void
  zurueck: () => void
}

/** Einen Punkt auf der Karte zeigen: Die Spitze steht fest in der Mitte, geschoben wird die Karte. */
export function PunktWahl({ lng, lat, zoom, satz, titel, art, wahl, zurueck }: Eigenschaften) {
  const flaeche = useRef<HTMLDivElement>(null)
  const bereich = useRef<HTMLDivElement>(null)
  const [mitte, setMitte] = useState({ lng, lat })
  const [buch, setBuch] = useState<Adressbuch>()
  const [fehler, setFehler] = useState('')

  useEffect(() => {
    let da = true
    bereich.current?.scrollIntoView({ block: 'start' })
    ladeAdressen().then((b) => { if (da) setBuch(b) }, () => { if (da) setFehler('Das Adressverzeichnis lädt gerade nicht. Geh zurück und versuch es noch einmal.') })
    let m: MapLibre
    try {
      m = new MapLibre({
        container: flaeche.current!, style: 'https://tiles.openfreemap.org/styles/positron', center: [lng, lat], zoom,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxPitch: 0,
      })
    } catch {
      setFehler('Die Karte lässt sich hier nicht anzeigen. Geh zurück und gib die Adresse ein.')
      return () => { da = false }
    }
    m.touchZoomRotate.disableRotation()
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    m.on('moveend', () => { const c = m.getCenter(); setMitte({ lng: c.lng, lat: c.lat }) })
    return () => { da = false; m.remove() }
  }, [lng, lat, zoom])

  const f = buch && beschreibe(buch, mitte)
  // Abholen geht nur im Einsatzgebiet, hinfahren überall.
  const draussen = f && art === 'start' && !f.imGebiet

  return (
    <div className="ortwahl" ref={bereich}>
      <div className="zeile">
        <h2>{titel}</h2>
        <button type="button" className="knopf klein" onClick={zurueck}>Zurück</button>
      </div>
      <p>{satz ?? 'Schieb die Karte, bis die Spitze am richtigen Punkt steht.'}</p>
      <div className="fenster punktwahl">
        <div className="karte" role="region" aria-label="Karte zum Wählen eines Punkts, mit den Pfeiltasten verschieben"><div ref={flaeche} className="karte-flaeche" /></div>
        <svg className="spitze" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 51 5 27a18 18 0 1 1 30 0z" /><circle cx="20" cy="18" r="6" /></svg>
      </div>
      <p className="punkt-name" role="status">{fehler || (!f ? 'Adressen werden geladen …' : draussen ? `Außerhalb des Einsatzgebiets (${EINSATZGEBIET}).` : <><b>{f.name}</b><span>{f.zusatz}</span></>)}</p>
      <button type="button" className="knopf haupt" disabled={!f || draussen || fehler !== ''} onClick={() => f && wahl(merkeOrt({ ...f, ...mitte }))}>{art === 'start' ? 'Hier abholen' : 'Hierhin fahren'}</button>
    </div>
  )
}
