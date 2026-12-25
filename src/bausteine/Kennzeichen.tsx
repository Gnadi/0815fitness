// Österreichisches Kennzeichen im Maßstab 1 mm = 1 Einheit (520 × 120): rot-weiß-rote Streifen, EU-Feld, Bezirk, Landeswappen, Nummer.

/** Buchstaben als Linien von 0 bis 57 mm Höhe. Die Strichstärke von 10 mm macht der Stil dazu. */
const ZEICHEN: Record<string, [breite: number, pfad: string]> = {
  A: [32, 'M0 57L16 0L32 57M5.500 39H26.500'], B: [32, 'M0 27H17a15 15 0 0 1 0 30H0V0H16a13.500 13.500 0 0 1 0 27'], C: [32, 'M32 15A16 16 0 0 0 0 16V41A16 16 0 0 0 32 42'],
  D: [32, 'M0 0V57H14A18 18 0 0 0 32 39V18A18 18 0 0 0 14 0Z'], E: [28, 'M28 0H0V57H28M0 28H23'], F: [28, 'M28 0H0V57M0 28H23'], G: [32, 'M32 15A16 16 0 0 0 0 16V41A16 16 0 0 0 32 41V31H19'],
  H: [32, 'M0 0V57M32 0V57M0 28H32'], I: [0, 'M0 0V57'], J: [24, 'M24 0V43A12 14 0 0 1 0 43'], K: [32, 'M0 0V57M31 0L0 35M10 24L32 57'], L: [27, 'M0 0V57H27'],
  M: [38, 'M0 57V0L19 36L38 0V57'], N: [32, 'M0 57V0L32 57V0'], O: [32, 'M0 16A16 16 0 0 1 32 16V41A16 16 0 0 1 0 41Z'], P: [32, 'M0 57V0H16A16 16 0 0 1 16 32H0'],
  Q: [32, 'M0 16A16 16 0 0 1 32 16V41A16 16 0 0 1 0 41ZM20 43L32 57'], R: [32, 'M0 57V0H16A16 16 0 0 1 16 32H0M16 32L32 57'], S: [32, 'M31 13A15.500 14 0 0 0 0 14C0 33 32 24 32 42A16 15 0 0 1 0 43'],
  T: [32, 'M0 0H32M16 0V57'], U: [32, 'M0 0V41A16 16 0 0 0 32 41V0'], V: [32, 'M0 0L16 57L32 0'], W: [42, 'M0 0L10 57L21 18L32 57L42 0'], X: [32, 'M0 0L32 57M32 0L0 57'],
  Y: [32, 'M0 0L16 28L32 0M16 28V57'], Z: [32, 'M0 0H32L0 57H32'],
  0: [30, 'M0 15A15 15 0 0 1 30 15V42A15 15 0 0 1 0 42Z'], 1: [14, 'M0 14L14 0V57'], 2: [30, 'M0 15A15 15 0 0 1 30 15C30 29 0 43 0 57H30'], 3: [30, 'M1 11A14 13.500 0 1 1 15 27A15 15 0 1 1 0 43'],
  4: [30, 'M23 57V0L0 41H30'], 5: [30, 'M28 0H4L1 27A15.500 15.500 0 1 1 0 47'], 6: [30, 'M22 0L3 33M0 42A15 15 0 1 0 30 42A15 15 0 1 0 0 42Z'], 7: [30, 'M0 0H30L11 57'],
  8: [30, 'M15 0A13.500 13.500 0 1 0 15 27A13.500 13.500 0 1 0 15 0ZM15 27A15 15 0 1 0 15 57A15 15 0 1 0 15 27Z'], 9: [30, 'M8 57L27 24M0 15A15 15 0 1 0 30 15A15 15 0 1 0 0 15Z'],
}
const OBEROESTERREICH = new Set(['L', 'LL', 'UU', 'WE', 'WL', 'SR', 'SE', 'GM', 'VB', 'BR', 'RI', 'SD', 'GR', 'EF', 'PE', 'FR', 'RO', 'KI'])
const [ABSTAND, WORTABSTAND, WAPPEN] = [19, 34, 86]
const STERN = 'M0-3L.7-.9 2.900-.9 1.100.4 1.800 2.500 0 1.200-1.800 2.500-1.100.4-2.900-.9-.7-.9Z'

