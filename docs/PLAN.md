# Creators: Plan

Jede Phase bekommt einen eigenen Pull Request. Fragen und Begründungen stehen im [Konzept](KONZEPT.md).

## Phase 0: Plan

- [x] Vorlagen gelesen (Semmelpost, FlexPoll)
- [x] Konzept mit Einwänden und offenen Fragen
- [x] Drei Plakatentwürfe zum Ausprobieren
- [x] Antworten auf F1 bis F4
- [ ] Antworten auf F5 bis F8 (für die echte Version)

## Phase S: Showcase

Klickbar im Browser, mit erfundenen Artists und Mitgliedern, ohne Konto und ohne Server. Er soll in drei Minuten zeigen, wie sich die Idee anfühlt.

- [x] Recherche zu aktuellen Festivals
- [x] Gerüst: React, Vite, TypeScript, Schriften, Texte in `src/locales/de`, CI, `AGENTS.md`
- [x] Plakat als eine Funktion, mindestens fünf Stile
- [x] Startseite und Plakatwand
- [x] Editor: Name tippen, Enter, Artist steht auf dem Plakat; umsortieren mit Finger und Tastatur; Entwurf bleibt gespeichert
- [x] Plakat als Bild zum Teilen, Hoch- und Querformat mit QR-Code
- [x] Abstimmen: Festivalband umlegen, Vorspulen lässt andere abstimmen, Sticker beim Ziel
- [x] Seite der Nacht mit Timetable, Anmeldung mit +1, Ticket mit Abriss
- [x] Einlass: Ticket prüfen, „Creator des Abends“, „Schon drin“, Zähler
- [x] Rolle wechseln: Creator, Gast, Einlass, Betreiber
- [x] Regeln in `src/shared/` mit Tests: eine Stimme pro Person, Ziel löst einmal aus, Anmeldeschluss samt Zeitumstellung, letzter Platz mit +1, 4 bis 8 Artists, Pflichthinweis auf jedem Plakat
- [x] Landingpage auf `/`, Demo unter `/demo`, Seite für Investoren unter `/investoren`
- [x] Warteliste mit Bestätigung per E-Mail
- [ ] Warteliste einschalten: Angaben, Brevo und Schlüssel, siehe [Anleitung](WARTELISTE.md)
- [ ] Impressum, Kontakt und Team, bevor die Seiten verschickt werden (Angaben von Johannes)

**Danach entscheiden wir gemeinsam**, ob und wie es mit echten Konten weitergeht.

## Echte Version

- [ ] **1 Gerüst:** Firebase-Emulatoren (`demo-creators`), Seed, Englisch, vorgerenderte Startseite, PWA
- [ ] **2 Konto und Pass:** registrieren, E-Mail bestätigen, Pass, Konto löschen
- [ ] **3 Line-ups und Abstimmung:** Freigabe, Stimmen über Functions, Ablauf, E-Mails an den Creator
- [ ] **4 Partys und Anmeldung:** Planung, Tickets mit QR-Code, +1, Warteliste, E-Mails
- [ ] **5 Einlass und Verwaltung:** Scanner, Gästeliste, Abend abschließen, Moderation, Einstellungen
- [ ] **6 Feinschliff:** Rechtstexte-Gerüst, Barrierefreiheit, Ladezeit, Anleitung für Firebase, Brevo und Vercel
- [ ] **7 Handyfreie Nächte:** Wahl beim Line-up, sichtbar beim Plakat und am Ticket. Erst nach den ersten echten Abenden

Die zwölf Pflichttests aus dem Auftrag gehören zu den Phasen 3 bis 5. Was davon reine Regel ist, prüft schon der Showcase.
