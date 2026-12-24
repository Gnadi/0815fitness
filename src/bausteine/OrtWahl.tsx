import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { BEKANNTE, merkeOrt, ort } from '../demo/karte-daten'
import { falte, hausnummern, sucheAdresse, sucheGemeinde, type Strasse } from '../shared/adressen'
import { beschreibe, EINSATZGEBIET, ladeAdressen, ortAusAdresse, type Adressbuch } from './adressbuch'

const PunktWahl = lazy(() => import('./PunktWahl').then((m) => ({ default: m.PunktWahl })))

interface Karte { lng: number; lat: number; zoom: number; satz?: string }
interface Eigenschaften {
  titel: string
  art: 'start' | 'ziel'
  /** Dieser Ort ist schon vergeben und steht nicht zur Wahl. */
  ohne?: string
  /** Um diesen Ort öffnet sich die Karte. */
  mitte?: string
  /** Bietet „Mein Standort“ an. */
  standort?: boolean
  /** Fragt gleich nach dem Standort, wenn der Fahrgast ihn hier schon einmal freigegeben hat. */
  sofort?: boolean
  wahl: (id: string) => void
  zurueck?: () => void
  /** Steht unter dem Suchfeld, solange nichts eingetippt ist. */
  children?: ReactNode
}

interface Eintrag { schluessel: string; name: string; zusatz: string; tu: () => void }

