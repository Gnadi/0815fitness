// Dreht und fährt das Auto auf der Startseite. React sagt nur, in welcher Lage es ist, alles Bewegte läuft hier.
import type { Wagen } from '../shared/auto'
import { Auto3d, AUGENHOEHE, FELD, RUHE, type Ansicht } from './auto3d'
import { ladeForm } from './form'
import { dauerVon, glatt, klemme, lageBei, wegHinauf, wegHinunter, type Punkt, type Stueck } from './weg'

/** oben: im Kopf der Seite, unten: geparkt vor der Fußzeile. */
export type Phase = 'oben' | 'hinunter' | 'unten' | 'hinauf'
export interface Orte { seite: HTMLElement; kopf: HTMLElement; bahn: HTMLElement; bucht: HTMLElement | null }

const KASTEN = 1000
const FAHRHOEHE = 50 * Math.PI / 180
/** Muss zur Schräge der gezeichneten Parklücke passen (.bucht in styles.css). */
export const PARKHOEHE = 30 * Math.PI / 180
const mische = (a: number, b: number, t: number) => a + (b - a) * t
/** Der kürzere Weg von einem Winkel zum anderen. */
const kurz = (w: number) => Math.atan2(Math.sin(w), Math.cos(w))
export const wenigerBewegung = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Fahrt { stuecke: Stueck[]; dauer: number; zeit: number; nach: 'oben' | 'unten'; ab: { gier: number; hoch: number; mass: number; scroll: number }; folgt: boolean; tempo: number; letzte?: Punkt; kurs?: number }

export class Steuerung {
  private leinwand = this.neueLeinwand()
  private auto?: Auto3d
  private laedt?: Promise<void>
  private wagen?: Wagen
  private a: Ansicht = { ...RUHE }
  /** Bildpunkte je Meter. */
  private mass = 100
  private schwung = 0
  private haelt = false
  private fahrt?: Fahrt
  private bild = 0
  private vorhin = 0
  private aus = new AbortController()
  phase: Phase = 'oben'

  constructor(private orte: () => Orte | undefined, /** `gleich`: Die Seite muss sich sofort ändern, weil danach gemessen wird. */ private melde: (phase: Phase, dreht: boolean, gleich: boolean) => void, private kennzeichen: () => SVGSVGElement | null) {
    const { signal } = this.aus
    // Wer selbst scrollt, hat Vorrang. Das Auto fährt trotzdem fertig.
    const los = () => { if (this.fahrt) this.fahrt.folgt = false }
    for (const art of ['wheel', 'touchmove', 'keydown'] as const) window.addEventListener(art, los, { signal, passive: true })
    // Mit der Maus am Rollbalken. Antippen allein zählt nicht als Scrollen
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') los() }, { signal, passive: true })
    let breit = window.innerWidth
    window.addEventListener('resize', () => {
      // Am Handy ändert sich beim Scrollen nur die Höhe, weil die Adresszeile verschwindet
      if (window.innerWidth === breit) return
      breit = window.innerWidth
      if (this.fahrt) this.fertig(this.fahrt.nach, true)
      else if (this.leinwand.isConnected) this.stelle()
    }, { signal })
  }

  private neueLeinwand(): HTMLCanvasElement {
    const l = document.createElement('canvas')
    l.className = 'dreh'
    // Nimmt das Gerät der Seite die Grafik weg, steht oben wieder das Bild
    l.addEventListener('webglcontextlost', () => {
      if (this.aus.signal.aborted) return
      l.remove()
      this.auto = this.laedt = undefined
      this.leinwand = this.neueLeinwand()
      this.fertig('oben', false)
    })
    return l
  }

  schliesse() {
    this.aus.abort()
    cancelAnimationFrame(this.bild)
    this.leinwand.remove()
    this.auto?.schliesse()
  }

