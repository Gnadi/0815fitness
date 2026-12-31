// Alle Fristen gelten an der Wanduhr in Wien, egal in welcher Zeitzone der Code läuft. Später rechnen damit auch die
// Cloud Functions (UTC). Zeitpunkte sind Millisekunden, Tage sind Text wie '2027-03-13'.

export const ZEITZONE = 'Europe/Vienna'
export const STUNDE = 3_600_000
export const TAG = 24 * STUNDE

const wien = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZEITZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

function felder(ms: number) {
  const t = Object.fromEntries(wien.formatToParts(ms).map((p) => [p.type, p.value]))
  return { tag: `${t.year}-${t.month}-${t.day}`, uhr: `${t.hour}:${t.minute}`, sek: t.second }
}

export const tagVon = (ms: number) => felder(ms).tag
export const uhrVon = (ms: number) => felder(ms).uhr

/** Zeitpunkt zu einem Tag und einer Uhrzeit in Wien. Zweimal genähert, damit es auch um die Zeitumstellung stimmt. */
export function zeitpunkt(tag: string, uhr = '00:00'): number {
  const ziel = Date.parse(`${tag}T${uhr.length === 5 ? `${uhr}:00` : uhr}Z`)
  let ms = ziel
  for (let i = 0; i < 2; i++) {
    const f = felder(ms)
    ms += ziel - Date.parse(`${f.tag}T${f.uhr}:${f.sek}Z`)
  }
  return ms
}

export function plusTage(tag: string, n: number): string {
  return new Date(Date.parse(`${tag}T12:00:00Z`) + n * TAG).toISOString().slice(0, 10)
}

/** 0 = Sonntag bis 6 = Samstag */
export const wochentag = (tag: string) => new Date(`${tag}T12:00:00Z`).getUTCDay()

/** Der erste Samstag, der mindestens `abstand` Tage nach `tag` liegt. */
export function samstagNach(tag: string, abstand: number): string {
  const t = plusTage(tag, abstand)
  return plusTage(t, (6 - wochentag(t) + 7) % 7)
}

/** Anmelden geht bis zum Vortag um 23:59:59. Ab diesem Zeitpunkt ist zu. */
export const anmeldeschluss = (datum: string) => zeitpunkt(datum, '00:00')

/** Beginn und Ende eines Abends. Endet er vor dem Einlass, ist der nächste Tag gemeint. */
export function abend(datum: string, einlass: string, ende: string) {
  return { von: zeitpunkt(datum, einlass), bis: zeitpunkt(ende <= einlass ? plusTage(datum, 1) : datum, ende) }
}
