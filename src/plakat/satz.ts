import type { Artist } from '../shared/lineup'

// Rechnet aus, wie groß jeder Name auf dem Plakat steht. Alle Maße in Plakat-Einheiten (1000 breit, 1414 hoch).

export interface Schrift {
  familie: string
  gewicht: number
  /** Breite der Schrift in Prozent. `dehnbar` streckt jede Zeile über die Breitenachse auf die volle Zeile. */
  weite: number
  dehnbar?: [number, number]
  /** Höhe der Großbuchstaben und Zeilenabstand, beides in em */
  kap: number
  zeile: number
  form?: 'gross' | 'klein'
  /** Laufweite in em */
  lauf?: number
}

export const breiteVon = (text: string, s: Schrift, weite = s.weite) => messe(formt(text, s), s, weite) + (s.lauf ?? 0) * Math.max(0, text.length - 1)
export const formt = (t: string, s: Schrift) => (s.form === 'gross' ? t.toLocaleUpperCase('de-AT') : s.form === 'klein' ? t.toLocaleLowerCase('de-AT') : t)

const speicher = new Map<string, number>()
let probe: HTMLSpanElement | null = null

let vorab: Record<string, number> = {}
/** Im Browser gemessene Breiten für Plakate, die schon beim Bauen entstehen (siehe src/landing/masse.json). Gibt zurück, was darin fehlt. */
export function nimmMasse(m: Record<string, number>): Set<string> {
  vorab = m
  fehlend.clear()
  return fehlend
}
const fehlend = new Set<string>()
/** Alles, was dieser Browser bisher gemessen hat. */
export const masse = () => Object.fromEntries(speicher)

/** Breite bei Schriftgröße 1. Ohne Browser gelten die mitgelieferten Maße, sonst genügt eine Schätzung. */
function messe(text: string, s: Schrift, weite: number): number {
  const k = `${s.familie}|${s.gewicht}|${weite}|${text}`
  if (typeof document === 'undefined') {
    if (vorab[k] === undefined) fehlend.add(k)
    return vorab[k] ?? text.length * 0.6 * (weite / 100)
  }
  const da = speicher.get(k)
  if (da !== undefined) return da
  if (!probe) {
    probe = document.createElement('span')
    probe.ariaHidden = 'true'
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0;font-size:100px;line-height:1;letter-spacing:0'
    document.body.append(probe)
  }
  probe.style.fontFamily = `"${s.familie}"`
  probe.style.fontWeight = String(s.gewicht)
  probe.style.fontStretch = `${weite}%`
  probe.textContent = text
  const b = probe.getBoundingClientRect().width / 100
  speicher.set(k, b)
  return b
}
/** Nach dem Laden der Schriften sind alte Messungen falsch. */
export const vergissMasse = () => speicher.clear()

export interface Zeile { text: string; g: number; y: number; weite: number; kopf: boolean }

/** Sucht die Schriftbreite, bei der `text` in Größe `g` genau `w` breit ist. */
export function dehne(text: string, s: Schrift, g: number, w: number): number {
  if (!s.dehnbar) return s.weite
  let [a, b] = s.dehnbar
  if (breiteVon(text, s, b) * g <= w) return b
  for (let i = 0; i < 7; i++) {
    const m = (a + b) / 2
    if (breiteVon(text, s, m) * g > w) b = m
    else a = m
  }
  return Math.round(a * 10) / 10
}

const engste = (s: Schrift) => s.dehnbar?.[0] ?? s.weite

/** Bricht einen Text so um, dass er möglichst groß in w × h passt. Weniger Zeilen gewinnen, wenn es fast gleich groß wird. */
export function umbruch(text: string, s: Schrift, w: number, h: number, max: number, zeilen = 3) {
  const wort = text.trim().split(/\s+/)
  let beste: { zeilen: string[]; g: number } | null = null
  for (let i = 0; i < 1 << Math.min(10, wort.length - 1); i++) {
    const z = [wort[0]]
    for (let j = 1; j < wort.length; j++) if ((i >> (j - 1)) & 1) z.push(wort[j])
    else z[z.length - 1] += ` ${wort[j]}`
    if (z.length > zeilen) continue
    const g = Math.min(max, w / Math.max(...z.map((q) => breiteVon(q, s, engste(s)))), h / (z.length * s.zeile))
    if (!beste || g > beste.g * (z.length > beste.zeilen.length ? 1.14 : 1)) beste = { zeilen: z, g }
  }
  return beste!
}

