# Wetterwarnungen als Web Push – Einrichtung und Freigabe

Der separate Worker unter `cloudflare/push/` nutzt verschlüsselte Web-Push-Nachrichten (VAPID, aes128gcm), D1 für freiwillige Abonnements, einen Fünf-Minuten-Cron und Cloudflare Queues für die parallele Verarbeitung aller Abonnements. Er ersetzt nicht den vorhandenen Wetterdaten-Worker.

**Nicht live eingerichtet:** Die Vorlage enthält bewusst keine gültige Datenbank-ID, Domain oder Schlüssel. Niemals private VAPID-Schlüssel oder Cloudflare-API-Tokens in Git einchecken.

## Einzelnes iPhone: eigener, standardmäßig inaktiver Testdienst

**`wetter-warning-preview` ist die ausgelieferte App, kein isolierter Test.**
Den alten manuellen Deployment-Workflow nicht für einen Testversand
verwenden. Vor einer echten Geräteprüfung sind das konkrete iPhone und das
Testfenster ausdrücklich zu bestätigen sowie der vorhandene Tarif, die
verbleibenden D1-/Queue-/Worker-Kontingente und die Berechtigungen zu prüfen.
Bis dahin nur lokale Prüfungen ohne Zugriff auf Push-Anbieter.

Die Vorlage `wrangler.iphone-qa.example.jsonc` zielt auf
`wetter-warning-qa-iphone.<subdomain>.workers.dev`, nicht auf die
ausgelieferte App. Keine Custom-Domain und keine Route der App verwenden.
Sie hat weder einen Zeitplan noch einen Queue-Consumer; automatischer
Versand ist standardmäßig deaktiviert. Ohne eine maximal 24 Stunden
gültige Ablaufzeit, Gerätecode-Hash, separate Datenbankmarkierung
und passende URL antwortet sie geschlossen.

### Bereitstellen erst nach Freigabe und Tarifprüfung

1. Einen frischen Commit mit den beabsichtigten App-Assets auschecken.
   `node scripts/prepare-iphone-qa-assets.mjs /tmp/wetternah-iphone-qa-www`
   erzeugt eine getrennte, klar markierte Kopie in einem noch nicht
   vorhandenen Verzeichnis. Sie enthält eine gleichursprüngliche Push-API,
   eine Geräteaktivierungsseite und einen eindeutig benannten Home-Screen-
   Eintrag. Keine Staging-Assets in das reale App-Bundle kopieren.
2. Der Betreiber legt eine **neue, leere D1** namens
   `wetter-warning-qa-iphone-db` und eine **neue Queue**
   `wetter-warning-qa-iphone-jobs` an. Die D1-Kennung und die Namen
   im Dashboard gegen den realen Worker abgleichen; sie dürfen nicht
   übereinstimmen. Auf ausschließlich der neuen D1 erst `schema.sql`,
   dann `schema.iphone-qa.sql` anwenden. Kein Schema der realen Abos ändern.
   Eine neue Rate-Limit-Namespace-ID und ein eigenes VAPID-Schlüsselpaar
   verwenden. Den Gerätecode lokal aus 32 kryptographisch zufälligen Bytes
   als Base64url erzeugen und nur den SHA-256-Hash des 43-Zeichen-Codes als
   Worker-Secret `QA_DEVICE_TOKEN_SHA256` hinterlegen. Keine Codes,
   Endpunkte oder privaten Schlüssel in Logs, URL-Parametern oder Git.
3. Eine lokale Kopie der Vorlage mit QA-Assets-Ordner, separater D1-ID,
   neuer Namespace-ID, vollständigem QA-HTTPS-Origin, Kontaktadresse
   und dem Ende des bestätigten Testfensters (ISO 8601, UTC)
   vervollständigen. Prüfen, dass weder die ID noch die URL, Queue, Route,
   Namespace-ID oder VAPID-Schlüssel des realen Workers verwendet werden.
   Diese Einstellungen vor dem ersten Deployment durch Dry Run prüfen.
   Keine bestehenden Cloudflare-Ressourcen umwidmen. Vor einem Update
   einer vorhandenen QA-Version deren Bereitstellungs-ID festhalten.
4. Die QA-URL in Safari öffnen, zum Home-Bildschirm hinzufügen und
   ausschließlich den Eintrag **WetterNah TEST** starten. Darin „Testgerät
   vorbereiten“ öffnen, den Code auf dem genehmigten iPhone eingeben,
   zur App zurückkehren, einen Testort und einen Favoriten auswählen
   und Push ausdrücklich aktivieren. Der Code bleibt im lokalen Speicher
   dieses Ursprungs. Er ersetzt keine Gerätefreigabe. Mit einem zweiten
   Browser ohne Code muss die Registrierung abgelehnt werden.
