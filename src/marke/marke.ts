/**
 * Das Logo. Jeder der acht Buchstaben ist ein Plakat mit Schlitzen, 1414 hoch wie unsere Plakate (hier durch zehn).
 * Die Breiten stehen für die bis zu acht Acts eines Line-ups: Je länger der Name, desto breiter sein Buchstabe.
 * Die Zeilen bleiben immer gleich lang, das Logo braucht also überall gleich viel Platz.
 */
export const HOCH = 141.4
const LUFT = 9
const SCHLITZ = 14
const RUND = 32
const ENG = 62
const ZEILE = 432
export const STAPEL = { b: ZEILE + 3 * LUFT, h: 2 * HOCH + LUFT }

type Buchstabe = 'C' | 'R' | 'E' | 'A' | 'T' | 'O' | 'S'
const WORT: Buchstabe[] = ['C', 'R', 'E', 'A', 'T', 'O', 'R', 'S']
export const GRUNDFORM = [200, 66, 66, 100, 64, 170, 82, 116]

/** Runde Ecken: links oben, rechts oben, rechts unten, links unten. */
const ECKEN: Record<Buchstabe, [number, number, number, number]> = {
  C: [1, 0, 0, 1], R: [0, 1, 0, 0], E: [0, 0, 0, 0], A: [1, 1, 0, 0], T: [0, 0, 0, 0], O: [1, 1, 1, 1], S: [1, 0, 1, 0],
}

const z = (n: number) => String(Math.round(n * 100) / 100)

function blatt(art: Buchstabe, b: number, x: number, y: number): string {
  const [lo, ro, ru, lu] = ECKEN[art].map((e) => e * Math.min(RUND, b / 2 - 1))
  const bogen = (r: number, dx: number, dy: number) => (r ? `a${z(r)} ${z(r)} 0 0 1 ${z(dx)} ${z(dy)}` : '')
  return `M${z(x + lo)} ${z(y)}H${z(x + b - ro)}${bogen(ro, ro, ro)}V${z(y + HOCH - ru)}${bogen(ru, -ru, ru)}H${z(x + lu)}${bogen(lu, -lu, -lu)}V${z(y + lo)}${bogen(lo, lo, -lo)}Z`
}

/** Was aus dem Blatt geschnitten wird: [x0, y0, x1, y1]. */
function schlitze(art: Buchstabe, b: number, spalt = SCHLITZ): [number, number, number, number][] {
  const s = SCHLITZ / 2
  const m = b / 2
  const stamm = b * 0.4
  const quer = (y: number, x0: number, x1: number, d = s): [number, number, number, number] => [x0, HOCH * y - d, x1, HOCH * y + d]
  const hoch = (y0: number, y1: number): [number, number, number, number] => [m - s, HOCH * y0, m + s, HOCH * y1]
  switch (art) {
    case 'C': return [quer(0.5, stamm, b, spalt)]
    case 'E': return [quer(0.3, stamm, b), quer(0.7, stamm, b)]
    case 'S': return [quer(0.31, stamm, b), quer(0.69, 0, b - stamm)]
    case 'O': return [hoch(0.24, 0.76)]
    case 'A': return [hoch(0.24, 0.5), hoch(0.74, 1)]
    case 'R': return [hoch(0.24, 0.42), hoch(0.68, 1), quer(0.55, b - SCHLITZ * 0.9, b, SCHLITZ * 0.35)]
    case 'T': return [[0, HOCH * 0.34, b * 0.29, HOCH], [b * 0.71, HOCH * 0.34, b, HOCH]]
  }
}

const loecher = (art: Buchstabe, b: number, x: number, y: number, spalt?: number) =>
  schlitze(art, b, spalt).map(([x0, y0, x1, y1]) => `M${z(x + x0)} ${z(y + y0)}V${z(y + y1)}H${z(x + x1)}V${z(y + y0)}Z`).join('')
const buchstabe = (art: Buchstabe, b: number, x: number, y: number) => blatt(art, b, x, y) + loecher(art, b, x, y)

/** Das C allein als Symbol. Die Öffnung ist größer, sonst liest man es ganz klein als E. */
export const symbol = () => blatt('C', 106, 0, 0) + loecher('C', 106, 0, 0, 24)

const reihe = (von: number, bis: number, breiten: readonly number[], y: number) => {
  let x = 0
  return WORT.slice(von, bis).map((art, k) => {
    const d = buchstabe(art, breiten[von + k], x, y)
    x += breiten[von + k] + LUFT
    return d
  }).join('')
}

/** CREA über TORS. Füllregel: evenodd. */
export const stapel = (breiten: readonly number[] = GRUNDFORM) => reihe(0, 4, breiten, 0) + reihe(4, 8, breiten, HOCH + LUFT)
/** Alles in einer Zeile, zum Beispiel für ein gewebtes Band. */
export const zeile = (breiten: readonly number[] = GRUNDFORM) => reihe(0, 8, breiten, 0)
export const ZEILE_MASS = { b: 2 * ZEILE + 7 * LUFT, h: HOCH }

/** Act 1 bis 4 steuern CREA, 5 bis 8 TORS. Eine Zeile ohne Acts behält die Grundform. */
export function breitenVon(namen: readonly string[]): number[] {
  return [0, 4].flatMap((von) => {
    const gewicht = [0, 1, 2, 3].map((k) => Math.min(20, (namen[von + k] ?? '').trim().length) ** 1.6)
    const summe = gewicht.reduce((a, g) => a + g, 0)
    return summe ? gewicht.map((g) => ENG + ((ZEILE - 4 * ENG) * g) / summe) : GRUNDFORM.slice(von, von + 4)
  })
}
