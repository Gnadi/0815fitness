// Shader der 3D-Fahrt. Das Licht der Stadt ist vorab berechnet, hier kommt dazu, was sich bewegt oder spiegelt.
// Alle Farben sind linear. Belichtung und Tonwerte macht zum Schluss `FERTIG`.

const KOPF = `precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec3 uAuge;
uniform sampler2D uHimmel;
uniform vec4 uWagen;      // Ort und Richtung des eigenen Autos
uniform float uSchein;    // Scheinwerfer
uniform float uZeit;
const float PI = 3.14159265;
const vec3 DUNST = vec3(.115, .108, .145);
float wuerfel(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rausch(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(wuerfel(i), wuerfel(i + vec2(1, 0)), f.x), mix(wuerfel(i + vec2(0, 1)), wuerfel(i + vec2(1, 1)), f.x), f.y);
}
vec3 himmel(vec3 r) {
  float hoch = asin(clamp(r.z, 0., 1.)) / (PI * .5);
  vec2 uv = vec2(.5 - atan(r.y, r.x) / (2. * PI), 1. - hoch);
  vec3 c = -log(1. - min(textureLod(uHimmel, uv, 0.).rgb, .985)) * .30;
  // Wo die Sonne untergegangen ist, glüht der Himmel noch
  c *= mix(vec3(1), vec3(1.12, .80, .62), smoothstep(.12, .75, c.g));
  return mix(DUNST * 1.25, c, smoothstep(0., .22, hoch));
}
// Abblendlicht des eigenen Taxis
vec3 schein(vec3 p, vec3 n) {
  vec2 v = uWagen.zw;
  vec3 q = p - vec3(uWagen.xy + v * 2.25, .66);
  float vor = dot(q.xy, v), seit = q.x * v.y - q.y * v.x;
  if (vor < .1) return vec3(0);
  float a = 0.;
  for (int i = 0; i < 2; i++) { float s = (seit + (i == 0 ? .62 : -.62)) / vor; a += exp(-s * s * 9.); }
  float hoehe = q.z / vor;
  a *= smoothstep(.035, -.03, hoehe) * (.35 + .65 * smoothstep(-.6, -.05, hoehe));
  vec3 l = -normalize(q);
  return vec3(1., .95, .86) * uSchein * a * (.12 + .88 * abs(dot(n, l))) * 26. / (6. + dot(q, q)) * smoothstep(60., 20., vor);
}
vec3 dunst(vec3 c, vec3 p) { float d = length(p - uAuge); return mix(DUNST, c, exp(-d * .0042)); }
`

/** Flächennormale aus der Lage der Nachbarpunkte. Immer zum Betrachter hin. */
const FLAECHE = `vec3 flaeche(vec3 p) { vec3 n = normalize(cross(dFdx(p), dFdy(p))); return dot(n, uAuge - p) < 0. ? -n : n; }
`

export const STADT_V = `precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position; in vec2 licht; in vec4 farbe; in float stoff;
#ifdef MIT_UV
in vec2 eigen; out vec2 vEigen;
#endif
out vec3 vP; out vec2 vL; flat out vec4 vF; flat out int vS;
void main() {
  vP = position; vL = licht; vF = vec4(pow(farbe.rgb, vec3(2.2)) * 1.3, farbe.a); vS = int(stoff + .5);
#ifdef MIT_UV
  vEigen = eigen;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}`

export const BAU_F = KOPF + FLAECHE + `uniform sampler2D uLicht; uniform sampler2DArray uFlaechen;
in vec3 vP; in vec2 vL; flat in vec4 vF; flat in int vS;
out vec4 aus;
void main() {
  vec3 n = flaeche(vP);
  vec3 licht = texture(uLicht, vL).rgb * 6.;
  vec3 c = vF.rgb;
  if (vS == 10) { aus = vec4(dunst(c * 7., vP), 1.); return; }
  if (vS <= 2) {
    vec3 t = abs(n.z) > .95 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 0, 1), n)), b = cross(n, t);
    vec2 uv = vec2(dot(vP, t), dot(vP, b)) / (vS == 0 ? 3.2 : vS == 1 ? 2.4 : 2.2);
    vec3 f = texture(uFlaechen, vec3(uv, vS)).rgb * 2.;
    c *= f;
    // Regen und Ruß: unten und unter Simsen etwas dunkler
    if (vS == 0) c *= .86 + .2 * rausch(vP.xy * .4 + vP.z * vec2(.13, .05)) - .10 * smoothstep(1.2, 0., vP.z);
  }
  c *= licht + schein(vP, n);
  if (vS == 3) { vec3 v = normalize(vP - uAuge); c += himmel(reflect(v, n)) * .05 * (.2 + pow(1. - abs(dot(v, n)), 4.)); }
  aus = vec4(dunst(c, vP), 1.);
}`

