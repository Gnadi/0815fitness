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

Die Bestellseite funktioniert wie das Schild am Taxidach: **Der Bildschirm ist gelb, wenn jemand frei ist.** Nach der Bestellung
wird er dunkel. Hat ein Fahrer zugesagt und ist unterwegs, füllt er sich wieder mit Gelb, bis das Auto da ist. Auch das Automodell zeigt den Stand mit seinem Licht. Begründung und verworfene Ideen: [docs/PLAN.md](docs/PLAN.md), Abschnitt 2.

## Was die Demo zeigt

Das Auto auf der Startseite lässt sich mit Maus, Finger oder Pfeiltasten drehen. Bei einem Doppelklick fährt es ans Ende der Seite und parkt dort. `/?grafik=aus` zeigt
nur das Bild, `/?grafik=an` erzwingt 3D auf Rechnern ohne Grafikchip.

Man spielt den Fahrer (`/demo?als=fahrer`) oder den Fahrgast (`/demo?als=fahrgast`), die andere Seite handelt von selbst. Eine Anleitung sagt bei jedem
Schritt, was zu tun ist. Am Computer liegen beide Handys nebeneinander. Die Rolle lässt sich auch mitten in der Fahrt wechseln.

Als Fahrer sitzt man im Taxi. Das Handy steckt in der Halterung und läutet von selbst, dabei wird es im ganzen Auto gelb. Zum Drücken kommt das Handy groß
nach vorn, beim Fahren steckt es in der Halterung. Die Straße ist eine 3D-Szene: Das Taxi fährt von selbst, man kann sich dabei umschauen. `&grafik=aus` zeigt
Standbilder, „Ohne Szene“ (`&szene=aus`) nur das Handy.

- Ziel antippen, Fixpreis sehen, bestellen; oder „Dort sein um“ angeben und die Abholzeit ausrechnen lassen
- „Vorspulen“ überspringt das Warten, „Testbestellung schicken“ lässt einen erfundenen Fahrgast bestellen
- `/demo?ab=bahnhof` spielt den QR-Code an einer Tür: Der Abholort steht schon fest
- Name, Seitenfarbe und Auto des Unternehmens auf der Startseite wählen, die Demo übernimmt alles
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
| `src/demo/` | Demo-Welt mit Fahrern und Uhr, Anleitung (`anleitung.ts`), Blick aus dem Taxi (`szene.ts`, `Taxi.tsx`, 3D-Szene mit Three.js in `fahrt/`), beide Ansichten, Orte und Routen |
| `src/start/` | Das drehbare Auto auf der Startseite: Zeichner mit WebGL2 (`auto3d.ts`), Weg über die Seite (`weg.ts`), Ablauf (`steuerung.ts`), 3D-Formen der elf Modelle (`formen/`) |
| `src/bausteine/` | Großschrift, Zieltafel, Zusagekarte, Ortswahl, Karte, Name und Farbe des Unternehmens |
| `src/autos/` | Automodelle: 11 Modelle in 5 Klassen und 8 Farben, je mit vier Lichtern. Herkunft: [docs/QUELLEN.md](docs/QUELLEN.md) |
| `scripts/autos/` | Lädt die 3D-Modelle, rendert mit Blender die Autos neu und baut die Formen zum Drehen (`alle.sh`, nur die Formen: `drehen.py`) |
| `scripts/fahrt/` | Baut Stadt, Innenraum, Verkehr und Menschen der 3D-Fahrt mit Blender neu (`fahrt.sh`) |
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
