import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import './styles.css'
import { Startseite } from './Startseite'

// Karte und Routen wiegen viel; die Startseite lädt sie nicht mit.
const Demo = lazy(() => import('./demo/Demo'))

const istDemo = window.location.pathname.replace(/\/+$/, '') === '/demo'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {istDemo ? <Suspense fallback={<p className="laedt">Demo wird geladen …</p>}><Demo /></Suspense> : <Startseite />}
  </StrictMode>,
)
