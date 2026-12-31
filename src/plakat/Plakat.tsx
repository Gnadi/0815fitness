import { useId, useMemo, type ReactNode } from 'react'
import type { Inhalt } from '../shared/lineup'
import { t } from '../locales'
import { BETREIBER } from '../config/betreiber'
import { datumKurz } from '../bausteine/zeitText'
import { aufFarbe, kontrast, palette } from './farben'
import { MOTIVE } from './motive'
import { breiteVon, dehne, formt, setzeLineup, umbruch, type Schrift, type Zeile } from './satz'
import { BLOCK, BREIT, EXTREM, FETT, KLEIN, RUHIG, SERIFE, useSchriften } from './schrift'

// Ein Line-up sieht überall gleich aus: im Editor, auf der Plakatwand, im geteilten Bild und auf dem Ticket. Gezeichnet
// wird immer auf 1000 × 1414 Einheiten. Rechts oben bleibt bei jedem Stil Platz für den Sticker „Findet statt“.

export const W = 1000
export const H = 1414
const R = 56

export interface PlakatProps {
  inhalt: Inhalt
  /** Tag der Nacht, sobald es einen gibt. */
  datum?: string | null
  /** Klebt den Sticker „Findet statt“ aufs Plakat. */
  findetStatt?: boolean
  className?: string
  /** Motive als eingebettete Daten, für das Bild zum Teilen. */
  motiv?: (pfad: string) => string
  /** Lage in einem größeren Bild, siehe TeilBild. */
  lage?: { x: number; y: number; width: number; height: number }
}

interface Teil { i: Inhalt; leer: boolean; datum: string; f: { grund: string; tinte: string; laut: string }; id: string; bild: (n: string) => string }

const stil = (s: Schrift, g: number, weite = s.weite) => ({
  fontFamily: `"${s.familie}"`, fontWeight: s.gewicht, fontStretch: `${weite}%`, fontSize: g, letterSpacing: `${s.lauf ?? 0}em`,
}) as const

function Wort({ s, g, x, y, farbe, anker = 'start', weite, children }: { s: Schrift; g: number; x: number; y: number; farbe: string; anker?: 'start' | 'middle' | 'end'; weite?: number; children: string }) {
  return <text x={x} y={y} fill={farbe} textAnchor={anker} style={stil(s, g, weite)}>{formt(children, s)}</text>
}

/** Verkleinert eine Zeile, bis sie in die Breite passt. */
const passe = (text: string, s: Schrift, max: number, w: number) => Math.min(max, w / Math.max(0.1, breiteVon(text, s)))

function Zeilen({ zeilen, s, klein, x, y, farbe, farbeKlein, anker = 'start' }: { zeilen: Zeile[]; s: Schrift; klein?: Schrift; x: number; y: number; farbe: string; farbeKlein?: string; anker?: 'start' | 'middle' }) {
  return <>{zeilen.map((z, k) => (
    <Wort key={k} s={z.kopf ? s : klein ?? s} g={z.g} x={x} y={y + z.y} weite={z.weite} farbe={z.kopf ? farbe : farbeKlein ?? farbe} anker={anker}>{z.text}</Wort>
  ))}</>
}

const crewText = (i: Inhalt) => t('plakat.von', { namen: i.crew.filter((c) => c.trim()).join(', ') || t('plakat.du') })
const titelVon = (i: Inhalt) => i.titel.trim() || t('plakat.titel_leer')

function Titel({ i, s, x, y, w, h, max, farbe, anker = 'start', zeilen = 3 }: { i: Inhalt; s: Schrift; x: number; y: number; w: number; h: number; max: number; farbe: string; anker?: 'start' | 'middle'; zeilen?: number }) {
  const u = umbruch(formt(titelVon(i), s), s, w, h, max, zeilen)
  return <g opacity={i.titel.trim() ? 1 : 0.45}>{u.zeilen.map((z, k) => <Wort key={k} s={s} g={u.g} x={x} y={y + u.g * (s.kap + k * s.zeile)} weite={dehne(z, s, u.g, w)} farbe={farbe} anker={anker}>{z}</Wort>)}</g>
}

