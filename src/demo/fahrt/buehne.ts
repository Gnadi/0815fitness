// Die 3D-Fahrt: Stadt, Verkehr und Innenraum aus der Sicht des Fahrers. Gezeichnet mit Three.js, kennt weder React noch die App.
import {
  BufferAttribute, BufferGeometry, Color, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace, OneFactor, CustomBlending,
  OrthographicCamera, PerspectiveCamera, Scene, SphereGeometry, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, Group, type RawShaderMaterial, type Texture,
} from 'three'
import { Autos, baeume, BODEN, FEIN, knochenbild, Mensch, MODELLE, netz, NUR_GESPIEGELT, NUR_VORN, stadt, stoff, UEBERALL, type Wagenplatz, type Werte } from './aufbau'
import { ladeBild, ladeLagen, ladePaket, type Paket } from './daten'
import * as S from './stoffe'
import { lageAb, runde, SPUR, wegBei, type Lage } from './strecke'

// Nichts einbetten: Eingebettete Dateien dürfte die Szene wegen der CSP nicht laden.
const BILDER = import.meta.glob<string>('./daten/*.{avif,bin}', { eager: true, query: '?url&no-inline', import: 'default' })
const adresse = (name: string) => BILDER[`./daten/${name}`]!

/** Wo Augen, Handy und Lenkrad im Auto sitzen. Dieselben Zahlen stehen in scripts/fahrt/auto.py. */
const AUGE = new Vector3(-.25, .25, 1.16), HANDY = new Vector3(.33, .05, .955), HANDY_BREITE = .105
const LENKRAD = new Vector3(.476, .361, .88), LENKACHSE = new Vector3(-Math.cos(26 * Math.PI / 180), 0, Math.sin(26 * Math.PI / 180))
const SPIEGEL = {
  innen: { mitte: new Vector3(.367, .022, 1.235), ziel: new Vector3(-3, -.42, 1.02), weit: .13, hoch: .05, bild: [512, 239] },
  links: { mitte: new Vector3(.597, .966, 1.018), ziel: new Vector3(-12, 2.6, .7), weit: .1, hoch: .058, bild: [320, 209] },
  rechts: { mitte: new Vector3(.597, -.966, 1.018), ziel: new Vector3(-12, -2.9, .7), weit: .1, hoch: .058, bild: [320, 209] },
} as const
type Spiegelname = keyof typeof SPIEGEL

export type Gast = 'keiner' | 'wartet' | 'steigt' | 'sitzt' | 'geht'
export interface Stand {
  /** Der Halteplatz, an dem das Auto steht oder zuletzt gestanden ist. Zählt mit jeder Fahrt weiter. */
  halt: number
  /** Teil der Fahrzeit, der um ist. Nur, solange das Auto rollt. */
  anteil?: number
  /** Wie viele Sekunden die ganze Fahrt dauert. */
  dauer?: number
  gast: Gast
  laeutet: boolean
  innenlicht: boolean
  /** Das Handy ist groß im Bild. Dahinter reicht ein ruhigeres Bild. */
  handy: boolean
}
export interface Punkt { x: number; y: number }
/** Vier Ecken des Handys in Bildpunkten, links oben im Uhrzeigersinn. Null, wenn man woanders hinschaut. */
export type Handyecken = [Punkt, Punkt, Punkt, Punkt] | null

const GRAD = Math.PI / 180
const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const glatt = (a: number, b: number, x: number) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

interface Spiegel { netz: Mesh; ziel: WebGLRenderTarget; kamera: PerspectiveCamera; imAuto: Matrix4; matrix: Matrix4 }

export class Buehne {
  /** Meldet nach jedem Bild, wo das Handy ist. */
  beiBild?: (ecken: Handyecken, wegVonVorn: number) => void
  beiFehler?: (grund: string) => void
  private stand: Stand = { halt: 0, gast: 'keiner', laeutet: false, innenlicht: false, handy: false }
  private szene = new Scene()
  private kamera = new PerspectiveCamera(60, 1, .05, 700)
  private spiegelkamera = new PerspectiveCamera()
  private wagen = new Group()
  private spiegel = {} as Record<Spiegelname, Spiegel>
  private gemein: Werte = { uAuge: { value: new Vector3() }, uHimmel: { value: null }, uWagen: { value: new Vector4() }, uSchein: { value: 1 }, uZeit: { value: 0 } }
  private boden!: RawShaderMaterial
  private kabinenwerte!: Werte
  private lenkrad = new Group()
  private lampen: [number, number, number][] = []
  private autos!: Autos
  private gegenverkehr: { s: number; tempo: number; wagen: Wagenplatz }[] = []
  private maria!: Mensch
  private leute: { m: Mensch; geht?: { s: number; tempo: number; seite: number }; clip: string; versatz: number }[] = []
  private voll = { szene: new Scene(), kamera: new OrthographicCamera(-1, 1, 1, -1, 0, 1), netz: null as unknown as Mesh }
  private rueckbank!: RawShaderMaterial
  private kleiner!: RawShaderMaterial
  private groesser!: RawShaderMaterial
  private fertig!: RawShaderMaterial
  private haupt!: WebGLRenderTarget
  private nass!: WebGLRenderTarget
  private hoefe: WebGLRenderTarget[] = []
  private b = 1
  private h = 1
  private dichte = 1
  private skala = 1
  /** Wo das Auto im Bild gerade ist. */
  private fahrt: { halt: number; t?: number } = { halt: 0 }
  private blick = { gier: 0, nick: 0, zielGier: 0, zielNick: 0, schwungG: 0, schwungN: 0, haelt: false }
  private lauf = 0
  private zuletzt = 0
  private bildNr = 0
  private zeiten: number[] = []
  private zeit = 0
  private gastSeit = 0
  private blende = 0
  private lenk = 0
  private kurve = 0
  private vorher: Lage = lageAb(0, 0)
  private nahtempo = 0
  private laeutenSeit = 0
  private innen = 0
  private tot = false

