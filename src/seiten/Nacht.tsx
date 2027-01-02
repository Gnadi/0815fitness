import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { datumVon, farbenVon, istFix, Stand } from '../bausteine/Stand'
import { Teilen } from '../bausteine/Teilen'
import { Ticket } from '../bausteine/Ticket'
import { datumKurz, datumLang, jetztText, uhr } from '../bausteine/zeitText'
import { useWelt } from '../demo/laden'
import { holeLineup, holeNacht, ICH, type Welt } from '../demo/welt'
import { t } from '../locales'
import { Plakat } from '../plakat/Plakat'
import { GRENZEN, type Lineup } from '../shared/lineup'
import { anmeldungVon, darfAnmelden, frei, timetable, type Nacht as NachtTyp } from '../shared/nacht'
import { plusTage, tagVon } from '../shared/zeit'
import { Nichts } from './Nichts'

export function Timetable({ l, n }: { l: Lineup; n: NachtTyp }) {
  const bloecke = timetable(l.artists, n.datum, n.einlass, n.ende)
  return (
    <section>
      <h2>{t('nacht.timetable')}</h2>
      <p>{t('plakat.musik_von')}</p>
      <ol className="timetable">
        {bloecke.map((b) => <li key={b.artist.name} className={b.artist.headliner ? 'headliner' : ''} style={{ flexGrow: b.bis - b.von }}><time>{uhr(b.von)}</time><span>{b.artist.name}</span></li>)}
      </ol>
      <p>{t('nacht.ab_ende', { uhr: n.ende })}. {t('plakat.hinweis')}.</p>
    </section>
  )
}

/** Ein großer Knopf für die Stimme. Zurücknehmen steht daneben und klein. */
function BinDabei({ l }: { l: Lineup }) {
  const { tu } = useWelt()
  const [knall, setKnall] = useState(false)
  const dabei = l.stimmen.includes(ICH)
  if (dabei) return <p className={`dabei${knall ? ' knallt' : ''}`} role="status">{t('nacht.bist_dabei')} <button type="button" className="textknopf" onClick={() => tu({ art: 'zurueck', id: l.id })}>{t('nacht.zurueck')}</button></p>
  return <button type="button" className="knopf knopf-gross" onClick={() => { setKnall(true); tu({ art: 'stimme', id: l.id }) }}>{t('nacht.dabei')}</button>
}

function Abstimmung({ w, l }: { w: Welt; l: Lineup }) {
  const termin = w.termine.find((x) => x.id === l.terminId)
  const alle = w.lineups.filter((x) => x.status === 'offen' && x.terminId === l.terminId).sort((a, b) => b.stimmen.length - a.stimmen.length || a.eingereichtAm - b.eingereichtAm)
  const platz = alle.indexOf(l) + 1
  if (l.status !== 'offen' || !termin) return null
  return (
    <section>
      <h2>{t('nacht.fuer', { datum: datumLang(termin.datum) })}</h2>
      <p>{platz === 1 ? t('nacht.platz1', { ziel: termin.ziel }) : t('nacht.platz', { n: platz, von: alle.length, count: alle[0].stimmen.length - l.stimmen.length + 1 })}</p>
      <p>{t('nacht.stimme_info')}</p>
      <p className="klein">{t('nacht.regel', { ziel: termin.ziel, min: termin.mindestens, ende: datumKurz(tagVon(termin.endetAm)) })}</p>
    </section>
  )
}

