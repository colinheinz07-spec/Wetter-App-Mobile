# WetterNah: Startgröße und lokaler Speicher

## Referenz und Ursache
GitHub-main 59ed54093c31d9862741bf73d64454d5fb2baefe: 3.557.337 Byte in 174 verfolgten Dateien, ohne Git-Historie und ohne separat veröffentlichte Wetterprodukte. Darunter 2.469.898 Byte in assets, 882.524 Byte in Skripten/Tests/Fixtures, 67.990 Byte Cloudflare, 56.938 Byte Dokumentation, 46.159 Byte Workflows, 43.828 Byte sonstige Dateien. Die verfolgten Blobs haben keine identischen Git-SHAs; das schließt ähnlichen Code nicht aus. Das produktive HTML bindet keine externe JS-Laufzeitbibliothek ein. web-push ist serverseitig, Wrangler ein Entwicklungswerkzeug. Keine Löschung auf Verdacht: national-map.svg (103.470 Byte) ist ein Fallback.

Live-HTTP-Stichprobe: Cloudflare liefert Brotli bereits aus; basemap.js 396.854 Byte, geography.js 437.731 Byte, app.js 171.032 Byte (komprimierte HTTP-Nutzlast). Zwei große Startskripte enthalten überwiegend tatsächliche Orts- und Geometriedaten, nicht entfernbaren Programmcode. Website und Repository sind verschiedene Bezugsgrößen.

## Änderungen
- Flüsse, Seen und Gebirgsflächen exakt in ein separates Kartenskript verschoben. Startseite und Warnungen laden es nicht; die Kartenansicht lädt es einmal bei Bedarf nach. Ortsregister, Basisgeometrie, Gelände und Warngeometrie bleiben verfügbar. Drei Teilmengen werden gegen SHA-256 der bisherigen Daten geprüft.
- Abgelaufene Orts-Prüfzeitpunkte werden aus zwei Speicher-Maps entfernt. In einem Wiederholungstest mit 1.000 Orten: 2.000 → 42 Einträge bei identischen 4.000 simulierten Lesevorgängen. Wartezeiten, Wiederholungen und gemeinsame laufende Anfragen bleiben unverändert.
- Abgelaufene große Radar-Reservepakete werden im Browser-Worker auch im Leerlauf freigegeben, ohne den bisherigen Ersatzweg oder die 24 Schritte bis +120 Minuten zu ändern. Keine persistenten Daten gelöscht, kein Änderung am Modellbetrieb oder Push-Zeitplan.

## Vorher–Nachher
Kontrollierte Chromium-145-Messung, 390 × 844, 3× CPU-Drosselung, 5 Mbit/s, 35 ms Latenz, 8 Kaltstarts pro Version abwechselnd nach je einem ausgeschlossenen Aufwärmlauf. Gleicher lokaler Brotli-Testserver; externe Wetter-/Kartenabrufe blockiert, daher **kein Messwert für das Eintreffen Live-Wetterdaten, kein iPhone-Test**. P95 bei acht Fällen ist hier das Maximum.

| Messgröße | Vorher | Nachher |
|---|---:|---:|
| Komprimierter Starttransfer, 16 Anfragen | 1.072.260 B | 886.072 B |
| Grundansicht sichtbar, Median / P95 | 2161 / 2234 ms | 1894 / 1988 ms |
| Dokument geladen, Median / P95 | 2319 / 2380 ms | 2104 / 2154 ms |
| JS-Heap der Seite nach GC, Median | 5.063.238 B | 4.690.896 B |

Die Kartenansicht erhält weiterhin dieselben Geometrien und lädt dort die ausgelagerten Daten. Die Gesamtgröße des Repositorys sinkt dadurch nicht. Der JS-Heap erfasst weder GPU-Speicher noch den gesamten Geräte-RAM. Eine reale Radar-Reserve-Stichprobe hatte 6.637.221 komprimierte Byte und 83.347.296 Byte Frame-Text nach Dekodierung; das ist keine gemessene Prozess-RAM-Ersparnis.

## Prüfungen und Veröffentlichung
Chromium: Startseite, 14 Tage, Radar, Kartenwechsel, Nachladen, Warnkarte/Detailansicht und erneute Navigation. Unit-Tests: Zeitgrenzen, Abfragen und Speicherbegrenzung, unveränderte +120-Minuten-Radarwerte, Niederschlags- und Warnregressionen. Keine neue Modellverarbeitung im Client, keine Änderungen an Datenpaketen, Cron, Recovery oder Push. Die Anwendung im produktiven Cloudflare-Stand, der tatsächliche Geräteverbrauch und die Langzeitwirkung müssen nach einer gesicherten Veröffentlichung separat geprüft werden. Der Datenzugriff auf parallele RUC-Quellen bleibt vorerst unverändert; die Reservequelle darf ohne Ausfalltest nicht entfernt werden.
