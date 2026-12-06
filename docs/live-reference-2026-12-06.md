# WetterNah: Referenz der bestehenden Live-App

Öffentlich geprüft am 6. Dezember 2026, rund 21:27 MEZ.
- App: https://wetter-warning-preview.colinheinz07-f9f.workers.dev/
- Ausgelieferter UI-Quellstand: `677135dff65b1ce0d865ae9362ddb2c64b50fdfb`.
- Cloudflare-Revision laut vorangegangenem Rollout: `070f1cf4-b668-42ec-b877-77c1af3379a0`; dokumentierter Rückfallstand `28822ed4-a153-42cd-8f6b-9b3c6a941339`. Der aktuelle öffentliche Abgleich prüft die statischen Dateien, nicht die Cloudflare-Konto-Konfiguration.
- Vorheriger Rollout: https://github.com/colinheinz07-spec/Wetter-App-Mobile/actions/runs/47696006183
- Reproduktion: `python3 scripts/verify-live-reference.py`. Dieses Skript vergleicht den hier dokumentierten historischen Stand, nicht automatisch den aktuellen Sollstand eines späteren Deployments.
- 20 von 20 HTML-, Manifest-, Service-Worker- und Assets-Dateien stimmten bytegenau überein. Das beweist weder korrekte Messdaten noch aktive Hintergrundjobs.
- 27 statische Prüfprogramme aus dem Mobile-UI-Workflow bestanden lokal auf dem Referenzcode. Zu den Prüfbereichen gehören Tagesextrema, Beobachtungsherkunft, Cache-Zeitstempel, Radar und Warnungen. Lokale Browserläufe benötigten einen getrennten Browser bzw. CI.
- Vor Änderungen: echte Eingabequellen und Gültigkeiten sichern; Vorher/Nachher mit identischen Daten und unabhängigen Beobachtungen vergleichen; Browser, mobile Oberfläche und Leistung prüfen; anschließend ausgelieferte Dateien sowie Betriebsdaten kontrollieren. Warnstufen und Schwellen nicht nebenbei ändern. Push bleibt deaktiviert; keine Testsendung.

## Regression: Reihenfolge der Ortswarnkacheln

Bei aufeinanderfolgenden Abrufen konnte ein älteres, noch nicht abgelaufenes Paket eine neuere Warnung derselben Kachel verdrängen. Ursache: Der bisherige Vergleich erkannte nur Gleichstand. Der Kandidat vergleicht auch die Reihenfolge innerhalb derselben Kachel. Eine tatsächlich neuere LEERE Kachel bleibt zulässig, ein Ausfall bleibt nach Ablauf unbekannt. Die Warnkriterien werden nicht geändert. Der Test nutzt bewusst kontrollierte Paketreihenfolge, keine künstliche Messung und keine meteorologische Freigabe.
