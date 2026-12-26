// Sagt in jeder Lage der Demo, wer man ist und was als Nächstes zu tun ist. Reine Funktion, damit die Tests
// jeden Zustand durchgehen können: Niemand darf irgendwo stehen bleiben, ohne zu wissen, wie es weitergeht.
import { wann } from '../shared/zeit'
import { aktiveFahrt, anfragenFuer, fahrerVon, fahrtVon, rollt, type Welt } from './welt'

/** Was der Fahrgast vor dem Bestellen gerade vor sich hat. */
export type Wahl = 'abholung' | 'ziel' | 'bestellen'
export type Tat = 'warten' | 'testbestellung' | 'einsteigen' | 'vorspulen' | 'frei' | 'neu' | 'tauschen'
export interface Knopf { text: string; tat: Tat; fahrtId?: string }
export interface Anleitung {
  /** 1 bis `SCHRITTE`. Danach ist die Runde geschafft. */
  schritt: number
  text: string
  knoepfe: Knopf[]
}

export const SCHRITTE = 6
const sag = (schritt: number, text: string, ...knoepfe: Knopf[]): Anleitung => ({ schritt, text, knoepfe })
const spule = (fahrtId: string, text = 'Vorspulen'): Knopf => ({ text, tat: 'vorspulen', fahrtId })
const WARTEN: Knopf = { text: 'Auf Fahrgäste warten', tat: 'warten' }
const TEST: Knopf = { text: 'Testbestellung schicken', tat: 'testbestellung' }

export const anleitung = (w: Welt, wahl: Wahl): Anleitung => (w.rolle === 'gast' ? fuerGast(w, wahl) : fuerFahrer(w))

function fuerGast(w: Welt, wahl: Wahl): Anleitung {
  const f = fahrtVon(w, w.gastFahrtId)
  if (!f) {
    return wahl === 'bestellen' ? sag(2, 'Drück auf „Zahlungspflichtig bestellen“. In der Demo kostet das nichts, und es kommt kein Taxi.')
      : sag(1, wahl === 'ziel' ? 'Du bist der Fahrgast. Tippe unten an, wohin du fahren willst.' : 'Du bist der Fahrgast. Wähl unten, wo du abgeholt wirst.')
  }
  const wer = fahrerVon(w, f.fahrerId ?? f.vorschlag?.fahrerId)?.name
  switch (f.status) {
    case 'angefragt': return sag(3, 'Die Fahrer haben deine Bestellung. Du musst nichts tun, gleich sagt jemand zu.')
    case 'vorschlag': return sag(3, `${wer} schlägt eine andere Zeit vor. Passt sie dir, drück auf „Zahlungspflichtig bestellen“.`)
    case 'angenommen': return sag(4, `${wer} hat zugesagt. Du siehst das Auto und das Kennzeichen.`)
    case 'geplant': return sag(4, `${wer} holt dich ${wann(f.abholung, w.uhr)} ab. In der Demo kannst du die Zeit bis dahin überspringen.`, spule(f.id, 'Zeit überspringen'))
    case 'unterwegs': return sag(4, `${wer} fährt zu dir. In der Demo vergeht die Zeit schneller.`, spule(f.id))
    case 'da': return sag(5, `${wer} ist da. Vergleich das Kennzeichen und steig ein.`, { text: 'Einsteigen', tat: 'einsteigen', fahrtId: f.id })
    case 'fahrt': return sag(6, `Du sitzt im Taxi. ${wer} bringt dich ans Ziel.`, spule(f.id))
    case 'fertig': return sag(SCHRITTE + 1, 'Geschafft! So bestellt dein Fahrgast ein Taxi. Schau dir jetzt an, was der Fahrer sieht.', { text: 'Weiter als Fahrer', tat: 'tauschen' })
    default: return sag(1, 'Diese Bestellung ist beendet. Du kannst gleich noch einmal bestellen.', { text: 'Neu bestellen', tat: 'neu' })
  }
}

function fuerFahrer(w: Welt): Anleitung {
  const ich = fahrerVon(w, w.ich)!
  const f = aktiveFahrt(w, ich.id)
  if (f) {
    if (f.weitergabe) return sag(3, 'Du hast die Fahrt angeboten. Gleich antwortet jemand aus dem Team.')
    if (f.status === 'angenommen') return sag(3, 'Die Fahrt gehört dir. Drück auf „Losfahren“.')
    if (f.status === 'unterwegs') {
      return rollt(ich) ? sag(4, 'Du fährst zum Fahrgast. Solange das Auto fährt, gibt es am Handy nichts zu drücken.', spule(f.id))
        : sag(4, 'Du bist beim Fahrgast angekommen. Drück auf „Bin da“.')
    }
    if (f.status === 'da') return sag(5, 'Sobald jemand eingestiegen ist, drückst du auf „Fahrgast ist da“.')
    return rollt(ich) ? sag(6, 'Du bringst den Fahrgast ans Ziel.', spule(f.id)) : sag(6, 'Kassiere im Auto. Drück dann auf „Bar bezahlt“ oder „Karte bezahlt“.')
  }
  const anfrage = anfragenFuer(w, ich.id)[0]
  if (anfrage) return sag(2, anfrage.weitergabe ? 'Jemand aus dem Team gibt dir eine Fahrt weiter. Drück auf „Übernehmen“.' : 'Dein Handy läutet: Ein Fahrgast will ein Taxi. Drück auf „Annehmen“.')

  const g = fahrtVon(w, w.gastFahrtId)
  const meine = g && (g.fahrerId ?? g.vorschlag?.fahrerId) === ich.id
  if (g?.status === 'vorschlag' && meine) return sag(3, 'Der Fahrgast sieht deinen Vorschlag und antwortet gleich.')
  if (g?.status === 'geplant' && meine) return sag(3, `Abgemacht, Abholung ${wann(g.abholung, w.uhr)}. Drück bei „Dein Tag“ auf „Losfahren“.`)
  if (g?.status === 'angefragt') return sag(2, g.ablehnungen.some((x) => x.fahrerId === ich.id) ? 'Du hast abgelehnt. Gleich nimmt jemand aus dem Team an.' : 'Diese Bestellung geht an dein Team, weil du gerade nicht frei bist.')
  if (ich.dienst !== 'frei') return sag(1, 'Du bekommst gerade keine Bestellungen. Schalte auf „Frei“.', { text: 'Auf „Frei“ schalten', tat: 'frei' })
  if (g?.status === 'fertig' && meine) return sag(SCHRITTE + 1, 'Geschafft! So läuft eine Fahrt für dich als Fahrer ab.', { text: 'Weiter als Fahrgast', tat: 'tauschen' }, { ...TEST, text: 'Noch eine Bestellung' })
  if (g?.status === 'abgelaufen') return sag(1, 'Zwei Minuten lang hat niemand geantwortet. Der Fahrgast muss jetzt anrufen.', TEST)
  if (g && !meine) return sag(1, `${fahrerVon(w, g.fahrerId)?.name ?? 'Niemand'} fährt diesmal. Du bist frei für die nächste Bestellung.`, TEST)
  if (w.meldetSich !== undefined) return sag(1, 'Du stehst am Standplatz und bist frei. Gleich läutet dein Handy.')
  return sag(1, `Du bist ${ich.name} und sitzt in deinem Taxi. Das Handy steckt rechts neben dem Lenkrad.`, WARTEN)
}