/** Fußzeile mit dem Hinweis, dass niemand live auftritt. Er steht in jedem Stil an derselben Stelle und wird als Letztes gezeichnet. */
function Fuss({ i, datum, farbe, mitte }: { i: Inhalt; datum: string; farbe: string; mitte?: boolean }) {
  const crew = crewText(i)
  const x = mitte ? W / 2 : R
  const a = mitte ? 'middle' : 'start'
  return (
    <g>
      <Wort s={KLEIN} g={passe(crew, KLEIN, 46, W - 2 * R)} x={x} y={1262} farbe={farbe} anker={a}>{crew}</Wort>
      <Wort s={KLEIN} g={34} x={x} y={1311} farbe={farbe} anker={a}>{datum}</Wort>
      <Wort s={KLEIN} g={34} x={x} y={1364} farbe={farbe} anker={a}>{t('plakat.hinweis')}</Wort>
    </g>
  )
}
const Vor = ({ x, y, farbe, anker, g = 34 }: { x: number; y: number; farbe: string; anker?: 'start' | 'middle'; g?: number }) => <Wort s={KLEIN} g={g} x={x} y={y} farbe={farbe} anker={anker}>{t('plakat.musik_von')}</Wort>

/** Ruhige Fläche unter der Fußzeile, damit sie auf einem Bild lesbar bleibt. */
const Grundierung = ({ farbe, id }: { farbe: string; id: string }) => (
  <>
    <linearGradient id={`${id}v`} x2="0" y2="1"><stop stopColor={farbe} stopOpacity="0" /><stop offset=".32" stopColor={farbe} stopOpacity=".94" /><stop offset="1" stopColor={farbe} /></linearGradient>
    <rect y={1160} width={W} height={H - 1160} fill={`url(#${id}v)`} />
  </>
)

/** Eine Menge im Gegenlicht. Die Hände liegen vor den unteren Namen. */
function Haende({ i, f, datum, bild, leer, id }: Teil) {
  const l = setzeLineup(i.artists, W - 2 * R, 700, FETT, { max: 330, trenner: ' · ', verhaeltnis: 0.52 })
  return (
    <>
      <image href={bild('haende-licht')} width={W} height={H} preserveAspectRatio="xMidYMin slice" />
      <Titel i={i} s={SERIFE} x={R} y={R + 6} w={670} h={170} max={116} farbe={f.tinte} zeilen={2} />
      <Vor x={R} y={278} farbe={f.tinte} />
      <g opacity={leer ? 0.4 : 1}><Zeilen zeilen={l.zeilen} s={FETT} x={R} y={306} farbe={f.tinte} /></g>
      <image href={bild('haende-menge')} y={330} width={W} height={H} />
      <Grundierung farbe={f.laut} id={id} />
      <Fuss i={i} datum={datum} farbe={f.tinte} />
    </>
  )
}

