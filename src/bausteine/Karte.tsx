import { Link } from 'react-router'
import { t } from '../locales'
import type { Lineup } from '../shared/lineup'
import { useWelt } from '../demo/laden'
import { ICH } from '../demo/welt'
import { Plakat } from '../plakat/Plakat'
import { datumVon, farbenVon, istFix, Stand } from './Stand'

/** Ein Plakat an der Wand: Antippen öffnet die Nacht, der Knopf darunter stimmt ab. */
export function Karte({ l, ohneKnopf }: { l: Lineup; ohneKnopf?: boolean }) {
  const { w, tu } = useWelt()
  const dabei = l.stimmen.includes(ICH)
  return (
    <article className="karte" style={farbenVon(l)}>
      <Link to={`/nacht/${l.id}`} className="karte-link">
        <Plakat inhalt={l} datum={datumVon(w, l)} findetStatt={istFix(l)} />
        <Stand w={w} l={l} />
      </Link>
      {!ohneKnopf && l.status === 'offen' && (
        <button type="button" className={`knopf knopf-klein${dabei ? ' knopf-leise' : ''}`} aria-pressed={dabei} aria-label={`${t('nacht.dabei')}: ${l.titel}`} onClick={() => tu({ art: dabei ? 'zurueck' : 'stimme', id: l.id })}>
          {dabei ? t('nacht.bist_dabei') : t('nacht.dabei')}
        </button>
      )}
    </article>
  )
}
