# Hinweise für Coding-Agents

Creators ist eine Web-App für Partys in Linz: Leute stellen Line-ups zusammen, andere stimmen ab, die beliebtesten finden statt. Idee und
Regeln: `docs/KONZEPT.md`. Phasen: `docs/PLAN.md`. Gerade gibt es nur den Showcase ohne Server. Vor jedem Commit: `npm test` und `npm run build`.

- **Aussehen und Beispiele orientieren sich an aktuellen Festivals und Artists.** Kein 90er-Revival, keine Retro-Muster. Was wir uns angeschaut haben: `docs/RECHERCHE.md`.
- **„Die Musik von:“ und „Aufgelegt, keine Live-Auftritte“ stehen auf jedem Plakat, geteilten Bild, Ticket, jeder Seite einer Nacht und in jeder Nachricht.** Der Hinweis wird im Plakat
  als Letztes gezeichnet, nur der Sticker rechts oben kommt danach. Ein Test prüft das für jeden Stil.
- **Ein Plakat zeichnet nur `src/plakat/Plakat.tsx`**, immer auf 1000 × 1414 Einheiten. Größen rechnet `satz.ts` aus. Neue Stile brauchen drei Farben in `farben.ts`, Platz für den Sticker
  rechts oben (alles rechts von 740 und über 270) und müssen mit 4 kurzen und 8 langen Namen gut aussehen.
- **Die Seite ist weiß, Farbe kommt vom Plakat** über `farbenVon()`. Keine eigenen Akzentfarben erfinden.
- **Das Logo zeichnet nur `src/marke/marke.ts`.** Jeder Buchstabe ist ein Plakat, seine Breite folgt der Länge des Namens an derselben Stelle im Line-up (`breitenVon`). Ohne Line-up gilt
  die Grundform. Es ist immer einfarbig. Nach Änderungen `node scripts/logo/bauen.ts` laufen lassen, das schreibt Symbol und Dateien in `docs/logo/`.
- **Keine Logos und Fotos von Artists oder Festivals.** Motive bauen wir selbst, siehe `scripts/motive/`.
- **`src/shared/` importiert weder React noch den Browser noch Demo-Daten.** Der Code läuft später in Cloud Functions.
- **Handys sind erlaubt.** Handyfreie Nächte kommen später als Wahl beim Line-up dazu. Bis dahin verspricht kein Text einen handyfreien Abend.
- **Die Welt des Showcase ändert nur `handle` (`src/demo/welt.ts`).** Neue Zustände brauchen einen Schritt in `src/demo/anleitung.ts`, sonst steckt man fest. Der Test „Durchlauf“ folgt der Anleitung.
- Ändert sich die Form von `Welt`, `VERSION` in `src/demo/daten.ts` erhöhen. Alte Stände im Browser werden dann verworfen.
- Fristen rechnen in `Europe/Vienna` über `src/shared/zeit.ts`.
- Name, Ort und Adresse stehen nur in `src/config/betreiber.ts`, Texte nur in `src/locales/de`.
- QR-Codes auf Tickets enthalten nur den Zufallsschlüssel.
- Keine Zahlung, keine Kommentare, keine Follower, keine Musikdienste. Nie deployen, nie ein echtes Firebase-Projekt ansprechen.
- Neue fremde Adressen gehören in die CSP in `vercel.json`. `npm run preview` prüft mit denselben Headern.
- **Texte sagen direkt, was Sache ist**, per Du und auf österreichischem Deutsch. Keine Gegensatz-Slogans („nicht X, sondern Y“, „Kein X. Ein Y.“), keine Merksätze, keine gestückelten Kurzsätze.
- Nach Änderungen an Seiten bei 320, 360 und 1360 px Breite nachsehen.
- Bezeichner und Texte auf Deutsch, keine Semikolons, einfache Anführungszeichen.
