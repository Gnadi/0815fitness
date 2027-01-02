import { VORSCHAU } from '../config/betreiber'
import { t } from '../locales'

const FEHLER = { 400: 'liste.ungueltig', 429: 'liste.oft', 503: 'liste.zu' } as const

/** Schickt das Formular ohne Seitenwechsel ab. Ohne JavaScript geht es auch, dann leitet der Server auf /warteliste weiter. */
export async function sende(form: HTMLFormElement) {
  const knopf = form.querySelector('button')!
  const meldung = form.parentElement!.querySelector<HTMLElement>('.l-meldung')!
  const sage = (text: string) => { meldung.hidden = false; meldung.textContent = text }
  if (knopf.disabled || !form.reportValidity()) return
  const koerper = new URLSearchParams([...new FormData(form)].map(([k, v]) => [k, String(v)]))
  knopf.disabled = true
  knopf.textContent = t('liste.laeuft')
  const stand = VORSCHAU ? 200 : await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: koerper }).then((r) => r.status, () => 0)
  knopf.disabled = false
  knopf.textContent = t('liste.knopf')
  if (stand !== 200) { sage(t(FEHLER[stand as keyof typeof FEHLER] ?? 'liste.kaputt')); return }
  form.hidden = true
  sage(VORSCHAU ? t('liste.vorschau') : `${t('liste.post')}. ${t('liste.post_text')}`)
  meldung.focus()
}
