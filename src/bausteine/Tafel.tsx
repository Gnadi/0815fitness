import type { ReactNode } from 'react'

export interface Zeile { id: string; ziel: string; preis?: string; hinweis?: ReactNode; gesperrt?: boolean }

/** Ziele mit Fixpreis zum Antippen. Antippen bestellt nie, es öffnet nur den Zettel. */
export function Tafel({ zeilen, wahl }: { zeilen: Zeile[]; wahl: (id: string) => void }) {
  return (
    <ul className="tafel">
      {zeilen.map((z) => (
        <li key={z.id}>
          <button type="button" disabled={z.gesperrt} onClick={() => wahl(z.id)}>
            <span className="ziel">{z.ziel}</span>
            {z.preis && <span className="betrag">{z.preis}</span>}
            {z.hinweis && <span className="dazu">{z.hinweis}</span>}
            <span className="weiter" aria-hidden="true">Wählen</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
