// Was man vom Fahrersitz aus sieht. Reine Funktion, damit die Tests prüfen können, dass das Handy immer dann groß ist,
// wenn etwas zu drücken ist, und nie, solange das Auto rollt.
import { aktiveFahrt, anfragenFuer, fahrerVon, fahrtVon, restweg, rollt, type Welt } from './welt'

/** ruhe: Abend. gelb: Das Handy läutet. tuer: Innenlicht, jemand steigt ein. gast: Im Rückspiegel sitzt der Fahrgast. */
export type Innen = 'ruhe' | 'gelb' | 'tuer' | 'gast'
/** Wo das Auto steht. Immer am Rand, denn gedrückt wird nur, wenn man geparkt hat. */
export type Halt = 'standplatz' | 'abholung' | 'ziel'
/** Was der Fahrgast tut: am Gehsteig warten, einsteigen, hinten sitzen oder am Ziel davongehen. */
export type Gast = 'keiner' | 'wartet' | 'steigt' | 'sitzt' | 'geht'
export interface Szene {
  innen: Innen
  halt: Halt
  /** Anteil der Strecke, der geschafft ist. Nur, solange das Auto rollt. */
  faehrt?: number
  /** Am Handy ist etwas zu tun oder abzuwarten: Es kommt groß nach vorn. */
  handy: boolean
  gast: Gast
}

/** Welches Standbild dazu passt, wenn das Gerät keine 3D-Szene zeigt. */
export const standbild = (s: Szene) => (s.faehrt !== undefined ? 'fahrt' : s.innen === 'gelb' ? 'laeutet' : s.innen === 'tuer' ? 'einstieg' : s.halt)

export function szene(w: Welt): Szene {
  const ich = fahrerVon(w, w.ich)!
  const f = aktiveFahrt(w, ich.id)
  const laeutet = !f && !rollt(ich) && anfragenFuer(w, ich.id).length > 0
  const g = fahrtVon(w, w.gastFahrtId)
  const verabredet = (g?.status === 'geplant' || g?.status === 'vorschlag') && (g.fahrerId ?? g.vorschlag?.fahrerId) === ich.id
  const war = w.fahrten.some((x) => x.fahrerId === ich.id && x.status === 'fertig')
  return {
    innen: laeutet ? 'gelb' : f?.status === 'da' ? 'tuer' : f?.status === 'fahrt' ? 'gast' : 'ruhe',
    halt: f?.status === 'unterwegs' || f?.status === 'da' ? 'abholung' : f?.status === 'fahrt' || war ? 'ziel' : 'standplatz',
    faehrt: ich.weg && 1 - restweg(ich) / ich.weg.dauer,
    handy: !rollt(ich) && (Boolean(f) || laeutet || verabredet),
    gast: f?.status === 'unterwegs' ? 'wartet' : f?.status === 'da' ? 'steigt' : f?.status === 'fahrt' ? 'sitzt' : war && !f ? 'geht' : 'keiner',
  }
}

export interface Punkt { x: number; y: number }

/** CSS-Matrix, die ein Rechteck so verzerrt, dass seine Ecken (links oben im Uhrzeigersinn) auf den vier Punkten liegen. */
export function aufEcken(breite: number, hoehe: number, [lo, ro, ru, lu]: readonly [Punkt, Punkt, Punkt, Punkt]): string {
  const d = { x: lo.x - ro.x + ru.x - lu.x, y: lo.y - ro.y + ru.y - lu.y }
  const a = { x: ro.x - ru.x, y: ro.y - ru.y }
  const b = { x: lu.x - ru.x, y: lu.y - ru.y }
  const teiler = a.x * b.y - b.x * a.y
  const g = (d.x * b.y - b.x * d.y) / teiler
  const h = (a.x * d.y - d.x * a.y) / teiler
  const spalten = [
    (ro.x - lo.x + g * ro.x) / breite, (ro.y - lo.y + g * ro.y) / breite, 0, g / breite,
    (lu.x - lo.x + h * lu.x) / hoehe, (lu.y - lo.y + h * lu.y) / hoehe, 0, h / hoehe,
    0, 0, 1, 0, lo.x, lo.y, 0, 1,
  ]
  return `matrix3d(${spalten.map((n) => +n.toFixed(7)).join(',')})`
}
