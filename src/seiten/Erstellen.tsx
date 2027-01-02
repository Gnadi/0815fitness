import { Reorder, useDragControls, useReducedMotion } from 'motion/react'
import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { farbenVon } from '../bausteine/Stand'
import { LEER, vorschlaege } from '../demo/beispiele'
import { useWelt } from '../demo/laden'
import { meine } from '../demo/welt'
import { t } from '../locales'
import { FARBEN } from '../plakat/farben'
import { Plakat } from '../plakat/Plakat'
import { GENRES, GRENZEN, pruefeInhalt, type Artist, type Inhalt } from '../shared/lineup'
import { STIL_IDS } from '../shared/stile'
import { mitArtist, schonDa, verschiebe } from './erstellen/regeln'

function Zeile({ a, k, anzahl, headliner, tu }: { a: Artist; k: number; anzahl: number; headliner: number; tu: (was: 'hoch' | 'runter' | 'weg' | 'headliner') => void }) {
  const griff = useDragControls()
  const ruhig = useReducedMotion()
  const n = { name: a.name }
  return (
    <Reorder.Item value={a.name} as="li" className={`artist${a.headliner ? ' artist-headliner' : ''}`} dragListener={false} dragControls={griff} transition={ruhig ? { duration: 0 } : undefined}>
      <span className="griff" aria-hidden="true" title={t('bauen.ziehen', n)} onPointerDown={(e) => griff.start(e)}><svg viewBox="0 0 16 16"><path d="M2 5h12M2 11h12" stroke="currentColor" strokeWidth="2" /></svg></span>
      <span className="artist-name">{a.name}</span>
      <button type="button" className="klein-knopf stern" aria-pressed={a.headliner} aria-label={t('bauen.headliner_an', n)} disabled={!a.headliner && headliner >= GRENZEN.headlinerMax} title={!a.headliner && headliner >= GRENZEN.headlinerMax ? t('bauen.headliner_voll') : undefined} onClick={() => tu('headliner')}>{t('bauen.headliner')}</button>
      <button type="button" className="klein-knopf" aria-label={t('bauen.hoch', n)} disabled={!k} onClick={() => tu('hoch')}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>
      <button type="button" className="klein-knopf" aria-label={t('bauen.runter', n)} disabled={k === anzahl - 1} onClick={() => tu('runter')}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>
      <button type="button" className="klein-knopf" aria-label={t('bauen.weg', n)} onClick={() => tu('weg')}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" /></svg></button>
    </Reorder.Item>
  )
}

