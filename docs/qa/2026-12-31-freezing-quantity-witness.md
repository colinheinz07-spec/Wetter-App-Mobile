# Gefrierender Niederschlag: unabhängige Modellmenge (2026-12-31)

## Reproduziertes Problem

Der bisherige Warndatensatz vom 31.12.2026 17:11:43 UTC
(immutable snapshot `9b3b1e24ece86b16a1670c3564340fe1aa5f3e1f`)
enthielt bereits bestätigte modellbasierte L2-Gefrierphasen, aber keine
positive exakte Menge in der bevorzugten Modellgrundlage. Das ist keine
fehlende Warnentscheidung und bedeutet auch nicht beobachtete Trockenheit.

Drei benachbarte geprüfte Punkte in Niederbayern für 01.01.2027
22–23 UTC (23–00 Uhr MEZ):

- 14.48 / 48.50: ICON-D2 WW 61→66, kumulierter Niederschlag 6.1→6.2 mm;
  exakter gefrierender Anteil nicht bestimmbar, Obergrenze 0.1 mm.
- 14.50 / 48.44 und 14.52 / 48.44: ICON-D2 WW 61→66,
  kumuliert 6.2→6.2 mm in der gespeicherten Modellauflösung.
- GFS06, für alle drei Projektionspunkte dieselbe native Rasterzelle:
  PTYPE 3 an beiden Intervallgrenzen, 4.8→4.9 mm, Bodentemperatur
  −0.6→−1.8 °C. Damit separat 0.1 mm im Modellintervall; das ist
  weder eine gemessene Menge noch eine Eisdicke oder ein Ereignistotal.

4. Punkt 8.34 / 47.12: 31.12.2026 18–21 UTC, D2-Gefrierphase nur
am Intervallende, 0.6 mm Gesamtniederschlag als Obergrenze; IFS06
1.4 mm als andere Modellobergrenze, kein unabhängiger exakter Betrag.
Keine erzwungene Bestimmung der Phase.

Die ursprünglichen öffentlich verfügbaren Modell-GRIB-Dateien des alten
D2-Laufs waren beim Rückblick nicht mehr erreichbar (HTTP 404). Die
reproduzierbare Evidenz stammt aus unveränderlichen veröffentlichten
**projizierten und gepackten** Original-Modellfeldern; sie darf nicht
als ungerundetes Originalfeld oder verifizierte Beobachtung gelten.
Die Quellen-Commits, Feldzeiten, SHA-256 und Rasterpunkte stehen in
`scripts/fixtures/freezing-quantity-source-20261231.json.gz`; unkomprimierter
SHA `fdb79bde57d45decec37654aa3f6ce68ee0591f7f45cdb658d4ba92bbed6ce91`.
Das UI-Testpaket wird vom echten Producer aus diesen Werten erzeugt;
die künstliche Grid-Form im Test repräsentiert die vier unabhängigen
Beispielspalten und ist keine geografische Abbildung.

## Korrektur

Bestehende Warnmatrix, bevorzugte Modellgrundlage, Mengenobergrenze,
Bodentemperatur und Warnzeitraum bleiben unverändert. Nur bei fehlender
oder auf 0 gerundeter Primärmenge wird ein weiterer tatsächlich
beteiligter, unabhängiger Modellbeitrag für genau dasselbe native
Zeitintervall gespeichert, sofern die vorhandene Phasendiagnose und
eine positive, darstellbare Menge sowie eine Bodentemperatur ≤ 0 °C
vorliegen. Diese Bedingung ist ausschließlich ein konservativer
Nachweis für die Zusatzangabe, keine Warnschwelle. Keine Addition
unterschiedlicher Modelle, keine Ersatzmenge aus Warnstufen.

Detailpaket: optionale atomare Menge/Modellquellenindex/Bodentemperatur.
Bei Platzmangel wird dieser zusätzliche Nachweis als Einheit vor
bestehenden Mengen, Zeitscheiben und Obergrenzen entfernt.
Karte und Ortswarnungsnotiz benutzen dieselbe bereits bestehende
Ereigniszusammenfassung. Bei mehreren Intervallen wird der stärkste
Einzelmodellnachweis mit seinem tatsächlichen Intervall gezeigt, nicht
aufsummiert. Primärlücken bleiben in der Qualitätsprüfung sichtbar;
ein gesonderter zusätzlicher Indikator erfasst unabhängige Belege.
Vorzeichen und Niederschlagseinheiten unverändert.

## Validierung

- Reale vier Punkte: drei zusätzliche Belege 0.1 l/m² in 1 h, der
  Alpine Fall bleibt ausdrücklich nur quantifizierbare Obergrenze.
- Vergleich vor/nach: alle bisherigen Warncodes, Mengen und sonstigen
  serialisierten Felder in den beiden Replays identisch.
- Kontrollen: bereits positive Primärmenge, andere Phase, derselbe
  Modellfamilienbeitrag, warmes Modellgelände, auf 0 gerundeter Trace,
  unvollständiges Quellenfeld, zukünftiger Quelllauf, Transportlimit.
- Kein tatsächlicher gefrierender Niederschlag nachgewiesen; keine
  Eisaufbau- oder Fahrbahnbeobachtung simulieren.

**Status:** Lokaler Kandidat, noch kein produktiver Daten- oder UI-Nachweis.

## Zweiter tatsächlicher operativer Zyklus 18:11:29 UTC

Snapshot `472f5a0968d5401e57cbd6e16ebe49f9ed49f13b`
enthält 16 L2-Zelle-Zeitfenster mit fehlender oder Null-Primärmenge
(13 Stundenwerte, drei dreistündige Werte). Die vollständige
Stichprobe dieser 16 betroffenen Zellen stammt aus drei Detailkacheln
(1-4, 6-1, 7-1) und den zugehörigen gepackten Quellen (D2-15,
EU12, IFS-Short06 und GFS06). Der bisherige Produzent und der neue
Kandidat reproduzieren Code 12 und jede Primärmenge unverändert.

- 13 Fälle hatten bereits eine positive, klar begrenzte primäre
  Niederschlagsobergrenze.
- Ein Fall (14.48 / 48.50, 22–23 UTC) hat zusätzlich den exakten
  unabhängigen GFS-Modellwert 0.1 mm.
- Drei Fälle (13.88 / 48.54; 13.80 / 48.64; 13.82 / 48.64;
  21–22 UTC) hatten eine gepackte D2-Nullmenge, aber in GFS noch
  eine positive Gesamtobergrenze 0.1 mm bei unklarem Gefrieranteil.
  Die zusätzliche kompakte Kennung `Bound` speichert diesen
  Unterschied ausdrücklich. Eine exakte positive Menge hat immer
  Vorrang vor einer optionalen Obergrenze.
- Damit tragen alle 16 Stichproben einen positiven Modellwert **oder
  eine ausdrücklich gekennzeichnete Obergrenze**, aber 15 bleiben
  ohne exakten positiven Gefrieranteil. Keine dieser 16 Zellenzeiten
  wird als beobachtete Eisauflage dargestellt.

Reproduzierbare Quellen und genaue Stichproben:
`scripts/fixtures/freezing-quantity-current-20261231.json.gz`
(SHA-256 unkomprimiert
`83606d753171b1ceb22cbe0b41d562b728a864a798d4de28686de47e9777e89b`).
Die ergänzende Audit-Metrik ist getrennt von den vorbestehenden
Primärlücken. Sie kennzeichnet keine fehlende Gesamt-Ereignissumme als
vollständig. Die GUI prüft in realen Fällen beide Arten der Menge
und die identischen Zeitfenster in Karte und Ortswarnungsnotiz.
