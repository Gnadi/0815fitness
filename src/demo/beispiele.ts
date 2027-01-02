import { GRENZEN, type Artist, type Genre, type Inhalt } from '../shared/lineup'
import type { StilId } from '../shared/stile'

// Erfundene Artists und Line-ups. Auch Startseite und Investorenseite nehmen sie, deshalb steht hier nichts von der Welt der Demo.

export const LEER: Inhalt = { titel: '', satz: '', genres: [], artists: [], crew: [''], stil: 'haende', farbe: 0 }

const artists = (kopf: string[], rest: string[]): Artist[] => [...kopf.map((name) => ({ name, headliner: true })), ...rest.map((name) => ({ name, headliner: false }))]
const inhalt = (titel: string, satz: string, genres: Genre[], kopf: string[], rest: string[], crew: string[], stil: StilId, farbe: number): Inhalt =>
  ({ titel, satz, genres, artists: artists(kopf, rest), crew, stil, farbe })

export const NACHTSCHICHT = inhalt('Nachtschicht', 'Techno ab 145 BPM, bis um drei das Licht angeht.', ['Hard Techno', 'Techno'], ['Kaltstart Kathi'], ['Kessel Neun', 'Betonfee', 'Rotlicht Ruth', 'Schraubstock', 'Nora Nebelhorn'], ['Lena', 'Jakob'], 'echo', 0)
export const SINGEN = inhalt('Alle singen mit', 'Deutschrap und Pop, bei dem alle den Text können.', ['Deutschrap', 'Pop'], ['Yung Zwetschke', 'Lilli Lametta'], ['Mc Semmel', 'Plan Zeh', 'Kapuzen Klaus', 'Gloss Gloria'], ['Mira'], 'haende', 0)
export const HERZ = inhalt('Herz auf 174', 'Drum and Bass von melodisch bis zum Umfallen.', ['Drum and Bass'], ['Föhnsturm'], ['Amen Ahoi', 'Rollbrett Rita', 'Bassgeige', 'Onkel Basslinie'], ['Emir', 'Zoe'], 'chrom', 1)
export const SONNE = inhalt('Sonne ab zehn', 'Afro House und Melodien, die sich Zeit lassen.', ['Afro House', 'House'], ['Okoumé Nord'], ['Wüstenradio', 'Amadi Mondlicht', 'Kalimba Kartell', 'Marillenmond', 'Seeblick'], ['Valentina'], 'tor', 0)
export const ROSA = inhalt('Alles in Rosa', 'Trance und Hyperpop, zu denen niemand cool dreinschauen muss.', ['Trance', 'Hyperpop'], ['Trixi Trancefee', 'Cyberkeks'], ['Lasertante', 'Glitzerkreisel', 'Handy Mandy', 'Diskobert'], ['Aylin', 'Klara', 'Paul'], 'chrom', 0)
export const RAGE = inhalt('Moshpit Mittwoch', 'Rage-Rap ohne Pause. Am Samstag, der Name bleibt trotzdem.', ['Rap'], ['Rage Rosi', 'Lil Leberkas'], ['Blackout Benni', 'Sirenenkind', 'Kid Kaputt', 'Blechdach'], ['Luis'], 'echo', 1)
export const LEISE = inhalt('Laut und leise', 'Indie zum Tanzen und zum Heulen.', ['Indie', 'Pop'], ['Fahrrad ohne Licht'], ['Nasse Haare', 'Sommer am Damm', 'Ruhetag Montag', 'Kuschelkurve'], ['Hanna', 'Felix'], 'aura', 1)
export const KANTE = inhalt('Volle Kante', 'Hardstyle von Anfang bis Ende.', ['Hardstyle'], ['Abrissbirgit'], ['Kickstarter Karl', 'Mosergeist', 'Hartholz', 'Donnerbalken'], ['Tobi'], 'haende', 2)
export const GOLD = inhalt('Goldene Stunde', 'House, das nach Terrasse klingt.', ['House'], ['Luca Liegestuhl'], ['Paolo Parkett', 'Fön & Flamingo', 'Terrassentür', 'Zweite Kugel Eis'], ['Sophie', 'Noah'], 'aura', 0)
export const KLASSE = inhalt('Klassentreffen', 'Mona Mitternacht und alle, die mit Melodie weitermachen.', ['Techno'], ['Mona Mitternacht'], ['Halb Vier Früh', 'Ostbahnsteig', 'Zuckerbeton', 'Stahlblume Süd'], ['Elias', 'Amra'], 'tor', 1)