export const BODEN_F = KOPF + `uniform sampler2D uLicht, uSpiegelung; uniform sampler2DArray uFlaechen, uRelief;
uniform mat4 uSpiegelM; uniform float uMitSpiegelung;
in vec3 vP; in vec2 vL; flat in vec4 vF; flat in int vS;
out vec4 aus;
void main() {
  vec3 licht = texture(uLicht, vL).rgb * 6.;
  int lage = vS == 5 ? 1 : vS == 6 ? 2 : 0;
  float mass = lage == 0 ? 3.4 : lage == 1 ? 2.2 : 1.7;
  vec3 f = texture(uFlaechen, vec3(vP.xy / mass, lage + 3)).rgb * 2.;
  vec3 r = texture(uRelief, vec3(vP.xy / mass, lage)).rgb;
  vec3 c = vF.rgb * f;
  if (vS == 11) c = mix(vec3(.05), vF.rgb, .45 + .55 * smoothstep(.25, .6, f.g * .5 + rausch(vP.xy * 5.) * .3)) * (.8 + .2 * f);
  // Der Regen ist gerade vorbei: überall feucht, in den Mulden steht Wasser.
  float mulde = rausch(vP.xy * .33 + 7.) * .62 + rausch(vP.xy * 1.1) * .28 + (1. - f.g) * .12;
  float lache = smoothstep(.50, .60, mulde) * (lage == 1 ? .55 : 1.);
  c *= mix(.62, .42, lache);
  vec3 v = normalize(vP - uAuge);
  vec2 kipp = (r.rg * 2. - 1.) * mix(lage == 0 ? .30 : .42, .015, lache);
  kipp += lache * .006 * vec2(sin(vP.x * 9. + uZeit * 1.7), cos(vP.y * 8. - uZeit * 1.4));
  float flach = clamp(-v.z, 0., 1.);
  float kraft = .022 + .978 * pow(1. - flach, 5.);
  float rau = mix(.55, .04, lache);
  float weit = length(vP - uAuge);
  vec3 spiegel;
  if (uMitSpiegelung > .5) {
    vec4 q = uSpiegelM * vec4(vP, 1.);
    vec2 uv = q.xy / q.w;
    // Raue Nässe zieht Lichter in die Länge
    vec2 lang = vec2(0., .035 * rau * 2.);
    float stufe = rau * 5.5;
    vec2 k = kipp * vec2(.10, .16);
    spiegel = textureLod(uSpiegelung, uv + k, stufe).rgb * .34 + textureLod(uSpiegelung, uv + k + lang, stufe).rgb * .24 + textureLod(uSpiegelung, uv + k - lang, stufe).rgb * .24
      + textureLod(uSpiegelung, uv + k * 1.6 + lang * 2., stufe + .5).rgb * .09 + textureLod(uSpiegelung, uv + k * 1.6 - lang * 2., stufe + .5).rgb * .09;
  } else {
    spiegel = himmel(reflect(v, normalize(vec3(kipp, 1.)))) * .5 + licht * .12;
  }
  c = c * (licht + schein(vP, vec3(0, 0, 1))) * (1. - kraft) + spiegel * kraft * mix(.62, 1., lache);
  aus = vec4(dunst(c, vP), 1.);
}`