/** Ort frei wählen: eigener Standort, Adresse, bekanntes Ziel oder ein Punkt auf der Karte. */
export function OrtWahl({ titel, art, ohne, mitte, standort, sofort, wahl, zurueck, children }: Eigenschaften) {
  const [suche, setSuche] = useState('')
  const [strasse, setStrasse] = useState<Strasse>()
  const [buch, setBuch] = useState<Adressbuch>()
  const [karte, setKarte] = useState<Karte>()
  const [ortet, setOrtet] = useState(false)
  const [satz, setSatz] = useState('')
  // Bleibt nach dem ersten Antippen gesetzt: Hinge der Platz am Fokus, rutschte die Liste unter dem Finger weg.
  const [benutzt, setBenutzt] = useState(false)
  const feld = useRef<HTMLInputElement>(null)
  const bereich = useRef<HTMLDivElement>(null)
  const da = useRef(true)

  const lade = async () => {
    try {
      const b = await ladeAdressen()
      if (da.current) setBuch(b)
      return b
    } catch {
      if (da.current) setSatz('Das Adressverzeichnis lädt gerade nicht. Prüf die Verbindung und versuch es noch einmal.')
      return undefined
    }
  }

  const orte = () => {
    if (!('geolocation' in navigator)) return setSatz('Dieses Gerät kennt seinen Standort nicht. Gib die Adresse ein.')
    setOrtet(true)
    setSatz('')
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const b = await lade()
      if (!da.current) return
      setOrtet(false)
      if (!b) return
      const p = { lng: coords.longitude, lat: coords.latitude }
      const f = beschreibe(b, p)
      const meter = Math.max(5, Math.round(coords.accuracy))
      if (!f.imGebiet) setSatz(`Du bist gerade außerhalb des Einsatzgebiets (${EINSATZGEBIET}). Gib die Abholadresse ein.`)
      else if (meter > 100) setKarte({ ...p, zoom: 15, satz: `Dein Standort ist nur auf ${meter} m genau. Schieb die Karte, bis die Spitze stimmt.` })
      else wahl(merkeOrt({ ...f, ...p, zusatz: `${f.zusatz}, Standort auf ${meter} m genau` }))
    }, (fehler) => {
      if (!da.current) return
      setOrtet(false)
      setSatz(fehler.code === fehler.PERMISSION_DENIED
        ? 'Dein Browser gibt den Standort nicht frei. Gib die Adresse ein oder zeig sie auf der Karte.'
        : 'Dein Standort lässt sich gerade nicht finden. Gib die Adresse ein oder zeig sie auf der Karte.')
    }, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 })
  }

  useEffect(() => {
    da.current = true
    if (sofort) navigator.permissions?.query({ name: 'geolocation' }).then((e) => { if (da.current && e.state === 'granted') orte() }).catch(() => undefined)
    return () => { da.current = false }
    // Nur beim Öffnen, nicht bei jeder Änderung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Platz für Treffer über der Bildschirmtastatur.
  useEffect(() => { if (benutzt) bereich.current?.scrollIntoView({ block: 'start' }) }, [benutzt])

  if (karte) {
    return (
      <Suspense fallback={<p className="hinweis" role="status">Karte wird geladen …</p>}>
        <PunktWahl {...karte} art={art} titel={titel} zurueck={() => setKarte(undefined)} wahl={wahl} />
      </Suspense>
    )
  }

  const zeigeKarte = () => {
    const m = strasse ? { lng: strasse.lng[0], lat: strasse.lat[0] } : ort(mitte ?? 'hauptplatz')
    setKarte({ lng: m.lng, lat: m.lat, zoom: strasse || mitte ? 15 : 13 })
  }
  const nimmStrasse = (s: Strasse) => { setStrasse(s); setSuche(''); feld.current?.focus() }

  const text = suche.trim()
  const eintraege: Eintrag[] = []
  if (strasse) {
    for (const a of hausnummern(strasse, text)) {
      eintraege.push({ schluessel: `n${a.stelle}`, name: `${strasse.name} ${strasse.nummern[a.stelle]}`, zusatz: `${strasse.plz} ${strasse.gemeinde}`, tu: () => wahl(ortAusAdresse(a)) })
    }
  } else if (text) {
    const worte = falte(text)
    for (const o of BEKANNTE) {
      const woerter = falte(`${o.name} ${o.zusatz}`)
      if (o.id !== ohne && worte.length && worte.every((g) => woerter.some((x) => x.startsWith(g) || (g.length > 3 && x.includes(g)))) && eintraege.length < 4) {
        eintraege.push({ schluessel: o.id, name: o.name, zusatz: o.zusatz, tu: () => wahl(o.id) })
      }
    }
    for (const t of buch ? sucheAdresse(buch.strassen, text) : []) {
      const { strasse: s, stelle } = t
      const zusatz = `${s.plz} ${s.gemeinde}`
      eintraege.push(stelle === undefined
        ? { schluessel: `s${s.name}${zusatz}`, name: s.name, zusatz: `${zusatz}, Hausnummer wählen`, tu: () => nimmStrasse(s) }
        : { schluessel: `a${s.name}${zusatz}${stelle}`, name: `${s.name} ${s.nummern[stelle]}`, zusatz, tu: () => wahl(ortAusAdresse({ strasse: s, stelle })) })
    }
    // Weiter weg gibt es keine Adressen. Dort hilft der Ort und dann ein Punkt auf der Karte.
    if (art === 'ziel' && buch) for (const g of sucheGemeinde(buch.gemeinden, text)) {
      const genannt = g.woerter.join(' ') === worte.join(' ')
      eintraege[genannt ? 'unshift' : 'push']({ schluessel: `g${g.name}${g.lng}`, name: g.name, zusatz: `${g.land}, genauen Punkt auf der Karte zeigen`, tu: () => setKarte({ lng: g.lng, lat: g.lat, zoom: 13.5 }) })
    }
  }
  const sucht = text !== '' && !buch && !satz
  const frage = strasse ? `Hausnummer in ${strasse.name}, ${strasse.gemeinde}` : 'Adresse oder Ort'

  return (
    <div className={`ortwahl${benutzt ? ' hoch' : ''}`} ref={bereich}>
      <div className="zeile">
        <h2>{titel}</h2>
        {(strasse ?? zurueck) && <button type="button" className="knopf klein" onClick={strasse ? () => { setStrasse(undefined); setSuche(''); feld.current?.focus() } : zurueck}>Zurück</button>}
      </div>
      {standort && !strasse && (
        <button type="button" className="knopf haupt hoch" disabled={ortet} onClick={orte}>{ortet ? 'Standort wird gesucht …' : 'Mein Standort'}<small>Abholung dort, wo du gerade bist</small></button>
      )}
      {standort && !strasse && <p className="quelle">Die Adresse dazu sucht dein Gerät selbst. Um Strecke und Preis zu berechnen, schicken wir Abholung und Ziel an den Routendienst OSRM.</p>}
      <p className="satz" role="status">{satz}</p>
      <label className="feld"><span>{standort && !strasse ? 'Oder Adresse eingeben' : frage}</span>
        <input ref={feld} type="search" value={suche} autoComplete="off" enterKeyHint="search" placeholder={strasse ? 'z. B. 12' : 'z. B. Landstraße 12'}
          onFocus={() => { void lade(); setBenutzt(true) }} onChange={(e) => { setSuche(e.target.value); setSatz(''); if (!buch) void lade() }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (text) eintraege[0]?.tu() } }} />
      </label>
      {eintraege.length > 0 && (
        <ul>{eintraege.map((e) => <li key={e.schluessel}><button type="button" onClick={e.tu}><b>{e.name}</b><span>{e.zusatz}</span></button></li>)}</ul>
      )}
      <p className="nur-vorlesen" role="status">{text && !sucht ? `${eintraege.length} Treffer` : ''}</p>
      {sucht && !eintraege.length && <p className="hinweis">Adressen werden geladen …</p>}
      {text && buch && !eintraege.length && <p className="hinweis">Nichts gefunden. Prüf die Schreibweise oder zeig den Ort auf der Karte.</p>}
      <button type="button" className="knopf still breit" onClick={zeigeKarte}>Auf der Karte zeigen</button>
      {!text && !strasse && children}
      {buch && (text || strasse) && <p className="quelle">Adressen: © Österreichisches Adressregister, Stichtagsdaten vom {buch.stichtag}</p>}
    </div>
  )
}