  private constructor(private maler: WebGLRenderer, private klein: boolean, private erzwungen: boolean) {}

  static async lade(leinwand: HTMLCanvasElement, { software = false } = {}): Promise<Buehne> {
    const maler = new WebGLRenderer({ canvas: leinwand, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !software })
    // Rechnet statt eines Grafikchips der Prozessor, wäre die ganze Demo zäh. Dann bleibt es bei Standbildern.
    const gl = maler.getContext(), name = gl.getExtension('WEBGL_debug_renderer_info')
    if (!software && name && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))) {
      maler.dispose()
      throw new Error('Kein Grafikchip.')
    }
    const klein = Math.min(window.screen.width, window.screen.height) < 700
    const b = new Buehne(maler, klein, software)
    try {
      await b.baue()
      return b
    } catch (e) {
      b.schliesse()
      throw e
    }
  }

  private async baue() {
    const { maler, szene, gemein } = this
    maler.autoClear = false
    maler.setClearColor(new Color(0, 0, 0), 1)
    maler.info.autoReset = false
    const scharf = Math.min(this.klein ? 4 : 8, maler.capabilities.getMaxAnisotropy())
    const haeute = ['maria', 'jacke', 'sakko', 'stiefel', 'gilet']
    const bild = (n: string, w?: Parameters<typeof ladeBild>[1]) => ladeBild(adresse(`${n}.avif`), w)
    const [p, flaechen, relief, licht, himmel, schilder, laeden, blaetter, vg, vn, vs, rg, rn, rs, lg, ln, ls, sg, si, ...haut] = await Promise.all([
      ladePaket(adresse('welt.bin')), ladeLagen(adresse('flaechen.avif'), scharf), ladeLagen(adresse('relief.avif'), scharf),
      bild('licht', { teil: maler.capabilities.maxTextureSize < 4096 ? .5 : 1 }), bild('himmel'), bild('schilder', { farbe: NoColorSpace, stufen: true }), bild('laeden', { stufen: true, teil: this.klein ? .5 : 1 }), bild('blaetter', { stufen: true }),
      bild('vorn_grund'), bild('vorn_nah'), bild('vorn_strasse'), bild('rund_grund'), bild('rund_nah'), bild('rund_strasse'), bild('lenkrad_grund'), bild('lenkrad_nah'), bild('lenkrad_strasse'),
      bild('spiegel_grund'), bild('spiegel_innen'), ...haeute.map((n) => bild(n, { stufen: true })),
    ])
    schilder.anisotropy = laeden.anisotropy = scharf
    gemein.uHimmel!.value = himmel
    this.lampen = p.kopf.lampen

    this.nass = new WebGLRenderTarget(8, 8, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
    this.haupt = new WebGLRenderTarget(8, 8, { type: HalfFloatType, samples: this.klein ? 2 : 4 })
    this.hoefe = [0, 1, 2, 3, 4].map(() => new WebGLRenderTarget(8, 8, { type: HalfFloatType, depthBuffer: false }))

    const mitLicht: Werte = { ...gemein, uLicht: { value: licht }, uFlaechen: { value: flaechen }, uRelief: { value: relief }, uSchrift: { value: schilder }, uLaeden: { value: laeden } }
    this.boden = stoff(S.STADT_V, S.BODEN_F, { ...mitLicht, uSpiegelung: { value: this.nass.texture }, uSpiegelM: { value: new Matrix4() }, uMitSpiegelung: { value: 1 } })
    szene.add(stadt(p, {
      bau: stoff(S.STADT_V, S.BAU_F, mitLicht), fenster: stoff(S.STADT_V, S.FENSTER_F, mitLicht, { defines: { MIT_UV: 1 } }), boden: this.boden,
      schild: stoff(S.STADT_V, S.SCHILD_F, mitLicht, { defines: { MIT_UV: 1 }, transparent: true, depthWrite: false }),
    }))
    const kugel = new Mesh(new SphereGeometry(1, 24, 12), stoff(S.HIMMEL_V, S.HIMMEL_F, gemein, { depthWrite: false }))
    kugel.frustumCulled = false
    kugel.renderOrder = 10
    szene.add(kugel)
    szene.add(baeume(p, stoff(S.BAUM_V, S.BAUM_F, { ...gemein, uBlaetter: { value: blaetter } }), (x, y) => this.lichtAn(x, y)))
    this.baueAutos(p)
    this.baueLeute(p, haeute, haut as Texture[])
    this.baueWagen(p, { vg, vn, vs, rg, rn, rs, lg, ln, ls })

    this.voll.netz = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)))
    this.voll.netz.frustumCulled = false
    this.voll.szene.add(this.voll.netz)
    const flach = { depthTest: false, depthWrite: false }
    this.rueckbank = stoff(S.VOLL_V, S.RUECKBANK_F, { uGrund: { value: sg }, uInnen: { value: si }, uLampe: { value: 0 }, uTag: { value: [1, 1, 1] } }, { ...flach, transparent: true })
    this.kleiner = stoff(S.VOLL_V, S.KLEINER_F, { uBild: { value: null }, uPunkt: { value: [0, 0] }, uSchwelle: { value: 0 } }, flach)
    this.groesser = stoff(S.VOLL_V, S.GROESSER_F, { uBild: { value: null }, uPunkt: { value: [0, 0] } }, { ...flach, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor })
    this.fertig = stoff(S.VOLL_V, S.FERTIG_F, { uBild: { value: this.haupt.texture }, uHof: { value: this.hoefe[0]!.texture }, uZeit: { value: 0 }, uBlende: { value: 0 }, uHell: { value: 1.75 } }, flach)

    this.kamera.up.set(0, 0, 1)
    this.kamera.layers.enable(NUR_VORN)
    this.kamera.layers.enable(BODEN)
    this.kamera.layers.enable(FEIN)
    this.spiegelkamera.layers.enable(NUR_GESPIEGELT)
    this.spiegelkamera.matrixWorldAutoUpdate = this.spiegelkamera.matrixAutoUpdate = false
    maler.domElement.addEventListener('webglcontextlost', this.verloren)
    // Shader im Voraus übersetzen, damit das erste Bild nicht hängt
    await maler.compileAsync(szene, this.kamera)
  }

  private verloren = (e: Event) => {
    e.preventDefault()
    this.halteAn()
    if (!this.tot) this.beiFehler?.('Die Grafik ist weg.')
  }

  /** Wie viel Laternenlicht an einer Stelle ankommt. Für alles, was nicht im Lichtbild der Stadt steht. */
  private lichtAn(x: number, y: number): [number, number, number] {
    let k = 0
    for (const [lx, ly, lz] of this.lampen) {
      const d = (lx - x) ** 2 + (ly - y) ** 2
      if (d < 700) k += 19 * lz / (d + lz * lz) ** 1.5
    }
    return [k, k * .87, k * .72]
  }
  private naechsteLampe(x: number, y: number): [number, number, number] {
    let best = this.lampen[0]!, d = Infinity
    for (const l of this.lampen) {
      const e = (l[0] - x) ** 2 + (l[1] - y) ** 2
      if (e < d) [best, d] = [l, e]
    }
    return best
  }

  private baueAutos(p: Paket) {
    const parkt: Wagenplatz[] = p.kopf.aufstellung.autos.map(([x, y, grad], i) => ({ x, y, dreh: grad * GRAD, modell: MODELLE[(i * 7 + (i >> 2)) % 5]!, lack: (i * 5 + (i >> 1)) % 9, licht: this.lichtAn(x, y), lampen: 0 }))
    // Vor dem ersten Halteplatz steht ein Kollege. Sein Schild leuchtet, er ist frei.
    parkt.push({ x: 55, y: -4.35, dreh: 0, modell: 'kombi', lack: 1, licht: this.lichtAn(55, -4.35), lampen: 0, taxi: true })
    this.gegenverkehr = [30, 95, 150, 214, 290].map((s, i) => ({ s, tempo: 7.2 + (i % 3) * .25, wagen: { x: 0, y: 0, dreh: 0, modell: MODELLE[(i * 2 + 1) % 5]!, lack: i * 2, licht: [0, 0, 0], lampen: 1 } }))
    this.autos = new Autos(p, this.gemein, [...parkt, ...this.gegenverkehr.map((g) => g.wagen)])
    this.szene.add(this.autos.gruppe)
  }

  private baueLeute(p: Paket, namen: string[], haut: Texture[]) {
    const mach = (i: number, knochen = knochenbild(p, namen[i]!)) => new Mensch(p, namen[i]!, haut[i]!, this.gemein, knochen)
    this.maria = mach(0)
    this.szene.add(this.maria.netz)
    const steht = (i: number, x: number, y: number, dreh: number, versatz: number) => {
      const m = mach(i)
      m.stelle(x, y, .13, dreh * GRAD)
      m.beleuchte(this.lichtAn(x, y), this.naechsteLampe(x, y))
      this.leute.push({ m, clip: 'steht', versatz })
    }
    const geht = (i: number, s: number, seite: number, tempo: number) => this.leute.push({ m: mach(i), geht: { s, seite, tempo }, clip: 'geht', versatz: s })
    steht(4, 57.6, -7.2, 150, 0), steht(1, 56.4, -6.9, -20, 3)
    steht(3, 97.2, -30, 20, 2), steht(2, 33, 7.4, -90, 5)
    geht(1, 60, 7.6, 1.25), geht(3, 118, 7.5, -1.2), geht(2, 24, 7.7, 1.3), geht(4, 190, 7.5, 1.2)
    geht(2, 58, -7.6, -1.25), geht(4, 132, -7.6, 1.3), geht(3, 250, 7.6, 1.2), geht(1, 268, -7.5, 1.25)
    for (const l of this.leute) this.szene.add(l.m.netz)
  }

  private baueWagen(p: Paket, t: Record<'vg' | 'vn' | 'vs' | 'rg' | 'rn' | 'rs' | 'lg' | 'ln' | 'ls', Texture>) {
    this.kabinenwerte = { uSitz: { value: AUGE }, uNah: { value: new Vector3() }, uStrasse: { value: new Vector3() }, uTag: { value: [1.7, 1.7, 1.7] }, uHandyTon: { value: [1, .62, .04] }, uLampenTon: { value: [1, .87, .68] } }
    const kabine = netz(p, 'kabine', 6500, stoff(S.KABINE_V, S.KABINE_F, {
      ...this.kabinenwerte, uVornGrund: { value: t.vg }, uVornNah: { value: t.vn }, uVornStrasse: { value: t.vs }, uRundGrund: { value: t.rg }, uRundNah: { value: t.rn }, uRundStrasse: { value: t.rs },
    }))
    const rad = netz(p, 'lenkrad', 6500, stoff(S.KABINE_V, S.KABINE_F, { ...this.kabinenwerte, uGrund: { value: t.lg }, uNahBild: { value: t.ln }, uStrasseBild: { value: t.ls } }, { defines: { LENKRAD: 1 } }))
    this.lenkrad.position.copy(LENKRAD)
    rad.position.copy(LENKRAD).negate()
    this.lenkrad.add(rad)
    this.wagen.add(kabine, this.lenkrad)
    for (const name of Object.keys(SPIEGEL) as Spiegelname[]) {
      const { mitte, ziel, weit, hoch, bild } = SPIEGEL[name]
      const normal = AUGE.clone().sub(mitte).normalize().add(ziel.clone().sub(mitte).normalize()).normalize()
      const auge = AUGE.clone().addScaledVector(normal, -2 * AUGE.clone().sub(mitte).dot(normal))
      const weg = auge.distanceTo(mitte), form = (weit + .02) / (hoch + .02)
      const kamera = new PerspectiveCamera(2 * Math.atan((hoch + .02) / weg) / GRAD, form, weg + .06, 400)
      kamera.up.set(0, 0, 1)
      kamera.position.copy(auge)
      kamera.lookAt(mitte)
      kamera.updateMatrixWorld()
      const imAuto = kamera.matrixWorld.clone()
      const matrix = new Matrix4().multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)
      kamera.matrixAutoUpdate = kamera.matrixWorldAutoUpdate = false
      kamera.layers.enable(BODEN)
      kamera.layers.enable(name === 'innen' ? FEIN : NUR_GESPIEGELT)
      const bildziel = new WebGLRenderTarget(bild[0], bild[1], { type: HalfFloatType, samples: 2 })
      const glas = netz(p, `spiegel_${name}`, 20000, stoff(S.GLAS_V, S.GLAS_F, { uBild: { value: bildziel.texture }, uSpiegelM: { value: matrix }, uMitte: { value: mitte }, uNormal: { value: normal } }))
      this.wagen.add(glas)
      this.spiegel[name] = { netz: glas, ziel: bildziel, kamera, imAuto, matrix }
    }
    this.wagen.traverse((o) => { o.layers.set(NUR_VORN); o.renderOrder = -1; o.frustumCulled = false })
    this.szene.add(this.wagen)
  }

  // ── Von außen ──────────────────────────────────────────────────────────────

  setze(neu: Stand) {
    if (neu.gast !== this.stand.gast) this.gastSeit = this.zeit
    if (neu.laeutet && !this.stand.laeutet) this.laeutenSeit = this.zeit
    // Beim Losfahren und wenn das Handy läutet, schaut man wieder nach vorn.
    if ((neu.anteil !== undefined) !== (this.stand.anteil !== undefined) || (neu.laeutet && !this.stand.laeutet) || (neu.handy && !this.stand.handy)) this.nachVorn()
    this.stand = neu
    this.folge()
  }
  /** Die App meldet nur ein paar Mal je Sekunde, wie weit das Auto ist. Dazwischen läuft eine eigene Uhr weiter. */
  private folge() {
    const { halt, anteil } = this.stand, f = this.fahrt
    if (f.halt === halt && f.t !== undefined && anteil !== undefined && Math.abs(anteil - f.t) < .15) return
    // Die letzten Meter rollt das Auto noch aus.
    if (f.halt === halt - 1 && f.t !== undefined && anteil === undefined && f.t > .85) return
    const springt = f.halt !== halt || Math.abs((anteil ?? 0) - (f.t ?? 0)) > .15
    this.fahrt = { halt, t: anteil }
    if (springt) this.blende = 0
  }
  private rolle(dt: number) {
    const f = this.fahrt, { halt, anteil, dauer = 12 } = this.stand
    if (f.t === undefined) return
    f.t += dt / dauer
    if (f.halt === halt && anteil !== undefined) f.t = Math.min(.999, f.t + (anteil - f.t) * Math.min(1, dt * 1.2))
    else if (f.t >= 1) this.fahrt = { halt, t: undefined }
  }
  nachVorn() { this.blick.zielGier = this.blick.zielNick = this.blick.schwungG = this.blick.schwungN = 0 }
  /** Umschauen in Bildpunkten. Wie bei einem Foto, das man mit dem Finger verschiebt. */
  schaue(dx: number, dy: number) {
    const je = this.kamera.fov * GRAD / this.h
    this.blick.haelt = true
    this.dreheBlick(dx * je * 1.15, dy * je * 1.15)
    this.blick.schwungG = dx * je
    this.blick.schwungN = dy * je
  }
  lasseLos() { this.blick.haelt = false }
  /** Mit den Pfeiltasten: eine Drehung in Grad. */
  drehe(gier: number, nick: number) { this.dreheBlick(gier * GRAD, nick * GRAD) }
  private dreheBlick(g: number, n: number) {
    // Links hinten sitzt man sich selbst im Weg, rechts sieht man bis zur Rückbank.
    this.blick.zielGier = klemme(this.blick.zielGier + g, -152 * GRAD, 85 * GRAD)
    this.blick.zielNick = klemme(this.blick.zielNick + n, -38 * GRAD, 42 * GRAD)
  }

  groesse(b: number, h: number) {
    if (b < 2 || h < 2) return
    this.b = b
    this.h = h
    this.dichte = Math.min(window.devicePixelRatio || 1, 2)
    this.maler.setPixelRatio(1)
    this.maler.setSize(Math.round(b * this.dichte), Math.round(h * this.dichte), false)
    this.messe()
  }
  private messe() {
    const x = Math.max(2, Math.round(this.b * this.dichte * this.skala)), y = Math.max(2, Math.round(this.h * this.dichte * this.skala))
    this.haupt.setSize(x, y)
    this.nass.setSize(x >> 1, y >> 1)
    this.hoefe.forEach((z, i) => z.setSize(Math.max(1, x >> (i + 1)), Math.max(1, y >> (i + 1))))
    const form = this.b / this.h
    // Am hohen Handy sieht man weniger zur Seite, am Bildschirm mehr.
    const quer = form < 1 ? 50 : 50 + 32 * glatt(1, 1.9, form)
    this.kamera.fov = klemme(2 * Math.atan(Math.tan(quer * GRAD / 2) / form) / GRAD, 42, 72)
    this.kamera.aspect = form
    this.kamera.updateProjectionMatrix()
  }

  starte() {
    if (this.lauf || this.tot) return
    this.zuletzt = performance.now()
    const bild = (t: number) => {
      this.lauf = requestAnimationFrame(bild)
      const alt = t - this.zuletzt
      // Verdeckt das große Handy die Straße oder steht das Auto, reichen halb so viele Bilder. Das schont den Akku.
      if (alt < (this.stand.handy ? 30 : 0)) return
      this.zuletzt = t
      this.passeAn(alt)
      this.zeichne(Math.min(.1, alt / 1000))
    }
    this.lauf = requestAnimationFrame(bild)
  }
  halteAn() {
    cancelAnimationFrame(this.lauf)
    this.lauf = 0
  }
  schliesse() {
    if (this.tot) return
    this.tot = true
    this.halteAn()
    this.szene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as RawShaderMaterial).dispose() } })
    for (const z of [this.haupt, this.nass, ...this.hoefe, ...Object.values(this.spiegel).map((s) => s.ziel)]) z?.dispose()
    this.maler.dispose()
    this.maler.forceContextLoss()
  }

  /** Kommt das Gerät nicht mit, wird das Bild gröber. Hilft das nicht, kommen Standbilder. */
  private passeAn(ms: number) {
    // Sehr lange Pausen kommen davon, dass die Seite im Hintergrund war.
    if (this.stand.handy || ms > 1500) return
    this.zeiten.push(ms)
    if (this.zeiten.length < 24) return
    const mitte = this.zeiten.sort((a, b) => a - b)[12]!
    this.zeiten = []
    if (mitte > 180 && !this.erzwungen) return this.beiFehler?.('Zu langsam.')
    if (mitte > 24 && this.skala > .5) this.skala = Math.max(.5, this.skala * (mitte > 40 ? .7 : .84))
    else if (mitte > 70 && !this.erzwungen) return this.beiFehler?.('Zu langsam.')
    else return
    this.messe()
  }

  // ── Ein Bild ───────────────────────────────────────────────────────────────

  zeichne(dt: number) {
    const { blick, wagen, kamera, gemein, maler } = this
    this.zeit += dt
    this.bildNr++
    maler.info.reset()
    gemein.uZeit!.value = this.zeit % 1000

    // Eigenes Auto
    this.rolle(dt)
    const l = lageAb(this.fahrt.halt, this.fahrt.t === undefined ? 0 : wegBei(this.fahrt.halt, this.fahrt.t))
    const dw = Math.atan2(Math.sin(l.dreh - this.vorher.dreh), Math.cos(l.dreh - this.vorher.dreh)), weg = Math.hypot(l.x - this.vorher.x, l.y - this.vorher.y)
    this.vorher = l
    const kruemmung = weg > .004 && weg < 4 ? dw / weg : 0
    this.lenk += (klemme(kruemmung * 11.5, -1.9, 1.9) - this.lenk) * Math.min(1, dt * 7)
    this.kurve += (klemme(kruemmung * 2.2, -.34, .34) - this.kurve) * Math.min(1, dt * 2.5)
    this.nahtempo += ((dt > 0 && weg < 4 ? weg / dt : 0) - this.nahtempo) * Math.min(1, dt * 5)
    const ruettelt = Math.min(1, this.nahtempo / 9) * .0035 * (Math.sin(this.zeit * 23) * .6 + Math.sin(this.zeit * 37.3) * .4) + Math.sin(this.zeit * 5.1) * Math.min(1, this.nahtempo / 9) * .004
    wagen.position.set(l.x, l.y, ruettelt)
    wagen.rotation.set(0, 0, l.dreh)
    this.lenkrad.quaternion.setFromAxisAngle(LENKACHSE, this.lenk)
    wagen.updateMatrixWorld()
    ;(gemein.uWagen!.value as Vector4).set(l.x, l.y, Math.cos(l.dreh), Math.sin(l.dreh))

    // Blick
    if (!blick.haelt) {
      this.dreheBlick(blick.schwungG, blick.schwungN)
      const reibt = Math.exp(-dt * 5)
      blick.schwungG *= reibt
      blick.schwungN *= reibt
    }
    const folgt = 1 - Math.exp(-dt * (blick.haelt ? 22 : 6))
    blick.gier += (blick.zielGier - blick.gier) * folgt
    blick.nick += (blick.zielNick - blick.nick) * folgt
    const form = this.b / this.h, zurueck = glatt(60, 130, Math.abs(blick.gier) / GRAD)
    const gier = l.dreh + (-9 + 5 * glatt(1.3, 1.9, form)) * GRAD * (1 - zurueck) + blick.gier + this.kurve * (1 - glatt(20, 60, Math.abs(blick.gier) / GRAD))
    const nick = (form < 1 ? -8 : -9) * GRAD + blick.nick
    kamera.position.copy(AUGE).add(new Vector3(.03 + .05 * zurueck, -.05 * zurueck * Math.sign(blick.gier), 0)).applyMatrix4(wagen.matrixWorld)
    kamera.lookAt(kamera.position.x + Math.cos(gier) * Math.cos(nick), kamera.position.y + Math.sin(gier) * Math.cos(nick), kamera.position.z + Math.sin(nick))
    kamera.updateMatrixWorld()

    this.bewege(dt)
    this.leuchte(l, dt)
    const maria = this.stelleGast(l, dt)

    // Was sich in der nassen Straße spiegelt: dieselbe Stadt, am Boden umgeklappt
    const sk = this.spiegelkamera
    sk.projectionMatrix.copy(kamera.projectionMatrix)
    sk.projectionMatrixInverse.copy(kamera.projectionMatrixInverse)
    sk.matrixWorldInverse.copy(kamera.matrixWorldInverse).multiply(new Matrix4().makeScale(1, 1, -1))
    sk.matrixWorld.copy(sk.matrixWorldInverse).invert()
    ;(gemein.uAuge!.value as Vector3).copy(kamera.position).setZ(-kamera.position.z)
    this.male(this.nass, sk)
    const bw = this.boden.uniforms
    ;(bw.uSpiegelM!.value as Matrix4).set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1).multiply(sk.projectionMatrix).multiply(sk.matrixWorldInverse)

    // Rückspiegel: einer je Bild, das merkt man bei der Größe nicht.
    bw.uMitSpiegelung!.value = 0
    const reihum = (['innen', 'links', 'innen', 'rechts'] as const)[this.bildNr % 4]!
    if (this.bildNr < 5 || this.siehtSpiegel(reihum)) this.maleSpiegel(reihum, maria)
    bw.uMitSpiegelung!.value = 1

    ;(gemein.uAuge!.value as Vector3).copy(kamera.position)
    this.male(this.haupt, kamera)

    // Lichthöfe: erst immer kleiner, dann weich zurück
    const vollbild = this.voll
    const ueber = (m: RawShaderMaterial, ziel: WebGLRenderTarget | null, von?: WebGLRenderTarget) => {
      if (von) {
        m.uniforms.uBild!.value = von.texture
        m.uniforms.uPunkt!.value = [1 / von.width, 1 / von.height]
      }
      vollbild.netz.material = m
      maler.setRenderTarget(ziel)
      maler.render(vollbild.szene, vollbild.kamera)
    }
    this.hoefe.forEach((z, i) => {
      this.kleiner.uniforms.uSchwelle!.value = i ? 0 : .85
      ueber(this.kleiner, z, i ? this.hoefe[i - 1] : this.haupt)
    })
    for (let i = 3; i >= 0; i--) ueber(this.groesser, this.hoefe[i]!, this.hoefe[i + 1])
    this.blende = Math.min(1, this.blende + dt * 1.6)
    this.fertig.uniforms.uZeit!.value = this.zeit
    this.fertig.uniforms.uBlende!.value = glatt(0, 1, this.blende)
    ueber(this.fertig, null)

    this.beiBild?.(this.handyecken(), Math.abs(blick.zielGier) / GRAD)
  }

  private male(ziel: WebGLRenderTarget, k: PerspectiveCamera) {
    this.maler.setRenderTarget(ziel)
    this.maler.clear()
    this.maler.render(this.szene, k)
  }

  private siehtSpiegel(name: Spiegelname): boolean {
    const p = SPIEGEL[name].mitte.clone().applyMatrix4(this.wagen.matrixWorld).project(this.kamera)
    return p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25
  }

  private maleSpiegel(name: Spiegelname, maria: boolean) {
    const s = this.spiegel[name], { maler, gemein } = this
    s.kamera.matrixWorld.multiplyMatrices(this.wagen.matrixWorld, s.imAuto)
    s.kamera.matrixWorldInverse.copy(s.kamera.matrixWorld).invert()
    ;(gemein.uAuge!.value as Vector3).setFromMatrixPosition(s.kamera.matrixWorld)
    const n = this.maria.netz
    if (maria) n.visible = false
    this.male(s.ziel, s.kamera)
    if (maria) n.visible = true
    if (name !== 'innen') return
    this.voll.netz.material = this.rueckbank
    maler.render(this.voll.szene, this.voll.kamera)
    if (!maria) return
    // Der Fahrgast sitzt vor der Rückbank und wird zuletzt darübergemalt.
    maler.clearDepth()
    const wo = n.parent!
    this.voll.szene.add(n)
    this.voll.netz.visible = false
    n.layers.set(UEBERALL)
    maler.render(this.voll.szene, s.kamera)
    n.layers.set(NUR_VORN)
    this.voll.netz.visible = true
    wo.add(n)
  }

  /** Weit entfernte Menschen fallen weg, in Pfützen spiegeln sich nur nahe. */
  private zeige(m: Mensch, weit: number): boolean {
    m.netz.layers.set(weit < 28 ? UEBERALL : BODEN)
    return m.netz.visible = weit < 70
  }

  private bewege(dt: number) {
    const { x, y } = this.wagen.position
    for (const g of this.gegenverkehr) {
      g.s -= g.tempo * dt
      const l = runde(g.s, -SPUR, 9.6)
      Object.assign(g.wagen, { x: l.x, y: l.y, dreh: l.dreh + Math.PI, licht: this.lichtAn(l.x, l.y) })
    }
    this.autos.stelle(x, y)
    for (const l of this.leute) {
      l.m.spiele(l.clip, (this.zeit + l.versatz) * (l.geht ? Math.abs(l.geht.tempo) / 1.25 : 1))
      if (!l.geht) {
        this.zeige(l.m, Math.hypot(l.m.netz.position.x - x, l.m.netz.position.y - y))
        continue
      }
      l.geht.s += l.geht.tempo * dt
      const p = runde(l.geht.s, l.geht.seite, l.geht.seite > 0 ? 1 : 12)
      if (!this.zeige(l.m, Math.hypot(p.x - x, p.y - y))) continue
      l.m.stelle(p.x, p.y, .13, p.dreh + (l.geht.tempo < 0 ? Math.PI : 0))
      l.m.beleuchte(this.lichtAn(p.x, p.y), this.naechsteLampe(p.x, p.y))
    }
  }

  /** Laternen, Gegenverkehr, Handy und Innenlicht scheinen ins Auto. */
  private leuchte(l: Lage, dt: number) {
    const c = Math.cos(l.dreh), s = Math.sin(l.dreh)
    let vorn = 0, seite = 0, hinten = 0, gegen = 0
    const hut = (x: number, m: number, w: number) => Math.max(0, 1 - Math.abs(x - m) / w)
    for (const [x, y] of this.lampen) {
      const dx = x - l.x, dy = y - l.y, vor = dx * c + dy * s, quer = Math.abs(-dx * s + dy * c)
      if (Math.abs(vor) > 18 || quer > 11) continue
      const nah = 24 / (12 + quer * quer)
      vorn += hut(vor, 7.5, 7.1) * nah
      seite += hut(vor, .4, 7.2) * nah
      hinten += hut(vor, -7, 7.4) * nah
    }
    for (const { wagen: w } of this.gegenverkehr) {
      const dx = w.x - l.x, dy = w.y - l.y, vor = dx * c + dy * s, quer = -dx * s + dy * c
      if (vor > 3 && vor < 40 && quer > 0 && quer < 9 && Math.cos(w.dreh - l.dreh) < -.5) gegen = Math.max(gegen, glatt(3, 11, vor) * 170 / (vor * vor + 60))
    }
    this.innen += ((this.stand.innenlicht ? 1 : 0) - this.innen) * Math.min(1, dt * 3.5)
    const t = this.zeit - this.laeutenSeit
    const gelb = this.stand.laeutet ? .62 + .38 * Math.sin(t * 5.2 - 1.2) : 0
    ;(this.kabinenwerte.uStrasse!.value as Vector3).set(vorn, seite, hinten)
    ;(this.kabinenwerte.uNah!.value as Vector3).set(this.innen, this.stand.laeutet ? gelb : .05, gegen)
    this.kabinenwerte.uHandyTon!.value = this.stand.laeutet ? [1, .62, .04] : [.8, .9, 1]
    this.rueckbank.uniforms.uLampe!.value = this.innen
    this.lichtImAuto = [.10 + (hinten + seite) * .25 + this.innen * .9, .09 + (hinten + seite) * .22 + this.innen * .78, .085 + (hinten + seite) * .18 + this.innen * .6]
  }
  private lichtImAuto: [number, number, number] = [0, 0, 0]

  /** Der Fahrgast wartet am Gehsteig, steigt ein, sitzt hinten und geht am Ziel davon. Gibt an, ob er im Auto sitzt. */
  private stelleGast(l: Lage, _dt: number): boolean {
    const m = this.maria, { gast, halt, anteil } = this.stand, t = this.zeit - this.gastSeit
    const imAuto = (x: number, y: number, von: Lage) => [von.x + Math.cos(von.dreh) * x - Math.sin(von.dreh) * y, von.y + Math.sin(von.dreh) * x + Math.cos(von.dreh) * y] as const
    const BLEIBT = 3.6, TUER = -.9, SCHRITT = 1.35
    const einstieg = (BLEIBT - TUER) / SCHRITT
    const sitzt = gast === 'sitzt' || (gast === 'steigt' && t > einstieg)
    m.netz.visible = gast !== 'keiner'
    m.netz.layers.set(sitzt ? NUR_VORN : UEBERALL)
    if (gast === 'keiner') return false
    if (sitzt) {
      const [x, y] = imAuto(-1, -.38, l)
      m.spiele('sitzt', this.zeit)
      m.stelle(x, y, -.03, l.dreh)
      const [vx, vy] = imAuto(-.1, .1, l)
      m.beleuchte(this.lichtImAuto, [vx, vy, 1.9], true)
      return true
    }
    const platz = lageAb(halt + (anteil === undefined ? 0 : 1), 0)
    if (gast === 'geht') {
      const vor = Math.max(0, t - .4) * SCHRITT, [x, y] = imAuto(TUER - vor, -1.9 - .8 * glatt(0, 3, vor), platz)
      m.netz.visible = vor < 14
      m.spiele('geht', t)
      m.stelle(x, y, .13, platz.dreh + Math.PI)
      m.beleuchte(this.lichtAn(x, y), this.naechsteLampe(x, y))
      return false
    }
    const vor = gast === 'steigt' ? BLEIBT - t * SCHRITT : BLEIBT, [x, y] = imAuto(vor, -1.75, platz)
    if (gast === 'steigt') {
      m.spiele('geht', t)
      m.stelle(x, y, .13, platz.dreh + Math.PI)
    } else {
      // Kommt das Taxi in Sicht, winkt sie.
      const weit = Math.hypot(x - l.x, y - l.y)
      m.spiele(weit < 45 && weit > 6 ? 'winkt' : 'wartet', this.zeit)
      m.stelle(x, y, .13, Math.atan2(l.y - y, l.x - x))
    }
    m.beleuchte(this.lichtAn(x, y), this.naechsteLampe(x, y))
    return false
  }

  private handyecken(): Handyecken {
    const r = AUGE.clone().sub(HANDY).normalize(), hoch = new Vector3(0, 0, 1).addScaledVector(r, -r.z).normalize(), quer = new Vector3().crossVectors(hoch, r)
    const ecken: Punkt[] = []
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
      const p = HANDY.clone().addScaledVector(quer, a * HANDY_BREITE / 2).addScaledVector(hoch, b * HANDY_BREITE).applyMatrix4(this.wagen.matrixWorld).applyMatrix4(this.kamera.matrixWorldInverse)
      if (p.z > -.05) return null
      p.applyMatrix4(this.kamera.projectionMatrix)
      ecken.push({ x: (p.x * .5 + .5) * this.b, y: (.5 - p.y * .5) * this.h })
    }
    const draussen = ecken.every((e) => e.x < -40) || ecken.every((e) => e.x > this.b + 40) || ecken.every((e) => e.y < -40) || ecken.every((e) => e.y > this.h + 40)
    return draussen ? null : ecken as Handyecken
  }
}
