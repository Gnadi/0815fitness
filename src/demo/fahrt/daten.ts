// Lädt, was scripts/fahrt/packen.py geschrieben hat: Formen aus welt.bin und Bilder.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, type ColorSpace } from 'three'

export type Zahlen = Int16Array | Uint16Array | Uint8Array | Uint32Array
interface Kopf {
  felder: Record<string, [art: 'i16' | 'u16' | 'u8' | 'u32', zeilen: number, spalten: number, ort: number]>
  stadt: [gruppe: number, erstes: number, anzahl: number][]
  stadt_uv_ab: number
  lampen: [number, number, number][]
  aufstellung: { autos: [number, number, number][]; baeume: [number, number][] }
  autos: Record<string, [ohneSchild: number, mitSchild: number]>
  leute: Record<string, Record<string, [erstes: number, bilder: number]>>
}
export interface Paket { kopf: Kopf; feld: (name: string) => Zahlen; reihen: (name: string) => number }

const ARTEN = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array, u32: Uint32Array }

export function lesePaket(puffer: ArrayBuffer): Paket {
  const bytes = new Uint8Array(puffer)
  const lang = new DataView(puffer).getUint32(0, true)
  const kopf = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lang))) as Kopf
  const angabe = (name: string) => {
    const f = kopf.felder[name]
    if (!f) throw new Error(`${name} fehlt in welt.bin`)
    return f
  }
  return {
    kopf,
    reihen: (name) => angabe(name)[1],
    feld(name) {
      const [art, n, k, ort] = angabe(name)
      const raus = new ARTEN[art](n * k), breit = raus.BYTES_PER_ELEMENT
      let o = 4 + lang + ort
      for (let s = 0; s < k; s++) {
        let vor = 0
        for (let i = 0; i < n; i++) {
          let z = 0
          for (let b = 0; b < breit; b++) z += bytes[o + b * n + i]! * 2 ** (8 * b)
          vor += z % 2 ? -(z + 1) / 2 : z / 2
          raus[i * k + s] = vor
        }
        o += n * breit
      }
      return raus
    },
  }
}

const hole = async (adresse: string) => {
  const r = await fetch(adresse)
  if (!r.ok || !r.body) throw new Error(`${adresse}: ${r.status}`)
  return r
}

export async function ladePaket(adresse: string): Promise<Paket> {
  const r = await hole(adresse)
  return lesePaket(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

const bitmap = async (adresse: string, teil: number) => {
  const blob = await (await hole(adresse)).blob()
  const wahl: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
  const bild = await createImageBitmap(blob, wahl)
  if (teil === 1) return bild
  const klein = await createImageBitmap(bild, { ...wahl, resizeWidth: bild.width * teil, resizeHeight: bild.height * teil, resizeQuality: 'medium' })
  bild.close()
  return klein
}

/** Bild als Textur. Zeile 0 liegt oben, die Shader rechnen genauso. `teil` verkleinert für schwache Geräte. */
export async function ladeBild(adresse: string, { farbe = SRGBColorSpace as ColorSpace, stufen = false, teil = 1 } = {}): Promise<Texture> {
  const t = new Texture(await bitmap(adresse, teil))
  t.flipY = false
  t.colorSpace = farbe
  t.generateMipmaps = stufen
  t.minFilter = stufen ? LinearMipmapLinearFilter : LinearFilter
  t.needsUpdate = true
  return t
}

/** Untereinanderliegende Quadrate werden zu Lagen einer Textur, die sich in alle Richtungen wiederholt. */
export async function ladeLagen(adresse: string, scharf: number): Promise<DataArrayTexture> {
  const bild = await bitmap(adresse, 1)
  const b = bild.width, h = bild.height
  const flaeche = document.createElement('canvas')
  flaeche.width = b
  flaeche.height = h
  const c = flaeche.getContext('2d', { willReadFrequently: true })!
  c.drawImage(bild, 0, 0)
  bild.close()
  const t = new DataArrayTexture(new Uint8Array(c.getImageData(0, 0, b, h).data.buffer), b, b, h / b)
  t.colorSpace = NoColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.anisotropy = scharf
  t.needsUpdate = true
  return t
}
