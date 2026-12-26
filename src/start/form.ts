// Liest die 3D-Form eines Automodells, geschrieben von scripts/autos/drehen.py.
import type { Modell } from '../shared/auto'

const DATEIEN = import.meta.glob<string>('./formen/*.bin', { eager: true, query: '?url&no-inline', import: 'default' })
const ARTEN = { i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array }
type Zahlen = Int16Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer>

export interface Form {
  /** Mitte x, y, z und Halbmesser: vorn links, vorn rechts, hinten links, hinten rechts. */
  raeder: [number, number, number, number][]
  /** Kennzeichen vorn und hinten. */
  tafel: [x: number, z: number]
  hinten: [y: number, z: number]
  felge: [ton: number, metall: number]
  led: [x: number, y: number, z: number, r: number][]
  schild: [x: number, z: number]
  /** So wurde das Bild auf der Startseite aufgenommen (scripts/autos/studio.py). */
  kamera: [winkel: number, mitte: number, hoch: number, breit: number]
  mass: [lang: number, breit: number, hoch: number]
  punkte: Record<'ort' | 'richtung' | 'stoff' | 'rad' | 'frei' | 'dreiecke', Zahlen>
}

export function leseForm(puffer: ArrayBuffer): Form {
  const bytes = new Uint8Array(puffer), lang = new DataView(puffer).getUint32(0, true)
  const { felder, ...kopf } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lang))) as Omit<Form, 'punkte'> & { felder: Record<string, [keyof typeof ARTEN, number, number, number]> }
  const punkte = Object.fromEntries(Object.entries(felder).map(([name, [art, n, k, ort]]) => {
    const raus = new ARTEN[art](n * k), zwei = raus.BYTES_PER_ELEMENT === 2
    let o = 4 + lang + ort
    for (let s = 0; s < k; s++) {
      let vor = 0
      for (let i = 0; i < n; i++) {
        const z = bytes[o + i]! + (zwei ? bytes[o + n + i]! * 256 : 0)
        // Zu große Summen laufen über, genau wie beim Schreiben
        raus[i * k + s] = vor += z % 2 ? -(z + 1) / 2 : z / 2
      }
      o += n * raus.BYTES_PER_ELEMENT
    }
    return [name, raus]
  })) as Form['punkte']
  return { ...kopf, punkte }
}

export async function ladeForm(modell: Modell): Promise<Form> {
  const r = await fetch(DATEIEN[`./formen/${modell}.bin`]!)
  if (!r.ok || !r.body) throw new Error(`${modell}: ${r.status}`)
  return leseForm(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
