import type { CSSProperties } from 'react'
import { t } from '../locales'
import { belegt, frei } from '../shared/nacht'
import type { Lineup } from '../shared/lineup'
import { aufFarbe, palette } from '../plakat/farben'
import { holeNacht, ICH, type Welt } from '../demo/welt'
import { datumKurz, nochText } from './zeitText'

/** Die Farben eines Plakats als CSS-Variablen für alles, was rundherum steht. */
export function farbenVon(i: { stil: Lineup['stil']; farbe: number }): CSSProperties {
  const f = palette(i.stil, i.farbe)
  return { '--grund': f.grund, '--auf-grund': aufFarbe(f.grund), '--laut': f.laut, '--auf-laut': aufFarbe(f.laut) } as CSSProperties
}

export function standVon(w: Welt, l: Lineup): { text: string; klein: string; anteil: number } {
  const n = holeNacht(w, l.id)
  const termin = w.termine.find((x) => x.id === l.terminId)
  switch (l.status) {
    case 'offen': return { text: t('stand.dabei', { n: l.stimmen.length, ziel: termin!.ziel }), klein: nochText(termin!.endetAm - w.jetzt), anteil: l.stimmen.length / termin!.ziel }
    case 'erreicht': return { text: t('stand.fix'), klein: termin ? datumKurz(termin.datum) : '', anteil: 1 }
    case 'geplant': return { text: datumKurz(n!.datum), klein: frei(n!) ? t('nacht.frei', { count: frei(n!) }) : t('stand.voll'), anteil: belegt(n!) / n!.kapazitaet }
    case 'gespielt': return { text: t('stand.gespielt', { datum: n ? datumKurz(n.datum) : '' }), klein: '', anteil: 1 }
    default: return { text: t(`stand.${l.status}`), klein: '', anteil: 0 }
  }
}

export const datumVon = (w: Welt, l: Lineup) => holeNacht(w, l.id)?.datum ?? w.termine.find((x) => x.lineupId === l.id)?.datum ?? null
export const istFix = (l: Lineup) => l.status === 'erreicht' || l.status === 'geplant' || l.status === 'gespielt'

/** Der Stoffstreifen unter dem Plakat. Er füllt sich mit den Stimmen und wird zum Festivalband, sobald man dabei ist. */
export function Stand({ w, l }: { w: Welt; l: Lineup }) {
  const s = standVon(w, l)
  const dabei = l.stimmen.includes(ICH)
  return (
    <div className={`stand${dabei ? ' stand-dabei' : ''}`} style={{ '--anteil': Math.min(1, s.anteil) } as CSSProperties}>
      <span className="stand-text">{s.text}</span>
      {s.klein && <span className="stand-klein">{s.klein}</span>}
      {dabei && <span className="stand-perle" role="img" aria-label={t('nacht.bist_dabei')}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 5 9.5 10 3" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg></span>}
    </div>
  )
}