/** Höhenlinien laufen vom Namen weg übers ganze Plakat. Jedes Line-up bekommt so sein eigenes Muster. */
function Echo({ i, f, datum, id, leer }: Teil) {
  const kopf = i.artists.filter((a) => a.headliner)
  const rest = i.artists.filter((a) => !a.headliner)
  const gross = kopf.length ? kopf : rest.slice(0, 1)
  const unten = kopf.length ? rest : rest.slice(1)
  const l = setzeLineup(gross.map((a) => ({ ...a, headliner: true })), W - 2 * R - 20, 470, BLOCK, { max: 250, trenner: ' ', verhaeltnis: 1 })
  const u = setzeLineup(unten, W - 2 * R, 330, FETT, { max: 128, trenner: ' · ', verhaeltnis: 1 })
  const oben = kontrast(f.grund, f.tinte) >= 4.5 ? f.grund : f.laut
  const y0 = 300 + (490 - l.hoehe) / 2
  const linien = Array.from({ length: 22 }, (_, k) => 22 - k)
  return (
    <>
      <rect width={W} height={H} fill={f.grund} />
      <clipPath id={`${id}o`}><rect width={W} height={818} /></clipPath>
      <g clipPath={`url(#${id}o)`} strokeLinejoin="round">
        {linien.map((k) => <g key={k} fill="none">
          {[[f.laut, 5], [f.grund, -5]].map(([farbe, d]) => l.zeilen.map((z, j) => (
            <text key={`${farbe}${j}`} x={W / 2} y={y0 + z.y} textAnchor="middle" stroke={farbe as string} strokeWidth={36 * k + k * k * 1.4 + (d as number)} style={stil(BLOCK, z.g)}>{formt(z.text, BLOCK)}</text>
          )))}
        </g>)}
        <g opacity={leer ? 0.45 : 1}><Zeilen zeilen={l.zeilen} s={BLOCK} x={W / 2} y={y0} farbe={f.tinte} anker="middle" /></g>
      </g>
      <rect width={W} height={248} fill={f.tinte} />
      <Titel i={i} s={BREIT} x={R} y={R} w={660} h={140} max={82} farbe={oben} zeilen={2} />
      <Vor x={R} y={222} farbe={oben} />
      <rect y={818} width={W} height={H - 818} fill={f.tinte} />
      <g opacity={leer ? 0.45 : 1}><Zeilen zeilen={u.zeilen} s={FETT} x={R} y={866} farbe={oben} /></g>
      <Fuss i={i} datum={datum} farbe={f.laut} />
    </>
  )
}

/** Flüssiges Chrom auf einer lauten Fläche. */
function Chrom({ i, f, datum, bild, leer }: Teil) {
  const l = setzeLineup(i.artists, W - 2 * R, 450, EXTREM, { max: 210, trenner: ' / ', verhaeltnis: 0.5, klein: FETT })
  return (
    <>
      <rect width={W} height={H} fill={f.grund} />
      <image href={bild('chrom')} x={395} y={158} width={585} height={585} />
      <Titel i={i} s={SERIFE} x={R} y={R} w={660} h={190} max={120} farbe={f.tinte} zeilen={2} />
      <Vor x={R} y={716} farbe={f.tinte} />
      <g opacity={leer ? 0.4 : 1}><Zeilen zeilen={l.zeilen} s={EXTREM} klein={FETT} x={R} y={746} farbe={f.tinte} /></g>
      <Fuss i={i} datum={datum} farbe={f.tinte} />
    </>
  )
}

/** Ein Tor aus Licht. Der Name der Nacht steht mitten drin. */
function Tor({ i, f, datum, bild, leer, id }: Teil) {
  const l = setzeLineup(i.artists, W - 2 * R, 400, BREIT, { max: 200, trenner: ' · ', verhaeltnis: 0.5 })
  return (
    <>
      <image href={bild('tor')} width={W} height={H} preserveAspectRatio="xMidYMid slice" />
      <linearGradient id={`${id}h`} x2="0" y2="1"><stop stopColor={f.grund} stopOpacity=".7" /><stop offset=".72" stopColor={f.grund} stopOpacity=".55" /><stop offset="1" stopColor={f.grund} stopOpacity="0" /></linearGradient>
      <rect width={W} height={850} fill={`url(#${id}h)`} />
      <Vor x={W / 2} y={222} farbe={f.tinte} anker="middle" />
      <g opacity={leer ? 0.45 : 1}><Zeilen zeilen={l.zeilen} s={BREIT} x={W / 2} y={254} farbe={f.tinte} anker="middle" /></g>
      <Titel i={i} s={SERIFE} x={W / 2} y={770} w={262} h={240} max={104} farbe="#1a0f33" anker="middle" zeilen={4} />
      <Grundierung farbe={f.grund} id={id} />
      <Fuss i={i} datum={datum} farbe={f.tinte} mitte />
    </>
  )
}

