// Zeit für Tarife. Fahrten selbst werden als echte Zeitpunkte (Millisekunden) gespeichert; nur Tarife und
// Anzeigen brauchen die Uhr an der Wand in Österreich, egal in welcher Zeitzone der Code läuft.

export const ZEITZONE = 'Europe/Vienna'
export const MINUTE = 60_000

export interface Wandzeit { jahr: number; monat: number; tag: number; wochentag: number; stunde: number; minute: number }

const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZEITZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

/** Die Uhr an der Wand in Österreich. `wochentag`: 0 = Sonntag. */
export function wandzeit(zeitpunkt: number): Wandzeit {
  const teile = format.formatToParts(zeitpunkt)
  const wert = (typ: string) => Number(teile.find((t) => t.type === typ)?.value)
  const [jahr, monat, tag] = [wert('year'), wert('month'), wert('day')]
  return { jahr, monat, tag, wochentag: new Date(Date.UTC(jahr, monat - 1, tag)).getUTCDay(), stunde: wert('hour'), minute: wert('minute') }
}

const zwei = (n: number) => String(n).padStart(2, '0')

/** Zeitpunkt → „2026-12-24T09:00“, immer in österreichischer Zeit. */
export function alsEingabe(zeitpunkt: number): string {
  const w = wandzeit(zeitpunkt)
  return `${w.jahr}-${zwei(w.monat)}-${zwei(w.tag)}T${zwei(w.stunde)}:${zwei(w.minute)}`
}

/** Alle Viertelstunden eines Tages, „00:00“ bis „23:45“. Eigene Auswahl, weil das Zeitfeld des Browsers je nach Gerät „09:00 AM“ zeigt. */
export const VIERTELSTUNDEN = Array.from({ length: 96 }, (_, i) => `${zwei(Math.floor(i / 4))}:${zwei((i % 4) * 15)}`)

/** Die nächsten Tage ab heute, wert wie der vordere Teil von `alsEingabe`. */
export function naechsteTage(jetzt: number, anzahl: number): { wert: string; name: string }[] {
  const w = wandzeit(jetzt)
  return Array.from({ length: anzahl }, (_, i) => {
    const mittag = Date.UTC(w.jahr, w.monat - 1, w.tag + i, 12)
    return { wert: new Date(mittag).toISOString().slice(0, 10), name: i === 0 ? 'Heute' : i === 1 ? 'Morgen' : new Intl.DateTimeFormat('de-AT', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'numeric' }).format(mittag) }
  })
}

/** Umkehrung von `alsEingabe`, oder null bei unvollständiger Eingabe. */
export function ausEingabe(text: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(text)
  if (!m) return null
  const [jahr, monat, tag, stunde, minute] = m.slice(1).map(Number)
  const alsUtc = Date.UTC(jahr, monat - 1, tag, stunde, minute)
  // Zweimal korrigieren reicht auch rund um die Zeitumstellung.
  let t = alsUtc
  for (let i = 0; i < 2; i++) {
    const w = wandzeit(t)
    t += alsUtc - Date.UTC(w.jahr, w.monat - 1, w.tag, w.stunde, w.minute)
  }
  return t
}

/** Ostersonntag nach Gauß/Meeus, als UTC-Mitternacht. */
function ostersonntag(jahr: number): number {
  const a = jahr % 19
  const b = Math.floor(jahr / 100)
  const c = jahr % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const monat = Math.floor((h + l - 7 * m + 114) / 31)
  const tag = ((h + l - 7 * m + 114) % 31) + 1
  return Date.UTC(jahr, monat - 1, tag)
}

const FESTE_FEIERTAGE = ['1-1', '1-6', '5-1', '8-15', '10-26', '11-1', '12-8', '12-25', '12-26']
/** Ostermontag, Christi Himmelfahrt, Pfingstmontag, Fronleichnam: Tage nach dem Ostersonntag. */
const NACH_OSTERN = [1, 39, 50, 60]

export function istFeiertag({ jahr, monat, tag }: Pick<Wandzeit, 'jahr' | 'monat' | 'tag'>): boolean {
  if (FESTE_FEIERTAGE.includes(`${monat}-${tag}`)) return true
  const abstand = Math.round((Date.UTC(jahr, monat - 1, tag) - ostersonntag(jahr)) / 86_400_000)
  return NACH_OSTERN.includes(abstand)
}

export const uhrzeit = (zeitpunkt: number) =>
  new Intl.DateTimeFormat('de-AT', { timeZone: ZEITZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(zeitpunkt)

export const tagUndZeit = (zeitpunkt: number) =>
  `${new Intl.DateTimeFormat('de-AT', { timeZone: ZEITZONE, weekday: 'short', day: 'numeric', month: 'numeric' }).format(zeitpunkt)}, ${uhrzeit(zeitpunkt)}`

/** Zeitangabe für Menschen: heute nur die Uhrzeit, sonst „morgen, 08:40“ oder mit Datum. */
export function wann(zeitpunkt: number, jetzt: number): string {
  const tag = (t: number) => { const w = wandzeit(t); return Date.UTC(w.jahr, w.monat - 1, w.tag) / 86_400_000 }
  const abstand = tag(zeitpunkt) - tag(jetzt)
  return abstand === 0 ? uhrzeit(zeitpunkt) : abstand === 1 ? `morgen, ${uhrzeit(zeitpunkt)}` : tagUndZeit(zeitpunkt)
}
