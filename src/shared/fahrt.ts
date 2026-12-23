// Der Ablauf einer Fahrt als Zustandsautomat. Oberfläche und (ab Phase 3) Cloud Functions ändern eine Fahrt
// nur über `wende`. Was hier nicht erlaubt ist, gibt es nicht.
import type { Preis } from './tarif'

export type Status =
  | 'angefragt' | 'vorschlag' | 'angenommen' | 'geplant' | 'unterwegs' | 'da' | 'fahrt' | 'fertig'
  | 'abgelehnt' | 'abgelaufen' | 'zurueckgezogen' | 'storniert' | 'nicht_erschienen'

export type Zahlungsart = 'bar' | 'karte'

/** Es gibt eine Beförderungspflicht; Ablehnen braucht deshalb einen Grund. */
export const ABLEHNGRUENDE = ['Bin gleich in Pause', 'Zu weit weg', 'Wagen passt nicht', 'Sicherheitsbedenken'] as const
export type Ablehngrund = (typeof ABLEHNGRUENDE)[number]

/** Steht das Auto, läuft eine Anfrage nach dieser Zeit ab. */
export const ANTWORTFRIST = 120_000

export interface Weitergabe {
  von: string
  /** Ein Kollege oder alle freien. */
  an: string | 'alle'
}

export interface Fahrt {
  id: string
  art: 'sofort' | 'vorbestellung' | 'telefon'
  status: Status
  startId: string
  zielId: string
  /** Bei der Bestellung vereinbart. Ändert sich nur durch einen Vorschlag, den der Fahrgast bestätigt. */
  preis: Preis
  personen: number
  gast: { name: string; telefon: string; notiz: string }
  bestelltUm: number
  abholung: number
  /** Fahrer, die die Anfrage sehen und noch nicht geantwortet haben. */
  wartetAuf: string[]
  ablehnungen: { fahrerId: string; grund: Ablehngrund }[]
  fahrerId?: string
  vorschlag?: { fahrerId: string; abholung: number; preis: Preis }
  weitergabe?: Weitergabe
  zahlungsart?: Zahlungsart
  verlauf: { um: number; aktion: Aktion['typ']; wer: string }[]
}

export type Aktion =
  | { typ: 'annehmen'; fahrerId: string }
  | { typ: 'ablehnen'; fahrerId: string; grund: Ablehngrund }
  | { typ: 'vorschlagen'; fahrerId: string; abholung: number; preis: Preis }
  | { typ: 'vorschlagBestaetigen' }
  | { typ: 'zurueckziehen' }
  | { typ: 'ablaufen' }
  | { typ: 'losfahren'; fahrerId: string }
  | { typ: 'angekommen'; fahrerId: string }
  | { typ: 'einsteigen'; fahrerId: string }
  | { typ: 'beenden'; fahrerId: string; zahlungsart: Zahlungsart }
  | { typ: 'stornieren' }
  | { typ: 'nichtErschienen'; fahrerId: string }
  | { typ: 'weitergeben'; fahrerId: string; an: string | 'alle' }
  | { typ: 'weitergabeZuruecknehmen'; fahrerId: string }
  | { typ: 'uebernehmen'; fahrerId: string }

export const OFFEN: readonly Status[] = ['angefragt', 'vorschlag', 'angenommen', 'geplant', 'unterwegs', 'da', 'fahrt']
/** In diesen Zuständen ist ein Fahrer mit genau dieser Fahrt beschäftigt. */
export const AKTIV: readonly Status[] = ['angenommen', 'unterwegs', 'da', 'fahrt']

export const istOffen = (f: Fahrt) => OFFEN.includes(f.status)
export const istAktiv = (f: Fahrt) => AKTIV.includes(f.status)
/** Erst ab der Anfahrt sieht der Fahrgast das Auto. Vorher ließe sich der Fahrer orten. */
export const zeigtStandort = (f: Fahrt) => f.status === 'unterwegs' || f.status === 'da' || f.status === 'fahrt'

const WEITERGEBBAR: readonly Status[] = ['angenommen', 'geplant', 'unterwegs']

