import { qrPfad } from '../bausteine/qr'
import { adresse } from '../config/betreiber'
import { t } from '../locales'
import { breitenVon, STAPEL, stapel } from '../marke/marke'
import type { Inhalt } from '../shared/lineup'
import { aufFarbe, palette } from './farben'
import { H, Plakat, W } from './Plakat'

export type Format = 'hoch' | 'quer'
export const MASS = { hoch: { b: 1080, h: 1920 }, quer: { b: 1200, h: 630 } }

const text = (g: number, w = 700, weite = 100) => ({ fontFamily: '"Special Gothic"', fontWeight: w, fontStretch: `${weite}%`, fontSize: g })

/** Das ganze Plakat samt Hinweis und daneben ein QR-Code zur Nacht. Im Hochformat bleibt oben und unten Platz für die Knöpfe der Story-Apps. */
export function TeilBild({ inhalt, datum, findetStatt, pfad, format }: { inhalt: Inhalt; datum?: string | null; findetStatt?: boolean; pfad: string; format: Format }) {
  const { b, h } = MASS[format]
  const f = palette(inhalt.stil, inhalt.farbe)
  const hoch = format === 'hoch'
  const ph = hoch ? 1254 : 582
  const pb = (ph * W) / H
  const px = hoch ? (b - pb) / 2 : 24
  const py = hoch ? 190 : 24
  const qr = qrPfad(`${adresse()}${pfad}`)
  const k = hoch ? 214 : 236
  const qx = hoch ? px : px + pb + 56
  const qy = hoch ? py + ph + 36 : 338
  const farbe = aufFarbe(f.laut)
  const mb = hoch ? 150 : 196
  const mh = (mb * STAPEL.h) / STAPEL.b
  const tx = hoch ? qx + k + 36 : qx
  return (
    <svg className="teilbild" viewBox={`0 0 ${b} ${h}`} role="img" aria-label={t('teilen.alt')} xmlns="http://www.w3.org/2000/svg">
      <rect width={b} height={h} fill={f.laut} />
      <Plakat inhalt={inhalt} datum={datum} findetStatt={findetStatt} lage={{ x: px, y: py, width: pb, height: ph }} />
      <rect x={qx} y={qy} width={k} height={k} fill="#fff" />
      <path d={qr.d} fill="#16081f" transform={`translate(${qx + k * 0.08} ${qy + k * 0.08}) scale(${(k * 0.84) / qr.groesse})`} shapeRendering="crispEdges" />
      <text x={tx} y={hoch ? qy + 74 : 118} fill={farbe} style={text(hoch ? 72 : 82, 700, hoch ? 100 : 112)}>{t('teilen.dabei')}</text>
      <text x={tx} y={hoch ? qy + 128 : 172} fill={farbe} style={text(34, 500)}>{t(findetStatt ? 'teilen.scannen_ticket' : 'teilen.scannen')}</text>
      <text x={tx} y={hoch ? qy + 206 : 224} fill={farbe} style={text(26, 500)}>{t('demo.name')}</text>
      <svg x={b - 24 - mb - (hoch ? px - 24 : 24)} y={qy + k - mh} width={mb} height={mh} viewBox={`0 0 ${STAPEL.b} ${STAPEL.h}`}><path fill={farbe} fillRule="evenodd" d={stapel(breitenVon(inhalt.artists.map((a) => a.name)))} /></svg>
    </svg>
  )
}
