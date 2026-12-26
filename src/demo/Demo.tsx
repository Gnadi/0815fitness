import { useEffect, useState, type ReactNode } from 'react'
import { AutoBild, Strasse } from '../bausteine/AutoBild'
import { musterWagen, useAuftritt } from '../bausteine/auftritt'
import { Marke } from '../bausteine/Marke'
import { anleitung, SCHRITTE, type Knopf, type Wahl } from './anleitung'
import { FahrerAnsicht } from './FahrerAnsicht'
import { FahrgastAnsicht } from './FahrgastAnsicht'
import { merkeAdresse, mitSzene, rolleAusAdresse, tue, useWelt, vonVorn } from './speicher'
import { useLinien } from './strecken'
import { Taxi } from './Taxi'
import { wecke } from './ton'
import { fahrtVon, handle, setzeDienst, tausche, testbestellung, vorspulen, warteAufFahrgast, type Rolle, type Welt } from './welt'

const BREIT = '(min-width: 900px)'

function useBreit() {
  const [breit, setBreit] = useState(() => window.matchMedia(BREIT).matches)
  useEffect(() => {
    const m = window.matchMedia(BREIT)
    const hoere = () => setBreit(m.matches)
    m.addEventListener('change', hoere)
    return () => m.removeEventListener('change', hoere)
  }, [])
  return breit
}

/** Alles Graue und das Taxi gehören zur Demo, alles im Handy ist die App. */
export default function Demo() {
  const w = useWelt()
  useLinien(w)
  const breit = useBreit()
  const [gewaehlt, setGewaehlt] = useState(() => rolleAusAdresse() !== undefined)
  const [wahl, setWahl] = useState<Wahl>('ziel')
  const [hinweis, setHinweis] = useState('')
  const [sitzt, setSitzt] = useState(mitSzene)
  // „Von vorn“ soll auch halb ausgefüllte Formulare leeren.
  const [durchgang, setDurchgang] = useState(0)

  useEffect(() => { document.title = 'Demo · taksi' }, [])
  useEffect(() => {
    if (!hinweis) return
    const t = setTimeout(() => setHinweis(''), 3500)
    return () => clearTimeout(t)
  }, [hinweis])

  const spiele = (rolle: Rolle) => {
    wecke()
    if (gewaehlt && rolle === w.rolle) return
    tue((x) => tausche(x, rolle))
    setGewaehlt(true)
    merkeAdresse(rolle, sitzt)
  }
  if (!gewaehlt) return <Auswahl spiele={spiele} />

  const tat = ({ tat: was, fahrtId = '' }: Knopf) => {
    wecke()
    if (was === 'tauschen') return spiele(w.rolle === 'gast' ? 'fahrer' : 'gast')
    const geht = tue((x): Welt | null => {
      switch (was) {
        case 'warten': return warteAufFahrgast(x)
        case 'testbestellung': return testbestellung(x)
        case 'vorspulen': return vorspulen(x, fahrtId)
        case 'einsteigen': return handle(x, fahrtId, { typ: 'einsteigen', fahrerId: fahrtVon(x, fahrtId)?.fahrerId ?? '' })
        case 'frei': return setzeDienst(x, x.ich, 'frei')
        case 'neu': return { ...x, gastFahrtId: undefined }
      }
    })
    if (!geht) setHinweis('Das geht gerade nicht mehr.')
  }

  const a = anleitung(w, wahl)
  const imTaxi = sitzt && w.rolle === 'fahrer'
  const handy = (rolle: Rolle, ansicht: ReactNode) => (breit || w.rolle === rolle) && (
    <Handy titel={rolle === 'gast' ? 'Handy vom Fahrgast' : 'Handy vom Fahrer'} selbst={w.rolle === rolle} breit={breit} uebernimm={() => spiele(rolle)}>{ansicht}</Handy>
  )

  return (
    <div className="demo">
      <header className="leiste">
        <a href="/">{breit && <Marke />}<span><span className="kurz-weg">Demo </span>beenden</span></a>
        <div className="spielst"><span aria-hidden="true">Du spielst:</span><div className="schalter" role="group" aria-label="Wen du spielst">
          {([['fahrer', 'Fahrer'], ['gast', 'Fahrgast']] as const).map(([rolle, name]) => <button key={rolle} type="button" aria-pressed={w.rolle === rolle} onClick={() => spiele(rolle)}>{name}</button>)}
        </div></div>
        <button type="button" className="neustart" onClick={() => { vonVorn(); setDurchgang((n) => n + 1) }}>Von vorn</button>
      </header>
      <section className="anleitung" aria-label="Anleitung">
        <div>
          <p className="stand"><b>Demo</b>{a.schritt > SCHRITTE ? 'Fertig' : `Schritt ${a.schritt} von ${SCHRITTE}`}<span aria-hidden="true">{Array.from({ length: SCHRITTE }, (_, i) => <i key={i} data-voll={i < a.schritt ? '' : undefined} />)}</span>
            {w.rolle === 'fahrer' && <button type="button" onClick={() => { setSitzt(!sitzt); merkeAdresse('fahrer', !sitzt) }}>{sitzt ? 'Ohne Szene' : 'Im Taxi zeigen'}</button>}</p>
          <p className="ansage" role="status">{a.text}</p>
        </div>
        {a.knoepfe.length > 0 && <div className="tun">{a.knoepfe.map((k, i) => <button key={k.tat} type="button" className={i ? 'knopf' : 'knopf haupt'} onClick={() => tat(k)}>{k.text}</button>)}</div>}
      </section>
      <main className={imTaxi ? 'flaechen im-taxi' : 'flaechen'} key={imTaxi ? 'taxi' : durchgang}>
        {imTaxi ? <Taxi w={w} melde={setHinweis}><FahrerAnsicht key={durchgang} w={w} melde={setHinweis} stumm={false} /></Taxi>
          : handy('fahrer', <FahrerAnsicht w={w} melde={setHinweis} stumm={w.rolle !== 'fahrer'} />)}
        {handy('gast', <FahrgastAnsicht w={w} melde={setHinweis} beiWahl={setWahl} />)}
      </main>
      <p className={`meldung${hinweis ? ' da' : ''}`} role="status">{hinweis}</p>
    </div>
  )
}