/** Beispiele für die Startseite, solange man selbst noch nichts getippt hat. */
export const BEISPIELE = [SINGEN, ROSA, SONNE, NACHTSCHICHT, GOLD]

/** Namen, die beim Tippen vorgeschlagen werden, damit es keine drei Schreibweisen gibt. */
export const NAMEN: Record<Genre, string[]> = {
  Techno: ['Mona Mitternacht', 'Halb Vier Früh', 'Ostbahnsteig', 'Zuckerbeton', 'Stahlblume Süd', 'Schotterweg'],
  'Hard Techno': ['Kaltstart Kathi', 'Kessel Neun', 'Betonfee', 'Rotlicht Ruth', 'Schraubstock', 'Nora Nebelhorn', 'Tante Turbo'],
  House: ['Luca Liegestuhl', 'Paolo Parkett', 'Fön & Flamingo', 'Terrassentür', 'Zweite Kugel Eis', 'Salon Sonnenstich'],
  'Afro House': ['Okoumé Nord', 'Wüstenradio', 'Amadi Mondlicht', 'Kalimba Kartell', 'Marillenmond'],
  Trance: ['Trixi Trancefee', 'Lasertante', 'Glitzerkreisel', 'Regenbogenrutsche', 'Milchstrasse 7'],
  'Drum and Bass': ['Föhnsturm', 'Amen Ahoi', 'Rollbrett Rita', 'Bassgeige', 'Onkel Basslinie'],
  Hardstyle: ['Abrissbirgit', 'Kickstarter Karl', 'Mosergeist', 'Hartholz', 'Donnerbalken'],
  Deutschrap: ['Yung Zwetschke', 'Mc Semmel', 'Plan Zeh', 'Kapuzen Klaus', 'Die Hausmeisterin', 'Kleiner Brauner', 'Blockflöte 4020', 'Pfandflasche'],
  Rap: ['Rage Rosi', 'Lil Leberkas', 'Blackout Benni', 'Sirenenkind', 'Kid Kaputt', 'Blechdach'],
  Afrobeats: ['Ada Ananas', 'Kola Komet', 'Savanna Späti', 'Glühwürm', 'Palmwein Paul'],
  Pop: ['Lilli Lametta', 'Gloss Gloria', 'Kaugummi Katja', 'Frau Hofrat', 'Lack und Liebe', 'Spiegelei'],
  Hyperpop: ['Cyberkeks', 'Handy Mandy', 'Pixelprinzessin', 'Diskobert', 'Kaltwelle Kevin'],
  Indie: ['Fahrrad ohne Licht', 'Nasse Haare', 'Sommer am Damm', 'Ruhetag Montag', 'Kuschelkurve', 'Zimmer mit Aussicht'],
  Latin: ['Limón y Linz', 'Calle Kartoffel', 'Señorita Sauer', 'Tropico Toni', 'Mango Mafia'],
}
export const ALLE_NAMEN = [...new Set(Object.values(NAMEN).flat())].sort((a, b) => a.localeCompare(b, 'de'))

/** Vorschläge zum Antippen: passend zum Getippten, sonst zu den gewählten Genres und den schon gesetzten Artists. */
export function vorschlaege(i: Inhalt, text: string, anzahl = 6): string[] {
  const da = new Set(i.artists.map((a) => a.name.toLocaleLowerCase('de-AT')))
  const offen = (n: string) => !da.has(n.toLocaleLowerCase('de-AT'))
  const q = text.trim().toLocaleLowerCase('de-AT')
  if (q) {
    const treffer = ALLE_NAMEN.filter((n) => offen(n) && n.toLocaleLowerCase('de-AT').includes(q))
    return treffer.sort((a, b) => Number(b.toLocaleLowerCase('de-AT').startsWith(q)) - Number(a.toLocaleLowerCase('de-AT').startsWith(q))).slice(0, anzahl)
  }
  const verwandt = (Object.keys(NAMEN) as Genre[]).filter((g) => i.genres.includes(g) || NAMEN[g].some((n) => da.has(n.toLocaleLowerCase('de-AT'))))
  const listen = (verwandt.length ? verwandt : (['Deutschrap', 'Hard Techno', 'Drum and Bass', 'Pop', 'House', 'Rap'] as Genre[])).map((g) => NAMEN[g].filter(offen))
  const aus: string[] = []
  for (let k = 0; aus.length < anzahl && k < GRENZEN.artistsMax * 2; k++) for (const l of listen) if (l[k] && !aus.includes(l[k]) && aus.length < anzahl) aus.push(l[k])
  return aus
}
