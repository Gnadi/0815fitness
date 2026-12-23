import { useMemo, useState } from 'react'
import { Dachschild } from '../bausteine/Dachschild'
import { Karte, type Nadel } from '../bausteine/Karte'
import { OrtWahl } from '../bausteine/OrtWahl'
import { istOffen, zeigtStandort, type Aktion, type Fahrt } from '../shared/fahrt'
import { euro } from '../shared/tarif'
import { alsEingabe, ausEingabe, MINUTE, tagUndZeit, uhrzeit } from '../shared/zeit'
import { aufFuenf, grobeWartezeit, wartezeitText } from '../shared/verteilung'
import { BETRIEB } from './betrieb'
import { useBlatt } from './blatt'
import { ORTE, ort, route } from './karte-daten'
import { tue } from './speicher'
import { bestelle, fahrerVon, fahrtVon, handle, istFrei, lage, preisFuer, restweg, rollt, wartezeit, wiederFreiUm, type Welt } from './welt'

type Melde = (text: string) => void

export function FahrgastAnsicht({ w, breit, melde }: { w: Welt; breit: boolean; melde: Melde }) {
  const [startId, setStartId] = useState('hauptplatz')
  const [zielId, setZielId] = useState<string>()
  const [feld, setFeld] = useState<'start' | 'ziel'>()
  const fahrt = fahrtVon(w, w.gastFahrtId)
  const { ref, rand } = useBlatt(breit, fahrt ? `${fahrt.id}/${fahrt.status}` : feld ?? 'bestellen')
  const fahrer = fahrt && zeigtStandort(fahrt) ? fahrerVon(w, fahrt.fahrerId) : undefined

  const waehle = (id: string) => {
    if ((feld ?? 'ziel') === 'start') {
      setStartId(id)
      if (id === zielId) setZielId(undefined)
    } else if (id !== startId) setZielId(id)
    setFeld(undefined)
  }

  const von = fahrt?.startId ?? startId
  const nach = fahrt ? fahrt.zielId : zielId
  const anfahrt = fahrt?.status === 'unterwegs' ? fahrer?.weg : undefined
  const linie = useMemo(
    () => (anfahrt ? route(anfahrt.von, anfahrt.nach).linie : nach && von !== nach ? route(von, nach).linie : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anfahrt?.von, anfahrt?.nach, von, nach],
  )
  const nadeln = useMemo<Nadel[]>(() => {
    const liste: Nadel[] = [{ ...ort(von), art: 'start' }]
    if (nach) liste.push({ ...ort(nach), art: 'ziel' })
    if (!fahrt) liste.push(...ORTE.filter((o) => o.id !== von && o.id !== nach).map((o) => ({ ...o, art: 'wahl' as const })))
    return liste
  }, [von, nach, Boolean(fahrt)])
  const rahmen = linie.length > 1 ? linie : nadeln.map((n): [number, number] => [n.lng, n.lat])

  return (
    <section className="flaeche hell" aria-label="Ansicht für Fahrgäste">
      <Karte
        stil="hell" beschreibung="Karte mit Strecke und Taxi" linie={linie} nadeln={nadeln} rand={rand} rahmen={rahmen}
        rahmenSchluessel={`${von}>${nach ?? ''}>${anfahrt ? 'anfahrt' : ''}`}
        autos={fahrer ? [{ id: fahrer.id, ...lage(fahrer), ich: true }] : []}
        beiNadel={fahrt ? undefined : waehle}
      />
      <article className="blatt" ref={ref}>
        {fahrt ? <Verfolgen w={w} f={fahrt} melde={melde} neu={() => { setZielId(undefined); tue((x) => ({ ...x, gastFahrtId: undefined })) }} />
          : feld ? <OrtWahl titel={feld === 'start' ? 'Wo steigst du ein?' : 'Wohin?'} ohne={feld === 'ziel' ? startId : undefined} wahl={waehle} zurueck={() => setFeld(undefined)} />
            : <Bestellen w={w} startId={startId} zielId={zielId} oeffne={setFeld} melde={melde} />}
      </article>
    </section>
  )
}