/** Weiches Licht wie bei einer langen Belichtung, kleingeschriebene Namen. */
function Aura({ i, f, datum, bild, leer }: Teil) {
  const l = setzeLineup(i.artists, W - 2 * R, 880, RUHIG, { max: 270, trenner: ', ', verhaeltnis: 0.62 })
  return (
    <>
      <image href={bild('aura')} width={W} height={H} preserveAspectRatio="xMidYMid slice" />
      <Titel i={i} s={SERIFE} x={R} y={R} w={660} h={150} max={92} farbe={f.tinte} zeilen={2} />
      <Vor x={R} y={262} farbe={f.tinte} />
      <g opacity={leer ? 0.4 : 1}><Zeilen zeilen={l.zeilen} s={RUHIG} x={R - 6} y={296} farbe={f.tinte} /></g>
      <Fuss i={i} datum={datum} farbe={f.tinte} />
    </>
  )
}

const STILE: Record<Inhalt['stil'], (t: Teil) => ReactNode> = { haende: Haende, echo: Echo, chrom: Chrom, tor: Tor, aura: Aura }

/** Runder Sticker. Der Text läuft zweimal im Kreis. */
function Sticker({ f, datum, id }: { f: Teil['f']; datum: string; id: string }) {
  return (
    <g transform="translate(856 150)" className="plakat-sticker">
      <g transform="rotate(-12)">
        <circle r={118} fill="#fff" />
        <circle r={118} fill="none" stroke="#16081f" strokeWidth={4} />
        <path id={`${id}k`} d="M-90 0a90 90 0 1 1 180 0a90 90 0 1 1-180 0" fill="none" />
        <text fill="#16081f" style={{ ...stil(KLEIN, 25), letterSpacing: 0 }} textLength={556}><textPath href={`#${id}k`}>{`${t('plakat.findet_statt')} · `.repeat(3)}</textPath></text>
        <circle r={72} fill={f.laut} />
        {datum.split(' ').slice(-2).map((x, k) => <Wort key={k} s={{ ...FETT, form: 'gross' }} g={passe(x, FETT, 62, 112)} x={0} y={k ? 42 : -4} farbe={aufFarbe(f.laut)} anker="middle">{x}</Wort>)}
      </g>
    </g>
  )
}

const PLATZHALTER = ['Dein Headliner', 'Artist 2', 'Artist 3', 'Artist 4', 'Artist 5']

const gleich = (p: string) => p

export function Plakat({ inhalt, datum, findetStatt, className, motiv = gleich, lage }: PlakatProps) {
  const schriften = useSchriften()
  const id = `p${useId().replace(/[^a-z0-9]/gi, '')}`
  const Stil = STILE[inhalt.stil]
  const leer = !inhalt.artists.length
  const teil: Teil = {
    i: leer ? { ...inhalt, artists: PLATZHALTER.map((name, k) => ({ name, headliner: !k })) } : inhalt,
    leer, id,
    datum: datum ? t('plakat.datum', { datum: datumKurz(datum), ort: BETREIBER.ort }) : t('plakat.datum_folgt', { ort: BETREIBER.ort }),
    f: palette(inhalt.stil, inhalt.farbe),
    bild: (n) => motiv(MOTIVE[`${n}-${inhalt.farbe}`]),
  }
  const alt = t('plakat.alt', { titel: titelVon(inhalt), namen: inhalt.artists.map((a) => a.name).join(', ') || '–', crew: crewText(inhalt), datum: teil.datum })
  // Beim Tippen ändert sich nur ein Teil des Entwurfs. Das Setzen der Namen ist die teuerste Rechnung der Seite.
  const zeichnung = useMemo(() => <Stil {...teil} />, [inhalt, datum, schriften, motiv])
  return (
    <svg {...lage} className={`plakat${className ? ` ${className}` : ''}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={alt} data-bereit={schriften > 0 || undefined}>
      <clipPath id={`${id}c`}><rect width={W} height={H} /></clipPath>
      <g clipPath={`url(#${id}c)`}>
        {zeichnung}
        {findetStatt && datum && <Sticker f={teil.f} datum={datumKurz(datum)} id={id} />}
      </g>
    </svg>
  )
}
