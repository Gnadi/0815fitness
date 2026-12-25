// Das erfundene Taxiunternehmen der Demo. Namen, Kennzeichen und Preise sind Beispiele.
import type { Wagen } from '../shared/auto'
import type { Betriebstarif, Gebietsregel, TagNacht } from '../shared/tarif'

export const BETRIEB = {
  name: 'Taxi Donaukiesel',
  ort: 'Linz',
  telefon: '0732 00 00 00',
  /** Steht am Schild, bevor jemand einen Abholort nennt. Legt der Betrieb selbst fest. */
  ueblicheWartezeit: '5 bis 15 Minuten',
  /** Ziele, die neue Fahrgäste zuerst sehen. Wer schon gefahren ist, sieht die eigenen davor. */
  ziele: ['klinikum', 'bahnhof', 'flughafen', 'pluscity'],
}

export const KOLLEGEN = [
  { id: 'ayla', name: 'Ayla', auto: 'Škoda Superb', modell: 'kombi', farbe: 'silber', kennzeichen: 'L DEMO 1', plaetze: 4, ortId: 'bahnhof' },
  { id: 'bogdan', name: 'Bogdan', auto: 'VW Touran', modell: 'kleinvan', farbe: 'schwarz', kennzeichen: 'L DEMO 2', plaetze: 6, ortId: 'designcenter' },
  { id: 'christa', name: 'Christa', auto: 'VW ID.4', modell: 'suv', farbe: 'weiss', kennzeichen: 'L DEMO 3', plaetze: 4, ortId: 'jku' },
  { id: 'deniz', name: 'Deniz', auto: 'Mercedes E-Klasse', modell: 'limousine', farbe: 'schwarz', kennzeichen: 'L DEMO 4', plaetze: 4, ortId: 'stahlwelt' },
] as const satisfies readonly (Wagen & Record<string, unknown>)[]

/**
 * Mindestentgelte für bestellte Fahrten in Linz, Fassung vom 13.6.2022. ÜBERHOLT: Seit 10.2.2025 gilt ein neuer
 * Tarif, dessen Mindestentgelte uns noch fehlen. Für die Demo genügt der Aufbau, vor echten Fahrten müssen die
 * aktuellen Beträge hinein (docs/PLAN.md, Abschnitt 5).
 */
const LINZ_2022: TagNacht = {
  tag: { grund: 710, je100m: 17, weitAb: 5000, je100mWeit: 15 },
  nacht: { grund: 790, je100m: 19, weitAb: 5000, je100mWeit: 16 },
}

/** In Linz gilt das Mindestentgelt. Führt die Fahrt aus der Stadt hinaus, ist der Preis frei vereinbar. */
export const gebietsregel = (ganzInLinz: boolean): Gebietsregel => (ganzInLinz ? { art: 'mindest', staffel: LINZ_2022 } : { art: 'frei' })

export const TARIF: Betriebstarif = {
  version: 'beispiel-1',
  staffel: {
    tag: { grund: 760, je100m: 19, weitAb: 5000, je100mWeit: 17 },
    nacht: { grund: 840, je100m: 21, weitAb: 5000, je100mWeit: 18 },
  },
  pauschalen: [
    { orte: ['bahnhof', 'flughafen'], betrag: 3400 },
    { orte: ['hauptplatz', 'flughafen'], betrag: 3700 },
  ],
  grossraum: 500,
}
