# Warteliste einrichten

Auf der Landingpage kann man sich mit E-Mail-Adresse eintragen. Die Adresse geht an `api/warteliste.ts` (Vercel, Region Frankfurt) und von dort an Brevo. Brevo schickt eine E-Mail mit einem
Link zum Bestätigen. Erst nach dem Klick steht die Adresse auf der Liste. Wir speichern selbst nichts.

Solange die Angaben unter Punkt 1 fehlen, zeigt die echte Website keine Warteliste. In den Vorschauen von Vercel sieht man sie schon, dort meldet sie ohne Schlüssel „Die Warteliste ist noch nicht offen“.

1. **Angaben eintragen:** `verantwortlich` in `src/config/betreiber.ts` mit Name, Postanschrift und E-Mail-Adresse. Sie stehen dann öffentlich unter `/datenschutz`.
2. **Konto bei Brevo** anlegen, eine Absenderadresse hinzufügen und bestätigen. Mit eigener Domain und deren Bestätigung landen weniger E-Mails im Spam.
3. **Liste anlegen** (Kontakte, Listen), zum Beispiel „Warteliste“. Die Nummer der Liste notieren.
4. **Vorlage anlegen** (E-Mail-Vorlagen). Sie braucht das Tag `optin` und einen Knopf mit dem Link `{{ params.DOIurl }}`. Danach aktivieren und ihre Nummer notieren. Textvorschlag unten.
5. **Messung anonymisieren:** Settings, Automations, Transactional emails, Tracking, dort „anonymous email tracking“ auf Yes. Dasselbe für Kampagnen unter Settings, Default settings, Tracking. Ganz abschalten
   kann man die Messung nur mit einem Enterprise-Vertrag. So steht es auch unter `/datenschutz`.
6. **Schlüssel erstellen** und unter Settings, Security, Authorized IPs das Sperren unbekannter IP-Adressen für die API ausschalten. Vercel hat keine feste IP-Adresse, sonst lehnt Brevo die Aufrufe mit 401 ab.
   Wer den Schlüssel kennt, kann ihn dann von überall verwenden. Ist er irgendwo sichtbar geworden, sofort löschen und einen neuen erstellen.
7. **Schlüssel bei Vercel eintragen** (Settings, Environment Variables): `BREVO_API_KEY`, `BREVO_LISTE` und `BREVO_VORLAGE`. Danach neu deployen. Der Schlüssel kommt nie ins Repository.
8. **Bremse einschalten:** In der Firewall von Vercel eine Regel für `/api/warteliste` anlegen, zum Beispiel höchstens 10 Aufrufe in 10 Minuten je IP-Adresse. Der Code bremst auch selbst, aber nur je laufender Instanz.
9. **Ausprobieren:** mit eigener Adresse eintragen, bestätigen und in Brevo nachsehen, ob sie auf der Liste steht. Dann abmelden.

Den Text unter `/datenschutz` soll vor dem Start jemand prüfen, der sich damit auskennt. Mit Brevo und Vercel braucht es einen Vertrag zur Auftragsverarbeitung.

## Text für die Bestätigung

Betreff: Bestätige deinen Platz auf der Warteliste

> Servus!
>
> Jemand hat diese E-Mail-Adresse auf die Warteliste von Creators gesetzt. Warst du das, dann klick auf den Knopf.
>
> **Ja, ich will auf die Warteliste** → `{{ params.DOIurl }}`
>
> Warst du es nicht, musst du nichts tun. Ohne Klick kommt deine Adresse nicht auf die Liste.
