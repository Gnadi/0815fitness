import { Link } from 'react-router'
import { BETREIBER } from '../config/betreiber'
import { t } from '../locales'

export function SoGehts() {
  return (
    <div className="block seite schmal">
      <h1>{t('sogehts.titel')}</h1>
      <p className="vorspann">{t('sogehts.text', { ort: BETREIBER.ort })}</p>
      <ol className="ablauf">{([1, 2, 3] as const).map((k) => <li key={k}><h2>{t(`nacht.a${k}`)}</h2><p>{t(`nacht.a${k}t`)}</p></li>)}</ol>
      <h2>{t('sogehts.fragen')}</h2>
      {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((k) => <details key={k}><summary>{t(`sogehts.f${k}`)}</summary><p>{t(`sogehts.a${k}`)}</p></details>)}
      <Link to="/erstellen" className="knopf">{t('kopf.bauen')}</Link>
    </div>
  )
}
