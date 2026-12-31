# Creators: Plan

Jede Phase bekommt einen eigenen Pull Request. Fragen und Begründungen stehen im [Konzept](KONZEPT.md).

## Phase 0: Plan

- [x] Vorlagen gelesen (Semmelpost, FlexPoll)
- [x] Konzept mit Einwänden und offenen Fragen
- [x] Drei Plakatentwürfe zum Ausprobieren
- [ ] Antworten auf F1 bis F4 (für den Showcase), F5 bis F8 (für die echte Version)

## Phase S: Showcase

Klickbar im Browser, mit erfundenen Artists und Mitgliedern, ohne Konto und ohne Server. Er soll in drei Minuten zeigen, wie sich die Idee anfühlt.

- [ ] Gerüst: React, Vite, TypeScript, Schriften, Texte in `src/locales/de`, CI, `AGENTS.md`
- [ ] Plakat als eine Funktion, mindestens fünf Stile
- [ ] Startseite und Plakatwand
- [ ] Editor: Name tippen, Enter, Artist steht auf dem Plakat; umsortieren mit Finger und Tastatur; Entwurf bleibt gespeichert
- [ ] Plakat als Bild zum Teilen, Hoch- und Querformat mit QR-Code
- [ ] Abstimmen: Zettel abreißen, „Zeit vorspulen“ lässt andere abstimmen, Stempel beim Ziel
- [ ] Seite der Nacht mit Timetable, Anmeldung mit +1, Ticket zum Abreißen
- [ ] Einlass: Ticket prüfen, „Creator des Abends“, „Schon drin“, Zähler
- [ ] Rolle wechseln: Creator, Gast, Einlass, Betreiber
- [ ] Regeln in `src/shared/` mit Tests: eine Stimme pro Person, Ziel löst einmal aus, Anmeldeschluss samt Zeitumstellung, letzter Platz mit +1, 4 bis 8 Artists, Pflichthinweis auf jedem Plakat

**Danach entscheiden wir gemeinsam**, ob und wie es mit echten Konten weitergeht.

## Echte Version

- [ ] **1 Gerüst:** Firebase-Emulatoren (`demo-creators`), Seed, Englisch, vorgerenderte Startseite, PWA
- [ ] **2 Konto und Pass:** registrieren, E-Mail bestätigen, Pass, Konto löschen
- [ ] **3 Line-ups und Abstimmung:** Freigabe, Stimmen über Functions, Ablauf, E-Mails an den Creator
- [ ] **4 Partys und Anmeldung:** Planung, Tickets mit QR-Code, +1, Warteliste, E-Mails
- [ ] **5 Einlass und Verwaltung:** Scanner, Gästeliste, Abend abschließen, Moderation, Einstellungen
- [ ] **6 Feinschliff:** Rechtstexte-Gerüst, Barrierefreiheit, Ladezeit, Anleitung für Firebase, Brevo und Vercel

Die zwölf Pflichttests aus dem Auftrag gehören zu den Phasen 3 bis 5. Was davon reine Regel ist, prüft schon der Showcase.
