# Hinweise für Coding-Agents

taksi ist eine Bestellseite für Taxiunternehmen. Plan, Entscheidungen und Phasen: `docs/PLAN.md`. Vor jedem Commit: `npm test` und `npm run build`.

- **Fahrten ändern nur über `wende` (`src/shared/fahrt.ts`).** Neue Übergänge brauchen einen Test.
- **`src/shared/` importiert weder React noch den Browser noch Demo-Daten.** Der Code läuft später auch in Cloud Functions.
- **Preise in ganzen Cent**, immer über `fixpreis` und damit gegen die Gebietsregel geprüft. Tarife und Anzeige rechnen in `Europe/Vienna`.
- **Der Fahrgast sieht das Auto erst, wenn `zeigtStandort` es erlaubt.** Vorher nur `grobeWartezeit`, sonst ließe sich der Fahrer orten.
- **Rollt das Auto, nimmt die App vom Fahrer nichts an** (`handle` in `src/demo/welt.ts`).
- **Knöpfe, die ihren Platz mit einem Absende-Knopf teilen, brauchen einen eigenen `key`.** Sonst schickt der Browser das Formular beim Umschalten ab.
- Neue fremde Adressen (Karten, APIs) gehören in die CSP in `vercel.json`; `npm run preview` prüft mit denselben Headern.
- **Gelb ist Licht und nie Dekoration:** „jemand ist frei“, „dein Auto ist da“, beim Fahrer „neue Fahrt“. Knöpfe sind nie gelb.
- **Die weiße Karte (`Zusage`) gibt es erst, wenn ein Mensch zugesagt hat.** Vorher steht dort ein gestrichelter Rahmen mit „Wir warten auf eine Zusage“ und ohne leere Bildfläche.
- **Das Logo (`Marke`) nimmt die Schriftfarbe an und ist nie gelb.** Gelb ist nur das Dachschild am Automodell, und das leuchtet nur, wenn es das echte auch täte (frei oder da).
- **Das Licht am Auto zeigt den Zustand:** geparkt (`aus`), Anfahrt mit Scheinwerfern (`front`), da mit Dachschild (`an`). `tag` ist für gelben Hintergrund. Auf Weiß steht
  das Auto immer in einer `Strasse`, sonst sieht man das gelbe Licht kaum. Bewegt werden nur `transform`, `opacity` und `clip-path`.
- Schreib Fahrgästen nie, sie sollen nach dem leuchtenden Schild schauen: Kurz vor der Ankunft darf es an sein, muss aber nicht. Sicher ist nur das Kennzeichen.
- Automodelle zeigen Klasse und Farbe, keine Herstellerlogos. Neue Modelle oder Farben: `src/shared/auto.ts` und `scripts/autos/modelle.json` gemeinsam ändern, dann
  `scripts/autos/alle.sh`. Nur 3D-Modelle nehmen, deren Lizenz und Urheber klar sind, und in `docs/QUELLEN.md` eintragen. Modelle aus Spielen sind tabu.
- Kennzeichen immer mit `Kennzeichen` (`src/bausteine/Kennzeichen.tsx`) zeigen. Es zeichnet die österreichische Tafel, bisher nur mit dem Wappen von Oberösterreich.
- **In der Demo spielt man immer nur eine Seite.** Die andere handelt von selbst (`kollegenzug` in `src/demo/welt.ts`). Neue Zustände brauchen einen Satz und einen Weg
  weiter in `src/demo/anleitung.ts`, samt Test. Grau ist der Rahmen der Demo, alles im Handy ist die App.
- **Als Fahrer sitzt man in der Demo im Taxi** (`src/demo/szene.ts`, `Taxi.tsx`, 3D-Szene in `src/demo/fahrt/`). Ist etwas zu drücken, kommt das Handy groß nach vorn,
  und das Auto steht am Straßenrand. Rollt es, steckt das Handy klein in der Halterung. Lenken kann man nicht, umschauen schon. Eine Fahrt dauert in 3D höchstens
  15 Sekunden, mit Standbildern fünf, und lässt sich immer vorspulen. Schreib „sobald du geparkt hast“ statt „beim nächsten Halt“.
- **Die Demo muss ohne 3D genauso funktionieren.** Bei weniger Bewegung, Datensparen, fehlendem WebGL2 oder zu langsamer Grafik stehen dort Standbilder (`?grafik=aus`
  zum Ausprobieren, `?grafik=an` erzwingt 3D). Nach Änderungen an der Szene die Standbilder neu aufnehmen (`scripts/fahrt/standbilder.mjs`).
- **3D-Szene:** Three.js wird erst geladen, wenn jemand den Fahrer spielt. Ruhendes Licht wird in Blender berechnet, im Browser gibt es keine Schattenberechnung. Maße und
  Orte stehen doppelt, in `scripts/fahrt/` und `src/demo/fahrt/`, und müssen zusammenpassen. Ein Bild soll unter 900.000 Dreiecken bleiben.
- **Die Startseite erklärt taksi für Taxiunternehmen, bedient wird nur in der Demo.** Bilder der App stehen dort in einem Handyrahmen. Knöpfe in die Demo sagen „Demo“.
- **Das Auto im Kopf der Startseite dreht sich in 3D** (`src/start/`). Zuerst steht dort das Bild, Programm und Form laden erst beim Hingreifen, und beide zeigen das Auto
  in derselben Haltung. Fährt es nach einem Doppelklick zum Parkplatz, scrollt die Seite mit, bis jemand selbst scrollt. Ohne 3D bleibt das Bild. Bei weniger Bewegung
  steht das Auto gleich am Ziel. Die Schräge der Parklücke steht in `styles.css` (`.linien`) und in `steuerung.ts` (`PARKHOEHE`).
- **Beim Drehen sieht man auch das Heck.** Neue Modelle dort auf Herstellerzeichen prüfen (`ZEICHEN` und `HINTEN` in `scripts/autos/drehen.py`).
- Nach jeder Änderung an der Startseite bei 320, 360 und 430 px Breite nachsehen, ob Text abgeschnitten ist.
- **Fahrgäste sehen zuerst Zustand und Uhrzeit.** Die Karte öffnet sich nur auf Wunsch und wird erst dann geladen.
- **Standort und Adresssuche bleiben am Gerät** (`src/shared/adressen.ts`, Daten in `src/adressen/`). Keinen fremden Adressdienst einbauen.
- **Ohne echte Strecke (`route(…).genau`) kein Fixpreis und keine Bestellung.** Geschätzte Strecken sind nur für Zeitangaben.
- Kollegen sehen von frei gewählten Orten nur die Straße (`grob`), nie die Hausnummer.
- **Antippen einer Zeile bestellt nie.** Verbindlich ist nur „Zahlungspflichtig bestellen für …“.
- „Wieder frei“ (`wiederFreiUm`) hängt nicht vom Abholort ab, sonst ließe sich der Fahrer damit einkreisen.
- Tag und Uhrzeit wählt man in eigenen Listen (`Zeitwahl`). Das Zeitfeld des Browsers zeigt je nach Gerät „09:00 AM“.
- **Texte sagen direkt, was Sache ist.** Keine Gegensatz-Slogans („Kein X. Ein Y.“, „nicht X, sondern Y“, „X ist für alle. Y gehört dir.“), keine Merksätze, keine
  gestückelten Kurzsätze für den Effekt. Eine Überschrift nennt, was darunter kommt. Gilt auch für README und `docs/`.
- Bezeichner und Texte auf Deutsch, keine Semikolons, einfache Anführungszeichen.
