// Zeichnet ein einzelnes Auto mit WebGL2. Lack, Lampen und Himmel sind dieselben wie in scripts/autos/studio.py,
// damit das Modell aussieht wie das Bild, dessen Platz es einnimmt.
import type { Autofarbe } from '../shared/auto'
import type { Form } from './form'

/** So viele Meter zeigt die quadratische Leinwand dort, wo das Auto steht. Beim Fahren ist mehr zu sehen, damit das Licht der Scheinwerfer Platz hat. */
export const FELD = { steht: 9, faehrt: 13 }
const ABSTAND = 14
export const AUGENHOEHE = 5.2 * Math.PI / 180

export interface Ansicht {
  feld: number
  /** Drehung um die Hochachse, 0 wie im Bild. */ gier: number
  /** Wie steil man auf das Auto schaut. */ hoch: number
  /** 1: Bildmitte wie im Bild auf der Startseite, 0: Mitte des Autos. */ wieBild: number
  lenk: number; rollweg: number; nick: number; wank: number
  front: number; schild: number; bremse: number
  /** 0 im gelben Studio, 1 auf weißer Seite. */ weiss: number
}
export const RUHE: Ansicht = { feld: FELD.steht, gier: 0, hoch: AUGENHOEHE, wieBild: 1, lenk: 0, rollweg: 0, nick: 0, wank: 0, front: 0, schild: 1, bremse: 0, weiss: 0 }

/** Lackfarben wie in scripts/autos/misch.py, das vierte Feld sagt, ob es Metallic ist. */
const LACK: Record<Autofarbe, [number, number, number, number]> = {
  silber: [.60, .62, .64, 1], grau: [.115, .122, .130, 1], blau: [.012, .070, .27, 1], rot: [.36, .008, .012, 1], gruen: [.014, .10, .05, 1],
  schwarz: [.006, .006, .0065, 0], weiss: [.84, .84, .82, 0], beige: [.80, .61, .37, 0],
}