// Hinter jedem Fenster liegt ein Zimmer. Es wird nur gerechnet und besteht aus keinem einzigen Dreieck.
export const FENSTER_F = KOPF + FLAECHE + `uniform sampler2D uLicht, uLaeden;
in vec3 vP; in vec2 vL; flat in vec4 vF; flat in int vS; in vec2 vEigen;
out vec4 aus;
// Gedeckte Farben für Wände, Bilder und Vorhänge
vec3 bunt(float z) { vec3 c = .5 + .5 * cos(6.2832 * (z + vec3(0., .20, .38))); return mix(vec3(dot(c, vec3(.3, .55, .15))), c, .55); }
void main() {
  vec3 n = flaeche(vP), v = normalize(vP - uAuge);
  vec3 t = normalize(cross(vec3(0, 0, 1), n));
  vec3 r = vec3(dot(v, t), v.z, max(.02, -dot(v, n)));
  bool laden = vS == 8;
  float z = vF.a, hell = max(vF.r, max(vF.g, vF.b));
  vec3 ton = vF.rgb, c = vec3(0);
  float seite = dot(dFdx(vP) * dFdx(vEigen.x) + dFdy(vP) * dFdy(vEigen.x), t) > 0. ? 1. : -1.;
  vec2 fein = vec2(length(vec2(dFdx(vEigen.x), dFdy(vEigen.x))), length(vec2(dFdx(vEigen.y), dFdy(vEigen.y))));
  if (hell > .15) {
    // Ein Kasten hinter der Scheibe: Wo trifft der Blick Boden, Decke oder Wand?
    vec3 raum = laden ? vec3(5., 3.2, 4.) : vec3(3.4, 2.75, 3.6);
    vec3 o = vec3(vEigen.x * seite + raum.x * (laden ? .5 : .5 + (z - .5) * .3), vEigen.y + (laden ? .30 : .85), 0.);
    r.x = abs(r.x) < 1e-3 ? 1e-3 : r.x; r.y = abs(r.y) < 1e-3 ? 1e-3 : r.y;
    vec3 k = vec3(((r.x > 0. ? raum.x : 0.) - o.x) / r.x, ((r.y > 0. ? raum.y : 0.) - o.y) / r.y, raum.z / r.z);
    bool hinten = k.z <= k.x && k.z <= k.y, oben = !hinten && k.y <= k.x;
    vec3 h = o + r * (hinten ? k.z : oben ? k.y : k.x);
    if (laden) {
      // Der Raum ist ein Bild durch die vordere Öffnung, aufgenommen aus 3,5 Metern (scripts/fahrt/laeden.py)
      float art = floor(z * 8.);
      vec2 feld = vec2(mod(art, 4.), floor(art / 4.)), halb = vec2(.0015);
      vec2 b = .5 + (h.xy - raum.xy * .5) * 3.5 / (3.5 + h.z) / raum.xy;
      b = clamp(b, halb, 1. - halb);
      vec2 dx = vec2(fein.x / raum.x * .25, 0.), dy = vec2(0., fein.y / raum.y * .3078);
      c = textureGrad(uLaeden, (feld + vec2(b.x, (1. - b.y) * .6156)) * vec2(.25, .5), dx, dy).rgb * (art == 4. ? .40 : .62);
      // Auslage gleich hinter dem Glas
      vec2 w = o.xy + r.xy * (.4 / r.z);
      if (w.x > 0. && w.x < raum.x && w.y < 1.99) {
        w = clamp(w / vec2(raum.x, 2.), halb, 1. - halb);
        vec4 ware = textureGrad(uLaeden, (feld + vec2(w.x, .6156 + (1. - w.y) * .3844)) * vec2(.25, .5), dx, dy);
        c = mix(c, ware.rgb * .72, smoothstep(.25, .75, ware.a));
      }
    } else {
      vec3 lampe = vec3(raum.x * .5, raum.y - .35, raum.z * .45);
      float nah = 1.7 / (.7 + dot(h - lampe, h - lampe) * .55);
      vec3 wand = mix(vec3(.72, .66, .58), bunt(z * 7.) * .5 + .3, .22);
      if (oben) wand = r.y > 0. ? vec3(.85) : vec3(.30, .20, .13);
      else if (hinten) {
        vec2 w = h.xy - vec2(raum.x * (.3 + .4 * z), 1.55);
        vec2 b = vec2(.30 + z * .2, .24 + fract(z * 9.) * .2);
        if (abs(w.x) < b.x && abs(w.y) < b.y) wand = abs(w.x) > b.x - .04 || abs(w.y) > b.y - .04 ? vec3(.12) : bunt(z * 13. + w.y) * .35 + .2;
        if (h.y < .8 + z * .9 && abs(h.x - raum.x * fract(z * 5.)) < .7) wand = vec3(.24, .15, .10);
      }
      c = wand * nah * .8;
      c += smoothstep(.32, .05, length((o + r * ((lampe.y - o.y) / r.y)).xz - lampe.xz)) * step(0., r.y) * 2.;
      // Vorhänge an den Seiten, manche ganz zugezogen
      float zu = step(.80, fract(z * 17.)), breit = .16 + .22 * fract(z * 31.);
      float am = smoothstep(.02, -.02, .56 - abs(vEigen.x) - breit);
      float falte = .72 + .28 * sin(vEigen.x * 70. + sin(vEigen.y * 2.) * .8);
      c = mix(c, (vec3(.80, .74, .66) * mix(vec3(1), bunt(z * 3.), .2)) * falte * .62, max(zu, am) * .92);
    }
    c *= ton * 1.5;
  } else {
    c = vec3(.006, .007, .009);
    float am = smoothstep(.02, -.02, .56 - abs(vEigen.x) - .2);
    if (!laden) c += am * .22 * texture(uLicht, vL).rgb * (.7 + .3 * sin(vEigen.x * 70.));
  }
  vec3 q = reflect(v, n);
  float kraft = .045 + .955 * pow(1. - abs(dot(v, n)), 5.);
  // Unten spiegelt sich die Straße gegenüber, oben der Himmel
  vec3 gegen = mix(vec3(.05, .046, .05), himmel(vec3(q.xy, abs(q.z))), smoothstep(.10, .42, q.z + .08 * rausch(q.xy * 6. + vP.xy * .2)));
  aus = vec4(dunst(c * (1. - kraft) + gegen * kraft * 1.4 + schein(vP, n) * .02, vP), 1.);
}`

