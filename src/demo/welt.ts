// Die Welt der Demo: vier Fahrer, ihre Autos, die Aufträge und eine Uhr. Reine Funktionen ohne React und ohne
// Browser. Ab Phase 3 ersetzen Firestore und die Realtime Database diese Datei; `shared/` bleibt.
import { ANTWORTFRIST, istAktiv, istOffen, wende, type Aktion, type Fahrt } from '../shared/fahrt'
import type { Wagen } from '../shared/auto'
import { fixpreis, type Preis } from '../shared/tarif'
import { MINUTE } from '../shared/zeit'
import { aufViertel, type Dienst } from '../shared/verteilung'
import { gebietsregel, KOLLEGEN, TARIF } from './betrieb'
import { luftlinie } from '../shared/adressen'
import { lageAuf, ort, route, type Lage } from './karte-daten'

export interface Weg { von: string; nach: string; dauer: number; vergangen: number }
export interface Fahrer extends Wagen {
  id: string; name: string; auto: string; kennzeichen: string; plaetze: number
  dienst: Dienst
  /** Wo das Auto steht oder zuletzt gestanden ist. */
  ortId: string
  /** Gesetzt, solange das Auto rollt. */
  weg?: Weg
}

export interface Welt {
  /** Uhrzeit in der Demo. Läuft schneller, solange ein Auto fährt. */
  uhr: number
  zeitraffer: number
  /** Der Fahrer, den man selbst spielt. Die anderen handeln von allein. */
  ich: string
  fahrer: Fahrer[]
  fahrten: Fahrt[]
  /** Die Fahrt, die der Fahrgast gerade sieht. */
  gastFahrtId?: string
  /** Echte Millisekunden seit der letzten Änderung einer Fahrt: Taktgeber für Kollegen. */
  ruhe: Record<string, number>
  /** Echte Restzeit offener Anfragen. */
  fristen: Record<string, number>
  naechsteNr: number
}

export interface Bestellung {
  startId: string; zielId: string; personen: number
  gast: Fahrt['gast']
  /** Nur bei Vorbestellung. */
  abholung?: number
}

export function neueWelt(jetzt: number): Welt {
  return {
    uhr: jetzt, zeitraffer: 20, ich: 'ayla', fahrten: [], ruhe: {}, fristen: {}, naechsteNr: 1,
    fahrer: KOLLEGEN.map((k) => ({ ...k, dienst: 'frei' })),
  }
}

// ── Lesen ────────────────────────────────────────────────────────────────────

export const fahrerVon = (w: Welt, id: string | undefined) => w.fahrer.find((f) => f.id === id)
export const fahrtVon = (w: Welt, id: string | undefined) => w.fahrten.find((f) => f.id === id)
export const aktiveFahrt = (w: Welt, fahrerId: string) => w.fahrten.find((f) => f.fahrerId === fahrerId && istAktiv(f))
export const istFrei = (w: Welt, f: Fahrer) => f.dienst === 'frei' && !aktiveFahrt(w, f.id)
export const rollt = (f: Fahrer) => f.weg !== undefined

export function lage(f: Fahrer): Lage {
  if (f.weg) return lageAuf(route(f.weg.von, f.weg.nach).linie, f.weg.vergangen / f.weg.dauer)
  const o = ort(f.ortId)
  return { lng: o.lng, lat: o.lat, kurs: 0 }
}

export const restweg = (f: Fahrer) => (f.weg ? f.weg.dauer - f.weg.vergangen : 0)
/** Ab jetzt soll der Fahrgast zum Abholort gehen, auch wenn das Auto schon steht und noch niemand „Bin da“ gedrückt hat. */
export const gleichDa = (f: Fahrer) => restweg(f) <= 2 * MINUTE
/** Wo das Auto steht, sobald es wieder steht. */
const naechsterHalt = (f: Fahrer) => f.weg?.nach ?? f.ortId

/** Dauer, bis dieser Fahrer bei `startId` sein kann, laufende Fahrt eingerechnet. */
export function dauerBis(w: Welt, f: Fahrer, startId: string): number {
  const a = aktiveFahrt(w, f.id)
  if (!a) return restweg(f) + route(naechsterHalt(f), startId).dauer
  const fahrt = route(a.startId, a.zielId).dauer
  const rest = a.status === 'fahrt' ? restweg(f)
    : a.status === 'da' ? fahrt
      : a.status === 'unterwegs' ? restweg(f) + fahrt
        : restweg(f) + route(naechsterHalt(f), a.startId).dauer + fahrt
  return rest + route(a.zielId, startId).dauer
}

