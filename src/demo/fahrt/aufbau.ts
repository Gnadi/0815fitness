// Macht aus den Daten der Stadt, der Autos und der Menschen Netze für Three.js.
import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, FloatType, GLSL3, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, NearestFilter,
  NormalBlending, RawShaderMaterial, RGBAFormat, Vector3, type IUniform, type Texture,
} from 'three'
import type { Paket } from './daten'
import * as S from './stoffe'

/** Ebenen: Was überall zu sehen ist, was nur der Fahrer direkt sieht, der Boden, der sich selbst nicht spiegelt, grobe Formen für Außenspiegel und Pfützen, feine für alles andere. */
export const UEBERALL = 0, NUR_VORN = 1, BODEN = 2, NUR_GESPIEGELT = 3, FEIN = 4

export type Werte = Record<string, IUniform>
export const stoff = (vertexShader: string, fragmentShader: string, uniforms: Werte, mehr: object = {}) =>
  new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: DoubleSide, ...mehr })

const attribut = (g: BufferGeometry, name: string, feld: BufferAttribute['array'], breit: number, norm = false) => g.setAttribute(name, new BufferAttribute(feld, breit, norm))
const durch = (a: ArrayLike<number>, teiler: number) => Float32Array.from(a, (x) => x / teiler)

/** Die Stadt besteht aus Vierecken: eine Ecke und die Unterschiede zu den drei anderen. */
export function stadt(p: Paket, stoffe: { bau: RawShaderMaterial; fenster: RawShaderMaterial; schild: RawShaderMaterial; boden: RawShaderMaterial }): Group {
  const a = p.feld('stadt.a'), weiter = ['b', 'c', 'd'].map((k) => p.feld(`stadt.${k}`))
  const licht = p.feld('stadt.licht'), quer = p.feld('stadt.quer'), farbe = p.feld('stadt.farbe'), art = p.feld('stadt.stoff'), uv = p.feld('stadt.uv')
  const g = new Group()
  const je = [stoffe.bau, stoffe.fenster, stoffe.schild, stoffe.boden]
  for (const [gruppe, erstes, zahl] of p.kopf.stadt) {
    const ort = new Float32Array(zahl * 12), l = new Uint16Array(zahl * 8), f = new Uint8Array(zahl * 16), s = new Uint8Array(zahl * 4)
    const eigen = gruppe === 1 || gruppe === 2 ? new Float32Array(zahl * 8) : null
    const reihe = new Uint32Array(zahl * 6)
    for (let i = 0; i < zahl; i++) {
      const q = erstes + i
      for (let k = 0; k < 3; k++) {
        let x = a[q * 3 + k]!
        ort[i * 12 + k] = x / 180
        for (let e = 0; e < 3; e++) ort[i * 12 + (e + 1) * 3 + k] = (x += weiter[e]![q * 3 + k]!) / 180
      }
      const [x0, y0, b, h] = [licht[q * 4]!, licht[q * 4 + 1]!, licht[q * 4 + 2]!, licht[q * 4 + 3]!]
      for (let e = 0; e < 4; e++) {
        const rechts = quer[q] ? e === 2 || e === 3 : e === 1 || e === 2, hoch = quer[q] ? e === 1 || e === 2 : e > 1
        // 65535 steht für den Rand des Lichtbilds
        l[(i * 4 + e) * 2] = Math.min(65535, (x0 + (rechts ? b : 0)) * 16)
        l[(i * 4 + e) * 2 + 1] = Math.min(65535, (y0 + (hoch ? h : 0)) * 32)
        for (let k = 0; k < 4; k++) f[(i * 4 + e) * 4 + k] = farbe[q * 4 + k]!
        s[i * 4 + e] = art[q]!
        if (eigen) for (let k = 0; k < 2; k++) eigen[(i * 4 + e) * 2 + k] = uv[(q - p.kopf.stadt_uv_ab) * 8 + e * 2 + k]! / 1000
      }
      reihe.set([0, 1, 2, 0, 2, 3].map((x) => i * 4 + x), i * 6)
    }
    const geo = new BufferGeometry()
    attribut(geo, 'position', ort, 3), attribut(geo, 'licht', l, 2, true), attribut(geo, 'farbe', f, 4, true), attribut(geo, 'stoff', s, 1)
    if (eigen) attribut(geo, 'eigen', eigen, 2)
    geo.setIndex(new BufferAttribute(reihe, 1))
    const m = new Mesh(geo, je[gruppe])
    m.layers.set(gruppe === 3 ? BODEN : UEBERALL)
    m.matrixAutoUpdate = false
    g.add(m)
  }
  return g
}