export function Erstellen() {
  const { w, tu } = useWelt()
  const weiter = useNavigate()
  const i = w.entwurf
  const feld = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [ansage, setAnsage] = useState('')
  const aendere = (x: Partial<Inhalt>) => tu({ art: 'entwurf', inhalt: { ...i, ...x } })
  const headliner = i.artists.filter((a) => a.headliner).length
  const offen = pruefeInhalt(i)
  const zuViele = meine(w).filter((l) => l.status === 'offen' || l.status === 'eingereicht').length >= GRENZEN.offene

  const dazu = (name: string) => {
    if (!name.trim()) return
    if (schonDa(i, name)) { setAnsage(t('bauen.schon_da', { name: name.trim() })); return }
    aendere(mitArtist(i, name))
    setAnsage('')
    setText('')
  }
  const senden = (e: FormEvent) => { e.preventDefault(); dazu(text); feld.current?.focus() }
  const zeile = (k: number, was: 'hoch' | 'runter' | 'weg' | 'headliner') => {
    const a = i.artists[k]
    if (was === 'weg') aendere({ artists: i.artists.filter((_, j) => j !== k) })
    else if (was === 'headliner') aendere({ artists: i.artists.map((x, j) => (j === k ? { ...x, headliner: !x.headliner } : x)) })
    else {
      const nach = was === 'hoch' ? k - 1 : k + 1
      aendere({ artists: verschiebe(i.artists, k, nach) })
      setAnsage(t('bauen.verschoben', { name: a.name, n: nach + 1 }))
    }
  }
  const einreichen = () => {
    if (offen.length || zuViele) return
    const n = meine(w).length + 1
    tu({ art: 'einreichen' })
    weiter(`/nacht/mein-${n}`)
  }

  return (
    <div className="bauen" style={farbenVon(i)}>
      <h1 className="unsichtbar">{t('bauen.seite')}</h1>
      <div className="bauen-buehne"><Plakat inhalt={i} /></div>
      <div className="bauen-form">
        <section>
          <div className="block-kopf"><h2><label htmlFor="artist">{t('bauen.artists')}</label></h2><span>{t('bauen.stand', { n: i.artists.length, max: GRENZEN.artistsMax })}</span></div>
          {i.artists.length < GRENZEN.artistsMax ? (
            <>
              <form className="eingabe" onSubmit={senden}>
                <input id="artist" ref={feld} value={text} maxLength={GRENZEN.artist} autoComplete="off" autoCapitalize="words" enterKeyHint="done" placeholder={t('bauen.feld')} onChange={(e) => { setText(e.target.value); setAnsage('') }} />
                <button type="submit" className="knopf" disabled={!text.trim()}>{t('bauen.dazu')}</button>
              </form>
              <div className="chips" role="group" aria-label={t('bauen.vorschlaege')}>{vorschlaege(i, text).map((n) => <button key={n} type="button" className="chip" onClick={() => dazu(n)}>{n}</button>)}</div>
            </>
          ) : <p>{t('bauen.voll')}</p>}
          <p className="meldung" role="status">{ansage}</p>
          <Reorder.Group as="ol" axis="y" className="artists" aria-label={t('bauen.reihenfolge')} values={i.artists.map((a) => a.name)} onReorder={(namen) => aendere({ artists: namen.map((n) => i.artists.find((a) => a.name === n)!) })}>
            {i.artists.map((a, k) => <Zeile key={a.name} a={a} k={k} anzahl={i.artists.length} headliner={headliner} tu={(was) => zeile(k, was)} />)}
          </Reorder.Group>
          {i.artists.length >= GRENZEN.artistsMin && <p className="klein">{t('bauen.hinweis_zeit', { n: i.artists.length, min: Math.round(360 / i.artists.length / 5) * 5 })}</p>}
        </section>

        <section>
          <h2 id="stil">{t('bauen.stil')}</h2>
          <div className="stile" role="group" aria-labelledby="stil">
            {STIL_IDS.map((s) => (
              <button key={s} type="button" className="stil" aria-pressed={i.stil === s} onClick={() => aendere({ stil: s })}>
                <Plakat inhalt={{ ...i, stil: s }} /><span>{t(`stil.${s}`)}</span>
              </button>
            ))}
          </div>
          <div className="farben" role="group" aria-labelledby="stil">
            {FARBEN[i.stil].map((f, k) => <button key={k} type="button" aria-pressed={i.farbe === k} aria-label={t('stil.farbe', { n: k + 1 })} style={{ background: `linear-gradient(135deg, ${f.grund} 50%, ${f.laut} 50%)` }} onClick={() => aendere({ farbe: k })} />)}
          </div>
        </section>

        <section>
          <h2><label htmlFor="titel">{t('bauen.name')}</label></h2>
          <input id="titel" value={i.titel} maxLength={GRENZEN.titel} autoComplete="off" placeholder={t('bauen.name_bsp')} onChange={(e) => aendere({ titel: e.target.value })} />
          <label htmlFor="satz">{t('bauen.satz')}</label>
          <input id="satz" value={i.satz} maxLength={GRENZEN.satz} autoComplete="off" placeholder={t('bauen.satz_bsp')} onChange={(e) => aendere({ satz: e.target.value })} />
        </section>

        <section>
          <h2 id="genres">{t('bauen.genres')}</h2>
          <div className="chips" role="group" aria-labelledby="genres">
            {GENRES.map((g) => {
              const an = i.genres.includes(g)
              return <button key={g} type="button" className="chip" aria-pressed={an} disabled={!an && i.genres.length >= GRENZEN.genresMax} onClick={() => aendere({ genres: an ? i.genres.filter((x) => x !== g) : [...i.genres, g] })}>{g}</button>
            })}
          </div>
        </section>

        <section>
          <h2 id="crew">{t('bauen.crew')}</h2>
          {i.crew.map((c, k) => (
            <div key={k} className="crew">
              <input aria-label={k ? t('bauen.freund') : t('bauen.du')} placeholder={k ? t('bauen.freund') : t('bauen.du')} value={c} maxLength={GRENZEN.name} autoComplete={k ? 'off' : 'given-name'} onChange={(e) => aendere({ crew: i.crew.map((x, j) => (j === k ? e.target.value : x)) })} />
              {k > 0 && <button type="button" className="klein-knopf" aria-label={c ? t('bauen.freund_weg', { name: c }) : t('bauen.freund_leer')} onClick={() => aendere({ crew: i.crew.filter((_, j) => j !== k) })}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" /></svg></button>}
            </div>
          ))}
          {i.crew.length < GRENZEN.crewMax && <button type="button" className="knopf knopf-leise knopf-klein" onClick={() => aendere({ crew: [...i.crew, ''] })}>{t('bauen.freund_dazu')}</button>}
        </section>

        <section className="bauen-ende">
          <button type="button" className="knopf knopf-gross" disabled={offen.length > 0 || zuViele} aria-describedby="offen" onClick={einreichen}>{t('bauen.einreichen')}</button>
          <p id="offen">{zuViele ? t('fehler.zu_viele_offene') : offen.length ? `${t('bauen.fehlt')} ${offen.map((f) => t(`fehler.${f}`)).join(', ')}` : t('bauen.bereit')}</p>
          <p className="klein">{t('bauen.entwurf')} {(i.artists.length > 0 || i.titel) && <button type="button" className="textknopf" onClick={() => tu({ art: 'entwurf', inhalt: { ...LEER, crew: [i.crew[0]] } })}>{t('bauen.leeren')}</button>}</p>
        </section>
      </div>
    </div>
  )
}