/** Kürzeste Wartezeit unter den freien Fahrern, oder null, wenn gerade niemand frei ist. */
export function wartezeit(w: Welt, startId: string, personen = 1): number | null {
  const freie = w.fahrer.filter((f) => istFrei(w, f) && f.plaetze >= personen)
  return freie.length ? Math.min(...freie.map((f) => dauerBis(w, f, startId))) : null
}

/** Wann wieder jemand frei ist, oder null, wenn sich das nicht sagen lässt. Hängt absichtlich nicht vom Abholort ab. */
export function wiederFreiUm(w: Welt, personen = 1): number | null {
  const enden = w.fahrer.flatMap((f) => {
    const a = aktiveFahrt(w, f.id)
    return a && f.dienst === 'frei' && f.plaetze >= personen ? [dauerBis(w, f, a.zielId)] : []
  })
  return enden.length ? aufViertel(w.uhr + Math.min(...enden)) : null
}

/** Pauschalen gelten auch, wenn jemand direkt daneben steht: Am Bahnhof soll der Standort nicht mehr kosten als „Hauptbahnhof“. */
const preisort = (id: string): string =>
  TARIF.pauschalen.flatMap((p) => p.orte).find((p) => p === id || luftlinie(ort(p), ort(id)) < 200) ?? id

export function preisFuer(b: Pick<Bestellung, 'startId' | 'zielId' | 'personen'>, abholung: number): Preis {
  const regel = gebietsregel(ort(b.startId).inLinz && ort(b.zielId).inLinz)
  return fixpreis(TARIF, regel, { startId: preisort(b.startId), zielId: preisort(b.zielId), meter: route(b.startId, b.zielId).meter }, abholung, b.personen > 4)
}

/** Die nächste angenommene Vorbestellung eines Fahrers. */
export const naechsteVorbestellung = (w: Welt, fahrerId: string) =>
  w.fahrten.filter((f) => f.fahrerId === fahrerId && f.status === 'geplant').sort((a, b) => a.abholung - b.abholung)[0]

/** Anfragen und angebotene Weitergaben, auf die dieser Fahrer antworten kann. */
export const anfragenFuer = (w: Welt, fahrerId: string) =>
  w.fahrten.filter((f) => (f.status === 'angefragt' && f.wartetAuf.includes(fahrerId)) || istAngeboten(w, f, fahrerId))

function istAngeboten(w: Welt, f: Fahrt, fahrerId: string): boolean {
  const wer = fahrerVon(w, fahrerId)
  if (!f.weitergabe || !wer || f.weitergabe.von === fahrerId || wer.plaetze < f.personen) return false
  if (f.weitergabe.an !== 'alle' && f.weitergabe.an !== fahrerId) return false
  return f.status === 'geplant' ? wer.dienst !== 'feierabend' : istFrei(w, wer)
}

// ── Ändern ───────────────────────────────────────────────────────────────────

const ersetzeFahrer = (w: Welt, id: string, aenderung: Partial<Fahrer>): Welt =>
  ({ ...w, fahrer: w.fahrer.map((f) => (f.id === id ? { ...f, ...aenderung } : f)) })

const fahreLos = (von: string, nach: string): Weg | undefined => {
  const { dauer } = route(von, nach)
  return dauer > 0 ? { von, nach, dauer, vergangen: 0 } : undefined
}

