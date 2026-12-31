import { useEffect, useRef, useState } from 'react'
import { adresse, VORSCHAU } from '../config/betreiber'
import { t } from '../locales'
import type { Lineup } from '../shared/lineup'
import { alsPng } from '../plakat/bild'
import { MASS, TeilBild, type Format } from '../plakat/TeilBild'

export function Teilen({ l, datum, findetStatt, zu }: { l: Lineup; datum: string | null; findetStatt: boolean; zu: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const bild = useRef<HTMLDivElement>(null)
  const [format, setFormat] = useState<Format>('hoch')
  const [stand, setStand] = useState<'' | 'baut' | 'kaputt' | 'kopiert' | 'vorschau'>('')
  const pfad = `/nacht/${l.id}`
  useEffect(() => { dialog.current?.showModal() }, [])

  const mitBild = async (senden: boolean) => {
    if (VORSCHAU) { setStand('vorschau'); return }
    setStand('baut')
    try {
      const png = await alsPng(bild.current!.querySelector('svg')!, MASS[format].b, MASS[format].h)
      const datei = new File([png], `${l.id}-${format}.png`, { type: 'image/png' })
      setStand('')
      if (senden) {
        await navigator.share({ files: [datei], title: l.titel, text: `${l.titel}. ${t('plakat.musik_von')} ${l.artists.map((a) => a.name).join(', ')}. ${t('plakat.hinweis')}. ${adresse()}${pfad}` }).catch(() => {})
        return
      }
      const url = URL.createObjectURL(datei)
      const a = Object.assign(document.createElement('a'), { href: url, download: datei.name })
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch { setStand('kaputt') }
  }
  const kannSenden = typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })

  return (
    <dialog ref={dialog} className="teilen" aria-labelledby="teilen-titel" onClose={zu} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }}>
      <div className="teilen-innen">
        <h2 id="teilen-titel">{t('teilen.titel')}</h2>
        <div className="wahl" role="group" aria-label={t('teilen.titel')}>
          {(['hoch', 'quer'] as const).map((x) => <button key={x} type="button" aria-pressed={format === x} onClick={() => setFormat(x)}>{t(`teilen.${x}`)}</button>)}
        </div>
        <div className={`teilen-bild teilen-${format}`} ref={bild}><TeilBild inhalt={l} datum={datum} findetStatt={findetStatt} pfad={pfad} format={format} /></div>
        <div className="reihe">
          {kannSenden && <button type="button" className="knopf" disabled={stand === 'baut'} onClick={() => mitBild(true)}>{t('teilen.senden')}</button>}
          <button type="button" className={`knopf${kannSenden ? ' knopf-leise' : ''}`} disabled={stand === 'baut'} onClick={() => mitBild(false)}>{t('teilen.laden')}</button>
          <button type="button" className="knopf knopf-leise" onClick={() => navigator.clipboard?.writeText(`${adresse()}${pfad}`).then(() => setStand('kopiert'), () => {})}>{t('teilen.link')}</button>
          <button type="button" className="knopf knopf-leise" onClick={() => dialog.current?.close()}>{t('teilen.zu')}</button>
        </div>
        <p role="status" className="klein">{stand && t(`teilen.${stand}`)}</p>
      </div>
    </dialog>
  )
}
