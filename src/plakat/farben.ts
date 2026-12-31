import type { StilId } from '../shared/stile'

export interface Palette {
  /** Grundfläche des Plakats, auch Hintergrund der Seite, auf der es allein steht */
  grund: string
  /** Schrift auf `grund`, immer mit gutem Kontrast */
  tinte: string
  /** zweite laute Farbe */
  laut: string
}

export const FARBEN: Record<StilId, Palette[]> = {
  haende: [
    { grund: '#ff3b1f', tinte: '#fff6ea', laut: '#2a0410' },
    { grund: '#2f49ff', tinte: '#f4ffe3', laut: '#070a33' },
    { grund: '#00a86b', tinte: '#fbffe9', laut: '#03231d' },
  ],
  echo: [
    { grund: '#3a2bff', tinte: '#0b0524', laut: '#d4ff3f' },
    { grund: '#ff5238', tinte: '#2a0118', laut: '#ffd9f2' },
    { grund: '#c4f7dc', tinte: '#0b2b2a', laut: '#ff3f7f' },
  ],
  chrom: [
    { grund: '#ff9ccf', tinte: '#1b0426', laut: '#5a2bff' },
    { grund: '#d6ff4a', tinte: '#06190f', laut: '#00a37a' },
    { grund: '#ffb23d', tinte: '#230703', laut: '#ff5a1f' },
  ],
  tor: [
    { grund: '#3b2a8c', tinte: '#fff3d6', laut: '#ff9f6b' },
    { grund: '#0e4f8f', tinte: '#f2fff8', laut: '#ff5c39' },
    { grund: '#4b3fd1', tinte: '#fff0fa', laut: '#eaff5e' },
  ],
  aura: [
    { grund: '#ffe3d1', tinte: '#2a0a18', laut: '#ff4a2e' },
    { grund: '#d9f0ff', tinte: '#081a3a', laut: '#2b5bff' },
    { grund: '#f3ffd0', tinte: '#122406', laut: '#ff5fb0' },
  ],
}
export const palette = (stil: StilId, farbe: number) => FARBEN[stil][farbe] ?? FARBEN[stil][0]

const helligkeit = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((p) => parseInt(hex.slice(p, p + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Kontrast nach WCAG, 4,5 reicht für kleine Schrift. */
export const kontrast = (a: string, b: string) => {
  const [x, y] = [helligkeit(a), helligkeit(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
export const TINTE = '#16081f'
export const aufFarbe = (hex: string) => (kontrast(TINTE, hex) >= kontrast('#ffffff', hex) ? TINTE : '#ffffff')
