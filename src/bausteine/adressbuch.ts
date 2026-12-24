// Lädt das Adressverzeichnis, sobald es jemand braucht: rund 480 KB komprimiert, danach aus dem Zwischenspeicher.
import gemeindenDatei from '../adressen/gemeinden.txt?url'
import linzDatei from '../adressen/linz.txt?url'
import umlandDatei from '../adressen/umland.txt?url'
import { merkeOrt } from '../demo/karte-daten'
import { lies, liesGemeinden, luftlinie, naechsteAdresse, type Adresse, type Gemeinde, type Strasse } from '../shared/adressen'

export interface Adressbuch { stichtag: string; strassen: Strasse[]; gemeinden: Gemeinde[] }

const text = async (datei: string) => {
  const r = await fetch(datei)
  if (!r.ok) throw new Error(`${datei}: ${r.status}`)
  return r.text()
}

let buch: Promise<Adressbuch> | undefined
export function ladeAdressen(): Promise<Adressbuch> {
  buch ??= Promise.all([linzDatei, umlandDatei, gemeindenDatei].map(text)).then(([l, u, g]) => {
    const [linz, umland] = [lies(l), lies(u)]
    return { stichtag: linz.stichtag, strassen: [...linz.strassen, ...umland.strassen], gemeinden: liesGemeinden(g) }
  }).catch((fehler: unknown) => {
    // Beim nächsten Versuch neu laden, etwa nach einem Funkloch.
    buch = undefined
    throw fehler
  })
  return buch
}

export const EINSATZGEBIET = 'Linz, Linz-Land und Urfahr-Umgebung'
/** Weiter als das von jeder bekannten Adresse entfernt heißt: nicht mehr im Einsatzgebiet. */
const AM_RAND = 1500

const anschrift = ({ strasse, stelle }: Adresse) => `${strasse.name} ${strasse.nummern[stelle]}`

export const ortAusAdresse = (a: Adresse): string => merkeOrt({
  name: anschrift(a), zusatz: `${a.strasse.plz} ${a.strasse.gemeinde}`, grob: a.strasse.name,
  lng: a.strasse.lng[a.stelle], lat: a.strasse.lat[a.stelle], inLinz: a.strasse.gemeinde === 'Linz',
})

export interface Fundstelle { name: string; zusatz: string; grob: string; imGebiet: boolean; inLinz: boolean }

/** Wie ein Punkt für Fahrgast und Fahrer heißt. */
export function beschreibe(buch: Adressbuch, p: { lng: number; lat: number }): Fundstelle {
  const a = naechsteAdresse(buch.strassen, p)
  if (a && a.meter <= AM_RAND) {
    const ort = `${a.strasse.plz} ${a.strasse.gemeinde}`
    return {
      name: a.meter <= 150 ? `Bei ${anschrift(a)}` : `Nahe ${a.strasse.name}`, zusatz: ort, grob: `Nahe ${a.strasse.name}`,
      imGebiet: true, inLinz: a.strasse.gemeinde === 'Linz',
    }
  }
  const g = buch.gemeinden.reduce((x, y) => (luftlinie(y, p) < luftlinie(x, p) ? y : x))
  return { name: `Punkt bei ${g.name}`, zusatz: g.land, grob: `Nahe ${g.name}`, imGebiet: false, inLinz: false }
}