function Bestellen({ w, startId, zielId, oeffne, melde }: { w: Welt; startId: string; zielId?: string; oeffne: (f: 'start' | 'ziel') => void; melde: Melde }) {
  const [abholung, setAbholung] = useState<number>()
  const [personen, setPersonen] = useState(1)
  const [name, setName] = useState('Maria')
  const [telefon, setTelefon] = useState('0660 000 00 00')
  const [notiz, setNotiz] = useState('')

  const freie = w.fahrer.filter((f) => istFrei(w, f)).length
  const warten = wartezeit(w, startId, personen)
  const wieder = warten === null ? wiederFreiUm(w, startId, personen) : null
  const spaeter = abholung !== undefined
  const preis = zielId ? preisFuer({ startId, zielId, personen }, abholung ?? w.uhr) : undefined
  const zuFrueh = abholung !== undefined && abholung <= w.uhr
  const geht = spaeter ? !zuFrueh : warten !== null
  const geplant = w.fahrten.filter((f) => istOffen(f) && f.art !== 'telefon' && f.status === 'geplant')

  const abschicken = () => {
    if (!zielId) return
    const ok = tue((x) => bestelle(x, { startId, zielId, personen, abholung, gast: { name: name.trim(), telefon: telefon.trim(), notiz: notiz.trim() } }))
    if (!ok) melde('Gerade ist niemand frei. Wähle eine spätere Zeit oder ruf an.')
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); abschicken() }}>
      <div className="kopf">
        <Dachschild an={freie > 0} text="Taxi" />
        <div>
          <h1>{BETRIEB.name}</h1>
          <p>
            {warten !== null ? <><b>{freie} von {w.fahrer.length} Wagen frei</b>, bei dir in {wartezeitText(grobeWartezeit(warten))}</>
              : wieder !== null ? <><b>Alle unterwegs</b>, nächster Wagen ca. {uhrzeit(aufFuenf(wieder))}</>
                : freie > 0 ? <b>Kein freier Wagen mit genug Plätzen</b> : <><b>Gerade niemand im Dienst.</b> Vorbestellen geht.</>}
          </p>
        </div>
      </div>

      <div className="strecke">
        <button type="button" onClick={() => oeffne('start')}><span>Von</span><b>{ort(startId).name}</b></button>
        <button type="button" onClick={() => oeffne('ziel')} className={zielId ? '' : 'leer'}><span>Nach</span><b>{zielId ? ort(zielId).name : 'Wohin?'}</b></button>
      </div>

      {!zielId && geplant.length > 0 && (
        <div className="liste">
          <h2>Deine geplanten Fahrten</h2>
          {geplant.map((f) => (
            <button key={f.id} type="button" onClick={() => tue((x) => ({ ...x, gastFahrtId: f.id }))}>
              <b>{tagUndZeit(f.abholung)}</b><span>{ort(f.startId).name} → {ort(f.zielId).name}</span>
            </button>
          ))}
        </div>
      )}

      {zielId && preis && (
        <>
          <div className="zeile">
            <div className="schalter" role="group" aria-label="Abholzeit">
              <button type="button" aria-pressed={!spaeter} onClick={() => setAbholung(undefined)}>Jetzt</button>
              <button type="button" aria-pressed={spaeter} onClick={() => setAbholung(aufFuenf(Math.max(w.uhr + 60 * MINUTE, wieder ?? 0)))}>Später</button>
            </div>
            <label className="feld schmal"><span>Personen</span>
              <select value={personen} onChange={(e) => setPersonen(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
          </div>
          {spaeter && (
            <label className="feld"><span>Abholung</span>
              <input type="datetime-local" required value={alsEingabe(abholung)} min={alsEingabe(w.uhr)}
                onChange={(e) => { const t = ausEingabe(e.target.value); if (t !== null) setAbholung(t) }} />
            </label>
          )}
          {zuFrueh && <p className="hinweis">Diese Zeit ist schon vorbei.</p>}
          <div className="zwei">
            <label className="feld"><span>Name</span><input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
            <label className="feld"><span>Telefon</span><input required type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} autoComplete="off" /></label>
          </div>
          <label className="feld"><span>Notiz für den Fahrer (freiwillig)</span><input value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="z. B. Rollator, Kindersitz, Hund" autoComplete="off" /></label>

          <div className="preis">
            <div><b>{euro(preis.betrag)}</b><span>Fixpreis{preis.nachttarif && preis.grundlage === 'staffel' ? ', Nachttarif' : ''}</span></div>
            <p>Bleibt gleich, auch im Stau. Du zahlst im Auto, bar oder mit Karte.</p>
          </div>
          {/* Die Schlüssel sind wichtig: Ohne sie macht React aus dem Knopf „vorbestellen“ während des Klicks den
              Absende-Knopf, und der Browser schickt die Bestellung ungefragt ab. */}
          {geht || zuFrueh
            ? <button key="absenden" className="knopf haupt" disabled={!geht}>Zahlungspflichtig bestellen für {euro(preis.betrag)}</button>
            : wieder !== null
              ? <button key="wieder" type="button" className="knopf haupt" onClick={() => setAbholung(aufFuenf(wieder))}>Für {uhrzeit(aufFuenf(wieder))} vorbestellen</button>
              : <button key="spaeter" type="button" className="knopf haupt" onClick={() => setAbholung(aufFuenf(w.uhr + 60 * MINUTE))}>Für später vorbestellen</button>}
        </>
      )}
      <Anrufen melde={melde} />
    </form>
  )
}

