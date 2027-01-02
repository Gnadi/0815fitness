import { GRENZEN, type Inhalt } from '../../shared/lineup'
import { ALLE_NAMEN } from '../../demo/beispiele'

const gleich = (a: string, b: string) => a.toLocaleLowerCase('de-AT') === b.toLocaleLowerCase('de-AT')
export const schonDa = (i: Inhalt, name: string) => i.artists.some((a) => gleich(a.name, name.trim()))

/** Setzt einen Artist aufs Plakat. Der erste wird Headliner. Bekannte Namen bekommen ihre übliche Schreibweise. */
export function mitArtist(i: Inhalt, roh: string): Inhalt {
  const text = roh.trim().replace(/\s+/g, ' ').slice(0, GRENZEN.artist)
  if (!text || schonDa(i, text) || i.artists.length >= GRENZEN.artistsMax) return i
  const name = ALLE_NAMEN.find((n) => gleich(n, text)) ?? text
  return { ...i, artists: [...i.artists, { name, headliner: !i.artists.length }] }
}
export function verschiebe<T>(liste: T[], von: number, nach: number): T[] {
  if (nach < 0 || nach >= liste.length) return liste
  const neu = [...liste]
  neu.splice(nach, 0, ...neu.splice(von, 1))
  return neu
}