export const SCHILD_F = KOPF + `uniform sampler2D uSchrift;
in vec3 vP; in vec2 vL; flat in vec4 vF; flat in int vS; in vec2 vEigen;
out vec4 aus;
void main() {
  float a = texture(uSchrift, vec2(vEigen.x, 1. - vEigen.y)).r;
  if (a < .04) discard;
  aus = vec4(dunst(vF.rgb * 1.9, vP), a);
}`

export const HIMMEL_V = `precision highp float;
uniform mat4 projectionMatrix, viewMatrix; in vec3 position; out vec3 vR;
void main() { vR = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`
export const HIMMEL_F = KOPF + `in vec3 vR; out vec4 aus; void main() { aus = vec4(himmel(normalize(vR)), 1.); }`

// Autos: Stoff und Freiraum stecken in den Punkten, Lackfarbe und Licht im einzelnen Auto.
export const AUTO_V = `precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position; in vec3 richtung; in float stoff, frei; in mat4 instanceMatrix; in vec3 lack; in vec4 schatten;
out vec3 vP, vN, vO; out float vFrei; flat out int vS; flat out vec3 vLack; flat out vec4 vLicht;
void main() {
  vec4 p = instanceMatrix * vec4(position, 1.);
  vP = p.xyz; vN = mat3(instanceMatrix) * (richtung * 2. - 1.); vO = position; vFrei = frei; vS = int(stoff + .5); vLack = lack; vLicht = schatten;
  gl_Position = projectionMatrix * viewMatrix * p;
}`
export const AUTO_F = KOPF + `in vec3 vP, vN, vO; in float vFrei; flat in int vS; flat in vec3 vLack; flat in vec4 vLicht;
out vec4 aus;
// Was sich im Lack spiegelt: oben Himmel, am Horizont die Häuser mit ihren Lichtern, unten die Straße
vec3 umgebung(vec3 r, float rau) {
  vec3 haus = vec3(.075, .068, .07) + vec3(1., .80, .58) * .55 * smoothstep(.62, .9, rausch(vec2(atan(r.y, r.x) * 9., r.z * 11.) + vP.xy * .13)) * smoothstep(.45, .1, abs(r.z - .12)) * (1. - rau);
  vec3 c = mix(haus, himmel(vec3(r.xy, max(r.z, .02))) * 1.1, smoothstep(.30, .62, r.z));
  return mix(c, vec3(.022, .022, .026) + vLicht.rgb * .05, smoothstep(.02, -.10, r.z));
}
void main() {
  vec3 n = normalize(vN), v = normalize(vP - uAuge);
  if (dot(n, v) > 0.) n = -n;
  vec3 r = reflect(v, n);
  float f = pow(1. - max(0., -dot(n, v)), 5.);
  vec3 umher = mix(vec3(.05, .047, .05), vec3(.21, .20, .27), n.z * .5 + .5) + vLicht.rgb * (.35 + .65 * max(0., n.z)) + schein(vP, n);
  float frei = vFrei * vFrei;
  bool an = vLicht.a > .5;
  vec3 c;
  if (vS == 0) c = vLack * umher * frei + umgebung(r, 0.) * (.045 + .955 * f) * mix(.35, 1., vFrei);
  else if (vS == 1) c = vec3(.012) * umher + umgebung(r, 0.) * (.06 + .94 * f);
  else if (vS == 2) c = umgebung(r, .4) * vec3(.62) * vFrei;
  else if (vS == 3) c = (vec3(.20) * umher + umgebung(r, .7) * .35) * frei;
  else if (vS == 4) c = vec3(.014) * umher * frei + umgebung(r, 1.) * .03 * f;
  else if (vS == 5) c = vec3(.017) * umher * frei + umgebung(r, 1.) * (.02 + .3 * f) * frei;
  else if (vS == 6) c = vec3(.20, .008, .008) * umher + umgebung(r, 0.) * .06 + (an ? vec3(1.9, .05, .03) * (vLicht.a > 1.5 ? 3. : 1.) : vec3(0));
  else if (vS == 7) c = vec3(.35) * umher * frei + umgebung(r, 0.) * .4 + (an && vO.x > 0. ? vec3(1., .96, .88) * 9. * smoothstep(-.1, .7, dot(n, -v)) : vec3(0));
  else if (vS == 8) c = vec3(.62) * umher;
  else if (vS == 9) c = vec3(1., .56, .045) * 2.3 * (.75 + .5 * vFrei);
  else c = vec3(.01);
  aus = vec4(dunst(c, vP), 1.);
}`

