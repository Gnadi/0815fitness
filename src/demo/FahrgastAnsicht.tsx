import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AutoBild, schildLage, Strasse } from '../bausteine/AutoBild'
import { autoVon, lackStil, useAuftritt } from '../bausteine/auftritt'
import { Gross } from '../bausteine/Gross'
import type { Nadel } from '../bausteine/Karte'
import { Kennzeichen } from '../bausteine/Kennzeichen'
import { Marke } from '../bausteine/Marke'
import { OrtWahl } from '../bausteine/OrtWahl'
import { Tafel, type Zeile } from '../bausteine/Tafel'
import { Wartebalken, Zusage } from '../bausteine/Zusage'
import { AUTOFARBEN, beschreibe, type Autolicht } from '../shared/auto'
import { ANTWORTFRIST, istOffen, zeigtStandort, type Aktion, type Fahrt } from '../shared/fahrt'
import { euro } from '../shared/tarif'
import { abholungFuer, aufFuenf, grobeWartezeit, wartezeitText } from '../shared/verteilung'
import { alsEingabe, ausEingabe, MINUTE, naechsteTage, uhrzeit, VIERTELSTUNDEN, wandzeit, wann } from '../shared/zeit'
import type { Wahl } from './anleitung'
import { BETRIEB } from './betrieb'
import { useOben, useTitel, useWach } from './blatt'
import { KartenFenster } from './KartenFenster'
import { BEKANNTE, ort, route } from './karte-daten'
import { tue } from './speicher'
import { useStrecken } from './strecken'
import { bestelle, fahrerVon, fahrtVon, gleichDa, handle, istFrei, lage, preisFuer, restweg, rollt, wartezeit, wiederFreiUm, type Welt } from './welt'

type Melde = (text: string) => void
type Wann = 'jetzt' | 'dort' | 'ab'

/** Nachts wäre volles Gelb im Gesicht zu grell. Nur wenn das Auto da ist, leuchtet es ganz. */
export const istNacht = (uhr: number) => { const { stunde } = wandzeit(uhr); return stunde >= 22 || stunde < 5 }

/** Ein QR-Code am Standplatz oder im Lokal kennt den Abholort schon: /demo?ab=bahnhof. Sonst beginnt die Demo am Hauptplatz, damit man gleich ein Ziel wählen kann. */
const vomCode = () => { const ab = new URLSearchParams(window.location.search).get('ab'); return BEKANNTE.some((o) => o.id === ab) ? ab! : 'hauptplatz' }

