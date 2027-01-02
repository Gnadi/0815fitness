import { SEITEN } from '../config/betreiber'

/** In einem fremden Rahmen kann man weder ein Formular abschicken noch die Seite wechseln. Dort tauschen Website und Demo auf derselben Seite den Platz. */
export function rahmen() {
  const feld = document.querySelector<HTMLInputElement>('#artist')
  const website = [...document.body.children]
  let zu = () => {}
  const auf = async () => {
    const { starte } = await import('../starten')
    const ziel = document.createElement('div')
    document.body.replaceChildren(ziel)
    scrollTo(0, 0)
    const demo = starte(ziel, feld?.value.trim() ?? '')
    zu = () => { demo.unmount(); document.body.replaceChildren(...website); scrollTo(0, 0) }
  }
  document.addEventListener('click', (e) => {
    const k = e.target instanceof Element ? e.target.closest('a, button') : null
    if (k?.matches('a[data-demo], .l-form button')) { e.preventDefault(); void auf() }
    if (k?.getAttribute('href') === SEITEN.start) { e.preventDefault(); zu() }
  })
  feld?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void auf() } })
}
