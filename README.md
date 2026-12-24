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

## Der Ansatz: das Licht

Keine Karte mit Autos, sondern das Dachschild: **Der ganze Bildschirm leuchtet, wenn jemand frei ist.** Nach der Bestellung
geht das Licht aus, ein Mensch sagt zu, und je näher das Auto kommt, desto höher steigt es wieder. Statt „Wo ist mein Auto?“
beantwortet taksi „Kommt sicher jemand, und wann?“. Begründung und verworfene Ideen: [docs/PLAN.md](docs/PLAN.md), Abschnitt 2.

## Was die Demo zeigt

Am Computer stehen Fahrgast und Fahrer nebeneinander, am Handy schaltet man oben um.

- Ziel antippen, Fixpreis sehen, bestellen; oder „Dort sein um“ angeben und die Abholzeit ausrechnen lassen
- `/demo?ab=hauptplatz` spielt den QR-Code an einer Tür: Der Abholort steht schon fest
- Name und Autofarbe des Unternehmens auf der Startseite wählen, die Demo übernimmt beides
- Annehmen, ablehnen mit Grund, spätere Abholung vorschlagen
- An einen Kollegen oder alle Freien weitergeben; Kollegen handeln von selbst
- Lichtschalter Frei / Pause / Feierabend, Einsteiger und Anrufe eintragen, Tagesliste
- Knöpfe sind gesperrt, solange das Auto rollt; neue Anfragen melden sich mit Gong und Ansage
- Der Fahrgast sieht das Auto erst ab der Anfahrt, vorher nur grobe Wartezeiten

Abholung und Ziel sind frei wählbar: eigener Standort, jede Adresse in Linz, Linz-Land und Urfahr-Umgebung, bekannte Ziele oder ein
Punkt auf der Karte. Ziele weiter weg wählt man über den Ort und dann auf der Karte. Preise sind Beispiele; das Linzer Mindestentgelt stammt aus der Fassung von 2022 und ist überholt.

## Aufbau

| | |
|---|---|
| `src/shared/` | Fahrtablauf, Tarif, Zeit, Fahrersuche. Reines TypeScript, später auch für die Cloud Functions |
| `src/demo/` | Demo-Welt mit Fahrern und Uhr, beide Ansichten, Orte und Routen |
| `src/bausteine/` | Großschrift, Zieltafel, Zusagekarte, Ortswahl, Karte, Name und Farbe des Unternehmens |
| `src/autos/` | Automodelle: 4 Formen in 8 Farben, je mit und ohne Licht |
| `scripts/autos/` | Baut die Automodelle mit Blender neu |
| `src/adressen/` | Rund 100.000 Adressen und alle Gemeinden, lädt erst beim Suchen |
| `scripts/adressen.mjs` | Erzeugt `src/adressen/` aus einem neuen Stand des Adressregisters |
| `scripts/demo-daten.mjs` | Lädt die Routen einmalig neu (`npm run demo:daten`) |

Karte: [MapLibre](https://maplibre.org) mit [OpenFreeMap](https://openfreemap.org), Daten © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende.
Die Routen in `src/demo/routen.json` sind mit [OSRM](https://project-osrm.org) aus OpenStreetMap berechnet (ODbL).
Alle anderen Strecken fragt die Demo beim öffentlichen OSRM-Server ab. Der ist nicht für den Betrieb gedacht.
Adressen: © Österreichisches Adressregister, Stichtagsdaten vom 01.10.2026 ([BEV](https://data.bev.gv.at), CC BY 4.0). Lage der bekannten Ziele: OpenStreetMap. Schriften: Archivo und Atkinson Hyperlegible Next (beide OFL).

## Lizenz

Copyright (C) 2026 Johannes Gnadlinger

Freie Software unter der [GNU Affero General Public License](LICENSE), Version 3 oder nach Wahl jeder späteren (`AGPL-3.0-or-later`).
Jeder darf taksi nutzen, ändern und weitergeben, auch geschäftlich. Wer eine geänderte Version weitergibt oder andere sie übers
Netz nutzen lässt, muss ihnen deren Quelltext unter derselben Lizenz anbieten. Der Link dafür steht in `src/Startseite.tsx` (`QUELLTEXT`).
