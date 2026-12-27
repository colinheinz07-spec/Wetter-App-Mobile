# WetterNah P0 – zeitliche Modellangleichung: Nachweis 27.12.2026

**Status: Forschungs-/Qualitätsnachweis, keine Produktivfreigabe.** Keine Änderung an der Live-App, Modellversorgung, Warnmatrix, Worker, Wind- oder Böenberechnung. Es handelt sich ausschließlich um modellgestützte 2-m-Temperaturwerte auf der unveränderten nativen ICON-D2-RUC-Zelle (keine neue räumliche Auflösung, keine 5-min-Messungen und keine gemeinsame beobachtungsgestützte IST-Analyse).

## Vorab festgelegter Versuch

Am 27.12.2026 um 17:08:59 UTC wurden die drei Original-T_2M-GRIBs des Modelllaufs **16:00 UTC** vor den Prüfzeitpunkten 17:10/20/30/40/50 UTC tatsächlich per HTTP 200 abgerufen. Der Lauf blieb danach eingefroren; spätere 17Z-Analysen und Beobachtungen wurden nicht zur Berechnung verwendet. Der Vergleich verwendet dieselbe native, nächstgelegene gültige Zelle (max. 3,5 km); exakte UTC-Messzeiten, 2-m-Temperatur, Standort-/Höhenmetadaten, physische Stationsduplikate verworfen. Keine zeitliche Fortschreibung einer Messung, keine Anpassung anhand der Zielstation. Keine Interpolation von Böenmaxima.

Für Prüfminute m=10,20,30,40,50:

- A: unverändertes +0-Feld, gültig 16:00 UTC (bewusst veralteter Vergleich)
- B: unverändertes +1-Feld, gültig 17:00 UTC
- C: (1 - m/60) * T(+1) + (m/60) * T(+2); +2 gültig 18:00 UTC
- Fehler: Modell minus tatsächliche Stationsmessung; alle drei Werte auf denselben Paaren. Modellinitialisierung, Gültigkeit, Quellengenerierung, beobachtete Quellenverfügbarkeit und Veröffentlichung separat.

Die drei T-Felder stammen von https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/T_2M/r/2026-12-27T16%3A00/s/ (PT000H00M.grib2, PT001H00M.grib2, PT002H00M.grib2). DWD-Originaldaten, CC BY 4.0, Quellenangabe DWD.

| Feld | Gültigkeit UTC | GRIB-Generierung UTC | HTTP Last-Modified UTC | SHA256 |
|---|---|---|---|---|
| T_2M +0 | 16:00 | 16:28:27 | 16:30:21 | 464916ac8c4e3fda16b67772467ccfd8fc676d5db1bc630bda77dc2939b50458 |
| T_2M +1 | 17:00 | 16:28:51 | 16:31:49 | 7752b8b5675d08aaa44af7291a83c35a7404338d11af2b0a26e9ceaa213a471f |
| T_2M +2 | 18:00 | 16:29:12 | 16:31:49 | 5b8af1d1cf5c376680ca8a758482e1775e466c636bb5db8e200388f9c279ea06 |
| CLON (statisch) | 16Z | keine dynamische Generierung | 16:30:21 | 533e4d1eb6ecfd649763ba732ff57561888b6aab6f7cade864c60356e2fb787f |
| CLAT (statisch) | 16Z | keine dynamische Generierung | 16:30:21 | ae32ae3a5725b6e242b29088b3b5330c39607212374739a7dcfc18a23c5911d9 |

Native Grid UUID c6b12daa91ad64045b26c1b6452a2a20, 542040 Zellen, je T-Feld 525072 gültige Originalwerte. Statische Koordinaten exakt gleicher Grid UUID, separat am 27.12. um17:11:13 abgerufen; sie enthalten keine zukünftigen Wetterdaten. Alle 5 SHA256 beim abschließenden Abruf identisch. GRIB2 Section 1 Laufzeit, Section 4 Schritt (0/60/120 min), Section 3 UUID, Bitmap und AEC-Dekodierung geprüft. Keine räumliche Interpolation.

## Tatsächliche SYNOP-Verfügbarkeit

Die Quelle DWD SYNOP liefert Beobachtungen verzögert und teilweise nicht in chronologischer Reihenfolge. Die bestehenden 5-min-Importjobs liefen; ein neuer Job ist keine neue Beobachtung. Die DWD-Quelle und Produktivpakete wurden getrennt geprüft:

| Unveränderlicher Paket-Commit | erzeugt UTC | SHA256 surface-observations.json.gz | 17:10 / :20 / :30 / :40 / :50 |
|---|---|---|---|
| 99032f1c09ed73f85b8f71cfbdc32e977c72243d | 18:01:03 | b01c67ce4976a191eba0a7de7f980ef2b43f8e20955179e6cad9c2c27ab09f80 | 455 / 455 / 456 / 298 / 0 |
| 5de501546f09b31ada5809c2bbe5b246ecf81b3c | 18:06:02 | d1000e0613171cd02d458808039755ab8e12805506c3fa3402464a504521cceb | 455 / 455 / 456 / 455 / 0 |
| 035ccfd0352f124106e7add1de8a752cd6df073f | 18:11:14 | bd1606a8c043278da3c417ee00d09a10ffecaa3339d9e86ab705061a82797491 | 455 / 455 / 456 / 455 / 455 |

Letzteres Paket im bestehenden Workflow Run 52150306273, Job 161259443041, nachweislich 18:11:35 UTC veröffentlicht. Keine fehlenden Messungen als Null interpretiert.

Die 18:06-Archivversion eb6189eb2f891ee020c9a9c907b08e036ef7c444 (Index SHA256 5038ba4634795b0bbe29925bd3309e89ab8b4f2067841f9d41295ecf9bdd9d75) enthielt ebenfalls exakt 455/455/456/455/0 Werte; 67/67 Kacheln gegen die manifestierten SHA256 geprüft. Originale DWD-GeoJSON-Dateien bis einschließlich Lieferzeit18:00 enthielten noch keine tatsächlichen 17:50-Werte. Die Dateilieferung **18:05** 
`https://opendata.dwd.de/weather/weather_reports/synoptic/germany/geojson/Z__C_EDZW_20261227180500_bda01%2Csynop_bufr_GER_999999_999999__MW_440.geojson.gz`
SHA256 1e97950846c1492d5b0be1ccf892a24b818e04c6e3aba7eaf7742aaec2ad0dd0 enthielt 455 eindeutige explizite 2-m-Berichte mit tatsächlicher Messzeit17:50 UTC. Das ist eine Quelldatenverzögerung; die entsprechenden Werte erschienen nach dem folgenden 5-min-Import. Der vollständige 17:50-Kohortensatz war damit spätestens 21m35s nach Messzeit im Produktivpaket belegt. Keine 18:00-Werte als 17:50 eingesetzt.

**Stabilitätskontrolle:** Der nachfolgende 18:15-Workflow Run 52150938335, Job 161261458433, veröffentlichte 18:16:41 UTC das Paket 2d195bdec88d355af6fe8f7ed9aab5a54c19de4f (generiert 18:16:12, raw SHA256 7b62998f429fa9bbf69fb8e5fdb2d75e4df0b7ff689f7bae03af3293762f180c). Alle 2.276 kanonischen Zielmess-Tupel waren exakt identisch zum vollständigen 18:11-Paket, bei unveränderten fünf Lead-Anzahlen und 0 Änderungen. Kanonischer Mess-Tupel-SHA256 7505857f92148bfcae3a163582eacae9f6e6f047ce5bafa99b98dc560ee200a4.

## Ergebnisse: vollständiger prospektiver SYNOP-Kohortensatz

2.276 exakt zeitgleiche Modell-Messungs-Paare, 0 ausgeschlossene hinsichtlich Raster, Bitmap, Geometrie, Duplikat oder Wertequalität nach Quellenfilter. Beobachtungen −3,3 bis +7,7°C, Median 3,9°C.

| UTC-Messzeit | n | MAE A | MAE B | MAE C | RMSE A | RMSE B | RMSE C |
|---|---:|---:|---:|---:|---:|---:|---:|
| 17:10 |455|0.7194|0.6015|0.5953|0.9981|0.8201|0.8049|
| 17:20 |455|0.7503|0.6214|0.6061|1.0421|0.8496|0.8167|
| 17:30 |456|0.7581|0.6211|0.5989|1.0553|0.8564|0.8071|
| 17:40 |455|0.7857|0.6447|0.6181|1.0949|0.8902|0.8237|
| 17:50 |455|0.8013|0.6471|0.6028|1.1080|0.8895|0.8031|
| Gesamt |2276|0.7629|0.6271|0.6042|1.0604|0.8616|0.8111|

| Gesamtmetrik | A | B | C |
|---|---:|---:|---:|
| Bias |+0.5199|+0.1718|+0.0633|
| 95. Fehlerperzentil |2.2306|1.7185|1.5989|
| Maximum des absoluten Fehlers |4.8331|4.3407|4.2722|

| Stratum | n | MAE A / B / C | RMSE A / B / C |
|---|---:|---|---|
| Hochlagen (>=500m) |411|0.6812 / 0.5373 / 0.4967|0.8777 / 0.7036 / 0.6760|
| Tieflagen (<=150m) |850|0.5724 / 0.5353 / 0.5586|0.8089 / 0.6887 / 0.6872|
| Gemessener Frost |48|1.7001 / 1.4716 / 1.4158|2.1735 / 1.9510 / 1.9030|

