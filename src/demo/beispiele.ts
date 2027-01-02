import { GRENZEN, type Artist, type Genre, type Inhalt } from '../shared/lineup'
import type { StilId } from '../shared/stile'

// Erfundene Artists und Line-ups. Auch Startseite und Investorenseite nehmen sie, deshalb steht hier nichts von der Welt der Demo.

export const LEER: Inhalt = { titel: '', satz: '', genres: [], artists: [], crew: [''], stil: 'haende', farbe: 0 }

const artists = (kopf: string[], rest: string[]): Artist[] => [...kopf.map((name) => ({ name, headliner: true })), ...rest.map((name) => ({ name, headliner: false }))]
const inhalt = (titel: string, satz: string, genres: Genre[], kopf: string[], rest: string[], crew: string[], stil: StilId, farbe: number): Inhalt =>
  ({ titel, satz, genres, artists: artists(kopf, rest), crew, stil, farbe })

export const NACHTSCHICHT = inhalt('Nachtschicht', 'Techno ab 145 BPM, bis um drei das Licht angeht.', ['Hard Techno', 'Techno'], ['Rhea Volt'], ['FRKTN', 'Dasha Rauh', 'Hexa 909', 'Tara Volk', 'Skadi K'], ['Lena', 'Jakob'], 'echo', 0)
export const SINGEN = inhalt('Alle singen mit', 'Deutschrap und Pop, bei dem alle den Text können.', ['Deutschrap', 'Pop'], ['Yuna Blau', 'Niko44'], ['Levi Nacht', 'Nela June', 'Selin Roh', 'Romy Fern'], ['Mira'], 'haende', 0)
export const HERZ = inhalt('Herz auf 174', 'Drum and Bass von melodisch bis zum Umfallen.', ['Drum and Bass'], ['Low Harbour'], ['Tessa Flux', 'Juno Breaks', 'Mako Reeve', 'Kestrel & Roe'], ['Emir', 'Zoe'], 'chrom', 1)
export const SONNE = inhalt('Sonne ab zehn', 'Afro House und Melodien, die sich Zeit lassen.', ['Afro House', 'House'], ['Idris Vela'], ['Sahel Drive', 'Zuri Anoma', 'Nuru Vale', 'Tembo Lane', 'Nalani Sol'], ['Valentina'], 'tor', 0)
export const ROSA = inhalt('Alles in Rosa', 'Trance und Hyperpop, schnell und süß.', ['Trance', 'Hyperpop'], ['Glosskid', 'Kira Halo'], ['Luma 99', 'Pixie404', 'Cherry Modem', 'bbyglitch'], ['Aylin', 'Klara', 'Paul'], 'chrom', 0)
export const RAGE = inhalt('Moshpit', 'Rage-Rap ohne Pause.', ['Rap'], ['Kid Ozon', 'Zay Chrome'], ['Lil Komet', 'Deadline Boy', 'Ozzy Slate', 'Sad Milo'], ['Luis'], 'echo', 1)
export const LEISE = inhalt('Laut und leise', 'Indie zum Tanzen und zum Heulen.', ['Indie', 'Pop'], ['Hotel Minerva'], ['Letzte Tram', 'Paula im Regen', 'Lido Blau', 'Novembersonne'], ['Hanna', 'Felix'], 'aura', 1)
export const KANTE = inhalt('Endgegner', 'Hardstyle von Anfang bis Ende.', ['Hardstyle'], ['Obsidian Rush'], ['Hardveil', 'Titanox', 'Kickfury', 'Raw Tempest'], ['Tobi'], 'haende', 2)
export const GOLD = inhalt('Goldene Stunde', 'House, das nach Terrasse klingt.', ['House'], ['Nino Lazare'], ['Casa Milu', 'Mina Solei', 'Fior & Blake', 'Otis Marlo'], ['Sophie', 'Noah'], 'aura', 0)
export const KLASSE = inhalt('Klassentreffen', 'Techno mit viel Melodie.', ['Techno'], ['Tilda Rook'], ['Ivo Tarn', 'Distrikt 40', 'Lene Astor', 'Mirel Voss'], ['Elias', 'Amra'], 'tor', 1)

/** Beispiele für die Startseite, solange man selbst noch nichts getippt hat. */
export const BEISPIELE = [SINGEN, ROSA, SONNE, NACHTSCHICHT, GOLD]

/** Namen, die beim Tippen vorgeschlagen werden, damit es keine drei Schreibweisen gibt. */
export const NAMEN: Record<Genre, string[]> = {
  Techno: ['Tilda Rook', 'Ivo Tarn', 'Distrikt 40', 'Lene Astor', 'Mirel Voss', 'Ansa Kold'],
  'Hard Techno': ['Rhea Volt', 'FRKTN', 'Dasha Rauh', 'Hexa 909', 'Tara Volk', 'Skadi K', 'Nika Stahl'],
  House: ['Nino Lazare', 'Casa Milu', 'Mina Solei', 'Fior & Blake', 'Otis Marlo', 'Salon Riva'],
  'Afro House': ['Idris Vela', 'Sahel Drive', 'Zuri Anoma', 'Nuru Vale', 'Tembo Lane', 'Nalani Sol'],
  Trance: ['Kira Halo', 'Luma 99', 'Trixie Vega', 'Yuki Aurel', 'Iris Delay'],
  'Drum and Bass': ['Low Harbour', 'Tessa Flux', 'Juno Breaks', 'Mako Reeve', 'Kestrel & Roe', 'Nite Drift'],
  Hardstyle: ['Obsidian Rush', 'Hardveil', 'Titanox', 'Kickfury', 'Raw Tempest', 'Maxx Torque'],
  Deutschrap: ['Yuna Blau', 'Niko44', 'Levi Nacht', 'Selin Roh', 'Sami 4020', 'Lio Kante', 'Tarek Blanco', 'Nura Leon'],
  Rap: ['Kid Ozon', 'Zay Chrome', 'Lil Komet', 'Deadline Boy', 'Ozzy Slate', 'Sad Milo', 'Viper SZN'],
  Afrobeats: ['Ada Lumi', 'Kola Rayne', 'Temi Gold', 'Bayo Lux', 'Tolu Skye'],
  Pop: ['Nela June', 'Romy Fern', 'Lilly Arden', 'Lotte Lenz', 'Ella Morgen', 'Frida Vale'],
  Hyperpop: ['Glosskid', 'Pixie404', 'Cherry Modem', 'bbyglitch', 'Softboy.zip', '2hot2cry'],
  Indie: ['Hotel Minerva', 'Letzte Tram', 'Paula im Regen', 'Lido Blau', 'Novembersonne', 'Balkon Nord', 'Kino Apollo'],
  Latin: ['La Mireya', 'Dalia Fuego', 'Tito Brisa', 'Luna Carmin', 'Mar y Neon'],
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