  /** Lädt das 3D-Modell, falls nötig. Scheitert das, bleibt es beim Bild. */
  bereite(wagen: Wagen): Promise<void> {
    if (this.laedt && this.wagen?.modell === wagen.modell) {
      if (this.wagen.farbe !== wagen.farbe) { this.wagen = wagen; this.auto?.setzeFarbe(wagen.farbe); this.zeichne() }
      return this.laedt
    }
    this.wagen = wagen
    const lauf = (async () => {
      const auto = this.auto ??= await this.starte()
      const form = await ladeForm(wagen.modell)
      if (this.wagen?.modell !== wagen.modell) return
      auto.setzeForm(form)
      auto.setzeFarbe(this.wagen.farbe)
      if (this.leinwand.isConnected && !this.fahrt) this.stelle()
    })()
    this.laedt = lauf
    lauf.catch(() => { if (this.laedt === lauf) this.laedt = undefined })
    return lauf
  }

  private async starte() {
    const auto = Auto3d.auf(this.leinwand)
    const svg = this.kennzeichen()
    if (svg) {
      const kopie = svg.cloneNode(true) as SVGSVGElement
      kopie.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      kopie.setAttribute('width', '1040')
      kopie.setAttribute('height', '240')
      const adresse = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(kopie)], { type: 'image/svg+xml' }))
      const bild = new Image(1040, 240)
      bild.src = adresse
      try {
        await bild.decode()
        const flaeche = document.createElement('canvas')
        flaeche.width = 1040
        flaeche.height = 240
        flaeche.getContext('2d')!.drawImage(bild, 0, 0, 1040, 240)
        auto.setzeKennzeichen(flaeche)
      } finally { URL.revokeObjectURL(adresse) }
    }
    return auto
  }

  /** Nimmt den Platz des Bildes ein, in genau derselben Haltung. */
  zeige() {
    if (!this.auto?.form || this.phase !== 'oben' || this.leinwand.isConnected) return !!this.auto?.form
    this.a = { ...RUHE }
    this.stelle()
    this.melde('oben', true, true)
    return true
  }

  /** Zurück zum Bild, wenn ein anderes Auto gewählt wird. */
  verstecke() {
    if (this.phase !== 'oben') return
    cancelAnimationFrame(this.bild)
    this.bild = 0
    this.schwung = 0
    this.leinwand.remove()
    this.melde('oben', false, false)
  }

  /** Stellt das stehende Auto an seinen Platz, oben oder in der Parklücke. */
  private stelle() {
    const orte = this.orte(), form = this.auto?.form
    if (!orte || !form) return
    const unten = this.phase === 'unten' && orte.bucht, platz = unten || orte.kopf
    const { width, height } = platz.getBoundingClientRect()
    this.mass = unten ? Number(getComputedStyle(unten).getPropertyValue('--mass')) || width / 6 : width / form.kamera[3]
    if (unten) this.a = { ...this.a, ...this.haltung(0, 1, PARKHOEHE), hoch: PARKHOEHE, wieBild: 0, weiss: 1, feld: FELD.steht, front: 0, bremse: 0, lenk: 0, nick: 0, wank: 0 }
    platz.append(this.leinwand)
    this.schaerfe(1800)
    // Die Bildmitte liegt im Foto etwas höher (shift_y in studio.py)
    this.setze(width / 2, height / 2 + (unten ? 0 : width * .02))
    this.zeichne()
  }

  private schaerfe(hoechstens: number) {
    const n = Math.round(klemme(this.a.feld * this.mass * Math.min(3, window.devicePixelRatio || 1), 360, hoechstens))
    if (this.leinwand.width !== n) this.leinwand.width = this.leinwand.height = n
  }
  private setze(x: number, y: number) {
    this.leinwand.style.transform = `translate(${x - KASTEN / 2}px, ${y - KASTEN / 2}px) scale(${this.a.feld * this.mass / KASTEN})`
  }
  private zeichne() { if (this.leinwand.isConnected) this.auto?.zeichne(this.a) }

  /** Wie das Auto stehen muss, damit es auf dem Bildschirm in diese Richtung zeigt. */
  private haltung(tx: number, ty: number, hoch: number) {
    const az = (this.auto?.form?.kamera[0] ?? 42) * Math.PI / 180, k = ty / Math.sin(hoch)
    return { gier: Math.atan2(tx * Math.cos(az) - k * Math.sin(az), tx * Math.sin(az) + k * Math.cos(az)) }
  }

  greife() { this.haelt = true; this.schwung = 0 }
  /** Zieht man die ganze Breite entlang, dreht sich das Auto gut einmal herum. */
  drehe(pixel: number, breite: number, sekunden = 0) {
    if (this.fahrt) return
    const w = pixel / breite * Math.PI * 2.2
    this.a.gier += w
    if (sekunden > 0) this.schwung = mische(this.schwung, w / sekunden, .5)
    this.weiter()
  }
  lasseLos(ruhig = false) {
    this.haelt = false
    if (ruhig || wenigerBewegung()) this.schwung = 0
    this.schwung = klemme(this.schwung, -9, 9)
    this.weiter()
  }
  /** Wie weit es gedreht ist, 0 bis 359 Grad. */
  get grad() { return Math.round(((this.a.gier * 180 / Math.PI) % 360 + 360) % 360) % 360 }

  private get stehtFalsch() { return this.phase === 'unten' ? kurz(this.haltung(0, 1, PARKHOEHE).gier - this.a.gier) : 0 }

  private weiter() {
    if (this.bild) return
    this.vorhin = performance.now()
    this.bild = requestAnimationFrame(this.takt)
  }

  private takt = () => {
    this.bild = 0
    const jetzt = performance.now(), dt = Math.min(.2, (jetzt - this.vorhin) / 1000)
    this.vorhin = jetzt
    if (this.fahrt) this.fahre(this.fahrt, dt)
    else {
      if (!this.haelt) {
        this.a.gier += this.schwung * dt
        this.schwung *= Math.exp(-dt * 2.6)
        // In der Parklücke dreht es sich wieder gerade hinein
        const falsch = this.stehtFalsch
        if (Math.abs(this.schwung) < .5) this.a.gier += falsch * (wenigerBewegung() ? 1 : 1 - Math.exp(-dt * 5))
        if (Math.abs(this.schwung) > .02 || Math.abs(falsch) > .002) this.bild = requestAnimationFrame(this.takt)
      }
      this.zeichne()
    }
  }

  /** Doppelklick oben: hinunter. Doppelklick unten oder „Zurückholen“: hinauf. Die Parklücke muss schon auf der Seite stehen. */
  losfahren(nach: 'oben' | 'unten', vonUnten = false) {
    const orte = this.orte(), form = this.auto?.form
    if (this.fahrt || !orte?.bucht || !form) return
    if (wenigerBewegung()) return this.fertig(nach, true, true)
    const seite = orte.seite.getBoundingClientRect(), breit = seite.width
    const mitte = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.left - seite.left + r.width / 2, y: r.top - seite.top + r.height / 2 } }
    const kopf = orte.kopf.getBoundingClientRect(), start = mitte(orte.kopf)
    start.y += kopf.width * .02
    const fahrmass = klemme(breit / 11, 34, 60)
    const plan = { breit, start, ziel: mitte(orte.bucht), auto: 4.7 * fahrmass, abschnitte: [...orte.seite.querySelectorAll<HTMLElement>(':scope > section:not(.buehne, .bucht)')].map((e) => e.getBoundingClientRect().top - seite.top) }
    const rand = window.innerHeight - seite.top + 4 * fahrmass
    const stuecke = nach === 'unten' ? wegHinunter(plan) : wegHinauf(plan, vonUnten && plan.ziel.y > rand ? rand : undefined)
    this.schwung = 0
    this.haelt = false
    this.fahrt = { stuecke, dauer: dauerVon(stuecke), zeit: 0, nach, ab: { gier: this.a.gier, hoch: this.a.hoch, mass: this.mass, scroll: window.scrollY }, folgt: true, tempo: 0 }
    this.a.feld = FELD.faehrt
    this.mass = fahrmass
    this.schaerfe(1500)
    this.mass = this.fahrt.ab.mass
    if (nach === 'oben' && vonUnten && plan.ziel.y > rand) { this.mass = this.fahrt.ab.mass = fahrmass; this.fahrt.ab.hoch = FAHRHOEHE; this.fahrt.ab.gier = NaN }
    orte.bahn.append(this.leinwand)
    this.phase = nach === 'unten' ? 'hinunter' : 'hinauf'
    this.melde(this.phase, true, true)
    this.fahre(this.fahrt, 0)
  }

  private fahre(f: Fahrt, dt: number) {
    const orte = this.orte(), form = this.auto?.form
    if (!orte?.bucht || !form) return this.fertig(f.nach, false)
    f.zeit += dt
    const l = lageBei(f.stuecke, f.zeit), rest = f.dauer - f.zeit, a = this.a
    const an = glatt(f.zeit / 1.5), ab = glatt(1 - rest / 1.7), oben = f.nach === 'oben'
    const fahrmass = klemme(orte.seite.clientWidth / 11, 34, 60)
    const zielmass = oben ? orte.kopf.clientWidth / form.kamera[3] : Number(getComputedStyle(orte.bucht).getPropertyValue('--mass')) || fahrmass
    a.hoch = mische(mische(f.ab.hoch, FAHRHOEHE, an), oben ? AUGENHOEHE : PARKHOEHE, ab)
    this.mass = mische(mische(f.ab.mass, fahrmass, an), zielmass, ab)
    a.wieBild = oben ? ab : 1 - an
    a.weiss = oben ? 1 - glatt((orte.kopf.closest('section')!.clientHeight - l.y) / 300) : glatt((l.y - orte.kopf.closest('section')!.clientHeight + 150) / 300)
    const s = l.rueckwaerts ? -1 : 1
    let kurs = this.haltung(l.tx * s, l.ty * s, Math.max(a.hoch, PARKHOEHE)).gier
    if (Number.isNaN(f.ab.gier)) f.ab.gier = kurs
    kurs = f.ab.gier + kurz(kurs - f.ab.gier) * (f.zeit < 1 ? glatt(f.zeit) : 1)
    if (oben) kurs += kurz(-kurs) * ab
    // Räder, Lenkung und Neigung folgen aus dem Weg am Boden
    const boden = f.letzte ? Math.hypot(l.x - f.letzte.x, (l.y - f.letzte.y) / Math.sin(Math.max(a.hoch, .35))) / this.mass : 0
    if (dt > 0) {
      a.rollweg += boden * s
      const knick = f.kurs === undefined ? 0 : kurz(kurs - f.kurs), v = boden / dt, sanft = 1 - Math.exp(-dt * 9)
      if (boden > .004) a.lenk = mische(a.lenk, klemme(Math.atan(knick / boden * 2.85) * s, -.6, .6), sanft)
      a.nick = mische(a.nick, klemme((f.tempo - v) / dt * .0011 * s, -.03, .03), sanft * .5)
      a.wank = mische(a.wank, klemme(knick / dt * v * .0011, -.045, .045), sanft * .5)
      f.tempo = v
    }
    f.letzte = { x: l.x, y: l.y }
    f.kurs = kurs
    a.gier = kurs
    a.front = Math.min(glatt(f.zeit / .3), glatt(rest / .5))
    a.bremse = l.rueckwaerts || (l.bremst && rest > .15) ? 1 : 0
    this.setze(l.x, l.y)
    if (f.folgt) {
      const mitte = l.y + orte.seite.offsetTop - window.innerHeight * .48, ziel = oben ? mitte * (1 - ab) : mitte
      window.scrollTo({ top: Math.max(0, mische(f.ab.scroll, ziel, glatt(f.zeit / 1.4))), behavior: 'instant' })
    }
    this.zeichne()
    if (rest <= 0) this.fertig(f.nach, true)
    else { this.vorhin ||= performance.now(); if (!this.bild) this.weiter() }
  }

  /** Das Auto steht. Ohne Bewegung geht es gleich hierher. */
  private fertig(phase: 'oben' | 'unten', dreht: boolean, springe = false) {
    cancelAnimationFrame(this.bild)
    this.bild = 0
    this.fahrt = undefined
    this.schwung = 0
    this.phase = phase
    this.a = { ...RUHE, rollweg: this.a.rollweg }
    this.melde(phase, dreht, true)
    if (!dreht) return
    this.stelle()
    if (springe) (phase === 'unten' ? this.orte()?.bucht : this.orte()?.kopf)?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
}
