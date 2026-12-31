# Historischer Referenzfall Bad Bayersoien, 26.08.2023

## Nachweis und Grenzen

Die Pressemitteilung des [Landkreises](https://www.lra-gap.de/media/files/aktuelles/PM_Katastrophenfall_Unwetter_Bad_Bayersoien.pdf#page=1) und der [Feuerwehrbericht](https://www.brandwacht.bayern.de/mam/archiv/beitraege_pdf/bw_5_2023_s178_180_unwetter_in_bayersoien.pdf#page=1) belegen Sturm und Hagel bis 8 cm kurz vor 16 Uhr MESZ; der Feuerwehrbericht nennt auch Starkregen. Sie belegen weder eine bestimmte Windgeschwindigkeit noch die Niederschlagssumme am Ort. Der erste Alarm wurde um 16:01 MESZ (14:01 UTC) dokumentiert. Ortsreferenz: zentraler Gemeindepunkt 47°41′28″ N / 10°59′42″ E ([Bayerisches Landesamt für Statistik](https://statistik.bayern.de/mam/produkte/statistik_kommunal/2023/09180113.pdf#page=3)).

Aus den DWD-CDC-Historienarchiven wurden die zeitlich passenden 10-Minuten-Referenzen der nahegelegenen Stationen extrahiert. Der Original-Feldwert QN=3, die fehlenden Werte und Zeitstempel wurden erhalten. Datenquelle: **Deutscher Wetterdienst, Climate Data Center, eigene Auswertung**. Die verwendeten ZIP-Dateien enthalten in diesem Abruf nur die Produktdatei; eine separate Prüfung der Instrumentenepochen steht aus. Die Referenzen sind nicht als Messwerte für Bad Bayersoien selbst geeignet.

| Messort | Entfernung zum Ortsreferenzpunkt | 13:30–14:30 UTC, Regen | Größtes 10-Minuten-Extrem im extrahierten Zeitfenster |
| --- | ---: | ---: | --- |
| Bad Kohlgrub (Rosshof), 02708 | 7,02 km | 11,07 mm | 5,42 mm, 14:00–14:10 UTC |
| Steingaden-Lauterbach, 04850 | 9,20 km | 16,38 mm | 12,62 mm, 13:50–14:00 UTC |
| Hohenpeißenberg, 02290 | 12,27 km | 17,61 mm | 13,78 mm, 14:00–14:10 UTC; 81 km/h maximales 10-Minuten-Windextrem in diesem Zeitraum |
| Halblech-Bayerniederhofen, 15214 | 15,85 km | nicht abgerufen | 62,28 km/h maximales 10-Minuten-Windextrem, 14:00–14:10 UTC |

Die Mengen sind Summen der sechs vorhergehenden 10-Minuten-Intervalle, nicht Intensitäten. FX_10 ist das Maximum der Windgeschwindigkeit im vorhergehenden 10-Minuten-Intervall (original m/s, multipliziert mit 3,6). Diese Messwerte sind unabhängig vom KONRAD-Produkt; sie dürfen nicht ohne Ereignis- und Ortszuordnung einer Radar-Zelle zugerechnet werden.

## Reproduzierbare Quelle

Die exakten Beobachtungszeilen 13:00–14:30 UTC, Quell-URLs, Archivgrößen und SHA-256 der fünf ZIP-Dateien, Stationsreferenzen und Datenlücken sind in `scripts/fixtures/bad-bayersoien-20230826-station-reference.json` enthalten. Formatdefinitionen: [DWD Niederschlag](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/DESCRIPTION_obsgermany-climate-10min-precipitation_en.pdf) und [DWD Extrem-Wind](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/extreme_wind/DESCRIPTION_obsgermany_climate_10min_extreme_wind_en.pdf).

**Noch kein vollständiger Gewitter-Replay:** Das [DWD KONRAD3D Monatsarchiv August 2023](https://zenodo.org/records/18087045/files/KONRAD3D_202308.tar.bz2) (MD5 `168aa1cb4fa24c2a3c7b4633c148f4a9`) war beim konkreten Abruf mit HTTP 403 nicht zugänglich. Es wurde weder extrahiert noch anhand der Stationswerte ausgewertet. Das Archiv ist zudem retrospektiv nachverarbeitet; die tatsächliche damalige Veröffentlichungslatenz muss separat behandelt werden. Deshalb keine Behauptung über Warnvorlauf, Trefferquote, lokale Hagelgröße, Warnstufe, tatsächliche Zellidentität oder Bodenböe aus WetterNah. Kein Ersatz für die prospektive produktive Abnahme.
