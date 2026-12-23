# taksi

Eine eigene Bestellseite für jedes Taxiunternehmen: Fahrgäste sehen, ob jemand frei ist, bestellen zum Fixpreis und
verfolgen das Auto auf der Karte. Das Team teilt sich die Anfragen und gibt Fahrten untereinander weiter.

**Stand: Klick-Demo.** Erfundener Betrieb, simulierte Autos, kein Backend. Man kann noch kein echtes Taxi bestellen.
Wie es weitergeht, steht in [docs/PLAN.md](docs/PLAN.md), der Leitfaden für Gespräche mit Taxlern in [docs/INTERVIEWS.md](docs/INTERVIEWS.md).

```bash
npm install
npm run dev       # http://localhost:5173/demo
npm test          # Tarif, Fahrtablauf, Simulation
npm run build     # Typprüfung und Build
npm run preview   # Build mit denselben Sicherheits-Headern wie auf Vercel
```

## Was die Demo zeigt

Am Computer stehen Fahrgast und Fahrer nebeneinander, am Handy schaltet man oben um.

- Sofort bestellen, vorbestellen, stornieren, Fixpreis vorab
- Annehmen, ablehnen mit Grund, spätere Abholung vorschlagen
- An einen Kollegen oder alle Freien weitergeben; Kollegen handeln von selbst
- Telefonfahrt eintragen, Status Frei / Pause / Feierabend, Tagesliste
- Knöpfe sind gesperrt, solange das Auto rollt; neue Anfragen melden sich mit Gong und Ansage
- Der Fahrgast sieht das Auto erst ab der Anfahrt, vorher nur grobe Wartezeiten

Zehn Orte in und um Linz sind wählbar. Preise sind Beispiele; das Linzer Mindestentgelt stammt aus der Fassung von 2022 und ist überholt.

## Aufbau

| | |
|---|---|
| `src/shared/` | Fahrtablauf, Tarif, Zeit, Fahrersuche. Reines TypeScript, später auch für die Cloud Functions |
| `src/demo/` | Demo-Welt mit Fahrern und Uhr, beide Ansichten, Orte und Routen |
| `src/bausteine/` | Karte, Ortsliste, Dachschild |
| `scripts/demo-daten.mjs` | Lädt die Routen einmalig neu (`npm run demo:daten`) |

Karte: [MapLibre](https://maplibre.org) mit [OpenFreeMap](https://openfreemap.org), Daten © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende.
Die Routen in `src/demo/routen.json` sind mit [OSRM](https://project-osrm.org) aus OpenStreetMap berechnet (ODbL). Schrift: Overpass (OFL).

Lizenz: [MIT](LICENSE)