export function FahrgastAnsicht({ w, melde, beiWahl }: { w: Welt; melde: Melde; beiWahl: (wahl: Wahl) => void }) {
  const auftritt = useAuftritt()
  const [startId, setStartId] = useState<string | undefined>(vomCode)
  const [zielId, setZielId] = useState<string>()
  const [feld, setFeld] = useState<'start' | 'ziel'>()
  const [modus, setModus] = useState<Wann>('jetzt')
  const [zeit, setZeit] = useState(0)
  const [personen, setPersonen] = useState(1)

  const fahrt = fahrtVon(w, w.gastFahrtId)
  const fahrer = fahrt && zeigtStandort(fahrt) ? fahrerVon(w, fahrt.fahrerId) : undefined
  const freie = w.fahrer.filter((f) => istFrei(w, f) && f.plaetze >= personen).length
  const wieder = wiederFreiUm(w, personen)
  const wahl: Wahl = feld === 'start' || !startId ? 'abholung' : feld === 'ziel' || !zielId ? 'ziel' : 'bestellen'
  useEffect(() => beiWahl(wahl), [beiWahl, wahl])
  const strecken = useStrecken(w, startId && !fahrt ? [startId, ...(zielId ? [zielId] : haeufigeZiele(w, startId))] : [])
  const schrittName = fahrt ? `${fahrt.id}/${fahrt.status}` : `${feld ?? ''}/${startId ?? ''}/${zielId ?? ''}`
  const ref = useOben(schrittName)
  useWach(fahrer !== undefined && fahrt?.status !== 'fahrt')

  // Wie voll das Schild leuchtet, 0 bis 1. Während der Anfahrt steigt das Licht mit dem Auto.
  const anfahrt = fahrer?.weg ? fahrer.weg.vergangen / fahrer.weg.dauer : 1
  const licht = !fahrt ? (freie > 0 ? 1 : 0)
    : fahrt.status === 'unterwegs' ? 0.08 + anfahrt * 0.72
      : fahrt.status === 'da' || fahrt.status === 'fertig' ? 1 : 0

  // Ist das Auto da, breitet sich das Gelb vom Dachschild über den ganzen Bildschirm aus, und das Handy vibriert einmal.
  const strahl = useRef<HTMLDivElement>(null)
  const vorher = useRef(fahrt?.status)
  const da = fahrt?.status === 'da'
  const daModell = fahrer && autoVon(auftritt, fahrer).modell
  useEffect(() => {
    if (da && vorher.current === 'unterwegs') navigator.vibrate?.([200, 100, 200])
    vorher.current = fahrt?.status
  }, [da, fahrt?.status])
  useEffect(() => {
    const el = strahl.current
    const strasse = el?.parentElement?.querySelector('.strasse')?.getBoundingClientRect()
    if (!el || !strasse || !daModell) return
    const flaeche = el.getBoundingClientRect()
    const [x, y] = schildLage(daModell)
    el.style.setProperty('--x', `${strasse.left - flaeche.left + strasse.width * x}px`)
    el.style.setProperty('--y', `${strasse.top - flaeche.top + strasse.height * y}px`)
  }, [da, daModell])

  const waehleZeit = (m: Wann) => {
    setModus(m)
    if (m !== 'jetzt' && zeit <= w.uhr) setZeit(aufFuenf(w.uhr + (m === 'dort' ? 120 : 60) * MINUTE))
  }
  /** Gewünschte Abholung; `undefined` heißt sofort. */
  const abholungNach = (ziel: string) =>
    modus === 'jetzt' ? (freie > 0 || wieder === null ? undefined : wieder + 15 * MINUTE)
      : modus === 'ab' ? zeit : abholungFuer(zeit, route(startId!, ziel).dauer)

  const neu = (von?: string, nach?: string) => {
    setStartId(von); setZielId(nach); setModus('jetzt'); setFeld(undefined)
    tue((x) => ({ ...x, gastFahrtId: undefined }))
  }

  let inhalt: ReactNode
  if (fahrt) inhalt = <Verfolgen w={w} f={fahrt} melde={melde} neu={neu} />
  else if (feld) {
    inhalt = <OrtWahl key={feld} art={feld} titel={feld === 'start' ? 'Wo holen wir dich ab?' : 'Wohin?'} ohne={feld === 'ziel' ? startId : zielId} mitte={startId} standort={feld === 'start'} zurueck={() => setFeld(undefined)}
      wahl={(id) => { if (feld === 'start') setStartId(id); else setZielId(id); setFeld(undefined) }} />
  } else if (startId && zielId) {
    inhalt = <Zettel w={w} startId={startId} zielId={zielId} abholung={abholungNach(zielId)} dortUm={modus === 'dort' ? zeit : undefined}
      personen={personen} setPersonen={setPersonen} strecken={strecken} aendere={setFeld} zurueck={() => setZielId(undefined)} melde={melde} />
  } else {
    inhalt = (
      <>
        <Zustand freie={freie} wieder={wieder} uhr={w.uhr} />
        {!startId ? <OrtWahl key="ab" art="start" titel="Wo holen wir dich ab?" standort sofort wahl={setStartId} /> : (
          <>
            <p className="ab"><span>Abholung<b>{ort(startId).name}</b><small>{ort(startId).zusatz}</small></span><button type="button" className="knopf klein" onClick={() => setFeld('start')}>Ändern</button></p>
            <fieldset className="wann">
              <legend className="nur-vorlesen">Wann?</legend>
              {([['jetzt', 'Jetzt'], ['dort', 'Dort sein um'], ['ab', 'Abholen um']] as const).map(([m, text]) => (
                <button key={m} type="button" aria-pressed={modus === m} onClick={() => waehleZeit(m)}>{text}</button>
              ))}
            </fieldset>
            {modus !== 'jetzt' && (
              <Zeitwahl frage={modus === 'dort' ? 'Wann musst du dort sein?' : 'Wann sollen wir dich abholen?'} zeit={zeit} uhr={w.uhr} setze={setZeit} />
            )}
            <OrtWahl key="hin" art="ziel" titel="Wohin?" ohne={startId} mitte={startId} wahl={setZielId}>
              <Tafel zeilen={zeilen(w, startId, personen, freie > 0, abholungNach, modus)} wahl={setZielId} />
            </OrtWahl>
          </>
        )}
        <Geplante w={w} />
      </>
    )
  }

  return (
    <section className="schild" data-licht={licht === 1 ? 'an' : 'aus'} data-nacht={istNacht(w.uhr) && fahrt?.status !== 'da' ? '' : undefined} style={lackStil(auftritt.lack)} aria-label="Ansicht für Fahrgäste">
      <div className="licht" style={{ transform: `translateY(${((1 - licht) * 100).toFixed(2)}%)`, transitionDelay: da ? '1s' : undefined }} />
      {da && <div className="strahl" ref={strahl} />}
      <div className="lauf" ref={ref} tabIndex={-1}>
        <div className="spalte">
          <header className="firma"><Marke /><b>{auftritt.name}</b><button type="button" onClick={() => melde('In der Demo wird nicht wirklich angerufen.')}><span className="nur-vorlesen">Anrufen: </span>{BETRIEB.telefon}</button></header>
          {inhalt}
        </div>
      </div>
    </section>
  )
}

