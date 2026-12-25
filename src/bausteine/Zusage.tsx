import type { ReactNode } from 'react'

/**
 * Die weiße Karte gibt es nur, wenn ein Mensch zugesagt hat. Vorher ist an ihrer Stelle ein leerer Rahmen.
 * So lässt sich „gesendet“ nie mit „fix“ verwechseln, egal wie das Licht gerade steht.
 */
export function Zusage({ fix, children }: { fix: boolean; children: ReactNode }) {
  return <div className={fix ? 'zusage' : 'zusage offen'}>{children}</div>
}

/** Läuft ab, solange noch niemand zugesagt hat. Weiß, denn Gelb hieße: Jemand kommt. */
export const Wartebalken = ({ anteil }: { anteil: number }) => <div className="wartebalken" aria-hidden="true"><i style={{ transform: `scaleX(${anteil.toFixed(3)})` }} /></div>
