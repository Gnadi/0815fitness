import { GRENZEN, type Artist, type Genre, type Inhalt, type Lineup } from '../shared/lineup'
import { anmelden, type Nacht } from '../shared/nacht'
import type { StilId } from '../shared/stile'
import { abend, samstagNach, TAG, tagVon, zeitpunkt } from '../shared/zeit'
import { gastName, neueTermine, type Welt } from './welt'

// Beispieldaten für den Showcase. Die Artists gibt es wirklich, Mitglieder, Nächte und Stimmen sind erfunden.

export const VERSION = 3

export const LEER: Inhalt = { titel: '', satz: '', genres: [], artists: [], crew: [''], stil: 'haende', farbe: 0 }

const artists = (kopf: string[], rest: string[]): Artist[] => [...kopf.map((name) => ({ name, headliner: true })), ...rest.map((name) => ({ name, headliner: false }))]
const inhalt = (titel: string, satz: string, genres: Genre[], kopf: string[], rest: string[], crew: string[], stil: StilId, farbe: number): Inhalt =>
  ({ titel, satz, genres, artists: artists(kopf, rest), crew, stil, farbe })

const NACHTSCHICHT = inhalt('Nachtschicht', 'Techno ab 145 BPM, bis um drei das Licht angeht.', ['Hard Techno', 'Techno'], ['Sara Landry'], ['Novah', 'Klangkuenstler', 'Holy Priest', 'Kobosil', 'Nico Moreno'], ['Lena', 'Jakob'], 'echo', 0)
const WIEN = inhalt('Wien kommt nach Linz', 'Deutschrap und Pop, bei dem alle mitsingen können.', ['Deutschrap', 'Pop'], ['Bibiza', 'Ski Aggu'], ['Eli Preiss', 'Makko', 'Pashanim', '6euroneunzig'], ['Mira'], 'haende', 0)
const HERZ = inhalt('Herz auf 174', 'Drum and Bass von melodisch bis zum Umfallen.', ['Drum and Bass'], ['Sub Focus'], ['Dimension', 'Camo & Krooked', 'Netsky', 'Chase & Status'], ['Emir', 'Zoe'], 'chrom', 1)
const SONNE = inhalt('Sonne ab zehn', 'Afro House und Melodien, die sich Zeit lassen.', ['Afro House', 'House'], ['Black Coffee'], ['Hugel', 'Pegassi', 'Caiiro', 'Da Capo', 'Swimming Paul'], ['Valentina'], 'tor', 0)
const ROSA = inhalt('Alles in Rosa', 'Trance und Hyperpop, zu denen niemand cool dreinschauen muss.', ['Trance', 'Hyperpop'], ['Marlon Hoffstadt', 'horsegiirL'], ['MCR-T', 'DJ Gigola', 'Ely Oaks', 'BUNT.'], ['Aylin', 'Klara', 'Paul'], 'chrom', 0)
const RAGE = inhalt('Moshpit Mittwoch', 'Rage-Rap ohne Pause. Am Samstag, der Name bleibt trotzdem.', ['Rap'], ['Ken Carson', 'Yeat'], ['Destroy Lonely', 'EsDeeKid', 'Don Toliver', 'Gunna'], ['Luis'], 'echo', 1)
const LEISE = inhalt('Laut und leise', 'Indie zum Tanzen und zum Heulen.', ['Indie', 'Pop'], ['Fontaines D.C.'], ['Lorde', 'Tom Odell', 'Berq', 'Zartmann'], ['Hanna', 'Felix'], 'aura', 1)
const KANTE = inhalt('Volle Kante', 'Hardstyle von Anfang bis Ende.', ['Hardstyle'], ['Headhunterz'], ['Rooler', 'Sefa', 'Sub Zero Project', 'Angerfist'], ['Tobi'], 'haende', 2)
const GOLD = inhalt('Goldene Stunde', 'House, das nach Terrasse klingt.', ['House'], ['Dom Dolla'], ['Fisher', 'John Summit', 'James Hype', 'Vintage Culture'], ['Sophie', 'Noah'], 'aura', 0)
const KLASSE = inhalt('Klassentreffen', 'Paul Kalkbrenner und alle, die mit Melodie weitermachen.', ['Techno'], ['Paul Kalkbrenner'], ['Charlotte de Witte', 'Amelie Lens', 'Anyma', 'I Hate Models'], ['Elias', 'Amra'], 'tor', 1)

/** Beispiele für die Startseite, solange man selbst noch nichts getippt hat. */
export const BEISPIELE = [WIEN, ROSA, SONNE, NACHTSCHICHT, GOLD]