/** Tag und Uhrzeit zum Auswählen. Vergangene Zeiten stehen nicht zur Wahl. */
function Zeitwahl({ frage, zeit, uhr, setze }: { frage: string; zeit: number; uhr: number; setze: (t: number) => void }) {
  const [tag, um] = alsEingabe(zeit).split('T')
  const frei = (t: string) => VIERTELSTUNDEN.filter((v) => `${t}T${v}` >= alsEingabe(uhr))
  const zeiten = [...new Set([...frei(tag), um])].sort()
  const nimm = (t: string, v: string) => { const neu = ausEingabe(`${t}T${frei(t).includes(v) ? v : frei(t)[0]}`); if (neu !== null) setze(neu) }
  return (
    <fieldset className="zeitwahl">
      <legend>{frage}</legend>
      <label className="feld"><span>Tag</span><select value={tag} onChange={(e) => nimm(e.target.value, um)}>{naechsteTage(uhr, 14).filter((t) => frei(t.wert).length).map((t) => <option key={t.wert} value={t.wert}>{t.name}</option>)}</select></label>
      <label className="feld"><span>Uhrzeit</span><select value={um} onChange={(e) => nimm(tag, e.target.value)}>{zeiten.map((v) => <option key={v}>{v}</option>)}</select></label>
    </fieldset>
  )
}

function Zustand({ freie, wieder, uhr }: { freie: number; wieder: number | null; uhr: number }) {
  if (freie) return <div className="zustand"><Gross als="h1" text="Frei" vorlesen={`${freie === 1 ? 'Ein Wagen ist' : `${freie} Wagen sind`} frei`} /><p><b>{freie === 1 ? '1 Wagen' : `${freie} Wagen`}.</b> Meist in {BETRIEB.ueblicheWartezeit} bei dir.</p></div>
  if (wieder !== null) return <div className="zustand"><Gross als="h1" text={uhrzeit(wieder)} vorlesen={`Alle unterwegs, wieder frei gegen ${uhrzeit(wieder)}`} /><p><b>Alle unterwegs.</b> Wieder frei gegen {wann(wieder, uhr)}.</p></div>
  return <div className="zustand"><Gross als="h1" text="Licht aus" /><p><b>Gerade ist niemand frei.</b> Ruf an oder bestelle für später.</p></div>
}

