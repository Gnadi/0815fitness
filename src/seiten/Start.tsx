import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Karte } from '../bausteine/Karte'
import { datumVon, farbenVon } from '../bausteine/Stand'
import { datumLang } from '../bausteine/zeitText'
import { BETREIBER } from '../config/betreiber'
import { BEISPIELE, vorschlaege } from '../demo/beispiele'
import { useWelt } from '../demo/laden'
import { t } from '../locales'
import { Plakat } from '../plakat/Plakat'
import { abend } from '../shared/zeit'
import { frei } from '../shared/nacht'
import { GRENZEN } from '../shared/lineup'
import { mitArtist } from './erstellen/regeln'

export function Start() {
  const { w, tu } = useWelt()
  const weiter = useNavigate()
  const [text, setText] = useState('')
  const [k, setK] = useState(0)
  const eigen = w.entwurf.artists.length > 0
  const inhalt = eigen ? w.entwurf : BEISPIELE[k % BEISPIELE.length]

  // Solange niemand tippt, zeigt der Kopf nacheinander verschiedene Nächte.
  useEffect(() => {
    if (eigen || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const i = setInterval(() => { if (!document.hidden) setK((x) => x + 1) }, 4200)
    return () => clearInterval(i)
  }, [eigen])

  const dazu = (name: string) => {
    const neu = mitArtist(w.entwurf, name)
    if (neu !== w.entwurf) tu({ art: 'entwurf', inhalt: neu })
    setText('')
  }
  const senden = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) dazu(text)
    else if (eigen) weiter('/erstellen')
  }
  const offen = w.lineups.filter((l) => l.status === 'offen').sort((a, b) => b.stimmen.length - a.stimmen.length)
  const naechste = w.naechte.filter((n) => n.status === 'veroeffentlicht' && w.jetzt < abend(n.datum, n.einlass, n.ende).bis).sort((a, b) => a.datum.localeCompare(b.datum))[0]
  const nl = naechste && w.lineups.find((l) => l.id === naechste.lineupId)!

  return (
    <>
      <section className="held" style={farbenVon(inhalt)}>
        <div className="held-innen">
          <div className="held-text">
            <h1>{t('start.titel')}</h1>
            <p>{t('start.text', { ort: BETREIBER.ort })}</p>
          </div>
          <div className="held-plakat"><Plakat key={eigen ? 'eigen' : k} inhalt={inhalt} className={eigen ? '' : 'kommt'} /></div>
          <form className="held-form" onSubmit={senden}>
            <label htmlFor="wen">{t('start.feld')}</label>
            <div className="eingabe">
              <input id="wen" value={text} maxLength={GRENZEN.artist} autoComplete="off" autoCapitalize="words" enterKeyHint="done" placeholder={t('start.beispiel')} onChange={(e) => setText(e.target.value)} disabled={w.entwurf.artists.length >= GRENZEN.artistsMax} />
              <button type="submit" className="knopf">{eigen && !text.trim() ? t('start.weiter') : t('start.dazu')}</button>
            </div>
            <div className="chips">{w.entwurf.artists.length < GRENZEN.artistsMax && vorschlaege(w.entwurf, text, 5).map((n) => <button key={n} type="button" className="chip" onClick={() => dazu(n)}>{n}</button>)}</div>
          </form>
        </div>
      </section>

      <section className="block">
        <div className="block-kopf"><h2>{t('start.wand')}</h2><Link to="/plakatwand">{t('start.alle')}</Link></div>
        <div className="reihe-plakate" tabIndex={0} role="group" aria-label={t('start.wand')}>{offen.slice(0, 6).map((l) => <Karte key={l.id} l={l} />)}</div>
      </section>

      {naechste && nl && (
        <section className="naechste" style={farbenVon(nl)}>
          <div className="naechste-innen">
            <Link to={`/nacht/${nl.id}`} className="naechste-plakat"><Plakat inhalt={nl} datum={datumVon(w, nl)} findetStatt /></Link>
            <div>
              <h2>{t('start.naechste')}</h2>
              <p className="gross">{t('start.naechste_text', { datum: datumLang(naechste.datum), uhr: naechste.einlass })}</p>
              <p>{nl.satz} {frei(naechste) ? t('start.frei', { count: frei(naechste) }) : t('start.voll')}.</p>
              <Link to={`/nacht/${nl.id}`} className="knopf">{t('start.ansehen')}</Link>
            </div>
          </div>
        </section>
      )}

      <section className="block">
        <h2>{t('start.schritte')}</h2>
        <ol className="schritte">
          <li><h3>{t('start.s1')}</h3><p>{t('start.s1t')}</p></li>
          <li><h3>{t('start.s2')}</h3><p>{t('start.s2t', { ziel: w.termine[0].ziel })}</p></li>
          <li><h3>{t('start.s3')}</h3><p>{t('start.s3t')}</p></li>
        </ol>
        <Link to="/so-gehts" className="knopf knopf-leise">{t('start.mehr')}</Link>
      </section>
    </>
  )
}
