// Welche Automodelle es gibt. Zu jeder Form und Farbe liegt ein Bild in src/autos/ (scripts/autos/alle.sh).
export const FORMEN = { limousine: 'Limousine', kombi: 'Kombi', van: 'Van', suv: 'SUV' } as const
export const AUTOFARBEN = {
  schwarz: { name: 'schwarz', hex: '#0c0d0f' }, weiss: { name: 'weiß', hex: '#f1f1ee' }, silber: { name: 'silber', hex: '#b4b9be' }, grau: { name: 'grau', hex: '#5b6167' },
  beige: { name: 'beige', hex: '#dccfa6' }, blau: { name: 'blau', hex: '#1d4e8f' }, rot: { name: 'rot', hex: '#a3161c' }, gruen: { name: 'grün', hex: '#1f5a41' },
} as const

export type Form = keyof typeof FORMEN
export type Autofarbe = keyof typeof AUTOFARBEN
export interface Wagen { form: Form; farbe: Autofarbe }

/** Prüft, was aus dem Speicher des Browsers kommt. */
export function alsWagen(roh: unknown): Wagen | undefined {
  const { form, farbe } = (roh ?? {}) as Partial<Record<keyof Wagen, string>>
  return Object.hasOwn(FORMEN, form ?? '') && Object.hasOwn(AUTOFARBEN, farbe ?? '') ? { form: form as Form, farbe: farbe as Autofarbe } : undefined
}
