import { t } from '../locales'
import { STUNDE, TAG, ZEITZONE } from '../shared/zeit'

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('de-AT', { timeZone: ZEITZONE, ...o })
const mittag = (tag: string) => Date.parse(`${tag}T12:00:00Z`)
const tagMonat = f({ day: 'numeric', month: 'long' }), wo = f({ weekday: 'short' }), woLang = f({ weekday: 'long' }), uhrF = f({ hour: '2-digit', minute: '2-digit' })

/** Sa 13. März */
export const datumKurz = (tag: string) => `${wo.format(mittag(tag)).replace('.', '')} ${tagMonat.format(mittag(tag))}`
/** Samstag, 13. März */
export const datumLang = (tag: string) => `${woLang.format(mittag(tag))}, ${tagMonat.format(mittag(tag))}`
export const uhr = (ms: number) => uhrF.format(ms)
/** Mi 6. Jänner, 18:00 */
export const jetztText = (ms: number) => `${wo.format(ms).replace('.', '')} ${tagMonat.format(ms)}, ${uhr(ms)}`

/** noch 9 Tage, noch 5 Stunden */
export function nochText(ms: number): string {
  if (ms <= 0) return t('zeit.vorbei')
  if (ms >= TAG) return t('zeit.tage', { count: Math.floor(ms / TAG) })
  return t('zeit.stunden', { count: Math.max(1, Math.ceil(ms / STUNDE)) })
}
