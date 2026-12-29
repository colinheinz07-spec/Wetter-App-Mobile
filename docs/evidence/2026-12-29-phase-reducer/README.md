# P0: Gemischter Prognoseabschnitt – verlorener Unknown-Akkumulator

**Inaktiver Änderungsvorschlag, nicht produktiv.** Basis Mobile `857056f45ea6ac94daef387ce3120a67c44bad76`, Release #44.

## Tatsächlicher Browserbefund

Am 29.12.2026 gegen 04:34 MEZ, Freilingen, 14-Tage-Prognose, Freitag 01.01.2027, Nacht 00:00–06:00 MEZ: 2 °C, Gesamt 0–0,5 mm (Detail ca. 0,36 mm), Neuschnee 0–0,5 cm. Abschnittskarte und Überschrift zeigten „Phasendaten fehlen“ / Gedankenstrich; dieselbe Detailansicht wies hingegen „Niederschlagsart: Regen und Schnee“ aus. Quellen: ICON-EU und IFS-Snow-Wasseräquivalent, 1,77 von 3 gewichteten nassen Modellfamilien; alle drei Läufe 28.12., 19:00 MEZ (18 UTC). Dies ist ein zukünftiger regulärer Konsensabschnitt, nicht der schon separat behobene geschlossene historische Abschnitt (#205).

## Reproduzierbare Originaldaten

`fixture.json` enthält aus drei unveränderlichen Wetter-App-Commits dekodierte Zellen, Original-Hashes und unabhängig abgerufene GFS-DE-Felder. UTC-Zeitraum 31.12.23:00–01.01.05:00, Leads +77…+83 des 18-UTC-Laufs:

- ICON-EU: 6-h native leads +78→+84: 0,5 mm Wasser, 0,1 mm Schnee-Wasseräquivalent. 5/6 des nativen Zeitfensters.
- IFS-short (native 0,25° Ersatzlauf): +72→+78 1,7 mm Wasser, 0,7 mm Schnee-Wasseräquivalent, expliziter flüssiger Endpunkt; 1/6 des Fensters. +78→+84 0,1 mm Wasser, kein zusätzlicher Schnee-Wasseranteil; 5/6.
- GFS-DE: 1-h native Leads +77→+83, 4,5→4,8 mm kumuliertes Wasser; positive Schritte +80 und +82 ptype 5 (Schnee).

Nach derselben Fensterbeschneidung und Familiengewichtung (je 1/3) wie in `consensusPeriod`: Gesamt 0,361111 mm, Gewinner `mixed_interval`, gewichteter Score 1,772727. Die ursprüngliche Klassifizierung bleibt „Regen und Schnee“. Der separate repräsentative Anzeigealgorithmus soll anhand der Gewinner-Wasseranteile den vorherrschenden konkreten Phasencode bestimmen: 0,166667 mm flüssig, 0,066667 mm fest, 0 mm unbekannt. Die übrigen Modellbeiträge werden nicht plötzlich zu gemessenem oder sicherem Regen umgedeutet; es bleibt eine Mischung mit abweichenden Modellfamilien. Diese Teilmenge ist nur die Gewinner-Wasserbilanz, nicht die Gesamt-Niederschlagsmenge.

## Technische Ursache und Korrektur

In `forecastIcon`, L3104, gibt der Reducer bei einem gültigen Schneeanteil ein neues Objekt mit nur `rain` und `snow` zurück. Das initialisierte `unknown` geht verloren. `Math.max(... ) > undefined` ergibt immer false; spätere unbekannte Anteile können NaN werden. Das bekannte `mixed_interval` erreicht `representativeWeatherDisplay` ohne repräsentative Phase, die fälschlich das Fragezeichen-/Datenlückensymbol zurückgibt. Die konkrete Korrektur erhält das bisherige Objekt mit `...q` einschließlich `unknown`; keine meteorologische Schwelle, Schätzung, Quelle, Symbolvariante, Warn- oder Push-Regel wird geändert. Auch das bestehende Unknown-Verhalten bei unzureichender Dominanz bleibt erhalten.

Patch `phase-reducer.patch`; Base SHA-256 `51507236c61ccf4068e9bb711c2a90b6220637605403040fffdadf9a33243a97`, 728633 Bytes. Kandidat SHA-256 `4c47a80d28e56c31b9e65cf575acb42ab7ae0360fb867e24a3176aa9fc7c3801`, 728638 Bytes.

## Regression

Vom Repo-Wurzelverzeichnis: `node docs/evidence/2026-12-29-phase-reducer/test-phase-reducer.cjs assets/app.js`. Das Skript extrahiert die tatsächlichen Forecast- und Anzeige-Funktionen; ein lokaler Frame-Accessor liest die dekodierten Modellzellen aus dem Fixture. Randbedingungen (kalte Schichten und Nebel) greifen in den positiven Originalintervallen nicht; die Test-Umgebung ist kein meteorologisches Ersatzmodell und lädt keine Daten nach. Erwartet: Original reproduziert exakt 0,361111 mm, „Regen und Schnee“ mit Score 1,77 von 3 und Anzeige „Phasendaten fehlen“; Kandidat zeigt „Leichter Regen“ / `12_regen_2` bei erhaltenem `mixed_interval`, gleicher Intensität und Quellen. 16 weitere kontrollierte Assertions umfassen Dominanz, unbekannte Anteile in beiden Reihenfolgen, nicht ausreichende Dominanz, fehlende Phase, unabhängigen Gleichstand, bisherigen Primärentscheid sowie unveränderte Nicht-Misch-Klassifikationen. Die Kontrollfälle sind synthetische Eingaben der Klassifizierungsfunktionen, keine zusätzlichen historischen Ereignisse.

Die isolierten Original- und Kontrollreplays wurden ausgeführt und bestanden. Eine Veröffentlichung, Prüfung des gesamten Browserpfads mit Kandidat und alle bestehenden CI-Tests sind noch offen. Das 14-Tage-Datenhorizont-/IST-Stale-Problem ist davon getrennt; die Korrektur erfindet keine fehlenden Wetterwerte.
