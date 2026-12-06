# WetterNah: Modellanteile für Luftfrost und Temperaturbereiche

Aus den 20 Originalmitgliedern des ICON-D2-EPS werden für zwei ausgewählte
Stunden (Lauf +6/+12 h) die Anzahlen unter −5, 0 und +5 °C berechnet.
Daraus folgen vier disjunkte Temperaturbereiche in 2 m Höhe. Kein
Kontrolllauf ersetzt ein fehlendes Mitglied. Ein einzelner fehlender/ungültiger
Wert macht die Zelle unbekannt; fehlende Dateien verhindern den Austausch des
gesamten Pakets. Alle Quellen werden am GRIB-Metadatum, nicht nur am Dateinamen,
und an der nativen Raster-UUID überprüft.

Die nächstgelegene native Dreieckszelle wird auf ein 0,02°-Anzeigeraster
abgebildet (maximal 2,5 km Rasterpunkt zur nativen Zelle). Keine
Korrektur für Höhenunterschiede, keine Interpolation der Temperatur,
keine Aussage über Straßenbelag oder tatsächlich beobachteten Frost.
Datenbasis: Deutscher Wetterdienst, eigene Auswertung. Lizenz und Originale:
[Dokumentation zum EPS-Ortsimport](icon-d2-eps-points.md).

In der App öffnet man unter **Modellvergleich → ICON-D2-EPS: Luftfrost und
Temperaturbereiche** die Modellanteile. Erst die Taste lädt das Paket; keine
zusätzlichen Abrufe auf der Start- oder Warnseite. Vergangene Prognosetermine,
Läufe über 11 h Alter und Orte ohne belastbares Datenraster werden nicht als
Zahl angezeigt. Das Paket wird höchstens viermal am Tag erzeugt
(42 GRIB-Dateien pro vollständigem Lauf, ein komprimiertes Artefakt bis
220 kB). Kein Eingriff in Warnungen, Warnkriterien, Nowcast oder Push.

```sh
python scripts/ingest-icon-d2-eps-grid.py --run 2026-12-06T12:00Z \
    --source-dir ./dwd-20261206-12z --output temperature.json.gz
python scripts/test-icon-d2-eps-grid.py ./dwd-20261206-12z temperature.json.gz
```

Der Quellenordner enthält `CLON.grib2` und `CLAT.grib2` sowie je Unterordner
`6` und `12` die Mitglieder `m01.grib2` bis `m20.grib2`. Ohne
Quellenordner ruft der Importer die Originale für genau den angegebenen Lauf ab.
Das Verfahren ist unkalibriert und unabhängig von seinem technischen
Ergebnis nicht als Wetterwarnung freigegeben.
