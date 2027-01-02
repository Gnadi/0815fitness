import type { Inhalt, Lineup } from '../shared/lineup'
import { anmelden, type Nacht } from '../shared/nacht'
import { abend, samstagNach, TAG, tagVon, zeitpunkt } from '../shared/zeit'
import { GOLD, HERZ, KANTE, KLASSE, LEER, LEISE, NACHTSCHICHT, RAGE, ROSA, SINGEN, SONNE } from './beispiele'
import { gastName, neueTermine, type Welt } from './welt'

// Beispieldaten für den Showcase. Artists, Mitglieder, Nächte und Stimmen sind erfunden.

export const VERSION = 4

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
      l('alle-singen-mit', SINGEN, 't1', 104, 12),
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
