import '../plakat/schriften.css'
import '../styles.css'
import './landing.css'
import { VORSCHAU } from '../config/betreiber'

// Die Seite steht schon fertig im HTML. Dieses Skript macht nur das Eintippen lebendig und lädt dafür erst bei Bedarf nach.
const feld = document.querySelector<HTMLInputElement>('#artist')
const knoepfe = document.querySelectorAll<HTMLAnchorElement>('a[data-demo]')

if (VORSCHAU) void import('./vorschau').then((m) => m.rahmen())

if (feld) {
  const lade = () => import('./lebendig')
  feld.addEventListener('focus', () => void lade(), { once: true })
  let warte = 0
  const neu = () => {
    const name = feld.value.trim()
    if (!VORSCHAU) for (const a of knoepfe) a.search = name ? `?${new URLSearchParams({ artist: name })}` : ''
    clearTimeout(warte)
    warte = window.setTimeout(() => void lade().then((m) => m.zeige(feld.value)), 90)
  }
  feld.addEventListener('input', neu)
  // Beim Zurückblättern füllt der Browser das Feld wieder aus.
  if (feld.value) neu()
}

// Mit offener Tastatur ist auf dem Handy wenig Platz. Der Knopf soll trotzdem zu sehen sein.
for (const form of document.querySelectorAll<HTMLFormElement>('.l-form')) {
  const zeige = () => { if (form.contains(document.activeElement)) form.scrollIntoView({ block: 'nearest' }) }
  window.addEventListener('resize', zeige)
  form.addEventListener('focusin', () => window.setTimeout(zeige, 350))
}

const liste = document.querySelector<HTMLFormElement>('form[data-warteliste]')
if (liste) {
  const sende = (e: Event) => { e.preventDefault(); void import('./warteliste').then((m) => m.sende(liste)) }
  liste.addEventListener('submit', sende)
  // Im fremden Rahmen kommt „submit“ nicht immer an.
  if (VORSCHAU) {
    liste.querySelector('button')!.addEventListener('click', sende)
    liste.addEventListener('keydown', (e) => { if (e.key === 'Enter') sende(e) })
  }
}