/** Eigene Fahrten zuerst: Die meisten Stammgäste fahren immer dasselbe. */
const eigeneZiele = (w: Welt) => w.fahrten.filter((f) => f.art !== 'telefon' && f.status === 'fertig').map((f) => f.zielId).reverse()
const haeufigeZiele = (w: Welt, startId: string) => [...new Set([...eigeneZiele(w), ...BETRIEB.ziele])].filter((id) => id !== startId).slice(0, 3)

function zeilen(w: Welt, startId: string, personen: number, frei: boolean, abholungNach: (ziel: string) => number | undefined, modus: Wann): Zeile[] {
  const eigene = eigeneZiele(w)
  return haeufigeZiele(w, startId).map((id): Zeile => {
    const strecke = route(startId, id)
    const abholung = abholungNach(id)
    const zuKnapp = abholung !== undefined && abholung <= w.uhr
    const niemand = abholung === undefined && !frei
    const zeit = abholung === undefined ? undefined : `Abholung ${wann(abholung, w.uhr)}`
    return {
      id, ziel: ort(id).name, gesperrt: zuKnapp || niemand, preis: !strecke.genau ? undefined : euro(preisFuer({ startId, zielId: id, personen }, abholung ?? w.uhr).betrag),
      hinweis: niemand ? 'Nur für später, wähle oben eine Zeit' : zuKnapp ? (modus === 'dort' ? 'Geht sich nicht mehr aus' : 'Diese Zeit ist vorbei') : zeit ?? (eigene.includes(id) ? 'Wie letztes Mal' : `${Math.ceil(strecke.dauer / MINUTE)} min Fahrt`),
    }
  })
}

function Geplante({ w }: { w: Welt }) {
  const geplant = w.fahrten.filter((f) => istOffen(f) && f.art !== 'telefon' && f.status === 'geplant')
  if (!geplant.length) return null
  return (
    <div className="geplante">
      <h2>Schon fix</h2>
      {geplant.map((f) => (
        <button key={f.id} type="button" onClick={() => tue((x) => ({ ...x, gastFahrtId: f.id }))}><b>{wann(f.abholung, w.uhr)}</b><span>{ort(f.startId).name} → {ort(f.zielId).name}</span></button>
      ))}
    </div>
  )
}

interface ZettelProps {
  w: Welt; startId: string; zielId: string; abholung?: number; dortUm?: number; personen: number
  setPersonen: (n: number) => void; strecken: ReturnType<typeof useStrecken>; aendere: (f: 'start' | 'ziel') => void; zurueck: () => void; melde: Melde
}