const AUTO_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 ort; layout(location=1) in vec3 richtung; layout(location=2) in vec3 art;
uniform mat4 uBild; uniform mat3 uDreh, uKoerper; uniform vec4 uRad[4]; uniform float uRoll, uLenk, uInnen;
out vec3 vP, vN, vO; flat out int vS; out float vFrei;
void main() {
  vec3 n = normalize(richtung), p = ort * 1e-4 - n * uInnen;
  vO = p;
  int rad = int(art.y + .5);
  if (rad > 0) {
    vec4 m = uRad[rad - 1];
    float w = uRoll / m.w, c = cos(w), s = sin(w);
    mat3 r = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
    if (rad < 3) { float a = cos(uLenk), b = sin(uLenk); r = mat3(a, b, 0., -b, a, 0., 0., 0., 1.) * r; }
    p = m.xyz + r * (p - m.xyz); n = r * n;
  } else { p = uKoerper * (p - vec3(0., 0., .45)) + vec3(0., 0., .45); n = uKoerper * n; }
  vP = uDreh * p; vN = uDreh * n; vS = int(art.x + .5); vFrei = art.z / 255.;
  gl_Position = uBild * vec4(vP, 1.);
  // Die dunkle Hülle liegt ein Stück hinter dem Lack
  if (uInnen > 0.) gl_Position.z += .0016 * gl_Position.w;
}`

const AUTO_F = `#version 300 es
precision highp float;
in vec3 vP, vN, vO; flat in int vS; in float vFrei;
uniform vec3 uAuge; uniform vec4 uLack, uTafel; uniform vec2 uSchildOrt, uHinten, uFelge; uniform float uSchild, uBremse, uFront, uWeiss, uInnen; uniform sampler2D uSchrift;
out vec4 aus;
vec3 himmel(float z) {
  vec3 c = mix(vec3(.60, .44, .20), vec3(1., .70, .22), smoothstep(-.05, .10, z));
  c = mix(c, vec3(1., .88, .68), smoothstep(.10, .34, z)); c = mix(c, vec3(1., .97, .92), smoothstep(.34, 1., z));
  return mix(c * .42, vec3(mix(.24, .44, smoothstep(-.3, .7, z))), uWeiss);
}
// Eine Leuchtfläche im Studio: Trifft der gespiegelte Blick sie? Rauer Lack verwischt den Rand.
float flaeche(vec3 p, vec3 r, vec3 ort, vec3 ziel, vec2 halb, float rau) {
  vec3 d = normalize(ziel - ort), u = normalize(cross(d, vec3(0., 0., 1.))), v = cross(u, d);
  float k = dot(r, d);
  if (k > -.02) return 0.;
  float t = dot(ort - p, d) / k;
  if (t < 0.) return 0.;
  vec3 q = p + r * t - ort;
  float w = max(.03, rau * t);
  vec2 a = abs(vec2(dot(q, u), dot(q, v)));
  vec2 f = smoothstep(halb + w, max(vec2(0.), halb - w), a) * min(vec2(1.), (halb * 1.2) / w);
  return f.x * f.y;
}
vec3 spiegel(vec3 p, vec3 r, float rau) {
  vec3 c = himmel(r.z);
  c += vec3(.78, .87, 1.) * 11. * flaeche(p, r, vec3(.2, -.5, 4.6), vec3(.2, 0., 0.), vec2(3.2, .65), rau);
  c += vec3(.80, .88, 1.) * 34. * flaeche(p, r, vec3(.4, -6.5, 2.3), vec3(.2, 0., .75), vec2(4., .175), rau);
  c += vec3(1., .85, .5) * 20. * flaeche(p, r, vec3(-6.5, 2.6, 2.2), vec3(-.5, 0., .9), vec2(.6, 1.2), rau);
  c += vec3(.82, .9, 1.) * 24. * flaeche(p, r, vec3(7.5, -1., 2.), vec3(1.5, 0., .7), vec2(1.3, .25), rau);
  return c;
}
vec3 streu(vec3 n) {
  vec3 c = himmel(n.z * .7 + .1);
  c += vec3(.78, .87, 1.) * 1.7 * max(0., dot(n, normalize(vec3(.1, -.2, 1.))));
  c += vec3(.80, .88, 1.) * .85 * max(0., dot(n, normalize(vec3(.1, -1., .25))));
  c += vec3(1., .85, .5) * .5 * max(0., dot(n, normalize(vec3(-1., .4, .25)))) + vec3(.82, .9, 1.) * .3 * max(0., dot(n, normalize(vec3(1., -.15, .2))));
  return c * mix(1., .72, uWeiss);
}
vec3 ton(vec3 x) {
  x = mix(x, .62 + .38 * (1. - exp(-(x - .62) / .38 * .8)), step(.62, x));
  return clamp(mix(12.92 * x, 1.055 * pow(max(x, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, x)), 0., 1.);
}
void main() {
  // Dunkle Hülle, damit durch Fugen nicht die Seite scheint
  if (uInnen > 0.) { aus = vec4(.03, .03, .032, 1.); return; }
  vec3 v = normalize(uAuge - vP), n = normalize(vN);
  if (dot(n, v) < 0.) n = normalize(n - 1.9 * dot(n, v) * v);
  vec3 r = reflect(-v, n);
  float nv = clamp(dot(n, v), 0., 1.), ao = vFrei * vFrei * .55 + vFrei * .45;
  vec3 grund = vec3(.012), leucht = vec3(0.);
  float metall = 0., rau = .5, klar = 0.;
  if (vS == 0) { grund = uLack.rgb; metall = uLack.a * .88; rau = .33; klar = 1.; }
  else if (vS == 1) { grund = vec3(.020, .022, .023); klar = 1.; }
  else if (vS == 2) { grund = vec3(.72, .73, .75); metall = 1.; rau = .12; }
  else if (vS == 3) { grund = vec3(.50, .51, .53) * uFelge.x; metall = uFelge.y; rau = .27; klar = .5; }
  else if (vS == 4) { grund = vec3(.013); rau = .72; }
  else if (vS == 5) grund = vec3(.013);
  else if (vS == 6) { grund = vec3(.33, .008, .008); klar = 1.; leucht = vec3(1.6, .03, .02) * uBremse; }
  else if (vS == 7) { grund = vec3(.55, .56, .58); metall = 1.; rau = .16; klar = 1.; leucht = vec3(1.5, 1.6, 1.7) * uFront * step(0., vO.x) * vFrei; }
  else if (vS == 8) {
    grund = vec3(.74, .74, .72);
    if (vO.x > 0. && uTafel.z > 0.) grund = pow(texture(uSchrift, vec2(vO.y / .52 + .5, .5 - (vO.z - uTafel.y) / .12)).rgb, vec3(2.2)) * .82;
    if (vO.x < 0. && uTafel.z > 0.) grund = pow(texture(uSchrift, vec2(.5 - (vO.y - uHinten.x) / .52, .5 - (vO.z - uHinten.y) / .12)).rgb, vec3(2.2)) * .82;
  }
  else if (vS == 9) {
    grund = vec3(.80, .72, .46); klar = .7;
    vec2 k = vec2(vO.y / .40, (vO.z - uSchildOrt.y) * 3.6);
    leucht = mix(vec3(1.35, 1.12, .42), vec3(1.15, .74, .07), smoothstep(0., 1.1, length(k))) * uSchild;
  }
  else if (vS == 10) { grund = vec3(.006); rau = .6; }
  else if (vS == 11) { grund = vec3(.007); klar = .6; }
  else { grund = vec3(.6, .18, .01); klar = 1.; }
  vec3 f0 = mix(vec3(.04), grund, metall);
  float rand = pow(1. - nv, 5.);
  vec3 c = grund * (1. - metall) * streu(n) * ao;
  // Unter Fugen und in Radkästen spiegelt sich kaum etwas
  float offen = mix(.12, 1., smoothstep(.05, .75, vFrei));
  if (metall > 0.) c += (f0 + (1. - f0) * rand * .5) * mix(streu(n) * .55, spiegel(vP, r, rau * .9), .72) * offen * mix(.55, 1., ao);
  else if (klar == 0.) c += (.03 + .4 * rand) * himmel(r.z) * ao * (1. - rau * .7) * .6;
  if (klar > 0.) { float f = (.04 + .96 * rand) * klar; c = c * (1. - f) + min(spiegel(vP, r, .012), vec3(14.)) * f * offen; }
  c += leucht;
  aus = vec4(ton(c), 1.);
}`

const FLECK_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 ecke;
uniform mat4 uBild; uniform vec3 uMitte, uU, uV; out vec2 vE; out vec3 vP;
void main() { vE = ecke; vP = uMitte + uU * ecke.x + uV * ecke.y; gl_Position = uBild * vec4(vP, 1.); }`

const BODEN_F = `#version 300 es
precision highp float;
in vec2 vE; uniform vec4 uMass; uniform float uFront, uWeiss, uLampe; out vec4 aus;
void main() {
  // vE ist hier der Ort neben dem Auto in Metern
  vec2 p = vE * vec2(6.5, 3.6);
  vec2 q = abs(p) - uMass.xy * .5 + .30;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .30;
  float schatten = .80 * smoothstep(.10, -.55, d) + .30 * smoothstep(.75, -.2, d) * (1. - .5 * uWeiss);
  schatten = min(schatten, .92);
  // Scheinwerfer auf der Straße
  float vor = p.x - uLampe, k = 0.;
  for (int i = -1; i < 2; i += 2) k += smoothstep(.55 + vor * .30, 0., abs(p.y - float(i) * uMass.y * .36)) * .5;
  k *= smoothstep(-.1, .5, vor) * smoothstep(6.5 - uLampe, .4, vor) * uFront;
  vec3 licht = vec3(1., .84, .40);
  float a = k * .62 * (1. - schatten);
  aus = vec4(licht * a, a + schatten * (1. - a));
}`

const SCHEIN_F = `#version 300 es
precision highp float;
in vec2 vE; uniform vec3 uTon; uniform float uKraft, uHart; out vec4 aus;
void main() { float r = length(vE), a = (pow(max(0., 1. - r), 2.2) * .8 + smoothstep(uHart, 0., r)) * uKraft; a = min(a, 1.); aus = vec4(uTon * a, a); }`

type V3 = [number, number, number]
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const punkt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const eins = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
/** Drei Spalten hintereinander, wie WebGL sie erwartet. */
const mal3 = (m: number[], n: number[]) => [0, 1, 2].flatMap((s) => [0, 1, 2].map((z) => m[z]! * n[s * 3]! + m[3 + z]! * n[s * 3 + 1]! + m[6 + z]! * n[s * 3 + 2]!))
const auf = (m: number[], p: V3): V3 => [0, 1, 2].map((z) => m[z]! * p[0] + m[3 + z]! * p[1] + m[6 + z]! * p[2]) as V3

export class Auto3d {
  form?: Form
  private programme: Record<'auto' | 'boden' | 'schein', { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }>
  private netz: WebGLVertexArrayObject | null = null
  private teile: WebGLBuffer[] = []
  private fleck: WebGLVertexArrayObject | null
  private schrift: WebGLTexture | null
  private hatSchrift = false
  private lack = LACK.silber
  private zahl = 0

  constructor(readonly leinwand: HTMLCanvasElement, private gl: WebGL2RenderingContext) {
    const baue = (v: string, f: string) => {
      const p = gl.createProgram()
      for (const [art, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
        const s = gl.createShader(art)!
        gl.shaderSource(s, text)
        gl.compileShader(s)
        gl.attachShader(p, s)
      }
      gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'Shader')
      const orte = new Map<string, WebGLUniformLocation | null>()
      return { p, u: (n: string) => { if (!orte.has(n)) orte.set(n, gl.getUniformLocation(p, n)); return orte.get(n)! } }
    }
    this.programme = { auto: baue(AUTO_V, AUTO_F), boden: baue(FLECK_V, BODEN_F), schein: baue(FLECK_V, SCHEIN_F) }
    this.fleck = gl.createVertexArray()
    gl.bindVertexArray(this.fleck)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.schrift = gl.createTexture()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.clearColor(0, 0, 0, 0)
  }

  static auf(leinwand: HTMLCanvasElement): Auto3d {
    const gl = leinwand.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true })
    if (!gl) throw new Error('Kein WebGL2.')
    return new Auto3d(leinwand, gl)
  }

  setzeFarbe(farbe: Autofarbe) { this.lack = LACK[farbe] }

  setzeForm(form: Form) {
    const { gl } = this
    for (const b of this.teile) gl.deleteBuffer(b)
    gl.deleteVertexArray(this.netz)
    this.teile = []
    this.netz = gl.createVertexArray()
    gl.bindVertexArray(this.netz)
    const lege = (ziel: number, daten: ArrayBufferView<ArrayBuffer>) => {
      const b = gl.createBuffer()
      this.teile.push(b)
      gl.bindBuffer(ziel, b)
      gl.bufferData(ziel, daten, gl.STATIC_DRAW)
    }
    const { ort, richtung, stoff, rad, frei, dreiecke } = form.punkte
    // Je Punkt vier Zahlen, damit die Grafik sie am Stück lesen kann
    const vier = <T extends Int16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>>(raus: T, von: (i: number, s: number) => number) => { for (let i = 0; i < stoff.length; i++) for (let s = 0; s < 3; s++) raus[i * 4 + s] = von(i, s); return raus }
    const n = stoff.length * 4
    lege(gl.ARRAY_BUFFER, vier(new Int16Array(n), (i, s) => ort[i * 3 + s]!))
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 8, 0)
    lege(gl.ARRAY_BUFFER, vier(new Int16Array(n), (i, s) => richtung[i * 3 + s]!))
    gl.vertexAttribPointer(1, 3, gl.SHORT, false, 8, 0)
    lege(gl.ARRAY_BUFFER, vier(new Uint8Array(n), (i, s) => [stoff, rad, frei][s]![i]!))
    gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, false, 4, 0)
    for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i)
    lege(gl.ELEMENT_ARRAY_BUFFER, dreiecke)
    this.zahl = dreiecke.length
    this.form = form
  }

  setzeKennzeichen(bild: TexImageSource) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.schrift)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.hatSchrift = true
  }

  zeichne(a: Ansicht) {
    const { gl, form, leinwand } = this
    if (!form || gl.isContextLost()) return
    const [winkel, mitte, hoch] = form.kamera, az = winkel * Math.PI / 180, { auto, boden, schein } = this.programme
    const ziel: V3 = [mitte * a.wieBild, 0, hoch * a.wieBild + .45 * (1 - a.wieBild)]
    const weg: V3 = [Math.cos(a.hoch) * Math.cos(az), -Math.cos(a.hoch) * Math.sin(az), Math.sin(a.hoch)]
    const auge = ziel.map((z, i) => z + weg[i]! * ABSTAND) as V3
    const rechts = eins(kreuz([0, 0, 1], weg)), oben = kreuz(weg, rechts)
    const f = ABSTAND / (a.feld / 2), nah = 5, fern = 40, p = (fern + nah) / (nah - fern), q = 2 * fern * nah / (nah - fern)
    const t: V3 = [-punkt(rechts, auge), -punkt(oben, auge), -punkt(weg, auge)]
    const bild = [0, 1, 2].flatMap((i) => [f * rechts[i]!, f * oben[i]!, p * weg[i]!, -weg[i]!]).concat([f * t[0], f * t[1], p * t[2] + q, -t[2]])
    const c = Math.cos(a.gier), s = Math.sin(a.gier), dreh = [c, s, 0, -s, c, 0, 0, 0, 1]
    const [cn, sn, cw, sw] = [Math.cos(a.nick), Math.sin(a.nick), Math.cos(a.wank), Math.sin(a.wank)]
    const koerper = mal3([cn, 0, -sn, 0, 1, 0, sn, 0, cn], [1, 0, 0, 0, cw, sw, 0, -sw, cw])

    gl.viewport(0, 0, leinwand.width, leinwand.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const lege = (g: typeof boden, m: V3, u: V3, v: V3) => {
      gl.useProgram(g.p)
      gl.uniformMatrix4fv(g.u('uBild'), false, bild)
      gl.uniform3fv(g.u('uMitte'), m)
      gl.uniform3fv(g.u('uU'), u)
      gl.uniform3fv(g.u('uV'), v)
    }
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(this.fleck)
    lege(boden, [0, 0, 0], [6.5 * c, 6.5 * s, 0], [-3.6 * s, 3.6 * c, 0])
    gl.uniform4f(boden.u('uMass'), ...form.mass, 0)
    gl.uniform1f(boden.u('uFront'), a.front)
    gl.uniform1f(boden.u('uWeiss'), a.weiss)
    gl.uniform1f(boden.u('uLampe'), form.mass[0] / 2 - .1)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.enable(gl.DEPTH_TEST)
    gl.useProgram(auto.p)
    gl.bindVertexArray(this.netz)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.schrift)
    gl.uniformMatrix4fv(auto.u('uBild'), false, bild)
    gl.uniformMatrix3fv(auto.u('uDreh'), false, dreh)
    gl.uniformMatrix3fv(auto.u('uKoerper'), false, koerper)
    gl.uniform4fv(auto.u('uRad'), form.raeder.flat())
    gl.uniform1f(auto.u('uRoll'), a.rollweg)
    gl.uniform1f(auto.u('uLenk'), a.lenk)
    gl.uniform3fv(auto.u('uAuge'), auge)
    gl.uniform4fv(auto.u('uLack'), this.lack)
    gl.uniform4f(auto.u('uTafel'), ...form.tafel, this.hatSchrift ? 1 : 0, 0)
    gl.uniform2fv(auto.u('uSchildOrt'), form.schild)
    gl.uniform1f(auto.u('uSchild'), a.schild)
    gl.uniform1f(auto.u('uBremse'), a.bremse)
    gl.uniform1f(auto.u('uFront'), a.front)
    gl.uniform1f(auto.u('uWeiss'), a.weiss)
    gl.uniform2fv(auto.u('uHinten'), form.hinten)
    gl.uniform2fv(auto.u('uFelge'), form.felge)
    for (const innen of [.007, 0]) {
      gl.uniform1f(auto.u('uInnen'), innen)
      gl.drawElements(gl.TRIANGLES, this.zahl, gl.UNSIGNED_SHORT, 0)
    }

    // Höfe um Dachschild und Scheinwerfer
    gl.bindVertexArray(this.fleck)
    gl.disable(gl.DEPTH_TEST)
    const hof = (o: V3, r: number, kraft: number, hart: number, ton: V3) => {
      if (kraft < .01) return
      const m = auf(dreh, auf(koerper, minus(o, [0, 0, .45])).map((z, i) => i === 2 ? z + .45 : z) as V3)
      lege(schein, m, rechts.map((z) => z * r) as V3, oben.map((z) => z * r) as V3)
      gl.uniform3fv(schein.u('uTon'), ton)
      gl.uniform1f(schein.u('uKraft'), kraft)
      gl.uniform1f(schein.u('uHart'), hart)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    hof([form.schild[0], 0, form.schild[1]], .95, a.schild * .34, .01, [1, .95, .70])
    const zeigt = Math.max(0, punkt(auf(dreh, [1, 0, 0]), weg))
    for (const y of [-1, 1]) { const [x, b, z] = form.led[0]!; hof([x + .1, b * y, z], .42, a.front * Math.min(1, zeigt * 1.6), .22, [1, .97, .88]) }
  }

  schliesse() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
