import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import '../plakat/schriften.css'
import { masse } from '../plakat/satz'
import { ladeSchriften } from '../plakat/schrift'
import { Landing } from './Landing'

// Wird nur von scripts/landing/messen.ts geöffnet: zeichnet die Seite einmal im Browser und gibt alle Maße her.
await ladeSchriften()
flushSync(() => createRoot(document.getElementById('root')!).render(<Landing />))
Object.assign(window, { masse: masse() })
