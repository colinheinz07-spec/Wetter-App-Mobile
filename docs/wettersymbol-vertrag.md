# Verbindlicher Wettersymbolkatalog – P0, 26.12.2026

Quelle: `assets/weather-icons.js`, bestehende 69 SVG-Rezepte. Die Datei und
alle darin festgelegten Grafiken, Symbolschlüssel und Warnzusätze bleiben
unverändert. Kein neuer Symbolschlüssel.

## Nachgewiesene Ursachen
- `frameWeather`, `forecastIcon`, `livePhaseWeather` und historische
  Klassifizierung verwendeten unterschiedliche Raten-/Symbolzuordnungen.
  Beispiel: mäßiger Regen wurde auf das Rezept für leichten Regen abgebildet;
  kräftiger Regen auf das Rezept für mäßigen Regen. Bei Nacht ging die
  Intensität häufig verloren. Die Tagesaggregation reduzierte kurze Schauer
  allein anhand der Tagesmenge.
- `modelMapPhaseCode` und `phaseCodeFromModel` konnten einen expliziten
  Regen-Wettercode unterschiedlich behandeln. Im Ortsprodukt wurde gewöhnlicher
  Regen bei starkem Frost ohne Prüfung einer Warmluftschicht ausgegeben.
- Mehrmodell-Gleichstand wurde ohne Berücksichtigung des bereits gewählten
  maßgeblichen Ortsmodells als unbekannt behandelt.
- Beobachtete Regen-/Schneeintervalle wurden in der historischen
  Abschnittsauswahl nicht zwingend als zeitlicher Phasenwechsel erkannt.

## Gezielt korrigiert
`precipitationWeather` und `precipitationTier` bilden die bestehenden
Symbolrezepte in Modell-, Perioden-, IST- und historischen Pfaden ab.
Stufen nach Rate (mm/h Wasseräquivalent): <1 leicht, 1–<3 mäßig, 3–<8
kräftig, 8–<15 stark, >=15 ergiebig. <0,1 nutzt das vorhandene Einzelzeichen.
Bei kräftig/stark teilen sich Textstufen die vorhandene Darstellung, wenn der
Katalog keine eigene vierte Grafik besitzt; es wird keine Grafik erfunden.
Nieselregen wird durch den Wettercode bzw. die bekannte Phase bestimmt.
Bei Frost: explizite Gefrierphase bzw. physikalisch plausible modellierte
Warmluftschicht über kalter bodennaher Luft; bei unzureichender Evidenz
technischer Datenstatus, niemals Temperatur-allein-Schnee. Native Modellkarte
und Radar greifen für explizite Modellphasen auf dieselbe Prüfung zurück,
Radar-Beobachtung bleibt getrennt.

Zeitlich nachgewiesene Wechsel verwenden die vorhandene Regen-/Schnee-Grafik;
gleichzeitiger Schneeregen bleibt eine eigene Klassifizierung. Exakter
Mehrmodell-Gleichstand wird anhand des bereits maßgeblichen Ortsmodells
aufgelöst, sofern dieses tatsächlich unter den gleichwertigen Kandidaten ist.
Unsicherheit und intensive kurzzeitige Spitzen stehen in den Details.
Mengen, kumulative Schneefallberechnung, Modellpriorität, Warnkriterien und
Push-Einstellungen werden mit diesem Patch nicht geändert.

## Lokale Prüfung
`scripts/test-weather-state.cjs` rendert alle 69 vorhandenen Rezepte und
prüft die gemeinsame Klassifizierung bei sechs Raten pro Phase an drei
Einstiegspunkten, Frost-/Warmluftschicht, Schnee bei Plusgraden, Nieselregen,
Gleichstand und zeitlich getrenntem Phasenwechsel sowie Gewitterzusätze.
Die vorhandenen Rohdaten-Fixtures `phase-interval-mix.json`,
`phase-compatible-liquid-20261229.json` und `model-map-phase.json` werden
weiterhin geprüft. Keine Aussage über die globale Verfügbarkeit der Daten
oder abgeschlossene 48h/7d-Betriebsabnahme.
