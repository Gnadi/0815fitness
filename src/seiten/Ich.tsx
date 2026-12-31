import { useEffect } from 'react'
import { Link } from 'react-router'
import { Karte } from '../bausteine/Karte'
import { datumVon } from '../bausteine/Stand'
import { Ticket } from '../bausteine/Ticket'
import { datumLang, jetztText } from '../bausteine/zeitText'
import { BETREIBER } from '../config/betreiber'
import { useWelt } from '../demo/laden'
import { holeLineup, ICH, meine } from '../demo/welt'
import { t } from '../locales'
import { GRENZEN } from '../shared/lineup'
import { anmeldungVon } from '../shared/nacht'

export function Ich() {
  const { w, tu } = useWelt()
  // Beim Verlassen gelten die Nachrichten als gelesen, damit die neuen beim Lesen noch markiert sind.
  useEffect(() => () => tu({ art: 'gelesen' }), [tu])
  const tickets = w.naechte.flatMap((n) => {
    const a = anmeldungVon(n, ICH), l = holeLineup(w, n.lineupId)
    return a && l && a.status !== 'warteliste' ? [{ n, a, l }] : []
  })
  const dabei = w.lineups.filter((l) => l.stimmen.includes(ICH) && l.von !== ICH)
  const eigene = meine(w)
  return (
    <div className="block seite">
      <h1>{t('ich.titel')}</h1>
      <div className="ich">
        <section className="pass">
          <p className="pass-marke">{BETREIBER.name}</p>
          <p className="pass-name">{w.name.trim() || t('ich.gast')}</p>
          <p>{t('ich.pass')}<br />{t('ich.mitglied', { n: '0417' })}</p>
        </section>
        <section className="felder">
          <label>{t('ich.name')}<input value={w.name} maxLength={GRENZEN.name} autoComplete="given-name" onChange={(e) => tu({ art: 'name', name: e.target.value })} /></label>
          <p className="klein">{t('ich.pass_info')}</p>
        </section>
      </div>
      <section>
        <h2>{t('ich.post')}</h2>
        {w.post.length ? <ul className="post">{w.post.map((p) => {
          const l = holeLineup(w, p.lineupId)!
          const d = datumVon(w, l)
          return <li key={p.id} className={p.gelesen ? '' : 'neu'}><time>{jetztText(p.am)}</time><h3><Link to={`/nacht/${l.id}`}>{t(`post.${p.art}`)}</Link></h3><p>{t(`post.${p.art}_text`, { titel: l.titel, datum: d ? datumLang(d) : '' })} {t('post.hinweis')}</p></li>
        })}</ul> : <p>{t('ich.keine_post')}</p>}
      </section>
      <section>
        <h2>{t('ich.tickets')}</h2>
        {tickets.length ? <div className="tickets">{tickets.map((x) => <Ticket key={x.n.id} {...x} />)}</div> : <p>{t('ich.keine_tickets')}</p>}
      </section>
      <section>
        <h2>{t('ich.plakate')}</h2>
        {eigene.length ? <div className="wand">{eigene.map((l) => <Karte key={l.id} l={l} ohneKnopf />)}</div> : <p>{t('ich.keine_plakate')} <Link to="/erstellen">{t('kopf.bauen')}</Link></p>}
      </section>
      <section>
        <h2>{t('ich.dabei')}</h2>
        {dabei.length ? <div className="wand">{dabei.map((l) => <Karte key={l.id} l={l} />)}</div> : <p>{t('ich.keine_stimmen')} <Link to="/plakatwand">{t('ich.wand')}</Link></p>}
      </section>
    </div>
  )
}
