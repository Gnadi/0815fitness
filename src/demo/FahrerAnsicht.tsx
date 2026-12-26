import { useEffect, useMemo, useRef, useState } from 'react'
import { Gross } from '../bausteine/Gross'
import { AutoBild, Strasse } from '../bausteine/AutoBild'
import { autoVon, useAuftritt } from '../bausteine/auftritt'
import type { Nadel } from '../bausteine/Karte'
import { Marke } from '../bausteine/Marke'
import { OrtWahl } from '../bausteine/OrtWahl'
import { AUTOFARBEN } from '../shared/auto'
import { ABLEHNGRUENDE, type Aktion, type Fahrt } from '../shared/fahrt'
import { euro } from '../shared/tarif'
import { gehtSichAus, type Dienst } from '../shared/verteilung'
import { MINUTE, uhrzeit, wann } from '../shared/zeit'
import { useOben } from './blatt'
import { istNacht } from './FahrgastAnsicht'
import { KartenFenster } from './KartenFenster'
import { ort, route } from './karte-daten'
import { tue } from './speicher'
import { holeStrecken } from './strecken'
import { gong, sage, still } from './ton'
import {
  aktiveFahrt, anfragenFuer, dauerBis, fahrerVon, handle, istFrei, lage, naechsteVorbestellung, restweg, rollt, setzeDienst, telefonfahrt, vorschlagIn,
  type Fahrer, type Welt,
} from './welt'

type Melde = (text: string) => void
const minuten = (ms: number) => Math.max(1, Math.ceil(ms / MINUTE))
const DIENSTE: [Dienst, string, string][] = [['frei', 'Frei', 'Licht an, Bestellungen kommen'], ['pause', 'Pause', 'Nur Vorbestellungen'], ['feierabend', 'Feierabend', 'Keine Bestellungen, das Team sieht dich nicht']]