export const FLECK_V = `precision highp float; uniform mat4 projectionMatrix, viewMatrix; in vec3 position; in mat4 instanceMatrix; out vec2 vQ;
void main() { vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`
export const FLECK_F = `precision highp float; in vec2 vQ; out vec4 aus; void main() { float d = length(max(abs(vQ) - vec2(.35), 0.)) / .65; aus = vec4(0., 0., 0., .72 * smoothstep(1., 0., d)); }`

export const BAUM_V = `precision highp float;
uniform mat4 projectionMatrix, viewMatrix; uniform float uZeit;
in vec3 position; in vec3 richtung; in vec2 uv; in float frei; in mat4 instanceMatrix; in vec3 lack;
out vec3 vP, vN; out vec2 vUv; out float vFrei; flat out vec3 vLicht;
void main() {
  vec4 p = instanceMatrix * vec4(position, 1.);
  p.xy += .05 * smoothstep(2.5, 6., position.z) * vec2(sin(uZeit * 1.1 + p.x + position.y * 2.), cos(uZeit * .9 + p.y + position.x * 2.));
  vP = p.xyz; vN = mat3(instanceMatrix) * (richtung * 2. - 1.); vUv = uv; vFrei = frei; vLicht = lack;
  gl_Position = projectionMatrix * viewMatrix * p;
}`
export const BAUM_F = KOPF + `uniform sampler2D uBlaetter;
in vec3 vP, vN; in vec2 vUv; in float vFrei; flat in vec3 vLicht; out vec4 aus;
void main() {
  vec3 n = normalize(vN), c;
  if (vUv.x < -.5) c = vec3(.085, .065, .05) * (.7 + .6 * rausch(vP.xy * 30. + vP.z * 9.));
  else { vec4 t = texture(uBlaetter, vUv); if (t.a < .42) discard; c = t.rgb * vec3(1.35, 1.35, .95); }
  // Unter der Laterne leuchtet das Laub von der Straßenseite her
  vec3 umher = mix(vec3(.045), vec3(.22, .21, .28), n.z * .5 + .5) + vLicht * exp(-max(0., vP.z - 4.6) * .55);
  aus = vec4(dunst(c * (umher * vFrei + schein(vP, n) * .6), vP), 1.);
}`

