import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { datumLang, uhr } from '../bausteine/zeitText'
import { useWelt } from '../demo/laden'
import { holeLineup, ICH } from '../demo/welt'
import { t } from '../locales'
import type { Anmeldung } from '../shared/nacht'
import { abend } from '../shared/zeit'

const leute = (a: Anmeldung[]) => a.reduce((s, x) => s + (x.begleitung ? 2 : 1), 0)

export function Einlass() {
  const { w, tu } = useWelt()
  const [such, setSuch] = useSearchParams()
  const [name, setName] = useState('')
  const weiter = useRef<HTMLButtonElement>(null)
  const offen = w.naechte.filter((n) => n.status === 'veroeffentlicht').sort((a, b) => a.datum.localeCompare(b.datum))
  const n = offen.find((x) => x.lineupId === such.get('nacht')) ?? offen[0]
  const antwort = n && w.antwort?.nachtId === n.id ? w.antwort.antwort : null
  useEffect(() => { if (antwort) weiter.current?.focus() }, [antwort])
  if (!n) return <div className="tuer"><h1>{t('einlass.titel')}</h1><p>{t('einlass.keine_nacht')}</p></div>

  const l = holeLineup(w, n.lineupId)!
  const { von } = abend(n.datum, n.einlass, n.ende)
  const drin = n.anmeldungen.filter((a) => a.status === 'eingecheckt'), draussen = n.anmeldungen.filter((a) => a.status === 'angemeldet')
  const scan = (schluessel: string, allein = false) => tu({ art: 'einchecken', id: l.id, schluessel, allein })
  const ich = n.anmeldungen.find((a) => a.uid === ICH && a.schluessel)
  const anderer = w.naechte.find((x) => x.id !== n.id)?.anmeldungen.find((a) => a.schluessel)
  const q = name.trim().toLocaleLowerCase('de-AT')
  const treffer = q.length < 2 ? [] : [...draussen, ...drin].filter((a) => `${a.name} ${a.begleitung}`.toLocaleLowerCase('de-AT').includes(q)).slice(0, 8)

  if (w.jetzt < von) {
    return (
      <div className="tuer">
        <h1>{t('einlass.titel')}</h1>
        <p className="gross">{l.titel}, {datumLang(n.datum)}</p>
        <p>{t('einlass.noch_nicht', { datum: `${datumLang(n.datum)}, ${n.einlass} Uhr` })}</p>
        <button type="button" className="knopf knopf-gross" onClick={() => tu({ art: 'abend', id: l.id })}>{t('einlass.springen')}</button>
      </div>
    )
  }

  return (
    <div className="tuer">
      <header className="tuer-kopf">
        <div>
          <h1>{l.titel}</h1>
          {offen.length > 1 ? <label className="auswahl"><span className="unsichtbar">{t('einlass.nacht')}</span><select value={l.id} onChange={(e) => { tu({ art: 'antwort_weg' }); setSuch({ nacht: e.target.value }) }}>{offen.map((x) => <option key={x.id} value={x.lineupId}>{holeLineup(w, x.lineupId)!.titel}, {datumLang(x.datum)}</option>)}</select></label> : <p>{datumLang(n.datum)}</p>}
        </div>
        <dl className="zaehler" aria-live="polite"><div><dd>{leute(drin)}</dd><dt>{t('einlass.drin')}</dt></div><div><dd>{leute(draussen)}</dd><dt>{t('einlass.fehlen')}</dt></div></dl>
      </header>

      {antwort ? (
        <section className={`antwort antwort-${antwort.art}`} role="alert">
          <h2>{t(`einlass.${antwort.art}`)}</h2>
          {'anmeldung' in antwort && (
            <>
              <p className="antwort-name">{antwort.anmeldung.name}</p>
              <p className="antwort-plus">{antwort.anmeldung.begleitung ? t('einlass.plus', { name: antwort.anmeldung.begleitung }) : t('einlass.allein')}</p>
              {antwort.anmeldung.creator && antwort.art === 'willkommen' && <p className="antwort-creator">{t('einlass.creator')}</p>}
            </>
          )}
          <p>{antwort.art === 'willkommen' ? t('einlass.ausweis') : antwort.art === 'schon_drin' ? t('einlass.seit', { uhr: uhr(antwort.anmeldung.eingechecktAm!) }) : antwort.art === 'falscher_abend' ? t('einlass.falsch_text') : t('einlass.unbekannt_text')}</p>
          <button type="button" ref={weiter} className="knopf knopf-gross" onClick={() => tu({ art: 'antwort_weg' })}>{t('einlass.weiter')}</button>
        </section>
      ) : (
        <>
          <section>
            <h2>{t('einlass.warten')}</h2>
            <p>{t('einlass.tippen')}</p>
            <div className="schlange">
              {ich && <button type="button" className="schlange-ich" onClick={() => scan(ich.schluessel)}><strong>{t('einlass.dein')}</strong><span>{ich.name}{ich.begleitung && ` ${t('ticket.plus', { name: ich.begleitung })}`}</span></button>}
              {draussen.filter((a) => a.uid !== ICH).slice(0, 3).map((a) => <button key={a.uid} type="button" onClick={() => scan(a.schluessel)}><strong>{t('ticket.ticket')}</strong><span>{a.name}{a.begleitung && ` ${t('ticket.plus', { name: a.begleitung })}`}</span></button>)}
              {anderer && <button type="button" onClick={() => scan(anderer.schluessel)}><strong>{t('einlass.anderer')}</strong><span>{anderer.name}</span></button>}
              <button type="button" onClick={() => scan('fremder-code')}><strong>{t('einlass.fremd')}</strong></button>
            </div>
          </section>
          <section>
            <h2><label htmlFor="suche">{t('einlass.suche')}</label></h2>
            <p>{t('einlass.suche_info')}</p>
            <input id="suche" type="search" value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            {q.length >= 2 && !treffer.length && <p>{t('einlass.keine')}</p>}
            <ul className="treffer">{treffer.map((a) => <li key={a.uid}><button type="button" onClick={() => { scan(a.schluessel); setName('') }}><strong>{a.name}</strong><span>{a.begleitung && t('ticket.plus', { name: a.begleitung })}</span><em>{t(a.status === 'eingecheckt' ? 'einlass.status_eingecheckt' : 'einlass.status_angemeldet')}</em></button></li>)}</ul>
            <button type="button" className="knopf knopf-leise" onClick={() => window.print()}>{t('einlass.liste')}</button>
          </section>
        </>
      )}
      <section className="druckliste">
        <h2>{t('einlass.liste_titel')}: {l.titel}, {datumLang(n.datum)}</h2>
        <ul>{[...drin, ...draussen].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((a) => <li key={a.uid}>☐ {a.name}{a.begleitung && ` + ${a.begleitung}`}</li>)}</ul>
      </section>
    </div>
  )
}
