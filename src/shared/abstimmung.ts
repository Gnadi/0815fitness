import type { Lineup } from './lineup'

/** Ein freier Abend im Club, um den sich Line-ups bewerben. */
export interface Termin {
  id: string
  datum: string
  einlass: string
  ende: string
  /** Bis dahin wird abgestimmt. */
  endetAm: number
  /** So viele Stimmen, und der Abend ist sofort vergeben. */
  ziel: number
  /** So viele braucht das beliebteste Line-up mindestens, wenn am Ende niemand das Ziel erreicht hat. */
  mindestens: number
  lineupId: string | null
}

export interface Stand { termine: Termin[]; lineups: Lineup[] }
export type StimmFehler = 'gibt_es_nicht' | 'zu' | 'schon_abgestimmt' | 'nicht_abgestimmt'
export type Ergebnis<T, F extends string> = { ok: true; wert: T } | { ok: false; fehler: F }
export const gut = <T>(wert: T) => ({ ok: true as const, wert })
export const nein = <F extends string>(fehler: F) => ({ ok: false as const, fehler })

/** Wer nach dem Ziel noch dazukommt, erfährt so von der Anmeldung. Deshalb bleibt die Abstimmung bis zur Veröffentlichung offen. */
function nimmtStimmen(l: Lineup, termine: Termin[], jetzt: number) {
  if (l.status === 'erreicht') return true
  const t = termine.find((x) => x.id === l.terminId)
  return l.status === 'offen' && !!t && jetzt < t.endetAm
}

/** Vergibt einen Abend. Die anderen Line-ups ziehen mit ihren Stimmen zum nächsten freien Termin weiter. */
function vergib(s: Stand, termin: Termin, lineupId: string, jetzt: number): Stand {
  const termine = s.termine.map((t) => (t.id === termin.id ? { ...t, lineupId } : t))
  const naechster = termine.filter((t) => !t.lineupId && t.endetAm > jetzt).sort((a, b) => a.datum.localeCompare(b.datum))[0]
  return {
    termine,
    lineups: s.lineups.map((l) => {
      if (l.id === lineupId) return { ...l, status: 'erreicht', erreichtAm: jetzt }
      if (l.terminId !== termin.id || l.status !== 'offen') return l
      return naechster ? { ...l, terminId: naechster.id } : { ...l, status: 'abgelaufen' }
    }),
  }
}

/** Wer beim Umziehen schon genug Stimmen mitbringt, bekommt den nächsten Abend gleich. */
function vergibAlleErreichten(s: Stand, jetzt: number): Stand {
  for (const t of [...s.termine].sort((a, b) => a.datum.localeCompare(b.datum))) {
    if (s.termine.find((x) => x.id === t.id)!.lineupId || jetzt >= t.endetAm) continue
    const erste = s.lineups.find((l) => l.status === 'offen' && l.terminId === t.id && l.stimmen.length >= t.ziel)
    if (erste) return vergibAlleErreichten(vergib(s, t, erste.id, jetzt), jetzt)
  }
  return s
}

export function stimme(s: Stand, lineupId: string, uid: string, jetzt: number): Ergebnis<Stand, StimmFehler> {
  const l = s.lineups.find((x) => x.id === lineupId)
  if (!l) return nein('gibt_es_nicht')
  if (!nimmtStimmen(l, s.termine, jetzt)) return nein('zu')
  if (l.stimmen.includes(uid)) return nein('schon_abgestimmt')
  const neu = { ...s, lineups: s.lineups.map((x) => (x.id === lineupId ? { ...x, stimmen: [...x.stimmen, uid] } : x)) }
  return gut(vergibAlleErreichten(neu, jetzt))
}

/** Eine zurückgenommene Stimme macht einen vergebenen Abend nicht rückgängig. */
export function nimmZurueck(s: Stand, lineupId: string, uid: string, jetzt: number): Ergebnis<Stand, StimmFehler> {
  const l = s.lineups.find((x) => x.id === lineupId)
  if (!l) return nein('gibt_es_nicht')
  if (!nimmtStimmen(l, s.termine, jetzt)) return nein('zu')
  if (!l.stimmen.includes(uid)) return nein('nicht_abgestimmt')
  return gut({ ...s, lineups: s.lineups.map((x) => (x.id === lineupId ? { ...x, stimmen: x.stimmen.filter((u) => u !== uid) } : x)) })
}

/** Nach dem Ende der Abstimmung gewinnt das beliebteste Line-up mit genug Stimmen. Bei Gleichstand zählt, wer früher eingereicht hat. */
export function werteAus(s: Stand, jetzt: number): Stand {
  for (const t of [...s.termine].sort((a, b) => a.datum.localeCompare(b.datum))) {
    if (t.lineupId || jetzt < t.endetAm) continue
    const bewerber = s.lineups.filter((l) => l.status === 'offen' && l.terminId === t.id)
    if (!bewerber.length) continue
    const beste = [...bewerber].sort((a, b) => b.stimmen.length - a.stimmen.length || a.eingereichtAm - b.eingereichtAm)[0]
    if (beste.stimmen.length >= t.mindestens) s = vergib(s, t, beste.id, jetzt)
    else s = { ...s, lineups: s.lineups.map((l) => (bewerber.includes(l) ? { ...l, status: 'abgelaufen' } : l)) }
  }
  return vergibAlleErreichten(s, jetzt)
}
