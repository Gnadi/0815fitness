<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo/creators-weiss.svg">
  <img src="docs/logo/creators.svg" alt="Creators" width="220">
</picture>

# Creators

Webseite für Partys in Linz, deren Musik das Publikum bestimmt. Du stellst ein Line-up aus 4 bis 8 Artists zusammen und bekommst dafür ein Plakat. Bekommt es genug
Stimmen, findet die Nacht wirklich statt, einen Abend lang mit der Musik genau dieser Artists. „Creators“ ist der Arbeitstitel.

**Stand: Website und Demo.** Die Startseite erklärt die Idee. Unter `/demo` lässt sie sich im Browser durchspielen, mit Beispieldaten und ohne Konto. Unten läuft eine graue Leiste mit, die immer den nächsten Schritt sagt. Dort lässt sich
auch die Zeit vorspulen und zwischen Gast, Einlass und Club wechseln. Alles bleibt im eigenen Browser gespeichert.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
npm run preview  # wie online, mit denselben Headern
```

- [Konzept](docs/KONZEPT.md): Idee, Einwände, Entscheidungen, Statuswechsel, Datenmodell, Rechte, Seiten
- [Plan](docs/PLAN.md): Phasen als Checkliste
- [Warteliste](docs/WARTELISTE.md): Brevo und Vercel einrichten
- [Recherche](docs/RECHERCHE.md): Plakate aktueller Festivals und was wir daraus machen
- [Quellen](docs/QUELLEN.md): Schriften und Bilder

Artists, Line-ups, Mitglieder und Abende sind erfunden. Die ganze Website steht auf `noindex`, solange es keinen echten Abend gibt.

## Lizenz

[GNU Affero General Public License](LICENSE), Version 3 oder jede spätere. Schriften: siehe [Quellen](docs/QUELLEN.md).