/** Wendet eine Aktion an. Gibt null zurück, wenn sie in diesem Zustand oder für diese Person nicht erlaubt ist. */
export function wende(f: Fahrt, a: Aktion, jetzt: number): Fahrt | null {
  const eigene = 'fahrerId' in a && a.fahrerId === f.fahrerId
  const gefragt = 'fahrerId' in a && f.wartetAuf.includes(a.fahrerId)
  const weiter = (aenderung: Partial<Fahrt>): Fahrt => ({
    ...f, ...aenderung, verlauf: [...f.verlauf, { um: jetzt, aktion: a.typ, wer: 'fahrerId' in a ? a.fahrerId : a.typ === 'ablaufen' ? 'system' : 'gast' }],
  })
  const bestaetigt = (fahrerId: string, aenderung: Partial<Fahrt> = {}) =>
    weiter({ status: f.art === 'vorbestellung' ? 'geplant' : 'angenommen', fahrerId, wartetAuf: [], vorschlag: undefined, ...aenderung })

  switch (a.typ) {
    case 'annehmen':
      return f.status === 'angefragt' && gefragt ? bestaetigt(a.fahrerId) : null

    case 'ablehnen': {
      if (f.status !== 'angefragt' || !gefragt) return null
      const wartetAuf = f.wartetAuf.filter((id) => id !== a.fahrerId)
      return weiter({
        wartetAuf, ablehnungen: [...f.ablehnungen, { fahrerId: a.fahrerId, grund: a.grund }],
        status: wartetAuf.length ? 'angefragt' : 'abgelehnt',
      })
    }

    case 'vorschlagen':
      return f.status === 'angefragt' && gefragt && a.abholung > jetzt
        ? weiter({ status: 'vorschlag', vorschlag: { fahrerId: a.fahrerId, abholung: a.abholung, preis: a.preis } }) : null

    case 'vorschlagBestaetigen':
      return f.status === 'vorschlag' && f.vorschlag
        // Die Fahrt liegt in der Zukunft, also ist sie geplant und blockiert den Fahrer bis dahin nicht.
        ? bestaetigt(f.vorschlag.fahrerId, { status: 'geplant', abholung: f.vorschlag.abholung, preis: f.vorschlag.preis }) : null

    case 'zurueckziehen':
      return f.status === 'angefragt' || f.status === 'vorschlag' ? weiter({ status: 'zurueckgezogen', wartetAuf: [], vorschlag: undefined }) : null

    case 'ablaufen':
      return f.status === 'angefragt' || f.status === 'vorschlag' ? weiter({ status: 'abgelaufen', wartetAuf: [], vorschlag: undefined }) : null

    case 'losfahren':
      return (f.status === 'angenommen' || f.status === 'geplant') && eigene ? weiter({ status: 'unterwegs', weitergabe: undefined }) : null

    case 'angekommen':
      return f.status === 'unterwegs' && eigene ? weiter({ status: 'da', weitergabe: undefined }) : null

    case 'einsteigen':
      return f.status === 'da' && eigene ? weiter({ status: 'fahrt' }) : null

    case 'beenden':
      return f.status === 'fahrt' && eigene ? weiter({ status: 'fertig', zahlungsart: a.zahlungsart }) : null

    case 'stornieren':
      return ['angenommen', 'geplant', 'unterwegs', 'da'].includes(f.status) ? weiter({ status: 'storniert', weitergabe: undefined }) : null

    case 'nichtErschienen':
      return f.status === 'da' && eigene ? weiter({ status: 'nicht_erschienen' }) : null

    // Wer weitergibt, bleibt verantwortlich, bis jemand übernimmt. So steht der Fahrgast nie ohne Fahrer da.
    case 'weitergeben':
      return WEITERGEBBAR.includes(f.status) && eigene && a.an !== a.fahrerId ? weiter({ weitergabe: { von: a.fahrerId, an: a.an } }) : null

    case 'weitergabeZuruecknehmen':
      return f.weitergabe && eigene ? weiter({ weitergabe: undefined }) : null

    case 'uebernehmen': {
      const w = f.weitergabe
      if (!w || a.fahrerId === w.von || (w.an !== 'alle' && w.an !== a.fahrerId) || !WEITERGEBBAR.includes(f.status)) return null
      return weiter({ fahrerId: a.fahrerId, weitergabe: undefined, status: f.status === 'geplant' ? 'geplant' : 'angenommen' })
    }
  }
}