/** Am Computer liegen beide Handys nebeneinander. Bedienen lässt sich nur das eigene, das andere läuft von selbst. */
function Handy({ titel, selbst, breit, uebernimm, children }: { titel: string; selbst: boolean; breit: boolean; uebernimm: () => void; children: ReactNode }) {
  return (
    <div className="handy" data-selbst={selbst ? '' : undefined}>
      {breit && <p className="wessen"><span><b>{titel}</b>{selbst ? 'Das bedienst du.' : 'Läuft in der Demo von selbst.'}</span>{!selbst && <button type="button" onClick={uebernimm}>Selbst bedienen</button>}</p>}
      <div className="geraet" inert={!selbst}>{children}</div>
    </div>
  )
}

function Auswahl({ spiele }: { spiele: (rolle: Rolle) => void }) {
  const wagen = musterWagen(useAuftritt())
  return (
    <main className="auswahl">
      <a href="/"><Marke /><span>Zur Startseite</span></a>
      <h1>Wen willst du in der Demo spielen?</h1>
      <p>Die andere Seite läuft von selbst. Es kommt kein echtes Taxi, und es kostet nichts.</p>
      <div>
        <button type="button" onClick={() => spiele('fahrer')}><span className="foto" aria-hidden="true"><Strasse><AutoBild wagen={wagen} licht="an" /></Strasse></span><b>Fahrer</b><span>Dein Handy läutet, du nimmst die Fahrt an und bringst den Fahrgast ans Ziel.</span></button>
        <button type="button" onClick={() => spiele('gast')}><span className="foto" aria-hidden="true"><Strasse><AutoBild wagen={wagen} licht="front" /></Strasse></span><b>Fahrgast</b><span>Du bestellst ein Taxi und siehst, wann es bei dir ist.</span></button>
      </div>
    </main>
  )
}
