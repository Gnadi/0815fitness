/** Name, Ort und Adresse stehen nur hier. Alles davon ist vorläufig. */
export const BETREIBER = {
  name: 'Creators',
  ort: 'Linz',
  /** Adresse, die auf QR-Codes und geteilten Bildern steht. Leer heißt: die Adresse, unter der die Seite gerade läuft. */
  adresse: '',
}
export const adresse = () => BETREIBER.adresse || (typeof location === 'undefined' ? 'https://example.invalid' : location.origin)
