import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { App } from './App'
import { SEITEN, VORSCHAU } from './config/betreiber'

/** Startet die Demo in `ziel`. `wunsch` ist ein Name von der Landingpage und steht dann schon auf dem eigenen Plakat. */
export function starte(ziel: HTMLElement, wunsch: string) {
  // Ihre eigenen Adressen wissen nichts davon, dass sie unter /demo läuft.
  const router = (app: ReactNode) => (VORSCHAU ? <MemoryRouter initialEntries={[wunsch ? '/erstellen' : '/']}>{app}</MemoryRouter> : <BrowserRouter basename={SEITEN.demo}>{app}</BrowserRouter>)
  const wurzel = createRoot(ziel)
  wurzel.render(<StrictMode>{router(<App wunsch={wunsch} />)}</StrictMode>)
  return wurzel
}
