import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { App } from './App'
import { SEITEN, VORSCHAU } from './config/betreiber'
import './plakat/schriften.css'
import './styles.css'

// Wer auf der Landingpage einen Namen eintippt, findet ihn hier auf dem eigenen Plakat wieder.
const wunsch = new URLSearchParams(location.search).get('artist')?.trim() ?? ''
if (location.search.includes('artist=')) history.replaceState(null, '', wunsch && !VORSCHAU ? `${SEITEN.demo}/erstellen` : location.pathname)

// Die App läuft als Demo unter /demo. Ihre eigenen Adressen wissen davon nichts.
const router = (app: ReactNode) => (VORSCHAU ? <MemoryRouter initialEntries={[wunsch ? '/erstellen' : '/']}>{app}</MemoryRouter> : <BrowserRouter basename={SEITEN.demo}>{app}</BrowserRouter>)
createRoot(document.getElementById('root')!).render(<StrictMode>{router(<App wunsch={wunsch} />)}</StrictMode>)
