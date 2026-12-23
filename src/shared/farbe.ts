// Der Lack gehört dem Betrieb, lesbar bleiben muss er trotzdem: weiße Schrift darauf, gelbes Licht daneben.
export const LICHT = '#ffc400'
export const LACK = '#1f3b57'

const teile = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

function helligkeit(hex: string): number {
  const [r, g, b] = teile(hex).map((k) => (k / 255 <= 0.04045 ? k / 255 / 12.92 : ((k / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Kontrast nach WCAG, 1 bis 21. */
export function kontrast(a: string, b: string): number {
  const [hell, dunkel] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x)
  return (hell + 0.05) / (dunkel + 0.05)
}

/** Dunkelt eine Wunschfarbe ab, bis Weiß (7 : 1) und das Licht (4,5 : 1) sich gut abheben. Ungültiges ergibt den Vorgabelack. */
export function tauglicherLack(wunsch: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(wunsch)) return LACK
  let hex = wunsch.toLowerCase()
  while (kontrast(hex, '#ffffff') < 7 || kontrast(hex, LICHT) < 4.5) {
    hex = `#${teile(hex).map((k) => Math.floor(k * 0.94).toString(16).padStart(2, '0')).join('')}`
  }
  return hex
}
