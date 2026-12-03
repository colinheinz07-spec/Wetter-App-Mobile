# Wetterwarnungen als Web Push – Einrichtung und Freigabe

Der separate Worker unter `cloudflare/push/` nutzt verschlüsselte Web-Push-Nachrichten (VAPID, aes128gcm), D1 für freiwillige Abonnements, einen Fünf-Minuten-Cron und Cloudflare Queues für die parallele Verarbeitung aller Abonnements. Er ersetzt nicht den vorhandenen Wetterdaten-Worker.

**Nicht live eingerichtet:** Die Vorlage enthält bewusst keine gültige Datenbank-ID, Domain oder Schlüssel. Niemals private VAPID-Schlüssel oder Cloudflare-API-Tokens in Git einchecken.

## Einfacher Weg: separate HTTPS-Testversion über GitHub Actions

Für den iPhone-Test muss die App nicht zuerst auf main veröffentlicht oder eine eigene Domain gekauft werden. Der manuelle Workflow `Mobile weather app quality checks` kann aus dem Entwicklungszweig eine eigenständige Testversion auf workers.dev bereitstellen. Der vorhandene Wetterdaten-Worker wird nicht verändert. Die Testversion ist über ihre HTTPS-URL grundsätzlich öffentlich erreichbar (noindex, kein Zugriffsschutz). Vor Aktivierung Tarif und mögliche Kosten prüfen; keine öffentliche Bewerbung vor vollständiger Freigabe.

1. Im eigenen Cloudflare-Konto unter API Tokens einen zeitlich befristeten, auf das eigene Konto beschränkten Token erstellen. Er benötigt Account Settings Read sowie die Berechtigungen für das Anlegen und Ändern von Workers Scripts, D1-Datenbanken und Queues. Keine Global API Key, DNS- oder sonstigen unnötigen Berechtigungen vergeben. Ein workers.dev-Subdomain muss vorhanden sein.
2. In GitHub unter Settings → Secrets and variables → Actions → New repository secret drei Secrets speichern: `CLOUDFLARE_API_TOKEN` (Token), `CLOUDFLARE_ACCOUNT_ID` (Cloudflare Account ID), `PUSH_CONTACT_EMAIL` (erreichbare Betreiberadresse). Schlüssel nicht in den Chat, Issues, Dateien oder Logs kopieren.
3. Unter Actions → Mobile weather app quality checks → Run workflow den Zweig `fix/dynamic-warning-lifecycle-20261129` wählen und `deploy_push_preview` aktivieren. Der Deployment-Job startet ausschließlich bei manueller Auslösung auf diesem Zweig nach erfolgreichen Tests. Falls die GitHub-Oberfläche die verzweigungsspezifische Option nicht anbietet, kann derselbe Workflow über die GitHub CLI mit `gh workflow run mobile-ui.yml --ref fix/dynamic-warning-lifecycle-20261129 -f deploy_push_preview=true` ausgelöst werden.
4. Der Job richtet getrennte Ressourcen namens `wetter-warning-preview` ein. Die VAPID-Schlüssel werden bei erstmaliger Einrichtung erzeugt und als Worker-Secrets gespeichert; bei Updates werden vorhandene Schlüssel nicht absichtlich rotiert. Bei Teilkonfiguration wird abgebrochen. Die HTTPS-Adresse steht nach erfolgreichem Konfigurationsabruf im Job-Summary. Kein realer Deployment-Test ohne Konto-Zugang möglich.
5. Auf dem iPhone in Safari öffnen, über Teilen zum Home-Bildschirm hinzufügen, als Web-App starten, Push aktivieren und Testmitteilung senden. Nur der sichtbare Empfang auf dem Gerät bestätigt die Zustellung. Danach auch Abmeldung testen. Die Testumgebung ist keine kommerzielle Freigabe.
6. Nach erfolgreichem Test den Bereitstellungstoken widerrufen oder bei Bedarf für spätere kontrollierte Deployments aufbewahren. Der Worker benötigt diesen Token nicht für den laufenden Push-Versand. Ein separates Produktionsdeployment muss danach ausdrücklich festgelegt werden.

