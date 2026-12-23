import { useEffect, useMemo, useRef, useState } from 'react'
import { Dachschild } from '../bausteine/Dachschild'
import { Karte, type Nadel } from '../bausteine/Karte'
import { OrtWahl } from '../bausteine/OrtWahl'
import { ABLEHNGRUENDE, type Aktion, type Fahrt } from '../shared/fahrt'
import { euro } from '../shared/tarif'
import { gehtSichAus, type Dienst } from '../shared/verteilung'
import { MINUTE, tagUndZeit, uhrzeit } from '../shared/zeit'
import { useBlatt } from './blatt'
import { ort, route } from './karte-daten'
import { tue } from './speicher'
import { gong, sage, still } from './ton'
import {
  aktiveFahrt, anfragenFuer, dauerBis, fahrerVon, handle, istFrei, lage, naechsteVorbestellung, restweg, rollt, setzeDienst, telefonfahrt, vorschlagIn,
  type Fahrer, type Welt,
} from './welt'

type Melde = (text: string) => void
const minuten = (ms: number) => Math.max(1, Math.ceil(ms / MINUTE))
const DIENSTE: [Dienst, string][] = [['frei', 'Frei'], ['pause', 'Pause'], ['feierabend', 'Feierabend']]

export function FahrerAnsicht({ w, breit, melde }: { w: Welt; breit: boolean; melde: Melde }) {
  const [ton, setTon] = useState(true)
  const [telefon, setTelefon] = useState<{ startId?: string }>()
  const ich = fahrerVon(w, w.ich)!
  const aktiv = aktiveFahrt(w, ich.id)
  const anfragen = anfragenFuer(w, ich.id)
  const { ref, rand } = useBlatt(breit, `${ich.id}/${aktiv?.id ?? ''}/${aktiv?.status ?? ''}/${anfragen[0]?.id ?? ''}`)
  const geplant = w.fahrten.filter((f) => f.fahrerId === ich.id && f.status === 'geplant').sort((a, b) => a.abholung - b.abholung)
  const fertig = w.fahrten.filter((f) => f.fahrerId === ich.id && f.status === 'fertig')

  // Jede Anfrage meldet sich einmal je Fahrer mit Gong und Ansage.
  const gemeldet = useRef(new Set<string>())
  useEffect(() => {
    for (const f of anfragen) {
      const schluessel = `${ich.id}/${f.id}/${f.weitergabe?.von ?? ''}`
      if (gemeldet.current.has(schluessel)) continue
      gemeldet.current.add(schluessel)
      if (!ton) continue
      gong()
      sage(`${f.weitergabe ? `Fahrt von ${fahrerVon(w, f.weitergabe.von)?.name}` : f.art === 'vorbestellung' ? 'Neue Vorbestellung' : 'Neue Fahrt'}. Von ${ort(f.startId).name} nach ${ort(f.zielId).name}.`)
    }
  })

  const mache = (f: Fahrt, a: Aktion) => { if (!tue((x) => handle(x, f.id, a))) melde('Das geht gerade nicht. Vielleicht war jemand schneller.') }

  const gezeigt = aktiv ?? anfragen[0]
  const linie = useMemo(
    () => (ich.weg ? route(ich.weg.von, ich.weg.nach).linie : gezeigt ? route(gezeigt.startId, gezeigt.zielId).linie : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ich.weg?.von, ich.weg?.nach, gezeigt?.startId, gezeigt?.zielId],
  )
  const nadeln = useMemo<Nadel[]>(
    () => (gezeigt ? [{ ...ort(gezeigt.startId), art: 'start' }, { ...ort(gezeigt.zielId), art: 'ziel' }] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gezeigt?.startId, gezeigt?.zielId],
  )
  const team = w.fahrer.filter((f) => f.dienst !== 'feierabend' || f.id === ich.id)
  const autos = team.map((f) => ({ id: f.id, ...lage(f), kuerzel: f.id === ich.id ? 'Du' : f.name, ich: f.id === ich.id, matt: f.id !== ich.id && !istFrei(w, f) }))

  return (
    <section className="flaeche dunkel" aria-label="Ansicht für Fahrer">
      <Karte
        stil="dunkel" beschreibung="Karte mit dem Team und deiner Strecke" linie={linie} nadeln={nadeln} autos={autos} rand={rand}
        rahmen={linie.length > 1 ? linie : autos.map((a) => [a.lng, a.lat])}
        rahmenSchluessel={`${ich.id}/${ich.weg?.nach ?? ''}/${gezeigt?.id ?? ''}/${gezeigt?.status ?? ''}`}
      />
      <article className="blatt" ref={ref}>
        <div className="kopf">
          <Dachschild an={istFrei(w, ich)} text="Taxi" />
          <label className="ichbin"><span className="nur-vorlesen">Du spielst</span>
            <select value={ich.id} onChange={(e) => { const id = e.target.value; setTelefon(undefined); tue((x) => ({ ...x, ich: id })) }}>
              {w.fahrer.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <span>{ich.auto}</span>
          </label>
          <button type="button" className="knopf still" aria-pressed={ton} onClick={() => { if (ton) still(); setTon(!ton) }}>{ton ? 'Ton an' : 'Ton aus'}</button>
        </div>

        {telefon ? (
          <OrtWahl
            titel={telefon.startId ? `Von ${ort(telefon.startId).name} nach …` : 'Telefonfahrt: Abholung wo?'} ohne={telefon.startId} zurueck={() => setTelefon(undefined)}
            key={telefon.startId ?? 'start'}
            wahl={(id) => {
              if (!telefon.startId) return setTelefon({ startId: id })
              const { startId } = telefon
              if (!tue((x) => telefonfahrt(x, startId, id))) melde('Du bist gerade nicht frei.')
              setTelefon(undefined)
            }}
          />
        ) : (
          <>
            {rollt(ich) && <p className="sperre"><b>Du fährst.</b> Die Knöpfe gehen wieder, sobald das Auto steht.</p>}
            {aktiv && <Aktiv w={w} ich={ich} f={aktiv} mache={mache} />}
            {anfragen.map((f) => <Anfrage key={f.id} w={w} ich={ich} f={f} mache={mache} />)}

            {!aktiv && !anfragen.length && (
              <p className="ruhig">{ich.dienst === 'frei' ? 'Bereit. Neue Bestellungen melden sich mit Ton und Ansage.'
                : ich.dienst === 'pause' ? 'Pause. Sofortfahrten gehen an die anderen, Vorbestellungen siehst du weiter.' : 'Feierabend. Du bekommst nichts und bist für das Team unsichtbar.'}</p>
            )}

            {!aktiv && (
              <div className="schalter" role="group" aria-label="Dein Status">
                {DIENSTE.map(([d, text]) => <button key={d} type="button" aria-pressed={ich.dienst === d} disabled={rollt(ich)} onClick={() => tue((x) => setzeDienst(x, ich.id, d))}>{text}</button>)}
              </div>
            )}
            {!aktiv && ich.dienst === 'frei' && (
              <button type="button" className="knopf" disabled={rollt(ich)} onClick={() => setTelefon({})}>Telefonfahrt eintragen</button>
            )}

            {geplant.length > 0 && (
              <div className="liste">
                <h2>Geplant</h2>
                {geplant.map((f) => <Geplant key={f.id} w={w} ich={ich} f={f} mache={mache} />)}
              </div>
            )}

            <div className="liste">
              <h2>Team</h2>
              {w.fahrer.filter((f) => f.id !== ich.id).map((f) => <p key={f.id}><b>{f.name}</b><span>{lagebericht(w, f)}</span></p>)}
            </div>

            {fertig.length > 0 && (
              <div className="liste">
                <h2>Heute</h2>
                {fertig.map((f) => (
                  <p key={f.id}><span>{ort(f.startId).name} → {ort(f.zielId).name}, {f.zahlungsart === 'karte' ? 'Karte' : 'bar'}</span><b>{euro(f.preis.betrag)}</b></p>
                ))}
                <p className="summe"><span>{fertig.length === 1 ? '1 Fahrt' : `${fertig.length} Fahrten`}</span><b>{euro(fertig.reduce((s, f) => s + f.preis.betrag, 0))}</b></p>
              </div>
            )}
          </>
        )}
      </article>
    </section>
  )
}

function lagebericht(w: Welt, f: Fahrer): string {
  if (f.dienst === 'feierabend') return 'Feierabend'
  const a = aktiveFahrt(w, f.id)
  if (a) return a.status === 'fahrt' ? `fährt nach ${ort(a.zielId).name}` : `holt jemanden ab: ${ort(a.startId).name}`
  return f.dienst === 'pause' ? 'Pause' : rollt(f) ? 'frei, rollt gerade' : `frei, steht: ${ort(f.ortId).name}`
}

type Mache = (f: Fahrt, a: Aktion) => void

function Anfrage({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const [ablehnen, setAblehnen] = useState(false)
  const gesperrt = rollt(ich)
  const vorbestellt = f.art === 'vorbestellung' || f.status === 'geplant'
  const anfahrt = dauerBis(w, ich, f.startId)
  const naechste = vorbestellt ? undefined : naechsteVorbestellung(w, ich.id)
  const knapp = naechste && !gehtSichAus(w.uhr, { anfahrt, fahrt: route(f.startId, f.zielId).dauer, wegZurVorbestellung: route(f.zielId, naechste.startId).dauer }, naechste.abholung)
  const frist = w.fristen[f.id]
  const von = f.weitergabe && fahrerVon(w, f.weitergabe.von)?.name

  return (
    <div className="anfrage">
      <p className="frist">
        {von ? `${von} gibt weiter` : vorbestellt ? 'Neue Vorbestellung' : 'Neue Fahrt'}
        {frist !== undefined && !gesperrt && <span>noch {Math.ceil(frist / 1000)} s</span>}
      </p>
      <Strecke f={f} />
      <p className="fakten">
        <b>{euro(f.preis.betrag)}</b>
        <span>{vorbestellt ? `Abholung ${tagUndZeit(f.abholung)}` : `${minuten(anfahrt)} min Anfahrt`}</span>
        <span>{f.personen === 1 ? '1 Person' : `${f.personen} Personen`}</span>
      </p>
      {f.gast.notiz && <p className="notiz">„{f.gast.notiz}“</p>}
      {knapp && <p className="hinweis">Achtung: Um {uhrzeit(naechste.abholung)} hast du eine Vorbestellung. Das geht sich kaum aus.</p>}

      {ablehnen ? (
        <div className="gruende">
          <p>Warum nicht?</p>
          {ABLEHNGRUENDE.map((grund) => <button key={grund} type="button" className="knopf" disabled={gesperrt} onClick={() => mache(f, { typ: 'ablehnen', fahrerId: ich.id, grund })}>{grund}</button>)}
          <button type="button" className="knopf still" onClick={() => setAblehnen(false)}>Doch nicht</button>
        </div>
      ) : von ? (
        <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'uebernehmen', fahrerId: ich.id })}>Übernehmen</button>
      ) : (
        <>
          <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'annehmen', fahrerId: ich.id })}>Annehmen</button>
          {!vorbestellt && (
            <div className="zeile vorschlaege"><span className="nur-vorlesen">Spätere Abholung vorschlagen</span>
              {[15, 25, 40].map((m) => <button key={m} type="button" className="knopf" disabled={gesperrt} onClick={() => tue((x) => handle(x, f.id, { typ: 'vorschlagen', fahrerId: ich.id, ...vorschlagIn(x, f, m) }))}>in {m} min</button>)}
            </div>
          )}
          <button type="button" className="knopf still breit" disabled={gesperrt} onClick={() => setAblehnen(true)}>Ablehnen</button>
        </>
      )}
    </div>
  )
}

