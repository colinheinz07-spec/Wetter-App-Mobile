# WetterNah P0 – kompakte Wetteransicht (29.12.2026)

**Status:** isolierter, inaktiver Patch, nicht veröffentlicht. Grundlage: `857056f45ea6ac94daef387ce3120a67c44bad76` (Release #44). Keine Änderung an Warnungen, Schwellen, Ereignissen, Modellberechnungen, Symbolen oder Aktualisierung.

## Reale Beobachtung

Produktive Live-App, Freilingen, 29.12. ca. 04:34 MEZ, nach Datenhydration:
- Hero: Beobachtungsanalyse, 6 °C, Bedeckt, „Ortsbewölkung geschätzt · nicht direkt gemessen“, gefühlt 3 °C, DWD SYNOP vor 34 min.
- Wind 12 km/h und Feuchte 85 % jeweils mit wiederholtem „Beobachtung“, Böen 32 km/h ausdrücklich veraltet. Prognose +60/+120 min 0 mm mit separatem „Radarprognose + Modell“.
- Die aufklappbare Hero-Quellenliste enthielt die einzelnen DWD-SYNOP-Zeiten, Quelldetails sowie DWD RADOLAN 04:30 Uhr und RV 04:25 Uhr. Die ausführliche geschätzte Bewölkungsnotiz wurde dort bisher nicht separat ausgegeben.
- Im Stunden-Detail ist das deutsche Wort „Niederschlagsmenge“ vorhanden; die CSS-Basis legt drei Spalten bis 361 px und `overflow-wrap:anywhere` fest. Browser-Beobachtung bei 1363 px: eine Detailzelle 255 px; die engen mobilen Zellen wurden nicht tatsächlich im Browser reproduziert.

## Keine Änderungen an der meteorologischen Berechnung

- `compactHeroEvidence` kürzt ausschließlich die bekannten technischen Bewölkungsschätzungsnotizen zu „Bewölkung geschätzt“. Originalnotiz steht im bestehenden Quellenblock als Wetterhinweis, inklusive HTML-Escaping. Nebelrisiko, unbekannte Phase, unbestätigter Zustand und andere Belege werden nicht umklassifiziert oder versteckt.
- Die wiederholten generischen Beobachtungslabels entfallen nur, wenn der Hero selbst eine Beobachtungsanalyse zeigt. Bei gemischter Herkunft bleibt „Beobachtung“ sichtbar. Veraltete, fehlende, geschätzte und Modellwerte bleiben gekennzeichnet. Bei echten Stationswind-/Böenmessungen bleibt „Messung“ bzw. „Messhöhe offen“, die genaue bekannte Sensorhöhe im Quellenblock.
- Redundantes „Radarprognose + Modell“ im Hero entfällt; der konkrete RV-/Modellstand bleibt in Quellen und fehlender Radar-Nowcast als „Nur Modellprognose“ sichtbar.
- Tages- und Abschnittsmengen zeigen weiter dieselbe bereits berechnete Menge bzw. Mengenklasse/Teilmenge, ohne interne „Rechenwert ca.“-Duplikate in der normalen Ansicht; der vollständige Rechenwert bleibt in den vorhandenen aufklappbaren Details. Nullmengen und fehlende Werte erhalten keinen erfundenen Rechenwert.
- Stunden-Detail bis 500 px zwei Spalten; die lange Niederschlagsmengenbeschriftung erhält normale Wortumbruchregeln, unter 361 px eine volle Zeile. Keine globale Änderung von `overflow-wrap` oder anderen Karten-/Warnungsansichten.

## Prüfungen

Vollständiger JavaScript-Kandidatenparse; exakte Rekonstruktion aus sieben Diff-Hunks (6 JS, 1 CSS) gegen die Originaldateien; 41 ausführbare Offline-Assertions im V8-Runner bestanden. Die Datei `test-weather-ui-compact.cjs` führt dieselben isolierten Assertions gegen einen angewendeten Kandidaten aus. Enthalten sind Schutzfälle für gemischte Beobachtung/Modellwerte, fehlende/veraltete Messwerte, genaue Sensorhöhen, Quellenescaping, Nebel-/Phasenbelege, unveränderte Mengenbasis, Teilmengen, Null/Lücken und CSS/Markup-Verknüpfungen.

Es wurde **kein Kandidaten-Browserlayout** gerendert: lokaler Playwright-Chromium-Pfad existiert nicht und `/usr/lib/chromium/chromium` fehlt. Die Live-Beobachtung ist die unveränderte Produktionsversion, nicht die Kandidatenprüfung. Vollständige bestehende Regressionstests und responsive Browser-Prüfung bei 320/360/390/430 px, normal/hell/dunkel, offene & geschlossene Quellen, insbesondere Labelbreite und horizontales Überlaufen, bleiben vor Integration erforderlich.

## Reproduzieren

```sh
git checkout 857056f45ea6ac94daef387ce3120a67c44bad76
# In einem Arbeitsverzeichnis mit dem exakten, aus diesem Evidence-Branch entnommenen Patch:
git apply --check /path/weather-ui-compact.patch
git apply /path/weather-ui-compact.patch
node /path/test-weather-ui-compact.cjs assets/app.js assets/mobile-design.css
```

SHA256 (UTF-8, unveränderte Eingabedateien/Kandidaten):
- Original app.js 51507236c61ccf4068e9bb711c2a90b6220637605403040fffdadf9a33243a97
- Original mobile-design.css fbf20d9c83944792a6ff1f179659261a328189256d84956f33a261a9e67fe455
- Kandidat app.js cd0a3466d48ce2bcb188fdb1bad1649b5f10423a67ac51d489752bb1146017e6
- Kandidat mobile-design.css cb042a1e093a52ca6bd8e16f3ea1c5ef178f34c7a8b42afe161edbddb72d7540
- Inaktiver Patch 980498975f09cd06aef89d26f36e5a2a641aa07eb0242a8763f980dbdfa28806
- Tests 578b8a920ad4f5680e25f3ef884f0087150211d18962617511d65ba4eed29005

Kein Produktivcode, PR, CI-Dispatch, Worker oder Datenimport verändert.
