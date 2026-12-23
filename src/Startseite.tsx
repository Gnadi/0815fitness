import { Dachschild } from './bausteine/Dachschild'

export function Startseite() {
  return (
    <main className="startseite">
      <Dachschild an gross />
      <h1>Eine eigene Bestellseite für jedes Taxiunternehmen.</h1>
      <p>
        Fahrgäste sehen, ob jemand frei ist, bestellen zum Fixpreis und verfolgen das Auto auf der Karte.
        Das Team teilt sich die Anfragen und gibt Fahrten untereinander weiter.
      </p>
      <a className="knopf haupt" href="/demo">Demo ausprobieren</a>
      <p className="klein">Prototyp mit erfundenem Betrieb. Hier kann man noch kein echtes Taxi bestellen. Quelloffen unter der MIT-Lizenz.</p>
    </main>
  )
}
