import { useState } from 'react'
import { Link } from 'react-router'
import { datumVon } from '../bausteine/Stand'
import { datumKurz, datumLang } from '../bausteine/zeitText'
import { useWelt } from '../demo/laden'
import { holeLineup, KAPAZITAET, type Welt } from '../demo/welt'
import { t } from '../locales'
import { Plakat } from '../plakat/Plakat'
import type { Lineup } from '../shared/lineup'
import { belegt } from '../shared/nacht'
import { abend, tagVon } from '../shared/zeit'

function Zeile({ w, l, children }: { w: Welt; l: Lineup; children: React.ReactNode }) {
  return (
    <article className="club-zeile">
      <Link to={`/nacht/${l.id}`} className="club-plakat"><Plakat inhalt={l} datum={datumVon(w, l)} /></Link>
      <div><h3>{l.titel}</h3><p>{t('plakat.von', { namen: l.crew.join(', ') })}</p>{children}</div>
    </article>
  )
}

function Planen({ w, l }: { w: Welt; l: Lineup }) {
  const { tu } = useWelt()
  const [plaetze, setPlaetze] = useState(KAPAZITAET)
  const [plus, setPlus] = useState(true)
  return (
    <Zeile w={w} l={l}>
      <p>{datumLang(datumVon(w, l)!)}</p>
      <form className="felder" onSubmit={(e) => { e.preventDefault(); tu({ art: 'veroeffentlichen', id: l.id, kapazitaet: plaetze, plusEins: plus }) }}>
        <label>{t('club.plaetze')}<input type="number" min={10} max={400} value={plaetze} onChange={(e) => setPlaetze(Number(e.target.value))} /></label>
        <label className="haken"><input type="checkbox" checked={plus} onChange={(e) => setPlus(e.target.checked)} />{t('club.plus')}</label>
        <button type="submit" className="knopf">{t('club.veroeffentlichen')}</button>
      </form>
    </Zeile>
  )
}

export function Club() {
  const { w, tu } = useWelt()
  const neu = w.lineups.filter((l) => l.status === 'eingereicht'), bereit = w.lineups.filter((l) => l.status === 'erreicht')
  const geplant = w.naechte.filter((n) => n.status === 'veroeffentlicht'), gespielt = w.naechte.filter((n) => n.status === 'abgeschlossen')
  return (
    <div className="block seite club">
      <h1>{t('club.titel')}</h1>
      <section>
        <h2>{t('club.freigaben')}</h2>
        {neu.map((l) => (
          <Zeile key={l.id} w={w} l={l}>
            <p>{l.satz}</p>
            <div className="reihe"><button type="button" className="knopf" onClick={() => tu({ art: 'freigeben', id: l.id })}>{t('club.freigeben')}</button><button type="button" className="knopf knopf-leise" onClick={() => tu({ art: 'ablehnen', id: l.id })}>{t('club.ablehnen')}</button></div>
          </Zeile>
        ))}
        {!neu.length && <p>{t('club.keine_freigaben')}</p>}
      </section>
      <section>
        <h2>{t('club.planen')}</h2>
        {bereit.map((l) => <Planen key={l.id} w={w} l={l} />)}
        {!bereit.length && <p>{t('club.nichts_zu_planen')}</p>}
      </section>
      <section>
        <h2>{t('club.naechte')}</h2>
        {geplant.map((n) => {
          const l = holeLineup(w, n.lineupId)!
          const los = w.jetzt >= abend(n.datum, n.einlass, n.ende).von
          return (
            <Zeile key={n.id} w={w} l={l}>
              <p>{datumLang(n.datum)}<br />{t('club.angemeldet', { n: belegt(n), max: n.kapazitaet, w: n.anmeldungen.filter((a) => a.status === 'warteliste').length })}</p>
              <div className="reihe">
                <Link to={`/einlass?nacht=${l.id}`} className="knopf knopf-leise">{t('club.einlass')}</Link>
                <button type="button" className="knopf" disabled={!los} onClick={() => tu({ art: 'abschliessen', id: l.id })}>{t('club.abschliessen')}</button>
              </div>
              <p className="klein">{los ? t('club.abschliessen_info') : t('club.vor_abend')}</p>
            </Zeile>
          )
        })}
      </section>
      <section>
        <h2>{t('club.abende')}</h2>
        <div className="abende">
          {w.termine.filter((x) => !x.lineupId && x.endetAm > w.jetzt).map((x) => {
            const b = w.lineups.filter((l) => l.status === 'offen' && l.terminId === x.id).sort((p, q) => q.stimmen.length - p.stimmen.length)
            return (
              <article key={x.id}>
                <h3>{datumLang(x.datum)}</h3>
                <p>{t('club.bis', { datum: datumKurz(tagVon(x.endetAm)) })}</p>
                {b.length ? <ol>{b.map((l) => <li key={l.id}><Link to={`/nacht/${l.id}`}>{l.titel}</Link><meter min={0} max={x.ziel} value={l.stimmen.length} aria-label={l.titel} /><span>{l.stimmen.length}</span></li>)}</ol> : <p>{t('club.keine_bewerber')}</p>}
              </article>
            )
          })}
        </div>
      </section>
      <section>
        <h2>{t('club.gespielt')}</h2>
        {gespielt.map((n) => {
          const zahl = (s: string) => n.anmeldungen.filter((a) => a.status === s).reduce((q, a) => q + (a.begleitung ? 2 : 1), 0)
          return <Zeile key={n.id} w={w} l={holeLineup(w, n.lineupId)!}><p>{datumLang(n.datum)}<br />{t('club.abgeschlossen', { n: zahl('eingecheckt'), f: n.anmeldungen.filter((a) => a.status === 'angemeldet').length })}</p></Zeile>
        })}
      </section>
    </div>
  )
}