function Zettel({ w, startId, zielId, abholung, dortUm, personen, setPersonen, strecken, aendere, zurueck, melde }: ZettelProps) {
  const [name, setName] = useState('Maria')
  const [telefon, setTelefon] = useState('0660 000 00 00')
  const [notiz, setNotiz] = useState('')
  const warten = wartezeit(w, startId, personen)
  const preis = preisFuer({ startId, zielId, personen }, abholung ?? w.uhr)
  const zuSpaet = abholung !== undefined && abholung <= w.uhr
  const geht = abholung === undefined ? warten !== null : !zuSpaet
  const { genau } = route(startId, zielId)
  const an = abholung === undefined ? undefined : abholung + route(startId, zielId).dauer

  const abschicken = () => {
    if (!geht || !genau) return
    const ok = tue((x) => bestelle(x, { startId, zielId, personen, abholung, gast: { name: name.trim(), telefon: telefon.trim(), notiz: notiz.trim() } }))
    if (!ok) melde('Gerade ist niemand frei. Wähle eine spätere Zeit oder ruf an.')
  }

  return (
    <form className="zettel" onSubmit={(e) => { e.preventDefault(); abschicken() }}>
      <div className="zustand">
        <Gross als="h1" text={abholung === undefined ? 'Jetzt' : uhrzeit(abholung)} vorlesen={abholung === undefined ? 'Abholung jetzt' : `Abholung ${wann(abholung, w.uhr)}`} />
        <p>
          {!geht ? (abholung === undefined ? <b>Gerade ist niemand mit genug Plätzen frei. Geh zurück und wähle eine Zeit.</b> : <b>Das geht sich nicht mehr aus. Geh zurück und wähle eine spätere Zeit.</b>)
            : !genau ? (strecken.fehler ? <b>Die Strecke lässt sich gerade nicht berechnen, und ohne sie gibt es keinen Fixpreis. Versuch es noch einmal oder ruf an.</b> : 'Strecke und Preis werden berechnet.')
            : abholung === undefined ? <><b>In {wartezeitText(grobeWartezeit(warten!))}</b> bei dir, sobald jemand zusagt.</>
              : <><b>Abholung {wann(abholung, w.uhr)}.</b> Bei normalem Verkehr bist du gegen {uhrzeit(aufFuenf(an!))} dort{dortUm !== undefined && ', mit Reserve'}.</>}
        </p>
      </div>
      <dl className="strecke">
        <div><dt>Abholung</dt><dd>{ort(startId).name}<small>{ort(startId).zusatz}</small></dd><button type="button" className="knopf klein" aria-label="Abholort ändern" onClick={() => aendere('start')}>Ändern</button></div>
        <div><dt>Ziel</dt><dd>{ort(zielId).name}<small>{ort(zielId).zusatz}</small></dd><button type="button" className="knopf klein" aria-label="Ziel ändern" onClick={() => aendere('ziel')}>Ändern</button></div>
      </dl>
      <div className="felder">
        <label className="feld"><span>Name</span><input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label className="feld"><span>Telefon</span><input required type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} autoComplete="off" /></label>
        <label className="feld"><span>Personen</span><select value={personen} onChange={(e) => setPersonen(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label className="feld"><span>Notiz (freiwillig)</span><input value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="z. B. Rollator" autoComplete="off" /></label>
      </div>
      {genau && <p className="fixpreis"><b>{euro(preis.betrag)}</b><span>Fixpreis{preis.nachttarif && preis.grundlage === 'staffel' ? ', Nachttarif' : ''}. Er gilt auch im Stau. Du zahlst im Auto, bar oder mit Karte.</span></p>}
      {!genau && strecken.fehler ? <button key="nochmal" type="button" className="knopf haupt" onClick={strecken.nochmal}>Nochmal versuchen</button>
        : <button key="bestellen" className="knopf haupt" disabled={!geht || !genau}>{genau ? `Zahlungspflichtig bestellen für ${euro(preis.betrag)}` : 'Preis wird berechnet …'}</button>}
      <button type="button" className="knopf still breit" onClick={zurueck}>Zurück</button>
    </form>
  )
}

/** Hat das Team die Fahrt weitergegeben, soll der Fahrgast nicht nach dem falschen Auto schauen. */
function wechselSatz(w: Welt, f: Fahrt): string | undefined {
  const i = f.verlauf.map((v) => v.aktion).lastIndexOf('uebernehmen')
  if (i < 0) return undefined
  const vorher = f.verlauf.slice(0, i).reverse().find((v) => v.aktion === 'weitergeben')
  return `Jetzt kommt ${fahrerVon(w, f.fahrerId)?.name} statt ${fahrerVon(w, vorher?.wer)?.name}. Der Preis bleibt.`
}

/** Restzeit als „1:57“. */
const dauer = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

/** Mit jeder Minute steht das Auto ein Stück näher. */
const naehe = (rest: number) => Math.max(0.62, 1 - (rest - 1) * 0.055)

/** Das Kennzeichen so groß wie das Handy, damit man einander im Dunkeln oder in der Menge findet. */
function Winken({ text, wer }: { text: string; wer: string }) {
  const fenster = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="knopf haupt" onClick={() => fenster.current?.showModal()}>Für {wer} groß zeigen</button>
      <dialog className="winken" ref={fenster} aria-label={`Kennzeichen ${text}`}>
        <div className="quer"><Kennzeichen text={text} riesig /></div>
        <p>Halt das Handy quer Richtung Straße, damit {wer} dich sieht.</p>
        <form method="dialog"><button className="knopf">Zurück</button></form>
      </dialog>
    </>
  )
}

