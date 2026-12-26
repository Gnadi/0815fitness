# taksi: Plan

Stand 24.12.2026. Phase 1 (Klick-Demo) ist gebaut, siehe Abschnitt 4.
Rechtliches ist Vorbereitung für Behörde und Anwalt, kein Rechtsrat. Zahlen sind Schätzungen aus der Recherche vom Dezember 2026.

## Entscheidungen

| Thema | Entschieden |
|---|---|
| Mandant | Ein **Taxiunternehmen** mit mehreren Fahrern, die zusammenarbeiten. Eine Seite je Unternehmen |
| Konzession | Zum Start **ein Unternehmen mit einer gemeinsamen Konzession**, weil das der einfachere Fall ist. Getrennte Konzessionen später |
| Fahrersuche und Weitergabe | Ja, **innerhalb des Unternehmens**. Keine Suche über mehrere Unternehmen |
| Zahlung | Im Auto. Online-Zahlung später |
| Gebiet | Linz |
| Fahrer-App | Android zuerst |
| Preis | Dauerhaft gratis, Kosten über Spenden |
| Betreiber | Privatperson |
| Lizenz | AGPL-3.0-or-later: Wer eine geänderte Version anbietet, muss deren Quelltext offenlegen |
| Name | taksi. Domain offen |

## 1. Ergebnis der Evaluierung

**Machbar mit React, Vite, Firebase und Vercel, mit einer Ergänzung.** Der Fahrgast braucht nur den Browser. Der Fahrer
braucht für die Live-Ortung neben Google Maps zusätzlich eine App-Hülle (Capacitor) um dieselbe React-App, weil
Browser den Standort nur melden, solange die Seite sichtbar ist.

| Frage | Antwort |
|---|---|
| Gibt es das schon? | Teilweise. SOLODRIVE.PRO hat Buchungsseite, QR-Code und Live-Karte, verlangt gratis aber 12 % je Fahrt. Onde.Light kostet 12 $/Monat. Die Kombination gratis + quelloffen + eigene Subdomain + österreichische Preisregeln haben wir nicht gefunden. |
| Open Source als Basis? | Nein. Fleetbase, Namma Yatri u. a. brauchen eigene Server oder sind viel zu groß. Basis wird das Gerüst von Semmelpost. |
| Laufende Kosten? | Geschätzt rund 40 $/Monat bei 10 Taxlern, 70–190 $ bei 100, 130–420 $ bei 500 (ohne SMS, Steuer, Versicherung, Beratung). Bei 500 Taxlern kämen etwa 83 Stunden Support im Monat dazu (Annahme: 10 Minuten je Taxler). |
| Größtes Technikrisiko? | Ortung und Alarm auf echten Fahrerhandys. |
| Größtes Marktrisiko? | Die Seite bringt keine neuen Kunden, sie bedient bestehende. Je kleiner das Team, desto öfter ist niemand frei. |
| Größtes Rechtsrisiko? | Ob der Betreiber ein Vermittlungsgewerbe braucht. „Gratis“ und Spenden schützen davor nicht sicher. Vor dem ersten echten Fahrgast schriftlich klären. |

## 2. Produkt

**Leitsatz: „Unser Taxiunternehmen als App“.** Jedes Unternehmen hat `name.<domain>` mit QR-Karte für seine Kunden.

### Der Ansatz: das Licht

Der Bildschirm funktioniert wie das Dachschild: Er leuchtet, wenn jemand frei ist, geht mit der
Bestellung aus und füllt sich wieder, während das Auto näher kommt.

- **Warum das passt:** So arbeitet das echte Schild. Nach § 15 Abs. 4 der Oö. Taxi-Betriebsordnung heißt beleuchtet „frei“ und dunkel „bestellt oder besetzt“;
  kurz vor der Ankunft darf es wieder an sein (gelesen im RIS in der Fassung vom 24.12.2026).
