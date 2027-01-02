import { SEITEN } from './config/betreiber'
import { starte } from './starten'
import './plakat/schriften.css'
import './styles.css'

// Wer auf der Landingpage einen Namen eintippt, findet ihn hier auf dem eigenen Plakat wieder.
const wunsch = new URLSearchParams(location.search).get('artist')?.trim() ?? ''
if (location.search.includes('artist=')) history.replaceState(null, '', wunsch ? `${SEITEN.demo}/erstellen` : location.pathname)
starte(document.getElementById('root')!, wunsch)
