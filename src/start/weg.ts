// Der Weg des Autos über die Startseite: glatte Kurven durch ein paar Punkte, Tempo mit Anfahren und Bremsen.
export interface Punkt { x: number; y: number }
export interface Linie { punkte: Punkt[]; laengen: number[]; lang: number }
export interface Stueck { linie: Linie; rueckwaerts?: boolean; dauer: number }
export interface Lage extends Punkt { /** Fahrtrichtung im Bild. */ tx: number; ty: number; rueckwaerts: boolean; /** 0 steht, 1 volles Tempo. */ tempo: number; bremst: boolean }

export const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const glatt = (x: number) => { const t = klemme(x, 0, 1); return t * t * (3 - 2 * t) }

/** Ein Punkt am Weg, wenn nötig mit der Richtung, in der es dort durchgeht. */
type Halt = Punkt & { r?: Punkt }
/** Kurve durch alle Punkte. Start- und Zielrichtung lassen sich vorgeben, ihre Länge bestimmt, wie weit sie nachwirken. */
export function kurve(p: Halt[], anfang?: Punkt, ende?: Punkt): Linie {
  const n = p.length - 1, t = p.map((q, i) => {
    if (i === 0 && anfang) return anfang
    if (i === n && ende) return ende
    if (q.r) return q.r
    const a = p[Math.max(0, i - 1)]!, b = p[Math.min(n, i + 1)]!
    return { x: (b.x - a.x) / 2, y: (b.y - a.y) / 2 }
  })
  const punkte: Punkt[] = [p[0]!], laengen = [0], je = 120
  for (let i = 0; i < n; i++) {
    const a = p[i]!, b = p[i + 1]!, u = t[i]!, w = t[i + 1]!
    for (let k = 1; k <= je; k++) {
      const s = k / je, s2 = s * s, s3 = s2 * s
      const h = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, 3 * s2 - 2 * s3, s3 - s2] as const
      const q = { x: h[0] * a.x + h[1] * u.x + h[2] * b.x + h[3] * w.x, y: h[0] * a.y + h[1] * u.y + h[2] * b.y + h[3] * w.y }
      const v = punkte[punkte.length - 1]!
      laengen.push(laengen[laengen.length - 1]! + Math.hypot(q.x - v.x, q.y - v.y))
      punkte.push(q)
    }
  }
  return { punkte, laengen, lang: laengen[laengen.length - 1]! }
}

export function aufLinie(l: Linie, weg: number) {
  const s = klemme(weg, 0, l.lang)
  let a = 0, b = l.laengen.length - 1
  while (b - a > 1) { const m = (a + b) >> 1; if (l.laengen[m]! <= s) a = m; else b = m }
  const p = l.punkte[a]!, q = l.punkte[b]!, d = l.laengen[b]! - l.laengen[a]! || 1, t = (s - l.laengen[a]!) / d
  // Richtung über ein längeres Stück gemittelt, sonst zuckt das Auto von Teilstück zu Teilstück
  const v = l.punkte[Math.max(0, a - 1)]!, w = l.punkte[Math.min(l.punkte.length - 1, b + 1)]!
  const lx = (q.x - v.x) * (1 - t) + (w.x - p.x) * t, ly = (q.y - v.y) * (1 - t) + (w.y - p.y) * t, lang = Math.hypot(lx, ly) || 1
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, tx: lx / lang, ty: ly / lang }
}

const AN = .22, AB = .26, VOLL = 1 / (1 - AN / 2 - AB / 2)
/** Fläche unter einer weichen Rampe von 0 auf 1. */
const rampe = (x: number) => x * x * x - x * x * x * x / 2
/** Welcher Anteil des Weges nach welchem Anteil der Zeit geschafft ist. */
export const geschafft = (u: number) => u <= 0 ? 0 : u >= 1 ? 1 : u < AN ? VOLL * AN * rampe(u / AN) : u > 1 - AB ? 1 - VOLL * AB * rampe((1 - u) / AB) : VOLL * (u - AN / 2)