const Anrufen = ({ melde }: { melde: Melde }) => (
  <button type="button" className="knopf still breit" onClick={() => melde('In der Demo wird nicht wirklich angerufen.')}>Anrufen: {BETRIEB.telefon}</button>
)

function Verfolgen({ w, f, melde, neu }: { w: Welt; f: Fahrt; melde: Melde; neu: () => void }) {
  const fahrer = fahrerVon(w, f.fahrerId)
  const mache = (a: Aktion) => { if (!tue((x) => handle(x, f.id, a))) melde('Das geht gerade nicht mehr.') }
  const rest = fahrer ? Math.max(1, Math.ceil(restweg(fahrer) / MINUTE)) : 0
  const alleFahren = f.wartetAuf.length > 0 && f.wartetAuf.every((id) => { const x = fahrerVon(w, id); return x ? rollt(x) : false })
  const wer = fahrer?.name ?? ''

  const text: Record<Fahrt['status'], [titel: string, satz: string]> = {
    angefragt: f.art === 'vorbestellung'
      ? ['Vorbestellung gesendet', 'Sobald jemand zusagt, siehst du es hier. Erst dann ist die Fahrt fix.']
      : alleFahren
        ? ['Bestellung gesendet', 'Alle Fahrer sind gerade am Steuer und antworten beim nächsten Halt.']
        : ['Bestellung gesendet', `${f.wartetAuf.length === 1 ? 'Ein Fahrer sieht' : `${f.wartetAuf.length} Fahrer sehen`} sie gerade. Erst mit der Zusage ist sie fix.`],
    vorschlag: [`${fahrerVon(w, f.vorschlag?.fahrerId)?.name ?? ''} kann um ${uhrzeit(f.vorschlag?.abholung ?? 0)}`, 'Passt dir das? Der Preis gilt für diese Abholzeit.'],
    angenommen: [`${wer} hat zugesagt`, `${wer} fährt gleich los. Dann siehst du das Auto auf der Karte.`],
    geplant: [`Fix für ${tagUndZeit(f.abholung)}`, `${wer} holt dich ab. Das Auto siehst du, sobald es losfährt.`],
    unterwegs: [fahrer && !rollt(fahrer) ? `${wer} ist gleich da` : `${wer} ist in ${rest} min bei dir`, `Ankunft ca. ${uhrzeit(w.uhr + (fahrer ? restweg(fahrer) : 0))}`],
    da: [`${wer} ist da`, `Achte auf das Kennzeichen ${fahrer?.kennzeichen ?? ''}.`],
    fahrt: [`Noch ${rest} min bis zum Ziel`, `Ankunft ca. ${uhrzeit(w.uhr + (fahrer ? restweg(fahrer) : 0))}`],
    fertig: ['Gut angekommen', `Bezahlt ${f.zahlungsart === 'karte' ? 'mit Karte' : 'in bar'}. Den Beleg bekommst du im Auto.`],
    abgelehnt: ['Leider keine Zusage', 'Gerade kann niemand fahren. Ruf an oder bestelle für später.'],
    abgelaufen: ['Niemand hat geantwortet', 'Ruf am besten direkt an, dann geht es am schnellsten.'],
    zurueckgezogen: ['Bestellung zurückgezogen', 'Es kostet dich nichts.'],
    storniert: ['Fahrt storniert', 'Der Fahrer weiß Bescheid.'],
    nicht_erschienen: ['Fahrt beendet', `${wer} hat gewartet und dich nicht gefunden.`],
  }
  const [titel, satz] = text[f.status]
  const zu = !istOffen(f)

  return (
    <div>
      <div className="kopf" role="status">
        <Dachschild an={!zu && f.status !== 'angefragt'} text="Taxi" />
        <div><h1>{titel}</h1><p>{satz}</p></div>
      </div>
      {f.status === 'angefragt' && w.fristen[f.id] !== undefined && !alleFahren && (
        <p className="frist">Antwort in spätestens {Math.ceil(w.fristen[f.id] / 1000)} Sekunden</p>
      )}
      {f.weitergabe && fahrer && <p className="hinweis">{fahrer.name} fragt gerade im Team, ob jemand schneller bei dir ist. Deine Fahrt ist sicher.</p>}

      {fahrer && !zu && (
        <dl className="wagen">
          <div><dt>Fahrer</dt><dd>{fahrer.name}</dd></div>
          <div><dt>Auto</dt><dd>{fahrer.auto}, {fahrer.farbe}</dd></div>
          <div className="tafel"><dt className="nur-vorlesen">Kennzeichen</dt><dd>{fahrer.kennzeichen}</dd></div>
        </dl>
      )}
      <div className="preis">
        <div><b>{euro((f.vorschlag?.preis ?? f.preis).betrag)}</b><span>Fixpreis</span></div>
        <p>{ort(f.startId).name} → {ort(f.zielId).name}</p>
      </div>

      {f.status === 'vorschlag' && f.vorschlag && (
        <button type="button" className="knopf haupt" onClick={() => mache({ typ: 'vorschlagBestaetigen' })}>Zahlungspflichtig bestellen für {euro(f.vorschlag.preis.betrag)}</button>
      )}
      <div className="knoepfe">
        {(f.status === 'angefragt' || f.status === 'vorschlag') && <button type="button" className="knopf" onClick={() => mache({ typ: 'zurueckziehen' })}>Zurückziehen</button>}
        {(f.status === 'unterwegs' || f.status === 'da' || f.status === 'fahrt') && (
          <button type="button" className="knopf" onClick={() => melde('In der echten App teilst du hier einen Link nur zum Mitschauen.')}>Fahrt teilen</button>
        )}
        {['angenommen', 'geplant', 'unterwegs', 'da'].includes(f.status) && <button type="button" className="knopf" onClick={() => mache({ typ: 'stornieren' })}>Stornieren</button>}
        {(zu || f.status === 'geplant') && <button type="button" className={`knopf${zu ? ' haupt' : ''}`} onClick={neu}>Neue Fahrt</button>}
      </div>
      {f.status !== 'fertig' && <Anrufen melde={melde} />}
    </div>
  )
}