// Menschen: Die Knochen jedes Bildes stehen in einer Textur, drei Bildpunkte je Knochen.
export const MENSCH_V = `precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform sampler2D uKnochen; uniform vec3 uBild;
in vec3 position, richtung; in vec2 uv; in vec4 knochen, gewicht; out vec3 vP, vN; out vec2 vUv;
mat4x3 holeK(int k, int b) { k *= 3; vec4 x = texelFetch(uKnochen, ivec2(k, b), 0), y = texelFetch(uKnochen, ivec2(k + 1, b), 0), z = texelFetch(uKnochen, ivec2(k + 2, b), 0); return transpose(mat3x4(x, y, z)); }
void main() {
  vec3 p = vec3(0), n = vec3(0);
  for (int i = 0; i < 4; i++) {
    if (gewicht[i] < .004) continue;
    int k = int(knochen[i] + .5);
    mat4x3 m = holeK(k, int(uBild.x)) * (1. - uBild.z) + holeK(k, int(uBild.y)) * uBild.z;
    p += m * vec4(position, 1.) * gewicht[i];
    n += m * vec4(richtung * 2. - 1., 0.) * gewicht[i];
  }
  vec4 w = modelMatrix * vec4(p, 1.);
  vP = w.xyz; vN = mat3(modelMatrix) * n; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w;
}`
export const MENSCH_F = KOPF + `uniform sampler2D uHaut; uniform vec3 uLichtHier, uVonWo; uniform float uDrinnen;
in vec3 vP, vN; in vec2 vUv; out vec4 aus;
void main() {
  vec4 t = texture(uHaut, vUv);
  if (t.a < .45) discard;
  vec3 n = normalize(vN), l = normalize(uVonWo - vP);
  if (dot(n, uAuge - vP) < 0.) n = -n;
  float halb = dot(n, l) * .5 + .5;
  vec3 umher = (mix(vec3(.05), vec3(.21, .20, .27), n.z * .5 + .5) * mix(1., .30, uDrinnen)) + uLichtHier * halb * halb * 1.5;
  vec3 c = t.rgb * (umher + schein(vP, n) * (1. - uDrinnen));
  aus = vec4(uDrinnen > .5 ? c : dunst(c, vP), 1.);
}`

// Innenraum: Das Rundumbild vom Auge des Fahrers liegt auf der echten Form.
export const KABINE_V = `precision highp float; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; in vec3 position; out vec3 vO;
void main() { vO = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`
export const KABINE_F = `precision highp float;
uniform vec3 uSitz; uniform vec3 uNah, uStrasse; uniform vec3 uTag, uHandyTon, uLampenTon;
#ifdef LENKRAD
uniform sampler2D uGrund, uNahBild, uStrasseBild;
#else
uniform sampler2D uVornGrund, uVornNah, uVornStrasse, uRundGrund, uRundNah, uRundStrasse;
#endif
in vec3 vO; out vec4 aus;
void main() {
  vec3 d = normalize(vO - uSitz);
  float l = -degrees(atan(d.y, d.x)), b = degrees(asin(clamp(d.z, -1., 1.)));
  vec3 g, nah, str;
#ifdef LENKRAD
  vec2 uv = vec2((l + 32.) / 56., 1. - (b + 46.) / 42.);
  g = texture(uGrund, uv).rgb; nah = texture(uNahBild, uv).rgb; str = texture(uStrasseBild, uv).rgb;
#else
  vec2 uv = vec2(l / 360. + .5, .5 - b / 180.), vo = vec2((l + 65.) / 130., 1. - (b + 70.) / 110.);
  float vorn = smoothstep(65., 61., abs(l)) * smoothstep(-70., -66., b) * smoothstep(40., 36., b);
  g = mix(textureLod(uRundGrund, uv, 0.).rgb, textureLod(uVornGrund, vo, 0.).rgb, vorn);
  nah = mix(textureLod(uRundNah, uv, 0.).rgb, textureLod(uVornNah, vo, 0.).rgb, vorn);
  str = mix(textureLod(uRundStrasse, uv, 0.).rgb, textureLod(uVornStrasse, vo, 0.).rgb, vorn);
#endif
  float grau = dot(g, vec3(.3, .55, .15));
  // Die Lichtbilder sind grau. Ihre Farbe kommt von dem, worauf das Licht fällt.
  vec3 ton = mix(vec3(1), g / max(grau, 1e-4), smoothstep(.004, .03, grau));
  // Die Gläser der Leselampen sind aus, solange kein Innenlicht brennt.
  if (vO.z > 1.24 && vO.x > -.1 && abs(vO.y) < .24) g *= .32;
  vec3 c = g * .33 * uTag;
  c += ton * (nah.r * uNah.x * uLampenTon + nah.g * uNah.y * uHandyTon + nah.b * uNah.z * vec3(1., .95, .87) + dot(str, uStrasse) * vec3(1., .86, .70));
  aus = vec4(c, 1.);
}`

