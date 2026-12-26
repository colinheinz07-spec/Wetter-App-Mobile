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

Nachprüfung mit fünf produktiv veröffentlichten, unveränderlich gepinnten
Modellpaketen vom 26.12. (AIFS/GFS/IFS/ICON-D2/ICON-EU), zehn europäischen
Standorten: 2.119 gültige Modellintervalle, davon 1.100 mit Niederschlag; 379
einzelmodellbezogene 24-Stunden-Fenster. Unaufgelöste Phasenschätzung bei
nassen Intervallen 100 → 55. Keine Änderung der Neuschneeberechnung im
Wiederholungstest. Zusätzlich wurde die bereits validierte
dreistündige ICON-SWE-Verankerung für die Phasenentscheidung genutzt;
der GFS-Fall Freilingen +72 h (0,1 mm, vorher PTYPE Regen, am Endpunkt
trocken, Feuchttemperatur und Boden positiv) erhält eine gekennzeichnete
Flüssigphasen-Bestschätzung. Entgegengesetzte benachbarte Festphase verhindert
diese Schätzung. 55 Einzelmodellintervalle bleiben ohne belastbare Phase,
nicht notwendigerweise 55 sichtbare App-Prognosen. Kein Fall mit explizitem
Flüssigcode und T2 ≤ −2 °C in dieser Stichprobe; Frostprofile werden
mit synthetischen Kontrollen geprüft, nicht als reale Fälle ausgegeben.

## Nachkontrolle in der veröffentlichten Live-App (16:18–16:20 MEZ)
Alle 56 Tageskarten Freilingen, Brockenplateau, Reykjavík und Athen trugen
bestehende Symbole, ohne Fragezeichen oder unbestimmte Niederschlagstexte.
Dabei wurde eine weitere, konkret sichtbare Inkonsistenz entdeckt:
Athen 28.12. „Leicht bewölkt“ mit dem Schlüssel 04_wolkig, Reykjavík 07.01.
„Stark bewölkt“ mit 06_bedeckt. Die zusammengefassten Nachtsymbole hatten
die feinere numerische Bewölkungsklasse beim Übergang zur Tageskarte
verloren. Die Nachkorrektur erhält die tatsächliche Klasse aus dem
vorher bereits korrekt bestimmten Wetterzustand; geprüft werden alle sechs
Himmelsklassen. Hochnebel/Dunst als Prognoseklasse nur bei geeigneter
Modellsichtweite bzw. tiefer Modellbewölkung; reine Feuchtesignale bleiben
separates Nebelpotenzial, die bestehende Risiko-/Warnlogik unverändert.

## Zusätzliche Regression: Tages-Schneemenge und Phasenmetadaten

Der nachgelagerte Neuschnee-Override konnte ab 1 cm allein Text und
Symbol zu „Regen und Schnee“ umstellen, obwohl die Phase weiterhin Regen
war. Testfall: vier disjunkte Sechsstundenabschnitte mit 10 mm Regen,
1,5 mm gleichzeitigem Schneeregen, 10 mm Regen, 10 mm Regen; 1–1,3 cm
Neuschnee. Die Mengen dürfen eine bereits diagnostizierte relevante Phase
hervorheben, aber keinen zeitlichen Regen-/Schneewechsel belegen. Bei
ausschließlich gleichzeitigem Schneeregen wird dessen tatsächliches
Symbol samt Phase und Intensität übernommen. Ein zeitlicher Wechsel
erfordert disjunkte diagnostizierte Phasen; unbekannte Phasen werden
nicht durch die Neuschneemenge erfunden. Die vorhandene Symbolbibliothek,
Mengenberechnung und Warnlogik bleiben unverändert.

Der erneute Vergleich der fünf gepinnten Originalpakete (2.119 Intervalle,
379 vollständige einzelmodellbezogene 24-Stunden-Fenster, davon 107 mit
mindestens 1 cm berechenbarem Neuschnee) einschließlich abgeleiteter
Neuschneespannen ergab keine geänderten Ergebnisse in dieser Stichprobe.
Der Fehler ist mit synthetischen Kontrollen nachgewiesen, nicht als
Anomalie eines konkreten veröffentlichten Ortsfalls.