/** Namen, die beim Tippen vorgeschlagen werden, damit es keine drei Schreibweisen gibt. */
export const NAMEN: Record<Genre, string[]> = {
  Techno: ['Charlotte de Witte', 'Amelie Lens', 'Paul Kalkbrenner', 'Anyma', 'Ben Klock', 'Reinier Zonneveld'],
  'Hard Techno': ['Sara Landry', 'Novah', 'Klangkuenstler', 'Holy Priest', 'Nico Moreno', 'I Hate Models', 'Kobosil'],
  House: ['Dom Dolla', 'Fisher', 'John Summit', 'James Hype', 'Vintage Culture', 'Hugel'],
  'Afro House': ['Black Coffee', 'Caiiro', 'Da Capo', 'Enoo Napa', 'Pegassi'],
  Trance: ['Marlon Hoffstadt', 'Armin van Buuren', 'DJ Gigola', 'BUNT.', 'Ely Oaks'],
  'Drum and Bass': ['Sub Focus', 'Dimension', 'Camo & Krooked', 'Netsky', 'Chase & Status'],
  Hardstyle: ['Headhunterz', 'Rooler', 'Sefa', 'Sub Zero Project', 'Angerfist'],
  Deutschrap: ['Ski Aggu', 'Bibiza', 'Pashanim', 'Makko', 'Ikkimel', 'SSIO', 'OG Keemo', 'Bonez MC', 'RAF Camora', 'Luciano'],
  Rap: ['Don Toliver', 'Ken Carson', 'Yeat', 'Gunna', 'Central Cee', 'Denzel Curry', 'EsDeeKid'],
  Afrobeats: ['Burna Boy', 'Rema', 'Tyla', 'Ayra Starr', 'Asake'],
  Pop: ['Chappell Roan', 'Zara Larsson', 'Nina Chuba', 'Eli Preiss', 'Zartmann', 'Lorde'],
  Hyperpop: ['Charli xcx', 'horsegiirL', 'Brutalismus 3000', '6euroneunzig', 'Ashnikko'],
  Indie: ['Fontaines D.C.', 'Kraftklub', 'AnnenMayKantereit', 'Giant Rooks', 'Tom Odell', 'Berq'],
  Latin: ['Bad Bunny', 'Karol G', 'Peso Pluma', 'Rauw Alejandro', 'Feid'],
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

const stimmen = (id: string, n: number) => Array.from({ length: n }, (_, k) => `g${id}-${k}`)
const schluessel = (id: string, k: number) => `demo${id.replace(/[^a-z0-9]/g, '')}${String(k).padStart(4, '0')}`

/** Füllt eine Nacht mit Gästen, bis sie voll ist, und stellt `warten` Leute auf die Warteliste. */
function fuelle(n: Nacht, l: Lineup, plaetze: number, warten: number, jetzt: number): Nacht {
  let k = 0
  const belegt = () => n.anmeldungen.reduce((s, a) => s + (a.status === 'warteliste' ? 0 : a.begleitung ? 2 : 1), 0)
  const dazu = (begleitung: string) => {
    const uid = k ? l.stimmen[k] ?? `x${l.id}-${k}` : l.von
    const e = anmelden({ ...n, status: 'veroeffentlicht', vorsprungBis: 0 }, { ...l, status: 'geplant' }, { uid, name: k ? gastName(k * 13 + l.id.length) : l.crew[0], begleitung }, jetzt + k * 60_000, schluessel(l.id, k))
    if (e.ok) n = { ...n, anmeldungen: e.wert.anmeldungen }
    k++
  }
  while (belegt() < plaetze) dazu(k % 3 === 0 && plaetze - belegt() >= 2 ? gastName(k * 17 + 5) : '')
  for (let w = 0; w < warten; w++) dazu('')
  return n
}

export function neueWelt(jetzt: number): Welt {
  const heute = tagVon(jetzt)
  // Der Showcase beginnt immer um 18 Uhr, damit niemand mitten in der Nacht startet.
  const start = zeitpunkt(heute, '18:00')
  const tage = (d: string) => Math.round((Date.parse(d) - Date.parse(heute)) / TAG)
  const termine = neueTermine(heute, [32, 53, 81].map((n) => tage(samstagNach(heute, n))))
  const l = (id: string, i: Inhalt, terminId: string | null, n: number, vorTagen: number, status: Lineup['status'] = 'offen'): Lineup =>
    ({ ...i, id, von: `c-${id}`, status, terminId, stimmen: stimmen(id, n), eingereichtAm: start - vorTagen * TAG, erreichtAm: null })

  const naechste = samstagNach(heute, 6), letzte = samstagNach(heute, -20)
  const gold: Lineup = { ...l('goldene-stunde', GOLD, null, 163, 44, 'geplant'), erreichtAm: start - 16 * TAG }
  const klasse: Lineup = { ...l('klassentreffen', KLASSE, null, 171, 70, 'gespielt'), erreichtAm: start - 40 * TAG }
  const nacht = (x: Lineup, datum: string): Nacht => ({
    id: `n-${x.id}`, lineupId: x.id, datum, einlass: '21:00', ende: '03:00', kapazitaet: 150, plusEins: true, status: 'veroeffentlicht', vorsprungBis: start - 10 * TAG, anmeldungen: [],
  })
  const voll = fuelle(nacht(gold, naechste), gold, 150, 7, start - 12 * TAG)
  const war = fuelle(nacht(klasse, letzte), klasse, 150, 4, start - 35 * TAG)
  const { von } = abend(letzte, '21:00', '03:00')
  const gespielt: Nacht = {
    ...war, status: 'abgeschlossen',
    anmeldungen: war.anmeldungen.map((a, k) => (a.status === 'angemeldet' && k % 12 !== 7 ? { ...a, status: 'eingecheckt', eingechecktAm: von + ((k * 7) % 150) * 60_000 } : a)),
  }

  return {
    version: VERSION, jetzt: start, zufall: 20270313, name: '', rolle: 'gast', entwurf: LEER, termine,
    lineups: [
      l('nachtschicht', NACHTSCHICHT, 't1', 118, 17),
      l('wien-kommt-nach-linz', WIEN, 't1', 104, 12),
      l('herz-auf-174', HERZ, 't1', 87, 14),
      l('alles-in-rosa', ROSA, 't1', 131, 19),
      l('sonne-ab-zehn', SONNE, 't2', 46, 6),
      l('moshpit-mittwoch', RAGE, 't2', 39, 4),
      l('laut-und-leise', LEISE, 't2', 22, 2),
      { ...l('volle-kante', KANTE, null, 0, 0.1, 'eingereicht') },
      gold, klasse,
    ],
    naechte: [voll, gespielt], post: [], antwort: null, fehler: null,
  }
}
