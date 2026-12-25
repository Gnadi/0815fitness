// Welche Automodelle es gibt. Zu jedem Modell und jeder Farbe liegen vier Bilder in src/autos/ (scripts/autos/alle.sh).
export const KLASSEN = {
  limousine: { name: 'Limousine', endung: 'e' }, kombi: { name: 'Kombi', endung: 'er' }, van: { name: 'Van', endung: 'er' },
  suv: { name: 'SUV', endung: 'er' }, kompakt: { name: 'Kompaktwagen', endung: 'er' },
} as const
export const MODELLE = {
  limousine: { klasse: 'limousine', name: 'Limousine' }, elektro: { klasse: 'limousine', name: 'Elektrolimousine' }, oberklasse: { klasse: 'limousine', name: 'Oberklasse' },
  kombi: { klasse: 'kombi', name: 'Großer Kombi' }, kleinkombi: { klasse: 'kombi', name: 'Kleiner Kombi' },
  van: { klasse: 'van', name: 'Großer Van' }, kleinvan: { klasse: 'van', name: 'Kleiner Van' },
  suv: { klasse: 'suv', name: 'Großer SUV' }, kleinsuv: { klasse: 'suv', name: 'Kleiner SUV' },
  kompakt: { klasse: 'kompakt', name: 'Kompaktwagen' }, elektrokompakt: { klasse: 'kompakt', name: 'Elektro-Kompaktwagen' },
} as const satisfies Record<string, { klasse: Klasse; name: string }>
export const AUTOFARBEN = {
  schwarz: { name: 'schwarz', hex: '#0c0d0f' }, weiss: { name: 'weiß', hex: '#f1f1ee' }, silber: { name: 'silber', hex: '#b4b9be' }, grau: { name: 'grau', hex: '#5b6167' },
  beige: { name: 'beige', hex: '#e6d2b5' }, blau: { name: 'blau', hex: '#1d4e8f' }, rot: { name: 'rot', hex: '#a3161c' }, gruen: { name: 'grün', hex: '#1f5a41' },
} as const
/** aus: geparkt. front: Scheinwerfer an, Dachschild aus. an: beides an. tag: Dachschild an, vor gelbem Hintergrund. */
export const AUTOLICHTER = ['aus', 'front', 'an', 'tag'] as const

export type Klasse = keyof typeof KLASSEN
export type Modell = keyof typeof MODELLE
export type Autofarbe = keyof typeof AUTOFARBEN
export type Autolicht = (typeof AUTOLICHTER)[number]
export interface Wagen { modell: Modell; farbe: Autofarbe }

export const modelleVon = (klasse: Klasse) => (Object.keys(MODELLE) as Modell[]).filter((m) => MODELLE[m].klasse === klasse)

/** „Silberner Kombi“: So erkennt man das Auto auf der Straße. Die Marke steht extra. */
export function beschreibe({ modell, farbe }: Wagen): string {
  const { name, endung } = KLASSEN[MODELLE[modell].klasse]
  const wort = AUTOFARBEN[farbe].name
  const stamm = farbe === 'silber' ? 'silbern' : farbe === 'beige' ? 'beig' : wort
  return `${stamm[0].toUpperCase()}${stamm.slice(1)}${endung} ${name}`
}

/** Prüft, was aus dem Speicher des Browsers kommt. Früher hieß das Modell dort `form`, mit denselben Namen. */
export function alsWagen(roh: unknown): Wagen | undefined {
  const { modell, form, farbe } = (roh ?? {}) as Partial<Record<'modell' | 'form' | 'farbe', string>>
  const m = modell ?? form
  return Object.hasOwn(MODELLE, m ?? '') && Object.hasOwn(AUTOFARBEN, farbe ?? '') ? { modell: m as Modell, farbe: farbe as Autofarbe } : undefined
}