/** `stumm`: Man schaut dem Fahrer nur zu und könnte den Ton nicht abdrehen. */
export function FahrerAnsicht({ w, melde, stumm }: { w: Welt; melde: Melde; stumm: boolean }) {
  const [tonAn, setTon] = useState(true)
  const ton = tonAn && !stumm
  const [telefon, setTelefon] = useState<{ startId?: string }>()
  const ich = fahrerVon(w, w.ich)!
  const aktiv = aktiveFahrt(w, ich.id)
  const anfragen = anfragenFuer(w, ich.id)
  const ref = useOben(`${ich.id}/${aktiv?.id ?? ''}/${aktiv?.status ?? ''}/${anfragen[0]?.id ?? ''}/${rollt(ich)}`)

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
  const dienst = (d: Dienst) => tue((x) => setzeDienst(x, ich.id, d))
  const faehrt = rollt(ich)
  // Eine Anfrage macht den Bildschirm hell. Während der Fahrt bleibt er dunkel, dann meldet sie nur der Ton.
  const ruft = !faehrt && !aktiv && !telefon && anfragen.length > 0

  return (
    <section className="schild fahrer" data-licht={ruft ? 'an' : 'aus'} data-nacht={istNacht(w.uhr) ? '' : undefined} aria-label="Ansicht für Fahrer">
      <div className="licht" style={{ transform: `translateY(${ruft ? 0 : 100}%)` }} />
      <div className="lauf" ref={ref} tabIndex={-1}>
        <div className="spalte">
          <header className="firma"><Marke />
            <label><span className="nur-vorlesen">Du spielst</span>
              <select value={ich.id} onChange={(e) => { const id = e.target.value; setTelefon(undefined); tue((x) => ({ ...x, ich: id })) }}>
                {w.fahrer.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            <button type="button" aria-pressed={ton} onClick={() => { if (ton) still(); setTon(!ton) }}>{ton ? 'Ton an' : 'Ton aus'}</button>
          </header>

          {faehrt ? <AmSteuer w={w} ich={ich} aktiv={aktiv} wartend={anfragen.length} />
            : telefon ? (
              <OrtWahl
                titel={telefon.startId ? `Von ${ort(telefon.startId).name} nach …` : 'Anruf: Abholung wo?'} ohne={telefon.startId} zurueck={() => setTelefon(undefined)}
                key={telefon.startId ?? 'start'} art={telefon.startId ? 'ziel' : 'start'} mitte={telefon.startId}
                wahl={async (id) => {
                  if (!telefon.startId) return setTelefon({ startId: id })
                  const { startId } = telefon
                  setTelefon(undefined)
                  if (!await holeStrecken([startId, id, ich.ortId])) melde('Die Strecke lässt sich gerade nicht berechnen. Bitte noch einmal eintragen.')
                  else if (!tue((x) => telefonfahrt(x, startId, id))) melde('Du bist gerade nicht frei.')
                }}
              />
            ) : (
              <>
                {aktiv && <Aktiv w={w} ich={ich} f={aktiv} mache={mache} />}
                {anfragen.map((f) => <Anfrage key={f.id} w={w} ich={ich} f={f} mache={mache} />)}
                {!aktiv && !ruft && (ich.dienst === 'besetzt' ? (
                  <>
                    <div className="zustand"><Gross als="h1" text="Besetzt" /><p>Jemand ist bei dir eingestiegen. Neue Bestellungen gehen ans Team.</p></div>
                    <button type="button" className="knopf riesig" onClick={() => dienst('frei')}>Wieder frei</button>
                  </>
                ) : (
                  <>
                    <div className="lichtschalter" role="group" aria-label="Dein Licht">
                      {DIENSTE.map(([d, text, satz]) => <button key={d} type="button" aria-pressed={ich.dienst === d} onClick={() => dienst(d)}><b>{text}</b><span>{satz}</span></button>)}
                    </div>
                    <p className="leise">Dein echtes Dachschild schaltest du weiterhin selbst.</p>
                    {ich.dienst === 'frei' && (
                      <div className="zwei">
                        <button type="button" className="knopf hoch" onClick={() => dienst('besetzt')}>Einsteiger<small>Jemand steigt so ein</small></button>
                        <button type="button" className="knopf hoch" onClick={() => setTelefon({})}>Anruf<small>Fahrt eintragen</small></button>
                      </div>
                    )}
                  </>
                ))}
                {!ruft && <><Tag w={w} ich={ich} mache={mache} /><Team w={w} ich={ich} aktiv={aktiv} /></>}
              </>
            )}
        </div>
      </div>
    </section>
  )
}

/** Ansicht während der Fahrt: Ziel und Minuten ohne Knöpfe. */
function AmSteuer({ w, ich, aktiv, wartend }: { w: Welt; ich: Fahrer; aktiv?: Fahrt; wartend: number }) {
  const hin = ich.weg ? ort(ich.weg.nach) : undefined
  return (
    <div className="amsteuer">
      <p>{aktiv?.status === 'fahrt' ? 'Zum Ziel' : 'Zur Abholung'}</p>
      <h1>{hin?.name}</h1>
      <p className="minuten"><b>{minuten(restweg(ich))}</b> min</p>
      <p>Ankunft gegen {uhrzeit(w.uhr + restweg(ich))}{aktiv?.gast.notiz && <>. „{aktiv.gast.notiz}“</>}</p>
      <p className="leise">{wartend ? `${wartend === 1 ? 'Eine Anfrage wartet' : `${wartend} Anfragen warten`}, bis du geparkt hast.` : 'Knöpfe gibt es wieder, sobald du geparkt hast.'}</p>
    </div>
  )
}

/** Der Arbeitstag als Reihe: gefahren, jetzt, geplant, und dazwischen die Luft. */
function Tag({ w, ich, mache }: { w: Welt; ich: Fahrer; mache: Mache }) {
  const meine = w.fahrten.filter((f) => f.fahrerId === ich.id && (f.status === 'fertig' || f.status === 'geplant'))
    .map((f) => ({ f, um: f.status === 'geplant' ? f.abholung : f.verlauf.find((v) => v.aktion === 'einsteigen')?.um ?? f.abholung }))
    .sort((a, b) => a.um - b.um)
  if (!meine.length) return null
  const summe = meine.filter(({ f }) => f.status === 'fertig').reduce((s, { f }) => s + f.preis.betrag, 0)
  let ende = w.uhr
  return (
    <div className="tag">
      <h2>Dein Tag{summe > 0 && <span>{euro(summe)} gefahren</span>}</h2>
      <ol>
        {meine.map(({ f, um }) => {
          const los = f.abholung - dauerBis(w, ich, f.startId)
          const luft = f.status === 'geplant' ? Math.floor((um - ende) / MINUTE) : 0
          if (f.status === 'geplant') ende = um + route(f.startId, f.zielId).dauer
          return (
            <li key={f.id} className={f.status}>
              {luft >= 10 && <p className="luft">{luft >= 90 ? `${Math.round(luft / 60)} Stunden` : `${luft} min`} Luft</p>}
              <time>{wann(um, w.uhr)}</time>
              <div>
                <p>{ort(f.startId).name} → {ort(f.zielId).name}</p>
                <p className="leise">{euro(f.preis.betrag)}{f.status === 'fertig' ? `, ${f.zahlungsart === 'karte' ? 'Karte' : 'bar'}` : `, ${f.gast.name}. Losfahren bis ${uhrzeit(los)}.`}</p>
                {f.status === 'geplant' && (
                  <>
                    <button type="button" className="knopf klein" disabled={Boolean(aktiveFahrt(w, ich.id))} onClick={() => mache(f, { typ: 'losfahren', fahrerId: ich.id })}>Losfahren</button>
                    <Weitergeben w={w} ich={ich} f={f} mache={mache} />
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Team({ w, ich, aktiv }: { w: Welt; ich: Fahrer; aktiv?: Fahrt }) {
  const auftritt = useAuftritt()
  const linie = useMemo(() => (aktiv ? route(aktiv.startId, aktiv.zielId).linie : []), [aktiv])
  const nadeln = useMemo<Nadel[]>(() => (aktiv ? [{ ...ort(aktiv.startId), art: 'start' }, { ...ort(aktiv.zielId), art: 'ziel' }] : []), [aktiv])
  const autos = w.fahrer.filter((f) => f.dienst !== 'feierabend' || f.id === ich.id)
    .map((f) => ({ id: f.id, ...lage(f), kuerzel: f.id === ich.id ? 'Du' : f.name, ich: f.id === ich.id, matt: f.id !== ich.id && !istFrei(w, f), lack: AUTOFARBEN[autoVon(auftritt, f).farbe].hex }))
  return (
    <div className="team">
      <h2>Team</h2>
      <ul>
        {w.fahrer.filter((f) => f.id !== ich.id).map((f) => <li key={f.id}><Strasse><AutoBild wagen={autoVon(auftritt, f)} licht={istFrei(w, f) ? 'an' : 'front'} stufen={['front', 'an']} /></Strasse><b>{f.name}</b><span>{lagebericht(w, f)}</span></li>)}
      </ul>
      <KartenFenster titel="Teamkarte zeigen" stil="dunkel" beschreibung="Karte mit dem Team" linie={linie} nadeln={nadeln} autos={autos}
        rahmen={autos.map((a) => [a.lng, a.lat])} rahmenSchluessel={`${ich.id}/${autos.length}`} />
    </div>
  )
}

/** Wo ein Fahrgast genau wohnt, geht nur den Fahrer etwas an, der ihn fährt. */
const grob = (id: string) => ort(id).grob ?? ort(id).name

function lagebericht(w: Welt, f: Fahrer): string {
  if (f.dienst === 'feierabend') return 'Feierabend'
  const a = aktiveFahrt(w, f.id)
  if (a) return a.status === 'fahrt' ? `fährt nach ${grob(a.zielId)}` : `holt jemanden ab: ${grob(a.startId)}`
  return f.dienst === 'pause' ? 'Pause' : f.dienst === 'besetzt' ? 'besetzt' : `frei, steht: ${grob(f.ortId)}`
}

type Mache = (f: Fahrt, a: Aktion) => void

function Anfrage({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const [ablehnen, setAblehnen] = useState(false)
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
        {frist !== undefined && <span>noch {Math.ceil(frist / 1000)} s</span>}
      </p>
      <Strecke f={f} />
      <p className="fakten">
        <b className="betrag">{euro(f.preis.betrag)}</b>
        <span>{vorbestellt ? `Abholung ${wann(f.abholung, w.uhr)}` : `${minuten(anfahrt)} min Anfahrt`}</span>
        <span>{f.personen === 1 ? '1 Person' : `${f.personen} Personen`}</span>
      </p>
      {f.gast.notiz && <p className="notiz">„{f.gast.notiz}“</p>}
      {knapp && <p className="hinweis">Achtung: Um {uhrzeit(naechste.abholung)} hast du eine Vorbestellung. Das geht sich kaum aus.</p>}

      {ablehnen ? (
        <div className="gruende">
          <p>Warum nicht?</p>
          {ABLEHNGRUENDE.map((grund) => <button key={grund} type="button" className="knopf" onClick={() => mache(f, { typ: 'ablehnen', fahrerId: ich.id, grund })}>{grund}</button>)}
          <button type="button" className="knopf still" onClick={() => setAblehnen(false)}>Doch nicht</button>
        </div>
      ) : von ? (
        <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'uebernehmen', fahrerId: ich.id })}>Übernehmen</button>
      ) : (
        <>
          <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'annehmen', fahrerId: ich.id })}>Annehmen</button>
          {!vorbestellt && (
            <div className="zeile vorschlaege"><span className="nur-vorlesen">Spätere Abholung vorschlagen</span>
              {[15, 25, 40].map((m) => <button key={m} type="button" className="knopf" onClick={() => tue((x) => handle(x, f.id, { typ: 'vorschlagen', fahrerId: ich.id, ...vorschlagIn(x, f, m) }))}>in {m} min</button>)}
            </div>
          )}
          <button type="button" className="knopf still breit" onClick={() => setAblehnen(true)}>Ablehnen</button>
        </>
      )}
    </div>
  )
}

const Strecke = ({ f }: { f: Fahrt }) => (
  <ol className="von-nach"><li>{ort(f.startId).name}<span>{ort(f.startId).zusatz}</span></li><li>{ort(f.zielId).name}<span>{ort(f.zielId).zusatz}</span></li></ol>
)

function Aktiv({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const fahrerId = ich.id
  const hin = ort(f.status === 'fahrt' ? f.zielId : f.startId)
  const titel = f.status === 'angenommen' ? 'Deine nächste Fahrt'
    : f.status === 'da' ? 'Warte auf den Fahrgast'
      : `Angekommen: ${hin.name}`
  return (
    <div className="anfrage laufend">
      <h1>{titel}</h1>
      <Strecke f={f} />
      <p className="fakten"><b>{euro(f.preis.betrag)}</b><span>{f.gast.name}</span>{f.gast.telefon && <span>{f.gast.telefon}</span>}</p>
      {f.gast.notiz && <p className="notiz">„{f.gast.notiz}“</p>}

      {f.status === 'angenommen' && <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'losfahren', fahrerId })}>Losfahren</button>}
      {f.status === 'unterwegs' && <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'angekommen', fahrerId })}>Bin da</button>}
      {f.status === 'da' && <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'einsteigen', fahrerId })}>Fahrgast ist da</button>}
      {f.status === 'fahrt' && (
        <div className="zwei">
          <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'beenden', fahrerId, zahlungsart: 'bar' })}>Bar bezahlt</button>
          <button type="button" className="knopf riesig" onClick={() => mache(f, { typ: 'beenden', fahrerId, zahlungsart: 'karte' })}>Karte bezahlt</button>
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

function Weitergeben({ w, ich, f, mache }: { w: Welt; ich: Fahrer; f: Fahrt; mache: Mache }) {
  const [offen, setOffen] = useState(false)
  if (f.weitergabe) {
    const an = f.weitergabe.an === 'alle' ? 'das ganze Team' : fahrerVon(w, f.weitergabe.an)?.name
    return (
      <div className="zeile weitergabe"><p>Angeboten an {an}. Bis jemand übernimmt, bleibt es deine Fahrt.</p>
        <button type="button" className="knopf" onClick={() => mache(f, { typ: 'weitergabeZuruecknehmen', fahrerId: ich.id })}>Behalten</button></div>
    )
  }
  const moeglich = w.fahrer
    .filter((k) => k.id !== ich.id && k.plaetze >= f.personen && (f.status === 'geplant' ? k.dienst !== 'feierabend' : istFrei(w, k)))
    .sort((a, b) => dauerBis(w, a, f.startId) - dauerBis(w, b, f.startId))
  if (!offen) return <button type="button" className="knopf still breit" onClick={() => setOffen(true)}>An Kollegen weitergeben</button>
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