const AKZENT = /[ÄÖÜÅÉÈŠŽÓÍ]/

/**
 * Setzt das Line-up in ein Feld w × h: Headliner so groß wie möglich, darunter kleiner werdende Zeilen.
 * `verhaeltnis` ist die größte erlaubte Zeile der übrigen Artists im Vergleich zum kleinsten Headliner.
 */
export function setzeLineup(artists: Artist[], w: number, h: number, s: Schrift, x: { max: number; trenner: string; verhaeltnis: number; klein?: Schrift }) {
  const kl = x.klein ?? s
  const kopf = artists.filter((a) => a.headliner)
  const rest = artists.filter((a) => !a.headliner).map((a) => a.name)
  const anteil = !kopf.length ? 0 : !rest.length ? 1 : kopf.length > 1 ? 0.7 : 0.56
  const koepfe = kopf.map((a) => umbruch(a.name, s, w, (h * anteil) / kopf.length, x.max))
  const min = koepfe.length ? Math.min(...koepfe.map((k) => k.g)) : x.max / x.verhaeltnis
  const hoehe = koepfe.reduce((q, k) => q + k.g * k.zeilen.length * s.zeile, 0)
  const platz = h - hoehe - (koepfe.length ? 30 : 0)

  let beste: { zeilen: string[][]; g: number[]; wert: number } | null = null
  for (let i = 0; rest.length && i < 1 << (rest.length - 1); i++) {
    const z = [[rest[0]]]
    for (let j = 1; j < rest.length; j++) if ((i >> (j - 1)) & 1) z.push([rest[j]])
    else z[z.length - 1].push(rest[j])
    if (z.some((q) => q.length > 3)) continue
    let vor = min * x.verhaeltnis
    const g = z.map((q) => (vor = Math.min(vor, w / breiteVon(q.join(x.trenner), kl, engste(kl)))))
    const f = Math.min(1, platz / g.reduce((q, n) => q + n * kl.zeile, 0))
    const wert = Math.min(...g) * f + (0.25 * f * g.reduce((q, n) => q + n, 0)) / g.length
    if (!beste || wert > beste.wert) beste = { zeilen: z, g: g.map((n) => n * f), wert }
  }

  const roh = [
    ...koepfe.flatMap((k) => k.zeilen.map((text, j) => ({ text, g: k.g, kopf: true, neu: j === 0 }))),
    ...(beste?.zeilen.map((q, i) => ({ text: q.join(x.trenner), g: beste.g[i], kopf: false, neu: true })) ?? []),
  ]
  const schrift = (z: { kopf: boolean }) => (z.kopf ? s : kl)
  const voll = roh.reduce((q, z) => q + z.g * schrift(z).zeile, 0)
  const luft = Math.min(18, Math.max(0, (h - voll) / Math.max(1, roh.length)))
  let y = 0
  const zeilen: Zeile[] = roh.map((z, i) => {
    const sch = schrift(z)
    if (i && z.neu) y += luft
    if (i && !z.kopf && roh[i - 1].kopf) y += 14
    if (AKZENT.test(formt(z.text, sch))) y += z.g * sch.kap * (i ? 0.14 : 0.24)
    const zeile = { text: z.text, g: z.g, y: y + z.g * sch.kap, kopf: z.kopf, weite: dehne(z.text, sch, z.g, w) }
    y += z.g * sch.zeile
    return zeile
  })
  // Akzente und Abstände können ein volles Feld leicht sprengen, dann schrumpft alles gemeinsam.
  const f = Math.min(1, h / y)
  return { zeilen: zeilen.map((z) => ({ ...z, g: z.g * f, y: z.y * f })), hoehe: y * f }
}