C verbessert den MAE gegenüber veraltetem A um 20,8%, gegenüber zeitlich besser passendem B lediglich um 3,65%. **Tiefland-MAE verschlechtert sich gegenüber B; Frost-Warmbias bleibt +1,4158°C.** Kein universeller Vorteil, keine Freigabe. 
Kanonstruktur der gepaarten Nachweiswerte: sortiert [Minute, Stations-ID, Höhe, Breite, Länge, Mess-T, T(+0), T(+1), T(+2)] JSON ohne Leerzeichen, SHA256 8b30813932c13933f0f9c81fae72d4c887ec3f8884d6e256cd4a2398e1ed0059.
Nur kanonische Zielmesswerte (erste sechs Felder) SHA256 7505857f92148bfcae3a163582eacae9f6e6f047ce5bafa99b98dc560ee200a4.

## Unabhängige CDC-Kohorte: noch nicht abgenommen

53 vorab festgelegte DWD-CDC-Stations-IDs (siehe Anhang), offizielle TT_10 Momentanmessung auf 2m, UTC, QN>=2, historische Geografie und tatsächlich gültige Gerätehöhe 2m am 27.12. erforderlich. Alle 53 vorläufig ausgeschlossen: Geräte-Metadaten vom 27.12.07:05 UTC enden am 26.12., nicht am Zieltage. Keine Fortführung angenommen. 52/53 aktuelle `now`-ZIP-Dateien erreichbar, 02961 HTTP404; rohe tatsächliche TT_10-Mengen :10=52, :20=52, :30=7, :40=0, :50=0; Dateien 17:50 veröffentlicht, letzte Messzeiten 17:20/17:30. Diese Werte wurden nicht modellseitig ausgewertet oder mit SYNOP gepoolt.

Nächste gesonderte Prüfung nach Tages-Metadatenaktualisierung am 28.12. (~07:05 UTC) und `recent`-Archiv; vor Ablauf des originalen RUC-Laufs (ca.28.12.16Z). Keine pauschale Annahme der Sensorhöhe. Offizielle Produktbeschreibung: https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/DESCRIPTION_obsgermany_climate_10min_air_temperature_en.pdf; CC BY 4.0.

## Historische Referenz, streng getrennt

715 tatsächliche UTC-Stations-Zeit-Paare (47/48/48 Stationen je 5 Zeitlagen; 01.02.18Z, 14.02.06Z, 01.03.12Z), Temperatur −9,7…14,4°C. Native GRIBs aus Source Cooperative DWD-Spiegel, ursprüngliche Laufzeit und Schritt geprüft, tatsächliche Spiegel-Uploadzeiten lagen erst nach dem Zieltag. **0/715 prospektiv publikationsberechtigte Fälle**. Retrospektiv: vorheriger +0 MAE/RMSE 0.8610/1.1943 → zeitlich interpoliertes vorheriges +1/+2 0.5211/0.7343; vorheriges gehaltenes +1 0.5609/0.7895. Beim 14.02. verschlechtert sich C gegenüber B (MAE 0.4407→0.4653), Frost insgesamt B→C 0.4480→0.4528. Aktueller +0/+1-Hintergrund retrospektiv 0.5308→0.4820, aber vor tatsächlicher Publikation nicht zulässig. Keine Vermengung mit prospektivem Nachweis.

## Operativer Schluss

Die aktuelle WetterNah-RUC +0 Analyse erscheint anhand von 26 archivierten Läufen median 31,42 min (31,23–37,23) nach der eigentlichen Modellzeit. Zeitliche Modellschätzung kann die veraltete Fläche verbessern, darf jedoch nicht als neue Beobachtung oder vollständig aktuelle 5-min-IST-Analyse bezeichnet werden. Eine Veröffentlichung erfordert weitere vorab festgelegte und tatsächlich prospektive Wettertage, unveränderte Methode und vollständige unabhängige Messdaten, getrennte Temperatur-/Wind-/Böenvalidierung, automatische Recovery und nachgewiesene produktive Konsistenz. 28.12. erneut 16Z +0/+1/+2 vor 17:10 UTC einfrieren, Zielzeiten 17:10…50; bei fehlender Veröffentlichung keine prospektive Validierung vorgeben. Weiterer unabhängiger Wettertag vor Kenntnis der Scores auswählen. Kein neuer Worker, kein Eingriff in bestehende Warnungen und keine Produktivänderung aus diesem Einzeltest.

### Vorab festgelegte CDC-Stationsliste

02812 01346 02712 05792 03366 03307 04706 05099 05433 05692 20098 02600 04887 01279 01357 00073 01832 01078 04508 00161 02483 01297 04501 02878 01358 01050 05779 13670 00617 06159 03028 05146 00722 03093 02044 03158 02627 07373 00102 03631 02961 00760 00298 03196 05142 07351 02907 03032 05930 04466 05516 02201 00183.