export const dauerVon = (stuecke: Stueck[]) => stuecke.reduce((d, s) => d + s.dauer, 0)
export function lageBei(stuecke: Stueck[], zeit: number): Lage {
  let t = zeit, i = 0
  while (i < stuecke.length - 1 && t > stuecke[i]!.dauer) t -= stuecke[i++]!.dauer
  const s = stuecke[i]!, u = klemme(t / s.dauer, 0, 1)
  const tempo = Math.min(glatt(u / AN), glatt((1 - u) / AB))
  return { ...aufLinie(s.linie, geschafft(u) * s.linie.lang), rueckwaerts: !!s.rueckwaerts, tempo, bremst: u > 1 - AB }
}

export interface Seite { breit: number; /** Oberkanten der Abschnitte zwischen Kopf und Parkplatz, von oben nach unten. */ abschnitte: number[]; start: Punkt; ziel: Punkt; /** So lang ist das Auto von oben, in Bildpunkten. */ auto: number }

/** Außen an den Texten vorbei, bei jedem Abschnitt auf die andere Seite. */
const spur = (s: Seite, hinauf = false): Halt[] => {
  const rand = s.breit < 700 ? .2 : .07, p = s.abschnitte.map((y, i) => ({ x: s.breit * (i % 2 === (hinauf ? 0 : 1) ? rand : 1 - rand), y: y + Math.min(260, ((s.abschnitte[i + 1] ?? s.ziel.y) - y) * .3) }))
  // Am Rand geht es gerade hinunter oder hinauf, dort wendet das Auto in einem weiten Bogen
  return p.map((q, i) => { const vor = p[i - 1] ?? s.start, nach = p[i + 1] ?? s.ziel, r = (Math.hypot(q.x - vor.x, q.y - vor.y) + Math.hypot(nach.x - q.x, nach.y - q.y)) / 2; return { ...q, r: { x: 0, y: hinauf ? -r : r } } })
}
const zeitFuer = (l: Linie, s: Seite) => klemme(l.lang / (s.breit < 700 ? 1050 : 900), 4.5, 8.5)

export function wegHinunter(s: Seite): Stueck[] {
  const linie = kurve([s.start, ...spur(s), { x: s.ziel.x, y: s.ziel.y - s.auto * 1.5 }, s.ziel], { x: s.auto, y: s.auto * .9 }, { x: 0, y: s.auto * 1.2 })
  return [{ linie, dauer: zeitFuer(linie, s) }]
}

/** Erst rückwärts aus der Lücke, dann vorwärts hinauf. Mit `ab` beginnt der Weg auf dieser Höhe, wenn man das Ausparken gar nicht sieht. */
export function wegHinauf(s: Seite, ab?: number): Stueck[] {
  // Oben kommt das Auto links herauf und biegt in einem weiten Bogen nach rechts auf seinen Platz
  const a = s.auto, w = Math.min(a * 1.9, s.start.x * .9), an = { x: w, y: w * .4 }
  if (ab !== undefined) {
    const links = { x: Math.max(s.breit * .13, s.start.x - a * 1.7), y: s.start.y + a * 1.1, r: { x: 0, y: -a * 1.8 } }
    return [{ linie: kurve([{ x: links.x, y: Math.max(ab, links.y + a * .9) }, links, s.start], { x: 0, y: -a * 1.6 }, an), dauer: 3.4 }]
  }
  const rand = spur(s, true).reverse(), nach = (rand[0] ?? s.start).x < s.ziel.x ? -1 : 1, heraus = { x: s.ziel.x - nach * a * .9, y: s.ziel.y - a * 1.75 }
  const linie = kurve([heraus, ...rand, s.start], { x: nach * a * 2.2, y: -a * .4 }, an)
  return [{ linie: kurve([s.ziel, heraus], { x: 0, y: -a * 3 }, { x: -nach * a * 1.6, y: a * .3 }), rueckwaerts: true, dauer: 1.7 }, { linie, dauer: zeitFuer(linie, s) }]
}