function Verfolgen({ w, f, melde, neu }: { w: Welt; f: Fahrt; melde: Melde; neu: (von?: string, nach?: string) => void }) {
  const auftritt = useAuftritt()
  const gefunden = fahrerVon(w, f.fahrerId)
  const fahrer = gefunden && autoVon(auftritt, gefunden)
  const wer = fahrer?.name ?? ''
  const mache = (a: Aktion) => { if (!tue((x) => handle(x, f.id, a))) melde('Das geht gerade nicht mehr.') }
  const rest = fahrer ? Math.max(1, Math.ceil(restweg(fahrer) / MINUTE)) : 0
  // Wie beim echten Wagen: Vorbestellt steht er geparkt, zur Anfahrt gehen die Scheinwerfer an, das Dachschild erst bei dir.
  const licht: Autolicht = f.status === 'geplant' ? 'aus' : f.status === 'da' ? 'an' : 'front'
  const modell = fahrer && (
    <Strasse key="modell" rollt nah={f.status === 'unterwegs' ? naehe(rest) : 1}>
      <AutoBild wagen={fahrer} licht={licht} stufen={['aus', 'front', 'an']} kennzeichen={fahrer.kennzeichen} />
    </Strasse>
  )
  const beschreibung = fahrer && <span className="gemeint"><b>{beschreibe(fahrer)}</b>{fahrer.auto}</span>
  const wagen = fahrer && <div className="wagen">{beschreibung}<Kennzeichen text={fahrer.kennzeichen} /></div>
  const bald = f.status === 'unterwegs' && fahrer !== undefined && gleichDa(fahrer)
  useTitel(f.status === 'da' ? `${wer} ist da` : f.status === 'unterwegs' && fahrer ? (rollt(fahrer) ? `${rest} min · ${wer} kommt` : `${wer} ist gleich da`) : undefined)
  const wechsel = wechselSatz(w, f)
  const strecke = <p className="kurz">{ort(f.startId).name} → {ort(f.zielId).name}<b>{euro((f.vorschlag?.preis ?? f.preis).betrag)}</b></p>
  const storno = <button type="button" className="knopf" onClick={() => mache({ typ: 'stornieren' })}>Stornieren</button>
  const teilen = <button type="button" className="knopf" onClick={() => melde('In der echten App teilst du hier einen Link nur zum Mitschauen.')}>Fahrt teilen</button>
  const karte = fahrer && <Mitschauen fahrt={f} fahrer={fahrer} />

  switch (f.status) {
    case 'angefragt': {
      const alleFahren = f.wartetAuf.length > 0 && f.wartetAuf.every((id) => { const x = fahrerVon(w, id); return x ? rollt(x) : false })
      const frist = w.fristen[f.id]
      return (
        <>
          <Kopf titel="Gesendet" satz={alleFahren ? 'Alle sitzen gerade am Steuer und antworten, sobald sie geparkt haben.' : f.wartetAuf.length === 1 ? 'Ein Fahrer hat deine Bestellung am Handy.' : `${f.wartetAuf.length} Fahrer haben deine Bestellung am Handy.`} />
          <Zusage fix={false}>
            <h2>Wir warten auf eine Zusage.</h2>
            {frist !== undefined && !alleFahren && <><Wartebalken anteil={frist / ANTWORTFRIST} /><p>Spätestens in <b>{dauer(frist)} min</b> weißt du Bescheid.</p></>}
            <p>Wenn jemand zusagt, siehst du hier Name, Auto und Kennzeichen.</p>
          </Zusage>
          {strecke}
          <button type="button" className="knopf" onClick={() => mache({ typ: 'zurueckziehen' })}>Zurückziehen</button>
        </>
      )
    }
    case 'vorschlag': {
      const v = f.vorschlag!
      const name = fahrerVon(w, v.fahrerId)?.name
      return (
        <>
          <Kopf titel={uhrzeit(v.abholung)} satz={`${name} kann dich um ${uhrzeit(v.abholung)} abholen. Passt das?`} />
          {strecke}
          <button type="button" className="knopf haupt" onClick={() => mache({ typ: 'vorschlagBestaetigen' })}>Zahlungspflichtig bestellen für {euro(v.preis.betrag)}</button>
          <button type="button" className="knopf" onClick={() => mache({ typ: 'zurueckziehen' })}>Nein, zurückziehen</button>
        </>
      )
    }
    case 'angenommen':
    case 'geplant':
      return (
        <>
          <Kopf titel="Fix" satz={f.status === 'geplant' ? `${wann(f.abholung, w.uhr)} am Abholort. Deine Vorbestellung ist bestätigt.` : 'Dein Taxi ist bestellt.'} />
          <Zusage fix>
            <h2>{f.status === 'geplant' ? `${wer} holt dich um ${uhrzeit(f.abholung)} ab.` : `${wer} hat zugesagt und fährt gleich los.`}</h2>
            {wechsel && <p><b>{wechsel}</b></p>}
            {f.weitergabe && <p>{wer} fragt gerade im Team, ob jemand schneller bei dir ist. Findet sich niemand, bleibt es bei {wer}.</p>}
            {modell}
            {wagen}
            {strecke}
          </Zusage>
          <div className="knoepfe">{storno}{f.status === 'geplant' && <button type="button" className="knopf" onClick={() => neu()}>Neue Fahrt</button>}</div>
        </>
      )
    case 'unterwegs':
      return (
        <>
          <Kopf vorlesen={bald ? `${wer} ist gleich da. Komm jetzt zum Abholort: ${ort(f.startId).name}.` : `${wer} ist unterwegs zu dir`} />
          <Zusage fix>
            <h2>{wer} kommt.</h2>
            {fahrer && !rollt(fahrer) ? <p className="minuten"><b>Gleich</b></p> : <p className="minuten"><b>{rest}</b> min</p>}
            {bald ? <p><b>Komm jetzt zum Abholort: {ort(f.startId).name}.</b></p>
              : <p>Gegen {uhrzeit(w.uhr + (fahrer ? restweg(fahrer) : 0))} bei dir. Abholung: {ort(f.startId).name}.</p>}
            {wechsel && <p><b>{wechsel}</b></p>}
            {modell}
            {wagen}
            {/* Alles auf der Karte: Dahinter steigt das Licht, auf ihm oder dem Lack wäre Schrift mal unlesbar. */}
            <div className="knoepfe">{teilen}{storno}</div>
            {karte}
          </Zusage>
        </>
      )
    case 'da':
      return (
        <>
          <Kopf vorlesen={`${wer} ist da. ${fahrer ? `${beschreibe(fahrer)}, Kennzeichen ${fahrer.kennzeichen}.` : ''}`} />
          <Zusage fix>
            <h2>{wer} ist da.</h2>
            {modell}
            {fahrer && <div className="waechst"><Kennzeichen text={fahrer.kennzeichen} riesig /></div>}
            <p>Vergleich das Kennzeichen, bevor du einsteigst.</p>
            {beschreibung}
            {fahrer && <Winken text={fahrer.kennzeichen} wer={wer} />}
            <div className="knoepfe">{teilen}{storno}</div>
            {karte}
          </Zusage>
        </>
      )
    case 'fahrt':
      return (
        <>
          <Kopf vorlesen="Du bist unterwegs" />
          <Zusage fix>
            <h2>Mit {wer} nach: {ort(f.zielId).name}</h2>
            <p className="minuten"><b>{uhrzeit(w.uhr + (fahrer ? restweg(fahrer) : 0))}</b></p>
            <p>Voraussichtliche Ankunft, noch {rest} min.</p>
            {strecke}
            <div className="knoepfe">{teilen}</div>
            {karte}
          </Zusage>
        </>
      )
    case 'fertig':
      return (
        <>
          <Kopf titel="Da" satz={`Gut angekommen: ${ort(f.zielId).name}.`} />
          <Zusage fix><p>Mit {wer}, bezahlt {f.zahlungsart === 'karte' ? 'mit Karte' : 'in bar'}. Den Beleg hast du im Auto bekommen.</p>{strecke}</Zusage>
          <button type="button" className="knopf haupt" onClick={() => neu(f.zielId, f.startId)}>Rückfahrt ansehen</button>
          <button type="button" className="knopf" onClick={() => neu()}>Andere Fahrt</button>
        </>
      )
    default: {
      const text: Partial<Record<Fahrt['status'], [string, string]>> = {
        abgelehnt: ['Niemand', 'Es kommt kein Taxi, weil gerade niemand fahren kann. Ruf an oder bestelle für später.'],
        abgelaufen: ['Niemand', 'Es kommt kein Taxi, weil niemand rechtzeitig geantwortet hat. Bitte ruf an.'],
        zurueckgezogen: ['Zurück', 'Deine Bestellung ist zurückgezogen. Es kostet dich nichts.'],
        storniert: ['Storniert', `Es kommt kein Taxi. ${wer} weiß Bescheid.`],
        nicht_erschienen: ['Beendet', `${wer} hat gewartet und dich nicht gefunden.`],
      }
      const [titel, satz] = text[f.status]!
      return <><Kopf titel={titel} satz={satz} />{strecke}<button type="button" className="knopf haupt" onClick={() => neu(f.startId)}>Neue Fahrt</button></>
    }
  }
}