export function netz(p: Paket, name: string, teiler: number, m: RawShaderMaterial): Mesh {
  const g = new BufferGeometry()
  attribut(g, 'position', durch(p.feld(`${name}.ort`), teiler), 3)
  g.setIndex(new BufferAttribute(p.feld(`${name}.dreiecke`), 1))
  return new Mesh(g, m)
}

export const MODELLE = ['kombi', 'limousine', 'kompakt', 'kleinsuv', 'elektro'] as const
export type Modell = (typeof MODELLE)[number]
/** Übliche Lackfarben. Gelb kommt nicht vor, das gehört dem Licht. */
const LACKE = [[.40, .41, .42], [.012, .013, .015], [.62, .63, .62], [.10, .105, .11], [.02, .035, .075], [.012, .013, .015], [.20, .012, .014], [.26, .27, .28], [.03, .05, .045]] as const

export interface Wagenplatz { x: number; y: number; dreh: number; modell: Modell; lack: number; licht: readonly [number, number, number]; lampen: 0 | 1 | 2; taxi?: boolean }

const FEIN_BIS = 24, WEIT = 170
/** Viele gleiche Autos auf einmal. Nahe Autos sind fein, entfernte und gespiegelte grob: Sonst wäre es zu viel für ein Handy. */
export class Autos {
  readonly gruppe = new Group()
  private netze = new Map<string, InstancedMesh>()
  private flecken: InstancedMesh
  constructor(p: Paket, werte: Werte, readonly plaetze: Wagenplatz[]) {
    const m = stoff(S.AUTO_V, S.AUTO_F, werte)
    const form = (n: string) => {
      const g = new BufferGeometry()
      attribut(g, 'position', durch(p.feld(`${n}.ort`), 8000), 3), attribut(g, 'richtung', p.feld(`${n}.richtung`), 3, true)
      attribut(g, 'stoff', p.feld(`${n}.stoff`), 1), attribut(g, 'frei', p.feld(`${n}.frei`), 1, true)
      g.setIndex(new BufferAttribute(p.feld(`${n}.dreiecke`), 1))
      return g
    }
    const lege = (name: string, g: BufferGeometry, bis: number, ebene: number, zahl: number) => {
      const eigen = new BufferGeometry()
      for (const [k, a] of Object.entries(g.attributes)) eigen.setAttribute(k, a)
      eigen.setIndex(g.index)
      eigen.setDrawRange(0, bis)
      eigen.setAttribute('lack', new InstancedBufferAttribute(new Float32Array(zahl * 3), 3))
      eigen.setAttribute('schatten', new InstancedBufferAttribute(new Float32Array(zahl * 4), 4))
      const n = new InstancedMesh(eigen, m, zahl)
      n.frustumCulled = false
      n.layers.set(ebene)
      this.netze.set(name, n)
      this.gruppe.add(n)
    }
    for (const n of MODELLE) {
      const fein = form(n), grob = form(`${n}.grob`)
      for (const taxi of [false, true]) {
        const zahl = plaetze.filter((w) => w.modell === n && Boolean(w.taxi) === taxi).length
        if (!zahl) continue
        const name = taxi ? `${n}+` : n, k = taxi ? 1 : 0
        lege(`${name} nah`, fein, p.kopf.autos[n]![k]!, FEIN, zahl)
        lege(`${name} nah gespiegelt`, grob, p.kopf.autos[`${n}.grob`]![k]!, NUR_GESPIEGELT, zahl)
        lege(`${name} fern`, grob, p.kopf.autos[`${n}.grob`]![k]!, UEBERALL, zahl)
      }
    }
    const f = new BufferGeometry()
    attribut(f, 'position', new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
    f.setIndex([0, 1, 2, 0, 2, 3])
    this.flecken = new InstancedMesh(f, stoff(S.FLECK_V, S.FLECK_F, {}, { transparent: true, depthWrite: false, blending: NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), plaetze.length)
    this.flecken.frustumCulled = false
    this.flecken.layers.set(BODEN)
    this.gruppe.add(this.flecken)
  }
  /** Verteilt alle Autos neu auf nah und fern, gesehen vom Punkt (x, y). */
  stelle(x: number, y: number) {
    const m = new Matrix4(), groesse = new Vector3()
    for (const n of this.netze.values()) n.count = 0
    this.flecken.count = 0
    const setze = (n: InstancedMesh, w: Wagenplatz) => {
      const i = n.count++
      n.setMatrixAt(i, m.makeRotationZ(w.dreh).setPosition(w.x, w.y, 0))
      ;(n.geometry.getAttribute('lack') as InstancedBufferAttribute).setXYZ(i, ...(LACKE[w.lack % LACKE.length] as readonly [number, number, number]))
      ;(n.geometry.getAttribute('schatten') as InstancedBufferAttribute).setXYZW(i, ...w.licht, w.lampen)
    }
    for (const w of this.plaetze) {
      const weit = Math.hypot(w.x - x, w.y - y), name = w.taxi ? `${w.modell}+` : w.modell
      if (weit > WEIT) continue
      if (weit < FEIN_BIS) {
        setze(this.netze.get(`${name} nah`)!, w)
        setze(this.netze.get(`${name} nah gespiegelt`)!, w)
      } else setze(this.netze.get(`${name} fern`)!, w)
      groesse.set(w.modell === 'limousine' || w.modell === 'kombi' ? 2.75 : 2.5, 1.2, 1)
      this.flecken.setMatrixAt(this.flecken.count++, m.makeRotationZ(w.dreh).scale(groesse).setPosition(w.x, w.y, .012))
    }
    for (const n of this.netze.values()) {
      n.visible = n.count > 0
      n.instanceMatrix.needsUpdate = true
      n.geometry.getAttribute('lack').needsUpdate = n.geometry.getAttribute('schatten').needsUpdate = true
    }
    this.flecken.instanceMatrix.needsUpdate = true
  }
}

export function baeume(p: Paket, m: RawShaderMaterial, licht: (x: number, y: number) => readonly [number, number, number]): InstancedMesh {
  const g = new BufferGeometry(), n = p.reihen('baum.ort')
  attribut(g, 'position', durch(p.feld('baum.ort'), 4000), 3), attribut(g, 'richtung', p.feld('baum.richtung'), 3, true)
  attribut(g, 'uv', durch(p.feld('baum.uv'), 1000), 2), attribut(g, 'frei', p.feld('baum.frei'), 1, true)
  const reihe = new Uint16Array(n / 4 * 6)
  for (let i = 0; i < n / 4; i++) reihe.set([0, 1, 2, 0, 2, 3].map((x) => i * 4 + x), i * 6)
  g.setIndex(new BufferAttribute(reihe, 1))
  const orte = p.kopf.aufstellung.baeume
  g.setAttribute('lack', new InstancedBufferAttribute(Float32Array.from(orte.flatMap(([x, y]) => licht(x, y))), 3))
  const alle = new InstancedMesh(g, m, orte.length), lage = new Matrix4()
  orte.forEach(([x, y], i) => {
    const gross = .92 + ((i * 7) % 5) * .05
    alle.setMatrixAt(i, lage.makeRotationZ(i * 2.4).scale(new Vector3(gross, gross, gross * (.95 + ((i * 3) % 4) * .05))).setPosition(x, y, .1))
  })
  alle.frustumCulled = false
  return alle
}

/** Weiche Oberfläche: Punkte am selben Ort teilen sich eine Richtung, auch wenn dort eine Naht der Textur verläuft. */
function rundeNormalen(ort: ArrayLike<number>, dreiecke: ArrayLike<number>): Uint8Array {
  const n = ort.length / 3, gleich = new Map<string, number>(), wer = new Uint32Array(n), summe = new Float32Array(ort.length), eigene = new Float32Array(ort.length)
  for (let i = 0; i < n; i++) {
    const k = [0, 1, 2].map((a) => Math.round(ort[i * 3 + a]! * 2000)).join()
    if (!gleich.has(k)) gleich.set(k, i)
    wer[i] = gleich.get(k)!
  }
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  for (let i = 0; i < dreiecke.length; i += 3) {
    const [x, y, z] = [dreiecke[i]!, dreiecke[i + 1]!, dreiecke[i + 2]!]
    a.fromArray(ort as number[], x * 3)
    b.fromArray(ort as number[], y * 3).sub(a)
    c.fromArray(ort as number[], z * 3).sub(a)
    b.cross(c)
    for (const e of [x, y, z]) for (let k = 0; k < 3; k++) {
      summe[wer[e]! * 3 + k]! += b.getComponent(k)
      eigene[e * 3 + k]! += b.getComponent(k)
    }
  }
  const raus = new Uint8Array(ort.length)
  for (let i = 0; i < n; i++) {
    a.fromArray(summe, wer[i]! * 3).normalize()
    b.fromArray(eigene, i * 3).normalize()
    // Haarsträhnen haben zwei Seiten am selben Ort, die sich sonst gegenseitig aufheben.
    if (a.dot(b) < .3) a.copy(b)
    for (let k = 0; k < 3; k++) raus[i * 3 + k] = Math.round(a.getComponent(k) * 127 + 128)
  }
  return raus
}

/** Ein Mensch mit Skelett. `spiele` wählt Bewegung und Zeitpunkt. */
export class Mensch {
  readonly netz: Mesh
  private werte: Werte
  private clips: Record<string, [number, number]>
  constructor(p: Paket, name: string, haut: Texture, gemein: Werte, knochen: DataTexture) {
    this.clips = p.kopf.leute[name]!
    const g = new BufferGeometry()
    attribut(g, 'position', durch(p.feld(`${name}.ort`), 10000), 3), attribut(g, 'uv', p.feld(`${name}.uv`), 2, true)
    g.setAttribute('richtung', new BufferAttribute(rundeNormalen(g.getAttribute('position').array, p.feld(`${name}.dreiecke`)), 3, true))
    attribut(g, 'knochen', p.feld(`${name}.knochen`), 4), attribut(g, 'gewicht', p.feld(`${name}.gewicht`), 4, true)
    g.setIndex(new BufferAttribute(p.feld(`${name}.dreiecke`), 1))
    this.werte = { ...gemein, uHaut: { value: haut }, uKnochen: { value: knochen }, uBild: { value: [0, 0, 0] }, uLichtHier: { value: [0, 0, 0] }, uVonWo: { value: [0, 0, 6] }, uDrinnen: { value: 0 } }
    this.netz = new Mesh(g, stoff(S.MENSCH_V, S.MENSCH_F, this.werte))
    this.netz.frustumCulled = false
  }
  spiele(clip: string, sekunden: number) {
    const [ab, zahl] = this.clips[clip]!
    const t = (((sekunden * 10) % zahl) + zahl) % zahl, i = Math.floor(t)
    this.werte.uBild!.value = [ab + i, ab + (i + 1) % zahl, t - i]
  }
  stelle(x: number, y: number, z: number, dreh: number) {
    this.netz.position.set(x, y, z)
    // Die Figuren schauen von Haus aus nach Süden.
    this.netz.rotation.z = dreh + Math.PI / 2
  }
  beleuchte(licht: readonly [number, number, number], von: readonly [number, number, number], drinnen = false) {
    this.werte.uLichtHier!.value = licht
    this.werte.uVonWo!.value = von
    this.werte.uDrinnen!.value = drinnen ? 1 : 0
  }
}

export function knochenbild(p: Paket, name: string): DataTexture {
  const roh = p.feld(`${name}.bewegung`), n = p.reihen(`${name}.bewegung`)
  const t = new DataTexture(durch(roh, 8000), roh.length / n / 4, n, RGBAFormat, FloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return t
}
