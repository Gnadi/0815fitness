import { Link } from 'react-router'
import { t } from '../locales'

export function Nichts({ titel = t('nichts.titel') }: { titel?: string }) {
  return <div className="block seite"><h1>{titel}</h1><Link to="/" className="knopf">{t('nichts.knopf')}</Link></div>
}