export const GLAS_V = `precision highp float; uniform mat4 projectionMatrix, viewMatrix, modelMatrix, uSpiegelM; uniform vec3 uMitte, uNormal; in vec3 position; out vec4 vQ;
void main() { vec3 p = position - dot(position - uMitte, uNormal) * uNormal; vQ = uSpiegelM * vec4(p, 1.); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + uNormal * .004, 1.); }`
export const GLAS_F = `precision highp float; uniform sampler2D uBild; in vec4 vQ; out vec4 aus;
void main() { vec2 uv = vQ.xy / vQ.w * .5 + .5; aus = vec4(texture(uBild, clamp(uv, .002, .998)).rgb * vec3(.74, .78, .80) + .002, 1.); }`

export const VOLL_V = `precision highp float; in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`
/** Rückbank im Innenspiegel: fertiges Bild über der Straße dahinter. */
export const RUECKBANK_F = `precision highp float; uniform sampler2D uGrund, uInnen; uniform float uLampe; uniform vec3 uTag; in vec2 vUv; out vec4 aus;
void main() { vec2 uv = vec2(vUv.x, 1. - vUv.y); vec4 g = texture(uGrund, uv); aus = vec4(g.rgb * .33 * uTag + texture(uInnen, uv).rgb * uLampe, g.a); }`

export const KLEINER_F = `precision highp float; uniform sampler2D uBild; uniform vec2 uPunkt; uniform float uSchwelle; in vec2 vUv; out vec4 aus;
void main() {
  vec3 c = texture(uBild, vUv).rgb * .5;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2 * 2 - 1, i / 2 * 2 - 1); c += min(texture(uBild, vUv + o * uPunkt).rgb, vec3(24.)) * .125; }
  float h = max(c.r, max(c.g, c.b));
  if (uSchwelle > 0.) c *= max(0., h - uSchwelle) / max(h, 1e-4);
  aus = vec4(min(c, vec3(24.)), 1.);
}`
export const GROESSER_F = `precision highp float; uniform sampler2D uBild; uniform vec2 uPunkt; in vec2 vUv; out vec4 aus;
void main() {
  vec3 c = vec3(0);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2 * 2 - 1, i / 2 * 2 - 1); c += texture(uBild, vUv + o * uPunkt * .5).rgb * 2. ; c += texture(uBild, vUv + vec2(i < 2 ? o.x : 0., i < 2 ? 0. : o.x) * uPunkt).rgb; }
  aus = vec4(c / 12., 1.);
}`
/** Belichtung, Lichthöfe, Tonwerte wie im Film, dunkle Ecken und feines Korn gegen Stufen. */
export const FERTIG_F = `precision highp float; uniform sampler2D uBild, uHof; uniform float uZeit, uBlende, uHell; in vec2 vUv; out vec4 aus;
float w(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(uBild, vUv).rgb + texture(uHof, vUv).rgb * .55;
  vec2 q = vUv - .5;
  c *= uHell * (1. - dot(q, q) * .55);
  // ACES nach Stephen Hill
  c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c;
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
  c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  aus = vec4(c * uBlende + (w(gl_FragCoord.xy + fract(uZeit) * 61.) - .5) * .012, 1.);
}`
