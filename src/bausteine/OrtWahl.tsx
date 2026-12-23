import { useState } from 'react'
import { ORTE } from '../demo/karte-daten'

/** Ortsliste mit Suche. In der Demo gibt es nur diese Orte, später sucht hier eine echte Adresssuche. */
export function OrtWahl({ titel, ohne, wahl, zurueck }: { titel: string; ohne?: string; wahl: (id: string) => void; zurueck?: () => void }) {
  const [suche, setSuche] = useState('')
  const klein = suche.trim().toLocaleLowerCase('de')
  const treffer = ORTE.filter((o) => o.id !== ohne && `${o.name} ${o.zusatz}`.toLocaleLowerCase('de').includes(klein))
  return (
    <div className="ortwahl">
      <div className="zeile">
        <h2>{titel}</h2>
        {zurueck && <button type="button" className="knopf klein" onClick={zurueck}>Zurück</button>}
      </div>
      <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Ort suchen" aria-label="Ort suchen" />
      <ul>
        {treffer.map((o) => (
          <li key={o.id}><button type="button" onClick={() => wahl(o.id)}><b>{o.name}</b><span>{o.zusatz}</span></button></li>
        ))}
      </ul>
      {!treffer.length && <p className="hinweis">Diesen Ort kennt die Demo nicht. Zur Auswahl stehen zehn Orte in und um Linz.</p>}
    </div>
  )
}
