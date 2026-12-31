import { t } from '../locales'
import type { Lineup } from '../shared/lineup'
import type { Anmeldung, Nacht } from '../shared/nacht'
import { Plakat } from '../plakat/Plakat'
import { qrPfad } from './qr'
import { farbenVon } from './Stand'
import { datumLang, uhr } from './zeitText'

export function Qr({ text, titel }: { text: string; titel: string }) {
  const { d, groesse } = qrPfad(text)
  return <svg className="qr" viewBox={`-3 -3 ${groesse + 6} ${groesse + 6}`} role="img" aria-label={titel} shapeRendering="crispEdges"><rect x={-3} y={-3} width={groesse + 6} height={groesse + 6} fill="#fff" /><path d={d} fill="#16081f" /></svg>
}

/** Eintrittskarte in den Farben des Plakats. Beim Einlass wird der Abschnitt mit dem QR-Code abgerissen. */
export function Ticket({ l, n, a }: { l: Lineup; n: Nacht; a: Anmeldung }) {
  const drin = a.status === 'eingecheckt'
  return (
    <article className={`ticket${drin ? ' ticket-drin' : ''}`} style={farbenVon(l)}>
      <div className="ticket-bild"><Plakat inhalt={l} datum={n.datum} /></div>
      <div className="ticket-text">
        <p className="ticket-art">{a.creator ? t('ticket.creator') : t('ticket.ticket')}</p>
        <h3>{l.titel}</h3>
        <p>{datumLang(n.datum)}<br />{t('ticket.einlass', { uhr: n.einlass })}</p>
        <p className="ticket-name">{a.name}{a.begleitung && <span>{t('ticket.plus', { name: a.begleitung })}</span>}</p>
        <p className="ticket-klein">{t('plakat.von', { namen: l.crew.join(', ') })}. {t('plakat.hinweis')}. {t('ticket.persoenlich')}</p>
      </div>
      <div className="ticket-abriss">
        <Qr text={a.schluessel} titel={t('ticket.qr')} />
        {drin && <p>{t('ticket.eingecheckt', { uhr: uhr(a.eingechecktAm!) })}</p>}
      </div>
    </article>
  )
}
