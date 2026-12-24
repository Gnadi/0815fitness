import { AUTOFARBEN, FORMEN, type Wagen } from '../shared/auto'

const BILDER = import.meta.glob<string>('../autos/*.webp', { eager: true, query: '?url', import: 'default' })
const bild = ({ form, farbe }: Wagen, licht: 'an' | 'aus') => BILDER[`../autos/${form}-${farbe}-${licht}.webp`]

/**
 * Das Modell zeigt Form und Farbe, damit man den Wagen auf der Straße erkennt. Sicher ist nur das Kennzeichen.
 * Beide Bilder liegen übereinander: So geht das Dachschild an, ohne dass das Auto kurz verschwindet.
 */
export function AutoBild({ wagen, an = false }: { wagen: Wagen; an?: boolean }) {
  return (
    <span className="autobild" role="img" aria-label={`Modell: ${FORMEN[wagen.form]}, ${AUTOFARBEN[wagen.farbe].name}`}>
      <img src={bild(wagen, 'aus')} alt="" width={880} height={440} decoding="async" />
      <img src={bild(wagen, 'an')} alt="" width={880} height={440} decoding="async" style={{ opacity: an ? 1 : 0 }} />
    </span>
  )
}