- **Warum keine Karte im Mittelpunkt:** Wir fanden keinen Beleg, dass das fahrende Auto auf der Karte die gefühlte Wartezeit senkt. Eingehaltene, enge
  Zeitangaben helfen. Von zehn geprüften Taxi-Seiten zeigte keine, ob gerade jemand frei ist.
- **Die meisten Stammkunden rufen heute einfach an** (Annahme, in den Gesprächen prüfen). Bestellen muss mindestens so schnell gehen. Deshalb: zuerst der Abholort, eigene letzte Fahrten oben, Telefonnummer immer sichtbar.
- **Die weiße Karte ist die Zusage.** Sie erscheint erst, wenn ein Mensch angenommen hat.
- **Die Seitenfarbe wählt das Unternehmen.** Das Gelb ist bei allen gleich.
- **Das Auto ist zu sehen, sobald jemand zugesagt hat.** Ein Modell in Klasse und Farbe des echten Wagens, damit man es auf der Straße erkennt. Darunter steht,
  wonach man schaut: „Silberner Kombi“, dann die Marke und das Kennzeichen.
- **Am Licht des Autos sieht man den Stand.** Vorbestellt steht es geparkt. Zur Anfahrt gehen die Scheinwerfer an, und es kommt mit jeder Minute näher. Ist es da,
  geht das Dachschild an, und von dort breitet sich das Gelb über den Bildschirm aus. Zwei Minuten vorher steht da: „Komm jetzt zum Abholort“.
- **Am Abholort hilft das Handy beim Finden:** „Für Ayla groß zeigen“ füllt den Bildschirm mit dem Kennzeichen, damit auch der Fahrer den Fahrgast sieht. Hochkant liegt es längs.
- **Fünf Klassen mit je mindestens zwei Modellen, insgesamt elf, in acht Farben.** Die Herstellerzeichen sind entfernt. Die 3D-Modelle stehen unter CC BY, die Urheber nennt [QUELLEN.md](QUELLEN.md).
  Offen: Ob erkennbare Fahrzeugformen Designrechte der Hersteller berühren, vor dem Pilot vom Anwalt klären lassen. Bis dahin lässt sich jedes Modell einzeln tauschen.
- **Das Kennzeichen sieht aus wie die echte Tafel.** Offen: Ob das Landeswappen darauf in der App erlaubt ist, regelt Landesrecht, vor dem Pilot beim Land
  Oberösterreich nachfragen. Taxis haben je nach Bundesland eine eigene Endung wie „TX“, in der Demo steht absichtlich ein erfundenes „L DEMO 1“.
- **Das Logo ist das Dachschild mit „taksi“.** Es steht auf jeder Seite neben dem Namen des Unternehmens und auf jedem Automodell.

- **Die Startseite richtet sich an Taxiunternehmen und erklärt nur.** Vier Bilder zeigen den Ablauf, zwei Knöpfe führen in die Demo. Der frühere Lichtschalter und der
  Zeitrechner standen auch dort und ließen die Seite wie die App selbst wirken.
- **Das Auto auf der Startseite lässt sich drehen.** Zuerst steht dort ein Bild, das 3D-Modell lädt, sobald jemand mit der Maus zum Auto fährt oder es am Handy
  antippt. Bei einem Doppelklick fährt es die Seite hinunter und parkt vor der Fußzeile, die Seite scrollt mit. Wer selbst scrollt, hat Vorrang.
- **In der Demo spielt man eine Rolle, die andere Seite läuft von selbst.** Vorher musste man zwischen Fahrgast und Fahrer wechseln und blieb nach dem Bestellen
  leicht hängen. Eine graue Leiste sagt jetzt bei jedem Schritt, was zu tun ist.
- **Als Fahrer sitzt man in der Demo im Taxi.** Taxler kennen diesen Platz, neu ist für sie nur das Handy. Es ist die echte App: klein in der Halterung, groß
  beim Drücken, weil „Annehmen“ sonst auf einem schmalen Bildschirm aus dem Bild rutscht. Gedrückt wird nur geparkt, denn beim Fahren und an der Ampel ist das in
  Österreich verboten (§ 102 Abs. 3 KFG).