/** Aufgabe einer Bestellung durch den Fahrgast. Null, wenn gerade niemand sie annehmen könnte. */
export function bestelle(w: Welt, b: Bestellung): Welt | null {
  // Ohne echte Strecke gäbe es nur einen geschätzten Preis, und der ist kein Fixpreis.
  if (b.startId === b.zielId || !route(b.startId, b.zielId).genau) return null
  const vorbestellt = b.abholung !== undefined
  const imDienst = w.fahrer.filter((f) => f.dienst !== 'feierabend')
  const kandidaten = (vorbestellt ? (imDienst.length ? imDienst : w.fahrer) : w.fahrer.filter((f) => istFrei(w, f)))
    .filter((f) => f.plaetze >= b.personen)
  if (!kandidaten.length || (b.abholung !== undefined && b.abholung <= w.uhr)) return null
  const id = `F${w.naechsteNr}`
  const abholung = b.abholung ?? w.uhr
  const fahrt: Fahrt = {
    id, art: vorbestellt ? 'vorbestellung' : 'sofort', status: 'angefragt', startId: b.startId, zielId: b.zielId,
    preis: preisFuer(b, abholung), personen: b.personen, gast: b.gast, bestelltUm: w.uhr, abholung,
    wartetAuf: kandidaten.map((f) => f.id), ablehnungen: [], verlauf: [],
  }
  return {
    ...w, naechsteNr: w.naechsteNr + 1, fahrten: [...w.fahrten, fahrt], gastFahrtId: id,
    ruhe: { ...w.ruhe, [id]: 0 }, fristen: vorbestellt ? w.fristen : { ...w.fristen, [id]: ANTWORTFRIST },
  }
}

/** Jemand hat angerufen: Der Fahrer trägt die Fahrt selbst ein und hat sie damit schon. */
export function telefonfahrt(w: Welt, startId: string, zielId: string): Welt | null {
  const ich = fahrerVon(w, w.ich)
  if (!ich || rollt(ich) || !istFrei(w, ich) || startId === zielId || !route(startId, zielId).genau) return null
  const id = `F${w.naechsteNr}`
  const fahrt: Fahrt = {
    id, art: 'telefon', status: 'angenommen', startId, zielId, preis: preisFuer({ startId, zielId, personen: 1 }, w.uhr), personen: 1,
    gast: { name: 'Telefonkunde', telefon: '', notiz: '' }, bestelltUm: w.uhr, abholung: w.uhr,
    wartetAuf: [], ablehnungen: [], fahrerId: ich.id, verlauf: [{ um: w.uhr, aktion: 'annehmen', wer: ich.id }],
  }
  return { ...w, naechsteNr: w.naechsteNr + 1, fahrten: [...w.fahrten, fahrt], ruhe: { ...w.ruhe, [id]: 0 } }
}

/**
 * Wendet eine Aktion auf eine Fahrt an und bewegt bei Bedarf das Auto. Null, wenn sie nicht erlaubt ist.
 * Solange das Auto rollt, nimmt die App vom Fahrer nichts an.
 */
export function handle(w: Welt, fahrtId: string, a: Aktion): Welt | null {
  const vorher = fahrtVon(w, fahrtId)
  if (!vorher) return null
  const fahrer = 'fahrerId' in a ? fahrerVon(w, a.fahrerId) : undefined
  if (fahrer && rollt(fahrer)) return null
  // Nur eine Fahrt zur gleichen Zeit.
  const belegt = fahrer && aktiveFahrt(w, fahrer.id)
  const wirdSofortAktiv = (a.typ === 'annehmen' && vorher.art !== 'vorbestellung') || (a.typ === 'uebernehmen' && vorher.status !== 'geplant')
    || (a.typ === 'losfahren' && vorher.status === 'geplant')
  if (belegt && wirdSofortAktiv) return null
  if (a.typ === 'uebernehmen' && !istAngeboten(w, vorher, a.fahrerId)) return null

  const nachher = wende(vorher, a, w.uhr)
  if (!nachher) return null
  let neu: Welt = { ...w, fahrten: w.fahrten.map((f) => (f.id === fahrtId ? nachher : f)), ruhe: { ...w.ruhe, [fahrtId]: 0 } }
  if (nachher.status !== 'angefragt') {
    const { [fahrtId]: _weg, ...rest } = neu.fristen
    neu = { ...neu, fristen: rest }
  }
  if (fahrer && a.typ === 'losfahren') neu = ersetzeFahrer(neu, fahrer.id, { weg: fahreLos(fahrer.ortId, nachher.startId) })
  if (fahrer && a.typ === 'einsteigen') neu = ersetzeFahrer(neu, fahrer.id, { weg: fahreLos(nachher.startId, nachher.zielId) })
  return neu
}

export const setzeDienst = (w: Welt, fahrerId: string, dienst: Dienst): Welt => ersetzeFahrer(w, fahrerId, { dienst })