function setze(bezirk: string, nummer: string) {
  const teile: { x: number; pfad: string }[] = []
  let x = 0
  let wappen = 0
  const schreibe = (wort: string) => {
    for (const z of wort) {
      const [breite, pfad] = ZEICHEN[z] ?? [20, '']
      teile.push({ x, pfad })
      x += breite + ABSTAND
    }
  }
  schreibe(bezirk)
  wappen = x - ABSTAND + WAPPEN / 2
  x += WAPPEN - ABSTAND
  nummer.split(' ').forEach((wort, i) => { if (i) x += WORTABSTAND - ABSTAND; schreibe(wort) })
  return { teile, wappen, breite: x - ABSTAND }
}

/** Die Tafel selbst, 520 × 120 Einheiten, für ein eigenes SVG. */
export function KennzeichenInhalt({ text }: { text: string }) {
  const [bezirk, ...rest] = text.toUpperCase().split(' ')
  const { teile, wappen, breite } = setze(bezirk, rest.join(' '))
  const eng = Math.min(1, 434 / breite)
  return (
    <>
      <rect x="1" y="1" width="518" height="118" rx="7" fill="#fcfcfa" stroke="#7d868d" strokeWidth="2" />
      <path d="M5 5.500H515M5 12.500H515M5 107.500H515M5 114.500H515" stroke="#c8102e" strokeWidth="3.500" />
      <path d="M4 17H48V103H4Z" fill="#1550a8" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={STERN} fill="#ffd21f" transform={`translate(${26 + 14.5 * Math.sin((i * Math.PI) / 6)} ${43 - 14.5 * Math.cos((i * Math.PI) / 6)})`} />)}
      <path d={ZEICHEN.A[1]} transform="translate(16 71) scale(.62 .42)" fill="none" stroke="#fff" strokeWidth="11" />
      <g transform={`translate(${284 - (breite * eng) / 2} 31.500) scale(${eng} 1)`}>
        <g fill="none" stroke="#16181a" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          {teile.map((t, i) => <path key={i} d={t.pfad} transform={`translate(${t.x} 0)`} />)}
        </g>
        {OBEROESTERREICH.has(bezirk) && <g transform={`translate(${wappen} 0)`}><Wappen /></g>}
      </g>
    </>
  )
}

export function Kennzeichen({ text, riesig = false }: { text: string; riesig?: boolean }) {
  return <svg className={`kennzeichen${riesig ? ' riesig' : ''}`} viewBox="0 0 520 120" role="img" aria-label={`Kennzeichen ${text}`}><KennzeichenInhalt text={text} /></svg>
}

/** Oberösterreich, vereinfacht: Adler auf Schwarz, daneben Silber und Rot gestreift, darüber der Herzogshut. */
const Wappen = () => (
  <>
    <path d="M-14 3Q-14-9 0-10Q14-9 14 3Z" fill="#b3202a" />
    <path d="M-15 1.500H15V6H-15ZM-1.500-13H1.500V2H-1.500Z" fill="#e3b341" />
    <path d="M-20 8H20V32Q20 46 0 54Q-20 46-20 32Z" fill="#fff" />
    <path d="M-20 8H0V54Q-20 46-20 32Z" fill="#16181a" />
    <path d="M5 8H10V50.200Q7.700 51.500 5 52.400ZM15 8H20V32Q20 41 15 46.500Z" fill="#c8102e" />
    <path d="M-10 12L-8.200 14 -8.800 18 -6.500 15.500 -5.500 12.500 -3 14 -2 20 -2.500 27 -5 33 -7.500 34 -8 38 -4.500 40.500 -8 41 -10 47 -12 41 -15.500 40.500 -12 38 -12.500 34 -15 33 -17.500 27 -18 20 -17 14 -14.500 12.500 -13.500 15.500 -11.200 18 -11.800 14Z" fill="#e3b341" />
    <path d="M-20 8H20V32Q20 46 0 54Q-20 46-20 32Z" fill="none" stroke="#16181a" strokeWidth="1.200" />
    <text y="64" textAnchor="middle" fontSize="6.400" fontWeight="700" textLength="62" fill="#16181a">OBERÖSTERREICH</text>
  </>
)
