# Regionaler Temperaturkarten-Kandidat: GeoSphere Austria INCA v2
Die regionale 2-m-Temperatur stammt aus der stündlichen Analyse, nicht aus einer Modellprognose. Quelle: [GeoSphere Austria INCA v2](https://data.hub.geosphere.at/dataset/inca-v2-1h-1km), CC BY 4.0. Das Quellraster nutzt EPSG:31287 und 1 km Gitterweite. Die Kartenansicht übernimmt jeweils die Temperatur der überdeckenden nativen Zelle, nicht einen Temperaturwert aus einer neuen feineren Analyse. Masken der Quelle bleiben erhalten.

Für den lokalen Import:
```sh
python -m pip install netCDF4 numpy pyproj
# Ein UTC-Zeitpunkt, hier Originalanalyse vom 20.12.2026 14 UTC.
url='https://dataset.api.hub.geosphere.at/v1/grid/historical/inca-v2-1h-1km'
curl -fLS "$url?parameters=2t&start=2026-12-20T14%3A00&end=2026-12-20T14%3A00&bbox=45.49,8.08,49.49,17.76&output_format=netcdf" -o inca.nc
python scripts/ingest-inca-temperature.py --source inca.nc --output inca-temperature.json.gz --now 1797777000
node scripts/test-temperature-map-render.cjs
```

Der Zusatz wird in der aktuellen Temperaturkarte erst bei vollständigem, gleich altem Basisfeld und maximal 90 Minuten seit seiner Analysezeit angezeigt. Andere Wetterkarten, Warnungen und die Modellversorgung verwenden INCA nicht. Der bestehende Live-Workflow veröffentlicht überprüfte UTC-Snapshots auf dem getrennten Datenbranch `mobile-temperature-inca` (keine Änderung seines Zeitplans). Die Karte fragt ausschließlich den zum Basisfeld passenden Dateinamen ab. Die 24-Stunden-Historie und regional nach Stationsdaten validierte 250–500-m-Analysen sind davon getrennt.
