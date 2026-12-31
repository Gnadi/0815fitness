import type { StilId } from './stile'

export const GENRES = ['Techno', 'Hard Techno', 'House', 'Afro House', 'Trance', 'Drum and Bass', 'Hardstyle', 'Deutschrap',
  'Rap', 'Afrobeats', 'Pop', 'Hyperpop', 'Indie', 'Latin'] as const
export type Genre = (typeof GENRES)[number]

export const GRENZEN = { artistsMin: 4, artistsMax: 8, headlinerMax: 2, genresMax: 3, crewMax: 4, titel: 40, satz: 70, artist: 40, name: 24, offene: 3 }

export interface Artist { name: string; headliner: boolean }

/** Alles, was auf dem Plakat steht. */
export interface Inhalt {
  titel: string
  satz: string
  genres: Genre[]
  artists: Artist[]
  /** Wer die Nacht zusammengestellt hat, die Creatorin oder der Creator zuerst. */
  crew: string[]
  stil: StilId
  farbe: number
}

export type LineupStatus = 'eingereicht' | 'offen' | 'erreicht' | 'geplant' | 'gespielt' | 'abgelaufen' | 'abgelehnt' | 'entfernt'

export interface Lineup extends Inhalt {
  id: string
  /** Konto, das die Nacht eingereicht hat. */
  von: string
  status: LineupStatus
  terminId: string | null
  /** Konten, die „Bin dabei“ gesagt haben. */
  stimmen: string[]
  eingereichtAm: number
  erreichtAm: number | null
}

export type InhaltFehler = 'titel' | 'zu_wenig_artists' | 'zu_viele_artists' | 'zu_viele_headliner' | 'doppelt' | 'artist_name' | 'genres' | 'crew' | 'satz'

/** Prüft ein Line-up. Dieselbe Prüfung läuft später am Server. */
export function pruefeInhalt(i: Inhalt): InhaltFehler[] {
  const f: InhaltFehler[] = []
  const namen = i.artists.map((a) => a.name.trim())
  if (!i.titel.trim() || i.titel.length > GRENZEN.titel) f.push('titel')
  if (i.satz.length > GRENZEN.satz) f.push('satz')
  if (namen.length < GRENZEN.artistsMin) f.push('zu_wenig_artists')
  if (namen.length > GRENZEN.artistsMax) f.push('zu_viele_artists')
  if (namen.some((n) => !n || n.length > GRENZEN.artist)) f.push('artist_name')
  if (new Set(namen.map((n) => n.toLocaleLowerCase('de-AT'))).size !== namen.length) f.push('doppelt')
  if (i.artists.filter((a) => a.headliner).length > GRENZEN.headlinerMax) f.push('zu_viele_headliner')
  if (!i.genres.length || i.genres.length > GRENZEN.genresMax || i.genres.some((g) => !GENRES.includes(g))) f.push('genres')
  if (!i.crew.length || i.crew.length > GRENZEN.crewMax || i.crew.some((c) => !c.trim() || c.length > GRENZEN.name)) f.push('crew')
  return f
}