// ── Zeit ─────────────────────────────────────────────────────────────────────

/** Was ein Kollege als Nächstes tut, nachdem `ruhe` echte Millisekunden nichts passiert ist. */
function kollegenzug(w: Welt, f: Fahrt, ruhe: number): Aktion | null {
  const naechster = (ids: string[]) => w.fahrer
    .filter((k) => ids.includes(k.id) && k.id !== w.ich && !rollt(k) && (f.art === 'vorbestellung' || istFrei(w, k)))
    .sort((a, b) => dauerBis(w, a, f.startId) - dauerBis(w, b, f.startId))[0]

  // Solange man selbst gefragt ist, mischt sich niemand ein.
  if (f.status === 'angefragt' && !f.wartetAuf.includes(w.ich) && ruhe >= 4000) {
    const k = naechster(f.wartetAuf)
    return k ? { typ: 'annehmen', fahrerId: k.id } : null
  }
  if (f.weitergabe && ruhe >= 4000) {
    if (istAngeboten(w, f, w.ich)) return null
    const k = naechster(w.fahrer.filter((x) => istAngeboten(w, f, x.id)).map((x) => x.id))
    return k ? { typ: 'uebernehmen', fahrerId: k.id } : null
  }
  if (f.weitergabe || !f.fahrerId || f.fahrerId === w.ich) return null
  const fahrer = fahrerVon(w, f.fahrerId)
  if (!fahrer || rollt(fahrer)) return null
  const fahrerId = fahrer.id
  const faellig = f.status === 'geplant' && istFrei(w, fahrer) && w.uhr + dauerBis(w, fahrer, f.startId) >= f.abholung
  if ((f.status === 'angenommen' && ruhe >= 2500) || faellig) return { typ: 'losfahren', fahrerId }
  if (f.status === 'unterwegs' && ruhe >= 1000) return { typ: 'angekommen', fahrerId }
  if (f.status === 'da' && ruhe >= 3500) return { typ: 'einsteigen', fahrerId }
  if (f.status === 'fahrt' && ruhe >= 1500) return { typ: 'beenden', fahrerId, zahlungsart: 'karte' }
  return null
}

/** Lässt `echt` Millisekunden vergehen. */
export function schritt(w: Welt, echt: number): Welt {
  const inFahrt = w.fahrer.some(rollt)
  const dauer = echt * (inFahrt ? w.zeitraffer : 1)
  let neu: Welt = {
    ...w,
    uhr: w.uhr + dauer,
    ruhe: Object.fromEntries(w.fahrten.filter(istOffen).map((f) => [f.id, (w.ruhe[f.id] ?? 0) + echt])),
    fahrer: !inFahrt ? w.fahrer : w.fahrer.map((f) => {
      if (!f.weg) return f
      const vergangen = f.weg.vergangen + dauer
      return vergangen >= f.weg.dauer ? { ...f, ortId: f.weg.nach, weg: undefined } : { ...f, weg: { ...f.weg, vergangen } }
    }),
  }

  for (const id of Object.keys(w.fristen)) {
    const f = fahrtVon(neu, id)
    if (!f) continue
    // Fahren alle Gefragten gerade, wartet die Frist bis zum nächsten Halt.
    if (f.wartetAuf.every((k) => { const x = fahrerVon(neu, k); return x ? rollt(x) : false })) continue
    const rest = w.fristen[id] - echt
    neu = rest <= 0 ? handle(neu, id, { typ: 'ablaufen' }) ?? neu : { ...neu, fristen: { ...neu.fristen, [id]: rest } }
  }

  for (const { id } of w.fahrten) {
    const f = fahrtVon(neu, id)
    if (!f || !istOffen(f)) continue
    const zug = kollegenzug(neu, f, neu.ruhe[id] ?? 0)
    if (zug) neu = handle(neu, id, zug) ?? neu
  }
  return neu
}

/** Abholzeit für „in X Minuten“ samt neu gerechnetem Preis (kann in den Nachttarif rutschen). */
export function vorschlagIn(w: Welt, f: Fahrt, minuten: number): { abholung: number; preis: Preis } {
  const abholung = w.uhr + minuten * MINUTE
  return { abholung, preis: preisFuer(f, abholung) }
}
