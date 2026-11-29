# Wetterwarnungen als Web Push – Einrichtung und Freigabe

Der separate Worker unter `cloudflare/push/` nutzt verschlüsselte Web-Push-Nachrichten (VAPID, aes128gcm), D1 für freiwillige Abonnements und einen Fünf-Minuten-Cron. Er ersetzt nicht den vorhandenen Wetterdaten-Worker.

**Nicht live eingerichtet:** Die Vorlage enthält bewusst keine gültige Datenbank-ID, Domain oder Schlüssel. Niemals private VAPID-Schlüssel oder Cloudflare-API-Tokens in Git einchecken.

## Aktivierung im eigenen Cloudflare-Konto
1. `cd cloudflare/push && npm install`
2. `npx wrangler d1 create wetter-warning-push` und die eigene Datenbank-ID in eine lokale Kopie `wrangler.jsonc` der Vorlage übernehmen. APP_ORIGIN auf den tatsächlichen HTTPS-Origin und APP_URL auf den tatsächlichen App-Pfad setzen. VAPID_SUBJECT enthält die erreichbare Kontaktadresse des Betreibers.
3. `npx wrangler d1 execute wetter-warning-push --remote --file=schema.sql`
4. `npx web-push generate-vapid-keys --json` einmalig lokal ausführen; Schlüssel sicher verwahren. Mit `npx wrangler secret put VAPID_PUBLIC_KEY` und `npx wrangler secret put VAPID_PRIVATE_KEY` hinterlegen. Nicht bei jedem Deployment neu erzeugen.
5. `npx wrangler deploy`. Route `/api/weather-push/*` am App-Origin einrichten oder die tatsächliche Worker-URL (mit abschließendem /api/weather-push/) als Meta-Tag `weather-push-api` in der App konfigurieren. Bei separatem Worker-Origin muss APP_ORIGIN exakt dem App-Origin entsprechen.
6. `GET /api/weather-push/config` muss einen öffentlichen Schlüssel liefern. Erst dann freiwillig mit einem Testgerät registrieren, deaktivieren und erneut registrieren. iOS: installierte Home-Screen-Web-App über HTTPS (iOS 16.4+). Ein Dateivorschau-Browser in SPCK ist kein Nachweis für Web Push.

## Warnpolitik
- Mindestens Level 2, maximal 12 h vor Beginn, keine unbestätigten Modellrisiken.
- Nur frische Warnpakete mit warningPolicyVersion=2. Fehlende Wetterdaten erzeugen keine Entwarnung. Aktuelles DWD RY + HymecNG sowie qualifizierte Radar-Zellen sind separate Eingaben.
- Ein zusammenhängendes Ereignis je Ort und Warnart wird nicht bei jedem Cron erneut gemeldet. Verschärfungen werden erneut zugestellt. Netzwerk-/Providerfehler können eine erneute Zustellung verursachen; der Service Worker fasst Meldungen unter einem Notification-Tag zusammen.
- Bis zu 20 deutsche Warnorte pro Registrierung, auf das 0,02-Grad-Modellraster gerundet; kein dauerhaftes GPS-Tracking. Für neue Standorte muss die App geöffnet werden. Bei Abmeldung werden Abonnement und Warnorte serverseitig gelöscht; bei fehlgeschlagener Abmeldung erfolgt ein neuer Versuch beim Öffnen.
- Das erste Abonnement darf vorhandene warnwürdige Ereignisse melden. Es gibt keine künstlichen produktiven Wetterereignisse.

## Release-Gates
- GitHub CI: Warn-Importer, Push-Tests, Wrangler Dry Run, statische Tests und Browser-Regressionen grün.
- Cloudflare-Worker aktiv; erfolgreiche Registrierung, verschlüsselter echter Push am Zielgerät, deaktivieren/Opt-out und abgelaufenes Abonnement praktisch testen.
- Lasttest, Missbrauchsschutz/Rate Limits und Datenschutzinformation vor öffentlicher Freigabe. Der aktuelle Worker ist für einen begrenzten Pilotbetrieb ausgelegt: 10 Abonnements pro Cron im Round-Robin-Verfahren. Bei mehr als 10 Registrierungen ist ein Fünf-Minuten-Durchlauf pro Abonnement nicht garantiert. Vor kommerziellem Betrieb auf eine skalierbare Queue/Fan-out-Architektur umstellen.
- Eigene Warnungen sind keine amtlichen Warnungen; keine Zustellgarantie.
