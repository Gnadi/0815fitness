/** Name, Ort und Adresse stehen nur hier. Alles davon ist vorläufig. */
export const BETREIBER = {
  name: 'Creators',
  ort: 'Linz',
  /** Adresse, die auf QR-Codes und geteilten Bildern steht. Leer heißt: die Adresse, unter der die Seite gerade läuft. */
  adresse: '',
}
/** Bau für eine Vorschau in einem fremden Rahmen (`npm run build:vorschau`). Dort gehen weder Adressen noch Downloads noch Rückfragen des Browsers. */
export const VORSCHAU = import.meta.env.MODE === 'vorschau'
export const adresse = () => BETREIBER.adresse || (typeof location === 'undefined' ? 'https://example.invalid' : location.origin)
