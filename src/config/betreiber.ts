/** Name, Ort und Adresse stehen nur hier. Alles davon ist vorläufig. */
export const BETREIBER = {
  name: 'Creators',
  ort: 'Linz',
  /** Adresse der Website für QR-Codes und geteilte Bilder, ohne Schrägstrich am Ende. Leer heißt: die Adresse, unter der die Seite gerade läuft. */
  adresse: '',
}
/** Bau für eine Vorschau in einem fremden Rahmen (`npm run build:vorschau`). Dort gehen weder Adressen noch Downloads noch Rückfragen des Browsers. */
export const VORSCHAU = import.meta.env.MODE === 'vorschau'
/** Website und Demo. In der Vorschau liegen beide auf derselben Seite, siehe src/landing/vorschau.ts. */
export const SEITEN = VORSCHAU ? { start: '#website', demo: '#demo' } : { start: '/', demo: '/demo' }
/** Adresse der App, unter der geteilte Nächte und QR-Codes erreichbar sind. */
export const adresse = () => `${BETREIBER.adresse || (typeof location === 'undefined' ? 'https://example.invalid' : location.origin)}/demo`
