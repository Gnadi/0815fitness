import type { ReactNode } from 'react'

/**
 * Die weiße Karte gibt es nur, wenn ein Mensch zugesagt hat. Vorher ist an ihrer Stelle ein leerer Rahmen.
 * So lässt sich „gesendet“ nie mit „fix“ verwechseln, egal wie das Licht gerade steht.
 */
export function Zusage({ fix, children }: { fix: boolean; children: ReactNode }) {
  return <div className={fix ? 'zusage' : 'zusage offen'}>{children}</div>
}

export const Kennzeichen = ({ text, riesig = false }: { text: string; riesig?: boolean }) => (
  <span className={`kennzeichen${riesig ? ' riesig' : ''}`}><span className="nur-vorlesen">Kennzeichen </span>{text}</span>
)
