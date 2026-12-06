# ICON-D2-EPS: Modellhäufigkeit für bodennahen Luftfrost

Die CLI berechnet je Ortskoordinate, wie viele der 20 tatsächlich geladenen
ICON-D2-EPS-Mitglieder für einen festen Gültigkeitszeitpunkt in zwei Metern
Höhe unter 0 °C liegen. Die Häufigkeit ist **keine kalibrierte
Eintrittswahrscheinlichkeit**, keine Messung, kein Hinweis auf Straßenglätte
und löst keine Warnung aus. Zeitpunkt, Lauf, Modell, Zelle, Prüfsummen und
Zähler bleiben nachvollziehbar. Kein Kontrolllauf ersetzt fehlende Mitglieder.
Ein fehlendes Modellfeld verhindert die Publikation und ein ungültiger
Wert einzelner Mitglieder macht den zugehörigen Ort unbekannt. Die Zuordnung
verwendet die nächstgelegene native Dreieckszelle, keine topografische Korrektur.

Datenbasis: Deutscher Wetterdienst, eigene Auswertung. [DWD Open Data: ICON-D2-EPS T_2M](https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-eps/p/T_2M/r/).
Der DWD beschreibt [20 tatsächlich berechnete Mitglieder](https://www.dwd.de/SharedDocs/downloads/DE/modelldokumentationen/nwv/icon_d2/icon_d2_dbbeschr_aktuell.pdf?nn=344870&view=nasPublication#page=159).
Für die Weiterverwendung frei zugänglicher DWD-Geodaten gilt laut
[DWD-Quellenhinweisen](https://www.wettergefahren.de/copyright.html) die
GeoNutzV mit Quellenvermerk; die [DWD-Vorlagen](https://www.wettergefahren.de/vorlagen_quellenangabe.html)
trennen bearbeitete Daten von unveränderten Originalprodukten.

## Prüfung und Ausführung

```sh
python scripts/ingest-icon-d2-eps-points.py --run 2026-12-06T09:00Z --lead 9 \
  --points points.json --clon CLON.grib2 --clat CLAT.grib2 \
  --input-dir ./originale --output ./ensemble-frost.json
python scripts/test-icon-d2-eps-points.py ./originale
```

Der Importer lädt ohne `--input-dir` die exakten 20 Quellen für den
angegebenen Lauf/Termin. Er arbeitet mit explizitem Zeitpunkt; ein künftiger
Produktionsaufrufer müsste Run-Auswahl, Altersgrenzen, Abdeckung, Kosten und
atomare Ablösung des gesamten Datenprodukts regeln. Die Koordinaten-Dateien
sind unveränderliche Felder kompatibler DWD-Originalraster; beide werden
über GRIB-Feld, Einheit, UUID und Zellanzahl abgesichert. Das Modellkürzel
in der URL ist kein Ersatz für die Mitglieds- und Zeitvalidierung in GRIB.

Original-Gegenprobe: 6.12.2026 09Z +9 h, gültig 18Z. Alle 20 Dateien (15,8 MB
insgesamt); 24 Orte mit unabhängigem Vollrastervergleich identisch. Beispiele:
Freilingen 20/20, Hamburg 0/20, Soltau 8/20, Hannover 14/20. Keine beobachtete
Frostvalidierung für den noch zukünftigen Gültigkeitszeitpunkt. Keine Daten
oder UI in Produktion, keine GitHub Action oder Push-Änderung.
