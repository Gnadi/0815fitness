import { BETREIBER, SEITEN } from '../config/betreiber'
import { t } from '../locales'
import { Marke } from '../marke/Marke'
import { seitenfarben } from './Landing'

/** Hierher führt der Link aus der Bestätigungsmail. Ohne JavaScript zeigt die Seite auch, ob das Eintragen geklappt hat. */
export function Warteliste() {
  return (
    <main className="landing l-text l-bunt" style={seitenfarben}>
      <a className="l-logo" href={SEITEN.start}><Marke zeile /></a>
      <section className="l-stand"><h1>{t('liste.fix')}</h1><p>{t('liste.fix_text')}</p></section>
      <section className="l-stand" id="post"><h1>{t('liste.post')}</h1><p>{t('liste.post_text')}</p></section>
      <section className="l-stand" id="fehler"><h1>{t('liste.fehler')}</h1><p>{t('liste.fehler_text')}</p></section>
      <a className="knopf" href={SEITEN.start}>{t('liste.zurueck')}</a>
    </main>
  )
}

export function Recht() {
  const { name, anschrift, mail } = BETREIBER.verantwortlich
  return (
    <main className="landing l-text" style={seitenfarben}>
      <a className="l-logo" href={SEITEN.start}><Marke zeile /></a>
      <h1>{t('recht.titel')}</h1>
      <h2>{t('recht.wer')}</h2>
      {name && anschrift && mail ? <p>{t('recht.wer_text', { name, anschrift })}<br /><a href={`mailto:${mail}`}>{mail}</a></p> : <p>{t('recht.fehlt')}</p>}
      <p>{t('recht.wer_zweck', { ort: BETREIBER.ort })}</p>
      <h2>{t('recht.besuch')}</h2><p>{t('recht.besuch_text')}</p>
      <h2>{t('recht.cookies')}</h2><p>{t('recht.cookies_text')}</p>
      <h2>{t('recht.liste')}</h2><p>{t('recht.liste_text')}</p><p>{t('recht.brevo')}</p>
      <h2>{t('recht.rechte')}</h2><p>{t('recht.rechte_text')}</p>
    </main>
  )
}
