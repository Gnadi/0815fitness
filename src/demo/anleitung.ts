import { GRENZEN, pruefeInhalt } from '../shared/lineup'
import { anmeldungVon } from '../shared/nacht'
import { abend } from '../shared/zeit'
import { holeNacht, ICH, meine, type Aktion, type Rolle, type Welt } from './welt'

/** Sagt, wie es im Showcase weitergeht. Jeder Zustand der eigenen Nacht hat genau einen nächsten Schritt. */
export interface Schritt {
  id: 'bauen' | 'einreichen' | 'freigabe' | 'stimmen' | 'veroeffentlichen' | 'anmelden' | 'zum_abend' | 'einlass' | 'abschliessen' | 'fertig' | 'neu'
  /** Seite, auf der es weitergeht. */
  nach?: string
  rolle?: Rolle
  aktion?: Aktion
  werte?: Record<string, string | number>
}

export function naechsterSchritt(w: Welt): Schritt {
  const l = [...meine(w)].sort((a, b) => b.eingereichtAm - a.eingereichtAm || b.id.localeCompare(a.id))[0]
  if (!l || (w.entwurf.artists.length > 0 && (l.status === 'gespielt' || l.status === 'abgelehnt' || l.status === 'abgelaufen'))) {
    const fehlen = Math.max(0, GRENZEN.artistsMin - w.entwurf.artists.length)
    if (fehlen) return { id: 'bauen', nach: '/erstellen', werte: { count: fehlen } }
    return { id: 'einreichen', nach: '/erstellen', werte: { offen: pruefeInhalt(w.entwurf).length } }
  }
  const seite = `/nacht/${l.id}`
  if (l.status === 'eingereicht') return { id: 'freigabe', nach: seite, aktion: { art: 'tag' } }
  if (l.status === 'offen') return { id: 'stimmen', nach: seite, aktion: { art: 'tag' }, werte: { stimmen: l.stimmen.length } }
  if (l.status === 'erreicht') return { id: 'veroeffentlichen', nach: seite, aktion: { art: 'tag' } }
  if (l.status === 'geplant') {
    const n = holeNacht(w, l.id)!
    const a = anmeldungVon(n, ICH)
    const los = w.jetzt >= abend(n.datum, n.einlass, n.ende).von
    if (!a && !los) return { id: 'anmelden', nach: seite }
    if (!los) return { id: 'zum_abend', nach: `/einlass?nacht=${l.id}`, rolle: 'einlass', aktion: { art: 'abend', id: l.id } }
    if (a?.status === 'angemeldet') return { id: 'einlass', nach: `/einlass?nacht=${l.id}`, rolle: 'einlass' }
    return { id: 'abschliessen', nach: '/ich', rolle: 'gast', aktion: { art: 'abschliessen', id: l.id } }
  }
  if (l.status === 'gespielt') return { id: 'fertig', nach: '/ich', rolle: 'gast' }
  return { id: 'neu', nach: '/erstellen', rolle: 'gast' }
}