- **Die Fahrt ist eine 3D-Szene, in der man sich umschauen kann.** Das Auto fährt von selbst, eine Fahrt dauert höchstens 15 Sekunden und lässt sich vorspulen, weil
  manchen bei längeren Fahrszenen am Bildschirm übel wird. Wer am Gerät weniger Bewegung eingestellt hat, Daten spart oder ein zu langsames Handy hat, sieht Standbilder.
- **Engine: Three.js mit WebGL2.** Verglichen im Dezember 2026: Im [offenen Vergleich mehrerer Web-Engines](https://github.com/mvaligursky/webgpu-webgl-benchmarks)
  hat Three.js den kleinsten Download (166 KB gepackt, PlayCanvas 202 KB, Babylon.js 279 KB) und zeigt mit PlayCanvas am schnellsten ein erstes Bild. PlayCanvas ist bei sehr
  vielen Lichtern schneller. Die braucht die Szene nicht, weil das Licht vorab berechnet ist. Handys wurden dort nicht gemessen. Godot (rund 9 MB), Unity und Unreal scheiden wegen
  Größe, Kosten oder fehlendem Web-Export aus. WebGPU bringt hier nichts: Der neue Renderer von Three.js war im selben Vergleich langsamer als der bewährte.
- **Die Stadt ist erfunden.** Alles Licht steht in einem Lichtbild, das Blender berechnet. Dazu kommen im Browser nasse Straßen mit Spiegelung, Zimmer hinter den
  Fenstern, Gegenverkehr, Passanten, echte Rückspiegel und Laternen, deren Schein durchs Auto wandert.

Geprüft und verworfen: Bestellen per Sprache (am iPhone unzuverlässig, am Android nicht lokal), Abfahrtstafel (die Zeilen mit Ziel und Preis
blieben), Zeitband (daraus wurde „Dort sein um“), Türklingel (daraus wurde der QR-Code, der den Abholort kennt), Bestellung als ausfüllbarer Satz.

**Noch offen, weil nur am Computer ausprobiert:**

- Mit zwei Taxlern testen, die sonst wenig am Handy machen: Kommen sie ohne Hilfe durch die Demo?
- Mit fünf Menschen über 65 testen: Verstehen sie den Unterschied zwischen „Gesendet“ und „Fix“? Was denken sie bei „Licht aus“?
- Das drehbare Auto auf der Startseite auf denselben Handys prüfen: Scrollt die Seite ruckelfrei mit?
- Die 3D-Fahrt auf einem günstigen Android und einem älteren iPhone prüfen: Wie viele Bilder je Sekunde, wird das Handy heiß, hält der Speicher, ist das Läuten zu hören?
- Gelb und das gedämpfte Nachtlicht auf echten Handys prüfen, in der Sonne und im Dunkeln.
- „Frei“ braucht ein frisches Lebenszeichen vom Fahrerhandy. Fehlt es, steht dort „Bitte ruf an“ statt „Frei“.
- Das Licht darf bei Verspätung nicht sinken. Stattdessen steht dort in Worten „3 Minuten später als gedacht“.
- Abfragen der Wartezeit je Gerät begrenzen. Sonst ließe sich ein stehender Fahrer mit vielen Abholorten trotz 5-Minuten-Stufen einkreisen.
- Echte Ortung: Knöpfe erst nach 10 s Stillstand freigeben, nicht an jeder Ampel.
- „Dort sein um“ rechnet ohne Verkehrslage und mit 10 min Reserve. Der Anwalt soll prüfen, dass das nicht als Garantie gelesen wird.

### Was sonst anders ist

1. **Ehrlicher Status:** frei / besetzt, wieder frei ca. 14:50 / Pause / Feierabend. Anrufen oder Vorbestellen geht immer.
2. **Fixpreis vor der Bestellung**, geprüft gegen die Preisregel des Gebiets.
3. **Vorbestellung gleichwertig zur Sofortfahrt** (Flughafen, Arzt, Bahnhof).

### Umfang

| | Version 1 | Später | Bewusst nicht |
|---|---|---|---|
| **Fahrgast** | Status, Abholpunkt (GPS, Pin, Adresse), Ziel, Fixpreis, ETA, Sofort/Vorbestellung, Live-Karte, Anrufen, Storno, Fahrt teilen, Notiz, Zusammenfassung, Deutsch und Englisch | Lieblingsorte, Trinkgeld, Online-Zahlung, Bewertung, SMS, Zwischenstopps | Fahrersuche über Betriebe hinweg, SOS-Leitstelle |
| **Fahrer** | Schicht starten, Statusschalter, lauter Alarm, Annehmen / Ablehnen / „in X min“, Navigation öffnen, Bin da / Fahrgast da / Fertig, Telefonfahrt in Sekunden erfassen, an Kollegen weitergeben, Team auf der Karte, Tagesliste | iPhone-App | Freier Chat am Steuer, Nachfrage-Heatmap, automatische Annahme (Plattformarbeitsgesetz abwarten) |
| **Betrieb** | Registrierung, Tarif, Gebiet, Arbeitszeiten, Logo/Farbe, Impressum, QR-Karte, CSV-Export, Nummer sperren, Fahrer einladen, mehrere Fahrzeuge | Schichtplan | Registrierkasse, Lohn, Krankenkassen-Abrechnung |

### Fahrersuche und Weitergabe im Team

- Eine Sofortbestellung sehen **alle freien Fahrer gleichzeitig**. Wer zuerst annimmt, fährt. Niemand wird automatisch zugeteilt.
- Wer eine Fahrt hat, kann sie einem bestimmten Kollegen oder allen Freien anbieten. **Bis jemand übernimmt, bleibt er verantwortlich.**
- Preis und Fahrgast bleiben gleich. Der Fahrgast sieht den neuen Fahrer samt Kennzeichen.
- Das Team sieht sich gegenseitig auf der Karte, aber nur im Dienst. Bei Feierabend ist niemand sichtbar.

**Wichtig vor dem Pilot:** Das alles gilt für *ein* Unternehmen mit *einer* Konzession. Arbeiten mehrere selbstständige
Taxler mit *eigenen* Konzessionen zusammen, wechselt bei einer Weitergabe womöglich der Vertragspartner des Fahrgasts, und die
Plattform rückt näher an die Vermittlung. Entschieden: Wir beginnen mit dem einfachen Fall, ein Unternehmen mit einer Konzession.
Zusammenschlüsse mit eigenen Konzessionen nehmen wir erst auf, wenn die Behörde geantwortet hat (Phase 6).

### Ablauf einer Fahrt

```
angefragt → angenommen → unterwegs → da → fahrt → fertig
    ├─ gegenvorschlag („in 25 min“) → angenommen
    ├─ abgelehnt / abgelaufen / zurückgezogen
    └─ später: storniert (Fahrgast/Fahrer), nicht_erschienen, abgebrochen
geplant (Vorbestellung oder bestätigter Gegenvorschlag) → unterwegs → …
angenommen / geplant / unterwegs → weitergegeben → angenommen bzw. geplant beim Kollegen
```

- **Knopf: „Zahlungspflichtig bestellen · 18,40 €“.** Ohne eindeutige Beschriftung ist der Fahrgast nicht gebunden. Danach steht dort
  „Bestellung gesendet, wartet auf Bestätigung“, und erst die Annahme schließt den Vertrag. Dieses Modell muss der Anwalt bestätigen.
- Preis, Start, Ziel, Tarifversion und Zeitpunkt werden bei der Bestellung unveränderlich gespeichert, der Fahrgast bekommt eine elektronische Preisbestätigung.
- Ein Gegenvorschlag oder ein neues Ziel ist ein neues Angebot: Preis neu rechnen, der Fahrgast bestätigt noch einmal.
- Ohne Ziel gibt es keinen Fixpreis, dann gilt „nach Taxameter“.
- **Am Steuer wird nicht getippt.** Rollt das Auto, sind Annehmen und Status gesperrt; es gibt Ton und Ansage. Der
  Fahrgast sieht „Fahrer ist gerade unterwegs und antwortet, sobald er geparkt hat“ und kann warten, anrufen oder zurückziehen.
  Steht das Auto, läuft die Anfrage nach 120 s ab; fährt es, nach 5 min.
- Je Fahrer kann nur eine Fahrt aktiv sein. Annahme und Storno laufen als Transaktion, damit nichts doppelt passiert.
- Vergisst der Fahrer „Fertig“, endet die Freigabe der Position von selbst (5 min nach Ankunft am Ziel, dazu eine harte Obergrenze).
- Kommt keine Position mehr: ab 15 s „zuletzt vor …“, ab 60 s graues Auto und Anruf-Knopf.
- Ablehnen braucht einen Grund, weil es eine Beförderungspflicht gibt. Ein Assistenzhund ist nie ein Grund.
- Der Fahrgast erfährt Annahme und Ankunft auf der offenen Seite, auf Wunsch zusätzlich per E-Mail. Ist die Seite zu und keine E-Mail angegeben, ruft der Fahrer an.
- Vorbestellungen brauchen eine Antwortfrist und eine Rückbestätigung. Sie haben Vorrang: jetzt + Anfahrt + Fahrt + Weg zur Vorbestellung + 15 min Puffer muss sich ausgehen, sonst Warnung.

## 3. Technik

| Baustein | Entscheidung |
|---|---|
| Fahrgastseite | React + Vite + TypeScript auf Vercel, `*.<domain>` wie bei Semmelpost. Das HTML wird je Subdomain am Server erzeugt, damit die Telefonnummer immer drinsteht |
| Fahrer und Verwaltung | **Eine feste Adresse** `app.<domain>`, weil Anmeldung, Push und Standortfreigabe je Adresse gelten |
| Fahrer-App | Dieselbe React-App in Capacitor, ein Build für alle Betriebe. Android zuerst, iPhone danach |
| Daten | Firestore (europe-west3) für Betriebe, Tarife, Fahrten |
| Live | Realtime Database (europe-west1) nur für Position, Status und ETA laufender Fahrten |
| Logik | Cloud Functions (europe-west3); der Browser schreibt nie Preis, Status oder Position direkt. Cloud Tasks für Fristen |
| Karte | MapLibre + OpenFreeMap; eigener Österreich-Auszug als Reserve |
| Adresssuche | Eigenes Verzeichnis aus dem Österreichischen Adressregister (CC BY 4.0), läuft am Gerät. Kostet nichts, hat kein Kontingent, und niemand erfährt den Standort. Neue Stände (Stichtag 1.4. und 1.10.) mit `scripts/adressen.mjs` einspielen |
| Route | Geoapify Gratistarif (kommerziell erlaubt, reicht für ca. 187 Bestellungen/Tag über alle Betriebe zusammen) hinter einer Function; später eigener OSRM-Server. Die Demo nutzt den öffentlichen OSRM-Server |
| Navigation | Knopf öffnet Google Maps oder Waze |
| Alarm | Native Push-Nachricht mit eigenem Ton in der Fahrer-App, nach 20 s Wiederholung. Web Push nur als Zusatz, auf iPhones ist es zu unzuverlässig |
| Zahlung | Im Taxi, bar oder Karte. Geld läuft nie über den Betreiber |

### Datenmodell (Kern)

```
Firestore
  subdomains/{slug}                      Reservierung, Weiterleitung alter Adressen
  betriebe/{id}                          Stammdaten, Freischaltung, Mitglieder (inhaber|fahrer)
    tarife/{version}                     unveränderlich, gültig ab, Gebiet, Regeltyp
    fahrten/{id}                         Status, eingefrorener Preis, Schlüssel-Hashes
      ereignisse/{id}                    Protokoll: wer, was, wann
    sperrliste/{hmac}
  betriebSeiten/{id}                     öffentlicher Spiegel mit Allowlist
Realtime Database
  live/{schluessel}                      Status, ETA, Position; Ablaufzeit in der Leseregel
  fahrer/{betrieb}/{fahrer}              Schicht, letzter Punkt; nur Server
```

- **Fahrgast ohne Konto, auch ohne anonymes Firebase-Konto** (Firebase Auth verarbeitet in den USA). Stattdessen drei
  zufällige Schlüssel: *Ansicht* für den Fahrgast, *Aktion* für Storno und Bestätigung, *Teilen* für Angehörige, einzeln widerrufbar.
  Sie stehen im Link hinter `#`, landen also nicht in Server-Protokollen. Nach der Fahrt zeigt der Link nur eine Zusammenfassung ohne Adressen.
- **Der Standort des Fahrers ist geschützt.** Sichtbar wird er erst, wenn der Fahrer zu diesem Fahrgast losfährt. Vorher gibt es
  nur grobe Wartezeiten in 5-Minuten-Stufen, sonst könnte man ihn mit mehreren Testadressen einkreisen. „Wieder frei um“ hängt gar nicht vom Abholort ab. Rund um seine Wohnadresse steht nie ein Punkt auf der Karte.
- **Eine Schnittstelle für Positionen** (`/ortung`) für Browser und Fahrer-App. Punkte außerhalb der Schicht oder nach Fahrtende werden verworfen, es gibt kein Bewegungsarchiv.
- **`fahrerId` und `fahrzeugId` getrennt:** Fahrer wechseln das Auto.
- **Tarif als Regel je Gebiet:** Preisband (Wien ±20 %), Mindestentgelt (Linz, Graz, Innsbruck), frei (OÖ ohne Tarifgebiet).

### Aus anderen Projekten

- **Semmelpost:** Subdomain-Reservierung samt Weiterleitung, Rollen, öffentlicher Spiegel, Schlüssel-Links, Mail-Versand, Drosselung, Emulator-Tests zur Trennung der Betriebe, CSP, CI.
- **Kaydo:** Push-Benachrichtigungen, Löschablauf für Konten, Playwright.
- **Bekannte Fallen, die wir vermeiden:** `geolocation=()` in `vercel.json` sperrt die Ortung; App Check und Kontolöschung von Anfang an; Indexe mit deployen.

### Missbrauch und Ausfall

- Telefonnummer Pflicht, eine offene Anfrage je Nummer, Abholort im Einsatzgebiet, App Check (Functions und Realtime Database), Drosselung, Sperrliste je Betrieb. SMS-Code nur bei Verdacht.
- Neue Betriebe: GISA-Abfrage, Identitätsnachweis, Freischaltung durch den Betreiber.
- Telefonnummer steht fest im HTML und funktioniert auch, wenn Firebase ausfällt. Antwortet niemand: großer Knopf „Jetzt anrufen“.
- Externe Überwachung, ein Schalter „nur Telefon“ für alle Betriebe und eine zweite Person mit Notzugang.
- Tests für Tarife, Fahrtablauf, Zugriffsregeln und Trennung der Betriebe. Bedienung nach WCAG 2.2 AA.

## 4. Phasen

| Phase | Inhalt | Fertig, wenn |
|---|---|---|
| **1 · Klick-Demo** ✅ | Fahrgast- und Fahreransicht unter `/demo`, vier Fahrer, Weitergabe, simulierte Autos auf echter Karte, Fahrtablauf und Tarifrechner mit Tests. Kein Firebase nötig | Man kann sie einem Taxler am Handy zeigen |
| **Entscheidung** | 3–5 Gespräche mit Taxlern, Demo in der Hand (Fragen in [INTERVIEWS.md](INTERVIEWS.md)) | Mindestens drei von fünf nennen konkrete Kunden für ihre QR-Karte. Sonst ändern wir das Konzept |
| **2 · Handytest** | Kleine Android-Test-App: Ortung und Alarm, während Google Maps im Vordergrund läuft | Auf Samsung, Xiaomi und Pixel: ≥ 95 % der Fahrminuten mit Punkt ≤ 15 s alt, ≥ 98 % der Alarme binnen 10 s hörbar |
| **3 · Echter Durchstich** | Firebase, ein fixer Testbetrieb, Sofortfahrt, Gegenvorschlag, Vorbestellung, Telefonfahrt, Live-Karte, Teilen | Komplette Testfahrt zwischen zwei echten Handys |
| **4 · Mandanten** | Registrierung, Subdomain, Tarif, Arbeitszeiten, Freischaltung, Rechtstexte, Löschung, App Check, CSV, QR-Karte | Zweiter Betrieb läuft, Trennungstests grün |
| **5 · Pilot** | Android-App verteilen, ein bis drei Unternehmen in Linz, jedes mit einer gemeinsamen Konzession | Eine ganze Schicht ohne Aussetzer. Vorher muss Abschnitt 5 erledigt sein |
| **6 · Danach** | iPhone-App, Online-Zahlung, SMS, Zusammenschlüsse mit eigenen Konzessionen | nach Pilotdaten |

Fahrer mit iPhone können bis Phase 6 ersatzweise die Gratis-App Traccar Client zur Ortung nutzen.
Die Anfrage an die Behörde (Abschnitt 5, Punkt 1) geht am besten **sofort** hinaus: Schon das öffentliche Anbieten kann als Gewerbeausübung gelten.

## 5. Vor dem ersten echten Fahrgast

1. Schriftliche Auskunft der Gewerbebehörde/WKO: Ist das „Vermittlung“? Reicht das freie Gewerbe? Für später gleich mitfragen: Was gilt, wenn mehrere Taxler mit eigener Konzession Fahrten weitergeben?
2. Nutzungsvertrag, Auftragsverarbeitung, Datenschutzerklärung, Impressum anwaltlich geprüft
3. Steuerberater: Meldepflicht als digitale Plattform (DAC7/DPMG)?
4. Amtlicher Tarif des Pilotgebiets hinterlegt und mit dem Taxler nachgerechnet (für Linz fehlen die aktuellen Mindestentgelte; die Demo rechnet mit den Werten von 2022)
5. Haftung und Versicherung geklärt. Ein privater Betreiber haftet mit seinem Privatvermögen
6. Ortungszustimmung, Löschfristen und eine Datenschutz-Folgenabschätzung
7. Vom Anwalt bestätigt: Vertragsschluss und Knopf, Annahme am Steuer, Ablehnungsgründe und Sperrliste trotz Beförderungspflicht
8. Plattformarbeitsgesetz verfolgt (Entwurf in Begutachtung bis 6.1.2027, betrifft Ortung und automatische Entscheidungen)

## 6. Geld

- **Dauerhaft gratis, Spenden decken Kosten.** Ohne SMS sind das geschätzt rund 40 $/Monat bei 10 Taxlern (davon 20 $ Vercel Pro, weil der
  Gratistarif laut Vercel nur für persönliche oder nicht kommerzielle Nutzung gedacht ist).
- Daraus folgt: **SMS bleiben aus**, Kontingente je Unternehmen, Budgetalarm, und ein Aufnahmestopp, bevor es teuer wird.
- Vom Steuerberater klären lassen, wie Spenden an eine Privatperson behandelt werden.
- **netidee-Förderung** (bis 60.000 €, auch Privatpersonen in Österreich) passt gut, gilt aber nicht rückwirkend. Der Call 2026 lief von März bis Juli, der Termin 2027 ist offen.
- **AGPL:** Kopieren und damit Geld verdienen bleibt erlaubt, geschlossene Weiterentwicklungen nicht. Jede Seite für Fahrgäste und Fahrer verlinkt den Quelltext.
  Bis einschließlich Commit `4ae7af2` stand der Code unter MIT; für diese Stände gilt MIT weiter.
  Ein weiterer Wechsel braucht ab dem ersten fremden Beitrag die Zustimmung aller, die mitgeschrieben haben.