5. „Testmitteilung senden“ auf dem Testgerät auslösen und die sichtbare
   Meldung **TEST · …** auf genau diesem Gerät prüfen. Getrennt erfassen:
   registriert, vom Anbieter angenommen, auf dem Gerät sichtbar. Uhrzeit,
   iOS-Version, PWA-Modus, Netz und Vorder-/Hintergrund notieren. Keine
   Abonnementdaten in Screenshots oder den Bericht übernehmen.

### Automatische Zustellung separat abnehmen

Aktivierung nur innerhalb des bestätigten Fensters und nach positiver
manueller Prüfung: **nur** in der QA-Konfiguration die ausschließlich
eigene Queue auch als Consumer hinzufügen (maximal ein Auftrag pro Batch,
maximal drei Wiederholungen) und den Cron `*/5 * * * *` setzen.
`QA_AUTOMATIC_ENABLED` explizit auf `true` setzen. Der QA-Worker fragt
dieselben echten Warnquellen wie die App ab, scannt jedoch nie seine
Datenbank nach Empfängern und fügt pro Zyklus ausschließlich die
vorab freigegebene Geräte-ID ein. Der Consumer akzeptiert nur diese
eine ID und die benannte QA-Queue. Keine Testwarnungen in echte
Wetterdaten einspeisen. Nur bei tatsächlich passender Warnung den
automatischen Empfang abnehmen; wenn keine beobachtet wird,
bleibt dieser Test offen. Wiederholungen, Stufenerhöhungen und
Daten- oder Providerfehler lassen sich zusätzlich lokal testen;
sie gelten nicht als auf dem Gerät nachgewiesen.

Nach dem Versuch auf dem Gerät abmelden und verifizieren, dass
die QA-D1 leer ist. Cron und Consumer abschalten, Gerätecode-Hash
widerrufen und ausschließlich die eigenen QA-Ressourcen nach
Bedarf löschen. Die kurze Laufzeitgrenze sperrt Versand und
Registrierung auch dann, wenn ein Rückbau versehentlich verspätet
ausgeführt wird. Zur Rückkehr aus einem Fehlversuch keine zuletzt
verwendeten Live-Versionen oder Abonnements ändern.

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

### Geführte Meldungsfolge, nur für das freigegebene iPhone

Die separate HTTPS-WetterNah-PWA und normale Warnkarte zeigen ausschließlich die regulären Daten. Die Seite `/testgeraet.html` bietet nach Eingabe des privaten 43-Zeichen-Gerätecodes und persönlicher Push-Freigabe in der installierten PWA einen einmaligen Test. Den Code nie in einen URL-Parameter schreiben. Die Simulation startet erst mit „TEST-Ablauf starten“ bei Mindestwarnstufe 2. Die Queue führt automatische Schritte ungefähr alle 25 Sekunden aus: Stufe 2, 3, 4, 5 und unveränderte Stufe 5. Erwartet sind vier deutlich als TEST markierte Sperrbildschirm-Meldungen und keine fünfte. Die Berechnung verwendet die reguläre Auswahl, Eskalations-/Deduplizierungslogik, Verschlüsselung und Apple-Web-Push-Zustellung, mit isolierten Daten und künstlichen logisch fortgeschrittenen Test-Zyklen. Keine dieser TEST-Warnungen erscheint auf der regulären Karte. Teststatus steht nach Rückkehr auf derselben Seite. Die Annahme durch den Push-Anbieter ist kein Beweis der Anzeige am Gerät.

Der sichere Default bleibt `QA_GUIDED_ENABLED=false`, `QA_AUTOMATIC_ENABLED=false`, ohne Cron und Queue-Consumer. Beim kontrollierten iPhone-Rollout darf nur der geführte Ablauf aktiviert werden: `QA_GUIDED_ENABLED=true` und in der expliziten Deploy-Konfiguration unter `queues.consumers`:
```json
[{"queue":"wetter-warning-qa-iphone-jobs","max_batch_size":1,"max_batch_timeout":1,"max_retries":2,"max_concurrency":1}]
```
Die neue QA-Datenbank mit dem regulären Basisschema und dem separaten QA-Schema anlegen. Den Ablauf, wenn er begonnen hat, nicht durch Abmelden/Neuanmelden „zurücksetzen“. Er bleibt ein einmaliger Test innerhalb des angegebenen Fensters, unabhängig von Folgeregistrierungen. Testressourcen nach Abnahme oder Ablauf prüfen, die Queue deaktivieren und den Zugangscode nicht erneut verwenden. Keine Planänderung durchführen.
