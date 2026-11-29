# Wetterwarnungen als Web Push – Einrichtung und Freigabe

Der separate Worker unter `cloudflare/push/` nutzt verschlüsselte Web-Push-Nachrichten (VAPID, aes128gcm), D1 für freiwillige Abonnements einen Fünf-Minuten-Cron und Cloudflare Queues für die parallele Verarbeitung aller Abonnements. Er ersetzt nicht den vorhandenen Wetterdaten-Worker.

**Nicht live eingerichtet:** Die Vorlage enthält bewusst keine gültige Datenbank-ID, Domain oder Schlüssel. Niemals private VAPID-Schlüssel oder Cloudflare-API-Tokens in Git einchecken.

## Aktivierung im eigenen Cloudflare-Konto
1. `cd cloudflare/push && npm install`
2. `npx wrangler d1 create wetter-warning-push` und die eigene Datenbank-ID in eine lokale Kopie `wrangler.jsonc` der Vorlage übernehmen. APP_ORIGIN auf den tatsächlichen HTTPS-Origin und APP_URL auf den tatsächlichen App-Pfad setzen. VAPID_SUBJECT enthält die erreichbare Kontaktadresse des Betreibers.
3. `npx wrangler d1 execute wetter-warning-push --remote --file=schema.sql` (neue DB). `npx wrangler queues create wetter-warning-push-jobs` und `npx wrangler queues create wetter-warning-push-dead`. Die Rate-Limit-Namespace-ID muss im eigenen Konto eindeutig sein. Die neue Version benötigt alle drei Bindings. Falls eine DB mit dem älteren Pilot-Schema bereits erstellt wurde, einmalig `ALTER TABLE subscribers ADD COLUMN last_cycle INTEGER NOT NULL DEFAULT 0` und `ALTER TABLE subscribers ADD COLUMN last_test INTEGER NOT NULL DEFAULT 0` ausführen.
4. `npx web-push generate-vapid-keys --json` einmalig lokal ausführen; Schlüssel sicher verwahren. Mit `npx wrangler secret put VAPID_PUBLIC_KEY` und `npx wrangler secret put VAPID_PRIVATE_KEY` hinterlegen. Nicht bei jedem Deployment neu erzeugen.
5. `npx wrangler deploy`. Route `/api/weather-push/*` am App-Origin einrichten oder die tatsächliche Worker-URL (mit abschließendem /api/weather-push/) als Meta-Tag `weather-push-api` in der App konfigurieren. Bei separatem Worker-Origin muss APP_ORIGIN exakt dem App-Origin entsprechen.
6. `GET /api/weather-push/config` muss einen öffentlichen Schlüssel liefern. Erst dann freiwillig mit einem Testgerät registrieren, im Einstellungsmenü „Testmitteilung senden“ drücken, Zustellung auf dem Gerät bestätigen, deaktivieren und erneut registrieren. Der HTTP-Erfolg bestätigt nur Annahme durch den Push-Anbieter, nicht Empfang auf dem Gerät. iOS: installierte Home-Screen-Web-App über HTTPS (iOS 16.4+). Ein Dateivorschau-Browser in SPCK ist kein Nachweis für Web Push.

## Warnpolitik
- Mindestens Level 2, maximal 12 h vor Beginn, keine unbestätigten Modellrisiken.
- Nur frische Warnpakete mit warningPolicyVersion=2. Fehlende Wetterdaten erzeugen keine Entwarnung. Aktuelles DWD RY + HymecNG sowie qualifizierte Radar-Zellen sind separate Eingaben.
- Ein zusammenhängendes Ereignis je Ort und Warnart wird nicht bei jedem Cron erneut gemeldet. Verschärfungen werden erneut zugestellt. Netzwerk-/Providerfehler können eine erneute Zustellung verursachen; der Service Worker fasst Meldungen unter einem Notification-Tag zusammen.
- Bis zu 20 deutsche Warnorte pro Registrierung, auf das 0,02-Grad-Modellraster gerundet; kein dauerhaftes GPS-Tracking. Für neue Standorte muss die App geöffnet werden. Bei Abmeldung werden Abonnement und Warnorte serverseitig gelöscht; bei fehlgeschlagener Abmeldung erfolgt ein neuer Versuch beim Öffnen.
- Das erste Abonnement darf vorhandene warnwürdige Ereignisse melden. Es gibt keine künstlichen produktiven Wetterereignisse.

## Release-Gates
- GitHub CI: Warn-Importer, Push-Tests, Wrangler Dry Run, statische Tests und Browser-Regressionen grün.
- Cloudflare-Worker aktiv; erfolgreiche Registrierung, verschlüsselter echter Push am Zielgerät, deaktivieren/Opt-out und abgelaufenes Abonnement praktisch testen.
- Die Warteschlange erfasst alle Abonnements pro Cron in Seiten à 400, arbeitet je fünf Abonnements pro Auftrag ab und skaliert parallel. Je Durchlauf und Abonnement wird ein erfolgreicher Versandstatus gespeichert. Alte Aufträge (ab zehn Minuten) werden nicht mehr verarbeitet; ein aktueller Durchlauf übernimmt. Wiederholungen, zeitweise Fehler, unzustellbare Abonnements und parallele Verarbeitung werden berücksichtigt. Die Rate-Limit-Bindung begrenzt Registrierungsanfragen näherungsweise pro Cloudflare-Standort; zusätzliche öffentliche Missbrauchsabwehr, Monitoring der Dead-Letter-Queue, Kosten-/Lasttests auf dem tatsächlichen Tarif und vollständige Datenschutzinformation sind vor kommerziellem Betrieb erforderlich. Die Warteschlange benötigt einen passenden Cloudflare-Tarif; fünf Minuten sind der Planungsrhythmus, keine Zustellgarantie.
- Eigene Warnungen sind keine amtlichen Warnungen; keine Zustellgarantie.
