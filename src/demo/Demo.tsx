import { useEffect, useState } from 'react'
import { Dachschild } from '../bausteine/Dachschild'
import { FahrerAnsicht } from './FahrerAnsicht'
import { FahrgastAnsicht } from './FahrgastAnsicht'
import { tue, useWelt, vonVorn } from './speicher'
import { anfragenFuer, fahrtVon } from './welt'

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

export default function Demo() {
  const w = useWelt()
  const breit = useBreit()
  const [ansicht, setAnsicht] = useState<'gast' | 'fahrer'>('gast')
  const [hinweis, setHinweis] = useState('')
  // „Von vorn“ soll auch halb ausgefüllte Formulare leeren.
  const [durchgang, setDurchgang] = useState(0)

  useEffect(() => { document.title = 'Klick-Demo · taksi' }, [])
  useEffect(() => {
    if (!hinweis) return
    const t = setTimeout(() => setHinweis(''), 3500)
    return () => clearTimeout(t)
  }, [hinweis])

  const wartetFahrer = anfragenFuer(w, w.ich).length > 0
  const wartetGast = fahrtVon(w, w.gastFahrtId)?.status === 'vorschlag'

  return (
    <div className="demo">
      <header className="leiste">
        <a href="/" aria-label="Zur Startseite"><Dachschild an /></a>
        {!breit && (
          <div className="schalter" role="group" aria-label="Ansicht">
            <button type="button" aria-pressed={ansicht === 'gast'} onClick={() => setAnsicht('gast')}>
              Fahrgast{wartetGast && ansicht !== 'gast' && <i className="punkt"><span className="nur-vorlesen">, wartet auf dich</span></i>}
            </button>
            <button type="button" aria-pressed={ansicht === 'fahrer'} onClick={() => setAnsicht('fahrer')}>
              Fahrer{wartetFahrer && ansicht !== 'fahrer' && <i className="punkt"><span className="nur-vorlesen">, neue Anfrage</span></i>}
            </button>
          </div>
        )}
        {breit && <p>Klick-Demo: Links bestellst du als Fahrgast, rechts antwortest du als Fahrer.</p>}
        <label className="tempo">
          <span>Fahrtempo</span>
          <select value={w.zeitraffer} onChange={(e) => { const z = Number(e.target.value); tue((x) => ({ ...x, zeitraffer: z })) }}>
            <option value={1}>echt</option>
            <option value={20}>20×</option>
            <option value={60}>60×</option>
          </select>
        </label>
        <button type="button" className="knopf still" onClick={() => { vonVorn(); setDurchgang((n) => n + 1); setAnsicht('gast') }}>Von vorn</button>
      </header>
      <main className="flaechen" key={durchgang}>
        {(breit || ansicht === 'gast') && <FahrgastAnsicht w={w} breit={breit} melde={setHinweis} />}
        {(breit || ansicht === 'fahrer') && <FahrerAnsicht w={w} breit={breit} melde={setHinweis} />}
      </main>
      <p className={`meldung${hinweis ? ' da' : ''}`} role="status">{hinweis}</p>
    </div>
  )
}