## Alternative: manuelle Aktivierung im eigenen Cloudflare-Konto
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

## Isolierte QA ohne Cloudflare-Ressourcenbindung oder Zustellung

`wrangler.qa-readonly.jsonc` zielt nur auf den getrennten Worker
`wetter-warning-qa-readonly`. Er enthält keine D1, Queue, VAPID-Schlüssel,
Produktions-Route oder Cron-Trigger. `GET /api/weather-push/config` meldet
`{"enabled":false,"mode":"isolated-read-only"}`; Registrierung und Test-Push
sind gesperrt. Der bestehende Worker `wetter-warning-preview` und sein
GitHub-Workflow sind **kein** isolierter Test: Sie verwenden den vorhandenen
Abobestand; ältere Ausführungen der HTTPS-Prüfung kontaktierten zudem Apple. Der
separate Bereitstellungs-Workflow aus dem Entwicklungspfad ist keine
QA-Prüfung.

Lokale Prüfung ohne Bereitstellung im Repository-Stamm (Wrangler aus
`cloudflare/push/node_modules/.bin`):

```sh
(cd cloudflare/push && npx wrangler deploy --dry-run --config wrangler.qa-readonly.jsonc --outdir /tmp/wetter-push-qa-build)
node scripts/test-warning-push-isolated-runtime.mjs /tmp/wetter-push-qa-build/worker.js
(cd cloudflare/push && npx wrangler deploy --dry-run --config wrangler.example.jsonc --outdir /tmp/wetter-push-build)
node scripts/test-warning-push-runtime.mjs /tmp/wetter-push-build/worker.js
```

Für den reproduzierbaren Beobachtungs-Replay die drei in
`scripts/fixtures/push-real-replay-20261202.json` gepinnten Wetterpakete
jeweils von `https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/{commit}/{dateiname}`
in einen lokalen Ordner laden und diesen als zweites Argument an
`test-warning-push-runtime.mjs` übergeben. Der Test prüft SHA-256 und die
originalen Radarwerte, stellt ausschließlich im lokalen Testprozess die
Uhr auf den Beobachtungszeitraum und fängt jeden Anbieteraufruf ab. Er belegt
das Warnsignal und die lokale Übergabe, keine gemessene Eisdecke und keine
Ankunft auf einem Gerät.

Vor einem Einsatz in Cloudflare separat Tarif/Kontingent und Zielkonto
prüfen. Für minimale Rechte legt der Kontoinhaber nur den QA-Worker an;
anschließend genügt zum Aktualisieren des bereits bestehenden Workers
ein konto-eigenes Token mit Editor-Rechten für **diesen** Worker.
Kein DNS-, Routen-, D1- oder Queue-Schreibrecht. An der bestehenden
Vorschau weder Abos noch VAPID-Schlüssel für einen Versuch ändern.

## GitHub-Workflow für Zustelltests nicht verwenden

Der Workflow **WetterNah - Push-Prüfung ohne Zustellung**
(`.github/workflows/wetternah-preview.yml`) läuft nur nach manuellem Start.
Ohne gesetzte Option baut und prüft er ausschließlich lokal auf dem
GitHub-Runner: keine Secrets, kein Cloudflare-Deployment und kein
Push-Anbieter. Mit `check_existing_https` prüft er die vorhandene
öffentliche Vorschau zusätzlich per GET und OPTIONS. Diese Option
registriert keine Geräte, greift nicht auf den Abobestand zu, folgt
keinen Weiterleitungen und sendet weder Test- noch echte Warnungen.

Zur tatsächlichen Bereitstellung oder zum Versand auf ein konkretes Gerät
ist ein getrennt freigegebener Vorgang nötig. Eine grüne HTTPS-Prüfung
belegt keine Zustellung auf einem Gerät.