/** Vorgelesen wird nur, wenn sich der Zustand ändert, nicht jede Minute. */
const Kopf = ({ titel, satz, vorlesen }: { titel?: string; satz?: string; vorlesen?: string }) => (
  <div className={titel ? 'zustand' : 'nur-vorlesen'} role="status">{titel ? <Gross als="h1" text={titel} /> : <h1>{vorlesen}</h1>}{satz && <p>{satz}</p>}</div>
)

function Mitschauen({ fahrt, fahrer }: { fahrt: Fahrt; fahrer: NonNullable<ReturnType<typeof fahrerVon>> }) {
  const { weg } = fahrer
  const [von, nach] = weg ? [weg.von, weg.nach] : [fahrt.startId, fahrt.zielId]
  const linie = useMemo(() => route(von, nach).linie, [von, nach])
  const nadeln = useMemo<Nadel[]>(() => [{ ...ort(fahrt.startId), art: 'start' }, ...(fahrt.status === 'fahrt' ? [{ ...ort(fahrt.zielId), art: 'ziel' as const }] : [])], [fahrt.startId, fahrt.zielId, fahrt.status])
  return <KartenFenster titel="Karte zeigen" stil="hell" beschreibung="Karte mit Strecke und Taxi" linie={linie} nadeln={nadeln} rahmen={linie} rahmenSchluessel={`${von}>${nach}`} autos={[{ id: fahrer.id, ...lage(fahrer), ich: true, lack: AUTOFARBEN[fahrer.farbe].hex }]} />
}
