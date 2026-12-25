import { useState, type CSSProperties, type ReactNode } from 'react'
import lage from '../autos/lage.json'
import { beschreibe, type Autolicht, type Modell, type Wagen } from '../shared/auto'
import { KennzeichenInhalt } from './Kennzeichen'

const BILDER = import.meta.glob<string>('../autos/*.avif', { eager: true, query: '?url', import: 'default' })
const [BREITE, HOEHE] = [1120, 627]

/** Legt die 520 × 120 große Tafel auf die leere Tafel im Bild. So weit weg ist die Verzerrung eine einfache Schrägstellung. */
function aufTafel([ro, lo, lu]: number[][]) {
  const [x, y] = [lo[0] * BREITE, lo[1] * HOEHE]
  return `matrix(${[(ro[0] * BREITE - x) / 520, (ro[1] * HOEHE - y) / 520, (lu[0] * BREITE - x) / 120, (lu[1] * HOEHE - y) / 120, x, y].map((n) => n.toFixed(4)).join(' ')})`
}

/** Wo das Dachschild im Bild sitzt, als Anteil von Breite und Höhe. Von dort breitet sich das Gelb aus. */
export const schildLage = (modell: Modell) => lage[modell].schild

interface Bild { wagen: Wagen; licht?: Autolicht; /** Lichter, zwischen denen gleich gewechselt wird. Sie sind dann schon geladen. */ stufen?: readonly Autolicht[]; kennzeichen?: string }

/**
 * Das Modell zeigt Klasse und Farbe, damit man den Wagen auf der Straße erkennt. Sicher ist nur das Kennzeichen.
 * Alle Stufen liegen übereinander: So gehen Scheinwerfer und Dachschild an, ohne dass das Auto kurz verschwindet.
 */
export function AutoBild({ wagen, licht = 'aus', stufen = [licht], kennzeichen }: Bild) {
  // Das Kennzeichen kommt erst mit dem Auto, sonst schwebt es bei langsamem Netz allein im Bild.
  const [geladen, setGeladen] = useState<Modell>()
  return (
    <span className="autobild" role="img" aria-label={`Modell: ${beschreibe(wagen)}`}>
      {stufen.map((s) => <img key={s} className={s === licht ? 'zeigt' : undefined} src={BILDER[`../autos/${wagen.modell}-${wagen.farbe}-${s}.avif`]} alt="" width={BREITE} height={HOEHE} decoding="sync" onLoad={() => { if (s === licht) setGeladen(wagen.modell) }} />)}
      {kennzeichen && geladen === wagen.modell && <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} aria-hidden="true"><g transform={aufTafel(lage[wagen.modell].tafel)}><KennzeichenInhalt text={kennzeichen} /></g></svg>}
    </span>
  )
}

/**
 * Die dunkle Straße, auf der das Auto steht. Hier leuchten Scheinwerfer und Dachschild, auf Weiß sähe man das Gelb kaum.
 * Ohne Auto bleibt sie leer: So sieht der Fahrgast, dass noch niemand zugesagt hat.
 */
export function Strasse({ nah = 1, rollt = false, children }: { /** 1 heißt: steht vor dir. */ nah?: number; rollt?: boolean; children?: ReactNode }) {
  return <div className={rollt ? 'strasse rollt' : 'strasse'} style={{ '--nah': nah } as CSSProperties}>{children && <div className="spur">{children}</div>}</div>
}
