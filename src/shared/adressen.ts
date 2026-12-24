// Adressverzeichnis: lesen, suchen, nächste Adresse zu einem Punkt. Alles läuft am Gerät, niemand sonst erfährt,
// wo jemand steht oder wonach er sucht. Aufbau der Dateien: scripts/adressen.mjs.

export interface Strasse {
  name: string; plz: string; gemeinde: string
  nummern: string[]
  lng: number[]; lat: number[]
  /** Gefaltete Wörter für die Suche. */
  woerter: string[]; ortswoerter: string[]
}
export interface Verzeichnis { stichtag: string; strassen: Strasse[] }
export interface Gemeinde { name: string; land: string; lng: number; lat: number; woerter: string[] }
export interface Adresse { strasse: Strasse; stelle: number }

interface Punkt { lng: number; lat: number }

/** Schreibweisen angleichen: „Göthestr.“, „Goethestraße“ und „GOETHESTRASSE“ sollen dasselbe finden. */
export const falte = (text: string): string[] => text.toLocaleLowerCase('de')
  .replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/([aou])e/g, '$1').replace(/strasse\b|str\b\.?/g, 'str')
  .split(/[^a-z0-9/]+/).filter(Boolean)

export function lies(text: string): Verzeichnis {
  const [stichtag, ...zeilen] = text.split('\n')
  const strassen: Strasse[] = []
  let gemeinde = ''
  let ortswoerter: string[] = []
  let [x, y] = [0, 0]
  for (const zeile of zeilen) {
    if (!zeile) continue
    if (zeile.startsWith('=')) {
      gemeinde = zeile.slice(1)
      ortswoerter = falte(gemeinde)
      continue
    }
    const [name, plz, liste] = zeile.split('|')
    const s: Strasse = { name, plz, gemeinde, nummern: [], lng: [], lat: [], woerter: falte(name), ortswoerter: [...ortswoerter, plz] }
    for (const teil of liste.split(';')) {
      const [nummer, dx, dy] = teil.split(' ')
      x += parseInt(dx, 36)
      y += parseInt(dy, 36)
      s.nummern.push(nummer)
      s.lng.push(x / 1e5)
      s.lat.push(y / 1e5)
    }
    strassen.push(s)
  }
  return { stichtag, strassen }
}

export const liesGemeinden = (text: string): Gemeinde[] => text.split('\n').filter(Boolean).map((zeile) => {
  const [name, land, lng, lat] = zeile.split('|')
  return { name, land, lng: Number(lng), lat: Number(lat), woerter: falte(name) }
})

const klein = (nummer: string) => nummer.toLocaleLowerCase('de')

/** Hausnummern einer Straße, die mit `text` beginnen; die genau passende zuerst. */
export function hausnummern(strasse: Strasse, text: string, hoechstens = 12): Adresse[] {
  const n = klein(text.replace(/\s/g, ''))
  return strasse.nummern.map((_, stelle) => ({ strasse, stelle }))
    .filter(({ stelle }) => klein(strasse.nummern[stelle]).startsWith(n))
    .sort((a, b) => Number(klein(strasse.nummern[b.stelle]) === n) - Number(klein(strasse.nummern[a.stelle]) === n))
    .slice(0, hoechstens)
}

/** Jedes gesuchte Wort muss vorkommen. 0 heißt kein Treffer, sonst gilt: je höher, desto besser. */
function guete(gesucht: string[], woerter: string[], ortswoerter: string[] = []): number {
  let punkte = 0
  for (const g of gesucht) {
    if (woerter[0]?.startsWith(g)) punkte += woerter[0] === g ? 6 : 5
    else if (woerter.some((w) => w.startsWith(g))) punkte += 3
    else if (ortswoerter.some((w) => w.startsWith(g))) punkte += 1
    // „Hauptstr“ soll auch „Obere Hauptstraße“ finden, „bahnhof“ auch „Hauptbahnhof“.
    else if (g.length > 3 && woerter.some((w) => w.includes(g))) punkte += 1
    else return 0
  }
  return punkte
}

export interface Treffer { strasse: Strasse; /** Fehlt, solange keine Hausnummer passt. */ stelle?: number }

/** Sucht „Landstraße 12“, „12 landstr linz“ oder „haupts leond“. Ohne Hausnummer kommen Straßen zurück. */
export function sucheAdresse(strassen: Strasse[], text: string, hoechstens = 7): Treffer[] {
  const alle = falte(text)
  const istNummer = (w: string) => /^\d{1,3}[a-z]?([/-]\w+)*$/.test(w)
  const nummer = alle.find((w, i) => i > 0 && istNummer(w)) ?? (alle.length > 1 && istNummer(alle[0]) ? alle[0] : undefined)
  const worte = alle.filter((w) => w !== nummer)
  if (!worte.length || worte.join('').length < 2) return []
  const beste = strassen.map((strasse) => ({ strasse, punkte: guete(worte, strasse.woerter, strasse.ortswoerter) }))
    // Nur der Ort passt: Das ist noch keine Straße.
    .filter(({ strasse, punkte }) => punkte > 0 && worte.some((g) => strasse.woerter.some((w) => w.includes(g))))
    .map((t) => ({ ...t, hat: nummer ? hausnummern(t.strasse, nummer, 2) : [] }))
    .sort((a, b) => Number(b.hat.length > 0) - Number(a.hat.length > 0) || b.punkte - a.punkte
      || a.strasse.name.length - b.strasse.name.length || b.strasse.nummern.length - a.strasse.nummern.length)
  const treffer = beste.slice(0, hoechstens * 2).flatMap(({ strasse, hat }): Treffer[] => (hat.length ? hat : [{ strasse }]))
  // Dieselbe Straße gibt es oft in mehreren Orten: „Nummer 1“ überall vor „Nummer 10“.
  const genau = (t: Treffer) => Number(t.stelle !== undefined && klein(t.strasse.nummern[t.stelle]) === nummer)
  return treffer.sort((a, b) => genau(b) - genau(a)).slice(0, hoechstens)
}

export function sucheGemeinde(gemeinden: Gemeinde[], text: string, hoechstens = 2): Gemeinde[] {
  const worte = falte(text)
  if (worte.join('').length < 3) return []
  return gemeinden.map((g) => ({ g, punkte: guete(worte, g.woerter) })).filter((x) => x.punkte > 0)
    .sort((a, b) => b.punkte - a.punkte || a.g.name.length - b.g.name.length).slice(0, hoechstens).map((x) => x.g)
}

/** Luftlinie in Metern, genau genug für ein paar hundert Kilometer. */
export function luftlinie(a: Punkt, b: Punkt): number {
  const mitte = ((a.lat + b.lat) / 2) * (Math.PI / 180)
  return Math.hypot((a.lng - b.lng) * Math.cos(mitte), a.lat - b.lat) * 111_195
}

export function naechsteAdresse(strassen: Strasse[], p: Punkt): (Adresse & { meter: number }) | null {
  const stauch = Math.cos(p.lat * (Math.PI / 180))
  let bestes: Adresse | null = null
  let kleinste = Infinity
  for (const strasse of strassen) {
    for (let i = 0; i < strasse.nummern.length; i++) {
      const dx = (strasse.lng[i] - p.lng) * stauch
      const dy = strasse.lat[i] - p.lat
      const q = dx * dx + dy * dy
      if (q < kleinste) { kleinste = q; bestes = { strasse, stelle: i } }
    }
  }
  return bestes && { ...bestes, meter: Math.sqrt(kleinste) * 111_195 }
}
