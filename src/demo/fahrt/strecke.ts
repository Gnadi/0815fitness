// Der Weg des Taxis durch die Stadt: eine Runde im Uhrzeigersinn um den Häuserblock, vier Halteplätze am rechten Rand.
// Maße in Metern, x nach Osten, y nach Norden. Dieselben Straßen baut scripts/fahrt/stadt.py.

export const LANG = 104, BREIT = 76, SPUR = 1.6, BORD = 5.4
/** Abstand vom Fahrstreifen zum Parkplatz am Rand. */
const RAND = 2.75
const BOGEN = 6.4
/** So lange dauert das Ausscheren und Einparken. */
const SCHWENK_AUS = 10, SCHWENK_EIN = 13

export interface Lage { x: number; y: number; dreh: number }

/** Punkt auf einer Runde mit runden Ecken. `innen` ist der Abstand zur Mittellinie, positiv zum Block hin. */
export function runde(s: number, innen: number, r: number): Lage {
  const a = LANG - 2 * innen, b = BREIT - 2 * innen
  const bogen = Math.PI / 2 * r, la = a - 2 * r, lb = b - 2 * r
  const umfang = 2 * (la + lb) + 4 * bogen
  let rest = ((s % umfang) + umfang) % umfang
  // Ecken der Runde: Nordwest, Nordost, Südost, Südwest. Es geht nach Osten los.
  const ecken = [[innen, -innen], [LANG - innen, -innen], [LANG - innen, -BREIT + innen], [innen, -BREIT + innen]] as const
  for (let i = 0; i < 4; i++) {
    const lauf = i % 2 ? lb : la, dreh = -i * Math.PI / 2, c = Math.cos(dreh), n = Math.sin(dreh)
    const [ex, ey] = ecken[i]!
    if (rest < lauf) return { x: ex + c * (r + rest), y: ey + n * (r + rest), dreh }
    rest -= lauf
    if (rest < bogen) {
      const w = rest / r, vor = r + lauf + r * Math.sin(w), seit = r * (1 - Math.cos(w))
      return { x: ex + c * vor + n * seit, y: ey + n * vor - c * seit, dreh: dreh - w }
    }
    rest -= bogen
  }
  return { x: innen + r, y: -innen, dreh: 0 }
}

export const UMFANG = 2 * (LANG + BREIT - 4 * SPUR) - 8 * BOGEN + 2 * Math.PI * BOGEN
const gerade1 = LANG - 2 * SPUR - 2 * BOGEN, gerade2 = BREIT - 2 * SPUR - 2 * BOGEN, ecke = Math.PI / 2 * BOGEN
/** Halteplätze als Weg auf der Runde: x = 44, y = -38, x = 60, y = -38. */
export const HALTE = [44 - SPUR - BOGEN, gerade1 + ecke + 38 - SPUR - BOGEN, gerade1 + 2 * ecke + gerade2 + (LANG - 60) - SPUR - BOGEN, 2 * gerade1 + 3 * ecke + gerade2 + BREIT - 38 - SPUR - BOGEN] as const

const weich = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10) }

/** Wo auf der Runde Halteplatz `n` liegt. Zählt weiter, nach der vierten kommt wieder die erste Stelle. */
export const halteBei = (n: number) => HALTE[((n % 4) + 4) % 4]! + Math.floor(n / 4) * UMFANG

/** Lage des Autos `s` Meter nach dem Halteplatz `n`. Es schert aus, fährt und parkt beim nächsten ein. */
export function lageAb(n: number, s: number): Lage {
  const von = halteBei(n), ganz = halteBei(n + 1) - von
  const seit = (m: number) => RAND * (1 - weich(m / SCHWENK_AUS) + weich((m - ganz + SCHWENK_EIN) / SCHWENK_EIN))
  const punkt = (m: number) => {
    const p = runde(von + m, SPUR, BOGEN), q = seit(m)
    return { x: p.x + Math.sin(p.dreh) * q, y: p.y - Math.cos(p.dreh) * q }
  }
  const a = punkt(s - .8), b = punkt(s + .8), hier = punkt(s)
  return { ...hier, dreh: Math.atan2(b.y - a.y, b.x - a.x) }
}

const STUFEN = 240
/** Welcher Teil des Wegs nach welchem Teil der Zeit geschafft ist: anfahren, vor der Kurve bremsen, beschleunigen, halten. */
function fahrplan(n: number): { weg: Float32Array; ganz: number; dauer: number } {
  const von = halteBei(n), ganz = halteBei(n + 1) - von, ds = ganz / STUFEN
  const v = Float64Array.from({ length: STUFEN + 1 }, (_, i) => {
    const d = Math.abs(runde(von + i * ds + 1.5, SPUR, BOGEN).dreh % (Math.PI / 2))
    return d > .02 && d < Math.PI / 2 - .02 ? 5 : 12.5
  })
  v[0] = v[STUFEN] = .35
  for (let i = 1; i <= STUFEN; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * 2.3 * ds))
  for (let i = STUFEN - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * 2.6 * ds))
  const zeit = new Float64Array(STUFEN + 1)
  for (let i = 1; i <= STUFEN; i++) zeit[i] = zeit[i - 1]! + 2 * ds / (v[i]! + v[i - 1]!)
  const dauer = zeit[STUFEN]!, weg = new Float32Array(STUFEN + 1)
  for (let i = 0, k = 0; i <= STUFEN; i++) {
    const t = i / STUFEN * dauer
    while (k < STUFEN - 1 && zeit[k + 1]! < t) k++
    weg[i] = (k + Math.min(1, (t - zeit[k]!) / (zeit[k + 1]! - zeit[k]!))) * ds
  }
  return { weg, ganz, dauer }
}
const plaene = [0, 1, 2, 3].map(fahrplan)

/** Meter seit dem Halteplatz `n`, wenn der Teil `anteil` (0 bis 1) der Fahrzeit um ist. */
export function wegBei(n: number, anteil: number): number {
  const { weg } = plaene[((n % 4) + 4) % 4]!
  const x = Math.min(1, Math.max(0, anteil)) * STUFEN, i = Math.min(STUFEN - 1, Math.floor(x))
  return weg[i]! + (weg[i + 1]! - weg[i]!) * (x - i)
}

/** Wie lange die Fahrt in Sekunden dauert, wenn man wie in der Stadt fährt. */
export const dauerVon = (n: number) => plaene[((n % 4) + 4) % 4]!.dauer
