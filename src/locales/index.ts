import i18next from 'i18next'
import { de } from './de'

// Der Showcase kommt mit Deutsch aus. Englisch bekommt später dieselben Schlüssel in ./en.
i18next.init({ lng: 'de', fallbackLng: 'de', resources: { de: { translation: de } }, interpolation: { escapeValue: false }, showSupportNotice: false } as Parameters<typeof i18next.init>[0])

type Pfade<T, V extends string = ''> = { [K in keyof T & string]: T[K] extends string ? `${V}${K}` : Pfade<T[K], `${V}${K}.`> }[keyof T & string]
/** i18next hängt je nach `count` _one oder _other an. */
type Ohne<T extends string> = T extends `${infer A}_one` | `${infer A}_other` ? A : T
export type Schluessel = Ohne<Pfade<typeof de>>
export const t = (k: Schluessel, werte?: Record<string, string | number>): string => String(i18next.t(k as string, werte ?? {}))
