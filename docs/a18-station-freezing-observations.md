# A18: Gefrierender Niederschlag direkt von DWD-Stationen
Nur Stationsbeobachtung im aktuell betrachteten Zeitraum: violette Raute am
Messort mit Stationsname, Meldungszeit und gegebenenfalls dem ausdrücklich
beobachteten 10-Minuten-Intervall. Außerhalb des Messorts wird keine
Beobachtung dargestellt. Keine Warnstufe, keine Warnfläche, keine Aussage
über Straßenglätte, kein Push. Die App-Warnlogik und Radar-Stufe bleiben
unverändert.

## Warum Herkunft und Zeit getrennt erfasst werden
DWD [SYNOP-GeoJSON](https://opendata.dwd.de/weather/weather_reports/synoptic/germany/geojson/)
liefert neben Einzelmeldungen ein [10-Minuten-BUFR-Template](https://www.dwd.de/DE/leistungen/pbfb_verlag_vub/pdf_einzelbaende/vub_2_binaer_barrierefrei.pdf?__blob=publicationFile&v=4#page=186)
mit zehn replizierten Minutenkodes. In sechs der 13 historischen Radar-Blindpunkte
blieb der vorhandene erste gültige allgemeine Wetterkode etwa Nebel, Reif
oder Schneekörner, obwohl in dem Intervall gefrierender Niederschlag
gemeldet wurde. Die neue additive Feldkennung erhält diese separate
Beobachtung, ohne den allgemeinen Wetterkode zu ersetzen. Replizierte
Einträge werden nur mit passender Zeitstruktur ausgewertet, nie als
punktgenauer Beleg zur nominellen Berichtsminute eingestuft.

DWD-Meldungsalter höchstens 60 Minuten, analog zur bestehenden
Stations-Phasenansicht. Ein neuer Datenabruf erneuert nicht das Alter einer
Messung. Bei einem jüngeren Stationszeitpunkt ohne Beobachtungsbeleg wird die
frühere Raute nicht aus älteren Zeilen wiederhergestellt. Das Ausbleiben
einer Beobachtung ist keine Entwarnung.

## Replays und Freigabe
13 originale positive Stationszeitpunkte aus vier DWD-Lieferungen am
05.12.2026 (6 Einzelmeldungen, 7 periodische Gruppen), dazu beobachtete
Frost-, Reifnebel- und nicht gefrierende Niederschlagskontrollen.
Bei Vorher/Nachher-Vergleich bleiben alle bisherigen Werte aus 2.865
dekodierten Stationszeilen unverändert. Originalfeatures, normalisierte
Testzeilen und SHA-256 der unveränderten Quellen sind in den beiden
CI-Fixtures enthalten.

Lokal geprüft: Importer, exakter Stationsmarker und Klick-/Tastaturdetails,
kein Befund 0,001 Grad neben der Station, Quelle/Zeitraum/Alter,
spätere Berichtslücke, keine Anzeige in Bevorstehend und Risiken,
abweichender Quelltyp, fehlendes Radar. Kein Connect zu Produktivdiensten
im Test.

Produktive Sichtbarkeit setzt zuerst einen aktualisierten
`mobile-observed-surface`-Datenlauf mit dem neuen Feld voraus; alte Pakete
bleiben kompatibel und erzeugen keine ungesicherten Marker. Erst nach
Prüfung der Veröffentlichung und passend versionierten Browserdateien
kann diese reine Beobachtungsanzeige separat übernommen werden. Keine
Abnahme für regionale Glättewarnungen oder automatische Benachrichtigung.