const Strecke = ({ f }: { f: Fahrt }) => (
  <ol className="von-nach"><li>{ort(f.startId).name}<span>{ort(f.startId).zusatz}</span></li><li>{ort(f.zielId).name}<span>{ort(f.zielId).zusatz}</span></li></ol>
)

function Aktiv({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const gesperrt = rollt(ich)
  const fahrerId = ich.id
  const hin = ort(f.status === 'fahrt' ? f.zielId : f.startId)
  const titel = f.status === 'angenommen' ? 'Deine nächste Fahrt'
    : f.status === 'da' ? 'Warte auf den Fahrgast'
      : gesperrt ? `Noch ${minuten(restweg(ich))} min bis ${hin.name}` : `Angekommen: ${hin.name}`
  return (
    <div className="anfrage laufend">
      <h1>{titel}</h1>
      <Strecke f={f} />
      <p className="fakten"><b>{euro(f.preis.betrag)}</b><span>{f.gast.name}</span>{f.gast.telefon && <span>{f.gast.telefon}</span>}</p>
      {f.gast.notiz && <p className="notiz">„{f.gast.notiz}“</p>}

      {f.status === 'angenommen' && <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'losfahren', fahrerId })}>Losfahren</button>}
      {f.status === 'unterwegs' && <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'angekommen', fahrerId })}>Bin da</button>}
      {f.status === 'da' && <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'einsteigen', fahrerId })}>Fahrgast ist da</button>}
      {f.status === 'fahrt' && (
        <div className="zwei">
          <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'beenden', fahrerId, zahlungsart: 'bar' })}>Bar bezahlt</button>
          <button type="button" className="knopf riesig" disabled={gesperrt} onClick={() => mache(f, { typ: 'beenden', fahrerId, zahlungsart: 'karte' })}>Karte bezahlt</button>
        </div>
      )}
      <div className="knoepfe">
        {f.status !== 'da' && (
          <a className="knopf" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${hin.lat},${hin.lng}&travelmode=driving`}>In Google Maps öffnen</a>
        )}
        {f.status === 'da' && <button type="button" className="knopf" onClick={() => mache(f, { typ: 'nichtErschienen', fahrerId })}>Niemand da</button>}
      </div>
      {f.status === 'angenommen' && <Weitergeben w={w} ich={ich} f={f} mache={mache} />}
    </div>
  )
}

function Geplant({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const los = f.abholung - dauerBis(w, ich, f.startId)
  return (
    <div className="geplant">
      <p><b>{tagUndZeit(f.abholung)}</b><span>{euro(f.preis.betrag)}</span></p>
      <p><span>{ort(f.startId).name} → {ort(f.zielId).name}. Losfahren bis {uhrzeit(los)}.</span></p>
      <div className="knoepfe">
        <button type="button" className="knopf" disabled={rollt(ich) || Boolean(aktiveFahrt(w, ich.id))} onClick={() => mache(f, { typ: 'losfahren', fahrerId: ich.id })}>Losfahren</button>
      </div>
      <Weitergeben w={w} ich={ich} f={f} mache={mache} />
    </div>
  )
}

function Weitergeben({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const [offen, setOffen] = useState(false)
  const gesperrt = rollt(ich)
  if (f.weitergabe) {
    const an = f.weitergabe.an === 'alle' ? 'das ganze Team' : fahrerVon(w, f.weitergabe.an)?.name
    return (
      <div className="zeile weitergabe"><p>Angeboten an {an}. Bis jemand übernimmt, bleibt es deine Fahrt.</p>
        <button type="button" className="knopf" disabled={gesperrt} onClick={() => mache(f, { typ: 'weitergabeZuruecknehmen', fahrerId: ich.id })}>Behalten</button></div>
    )
  }
  const moeglich = w.fahrer
    .filter((k) => k.id !== ich.id && k.plaetze >= f.personen && (f.status === 'geplant' ? k.dienst !== 'feierabend' : istFrei(w, k)))
    .sort((a, b) => dauerBis(w, a, f.startId) - dauerBis(w, b, f.startId))
  if (!offen) return <button type="button" className="knopf still breit" disabled={gesperrt} onClick={() => setOffen(true)}>An Kollegen weitergeben</button>
  const gib = (an: string) => { mache(f, { typ: 'weitergeben', fahrerId: ich.id, an }); setOffen(false) }
  return (
    <div className="gruende">
      <p>{moeglich.length ? 'An wen? Preis und Fahrgast bleiben gleich.' : 'Gerade kann niemand aus dem Team übernehmen.'}</p>
      {moeglich.length > 1 && <button type="button" className="knopf" onClick={() => gib('alle')}>Alle Freien fragen</button>}
      {moeglich.map((k) => <button key={k.id} type="button" className="knopf" onClick={() => gib(k.id)}>{k.name}{f.status !== 'geplant' && `, ${minuten(dauerBis(w, k, f.startId))} min weg`}</button>)}
      <button type="button" className="knopf still" onClick={() => setOffen(false)}>Doch nicht</button>
    </div>
  )
}