function Anmeldung({ w, l, n }: { w: Welt; l: Lineup; n: NachtTyp }) {
  const { tu } = useWelt()
  const [plus, setPlus] = useState(false)
  const [wer, setWer] = useState('')
  const [name, setName] = useState(w.name)
  const a = anmeldungVon(n, ICH)
  const creator = l.von === ICH
  if (a && a.status !== 'warteliste') {
    return (
      <section className="ticket-platz">
        <Ticket l={l} n={n} a={a} />
        {a.status === 'angemeldet' && <p className="klein"><button type="button" className="textknopf" onClick={() => tu({ art: 'abmelden', id: l.id })}>{t('nacht.abmelden')}</button></p>}
      </section>
    )
  }
  if (a) {
    const platz = n.anmeldungen.filter((x) => x.status === 'warteliste').sort((x, y) => x.am - y.am).indexOf(a) + 1
    return (
      <section>
        <h2>{t('nacht.warteliste', { n: platz })}</h2>
        <p>{t('nacht.warteliste_text')}</p>
        <button type="button" className="knopf knopf-leise" onClick={() => tu({ art: 'abmelden', id: l.id })}>{t('nacht.abmelden')}</button>
      </section>
    )
  }
  const f = darfAnmelden(n, l, ICH, w.jetzt)
  if (f) return <section><h2>{t(`fehler.${f}`)}</h2>{f === 'nur_mit_stimme' && <p>{t('nacht.vorsprung', { bis: jetztText(n.vorsprungBis) })}</p>}</section>
  const voll = !creator && (frei(n) < (plus ? 2 : 1) || n.anmeldungen.some((x) => x.status === 'warteliste'))
  const senden = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim() !== w.name) tu({ art: 'name', name: name.trim() })
    tu({ art: 'anmelden', id: l.id, begleitung: plus ? wer : '' })
  }
  return (
    <section>
      <h2>{creator ? t('nacht.anmeldung_deine') : t('nacht.anmeldung')}</h2>
      {!creator && <p>{voll ? t('nacht.keine') : t('nacht.frei', { count: frei(n) })} {t('nacht.preis')}</p>}
      <form className="felder" onSubmit={senden}>
        <label>{t('nacht.name')}<input required value={name} maxLength={GRENZEN.name} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
        {n.plusEins && <label className="haken"><input type="checkbox" checked={plus} onChange={(e) => setPlus(e.target.checked)} />{t('nacht.plus')}</label>}
        {plus && <label>{t('nacht.plus_name')}<input required value={wer} maxLength={GRENZEN.name} autoComplete="off" onChange={(e) => setWer(e.target.value)} /><small>{t('nacht.plus_info')}</small></label>}
        <button type="submit" className="knopf knopf-gross">{voll ? t('nacht.warten') : t('nacht.holen')}</button>
      </form>
      <p>{t('nacht.schluss', { tag: datumLang(plusTage(n.datum, -1)) })}</p>
    </section>
  )
}

export function Nacht() {
  const { id = '' } = useParams()
  const { w } = useWelt()
  const [teilen, setTeilen] = useState(false)
  const l = holeLineup(w, id)
  // Wird die Nacht fix, soll man den Sticker am Plakat auch sehen.
  const status = l?.status
  const vorher = useRef(status)
  useEffect(() => {
    if (vorher.current === 'offen' && status === 'erreicht') window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    vorher.current = status
  }, [status])
  if (!l) return <Nichts titel={t('nacht.fehlt')} />
  const n = holeNacht(w, l.id)
  const datum = datumVon(w, l)
  const da = n?.anmeldungen.filter((a) => a.status === 'eingecheckt').reduce((s, a) => s + (a.begleitung ? 2 : 1), 0) ?? 0
  return (
    <div className="nacht" style={farbenVon(l)}>
      <div className="nacht-buehne">
        <div className="nacht-plakat"><Plakat inhalt={l} datum={datum} findetStatt={istFix(l)} className={l.status === 'erreicht' ? 'klebt' : ''} /><Stand w={w} l={l} /></div>
      </div>
      <div className="nacht-text">
        <header>
          <h1>{l.titel}</h1>
          <p className="gross">{l.satz}</p>
          <p>{t('plakat.von', { namen: l.crew.join(', ') })}. {l.genres.join(', ')}. {t('plakat.hinweis')}.</p>
          {(l.status === 'offen' || l.status === 'erreicht') && <BinDabei l={l} />}
          {l.status !== 'eingereicht' && l.status !== 'abgelehnt' && <button type="button" className="knopf knopf-leise knopf-klein" onClick={() => setTeilen(true)}>{t('nacht.teilen')}</button>}
        </header>
        {l.status === 'eingereicht' && <section><p>{t('nacht.geprueft')}</p></section>}
        {l.status === 'erreicht' && datum && <section><h2>{t('nacht.erreicht')}</h2><p>{t('nacht.erreicht_text', { datum: datumLang(datum) })}</p></section>}
        {(l.status === 'offen' || l.status === 'erreicht') && <Abstimmung w={w} l={l} />}
        {l.status === 'geplant' && n && <><Anmeldung w={w} l={l} n={n} /><Timetable l={l} n={n} /></>}
        {l.status === 'gespielt' && n && <><section><h2>{t('nacht.gespielt')}</h2><p>{t('nacht.gespielt_text', { n: da, datum: datumLang(n.datum) })}</p></section><Timetable l={l} n={n} /></>}
        {(l.status === 'abgelaufen' || l.status === 'abgelehnt') && <section><p>{t(`nacht.${l.status}`)}</p><Link to="/erstellen" className="knopf">{t('kopf.bauen')}</Link></section>}
        {l.status === 'geplant' && (
          <section>
            <h2>{t('nacht.ablauf')}</h2>
            <ol className="ablauf">{([1, 2, 3] as const).map((k) => <li key={k}><h3>{t(`nacht.a${k}`)}</h3><p>{t(`nacht.a${k}t`)}</p></li>)}</ol>
            <Link to="/so-gehts">{t('nacht.mehr')}</Link>
          </section>
        )}
      </div>
      {teilen && <Teilen l={l} datum={datum} findetStatt={istFix(l)} zu={() => setTeilen(false)} />}
    </div>
  )
}
