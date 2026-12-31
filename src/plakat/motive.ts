const dateien = import.meta.glob<string>('./motive/*.webp', { eager: true, query: '?url', import: 'default' })
/** Name des Motivs samt Farbe, zum Beispiel `tor-1`. */
export const MOTIVE: Record<string, string> = Object.fromEntries(Object.entries(dateien).map(([p, url]) => [p.slice(9, -5), url]))
