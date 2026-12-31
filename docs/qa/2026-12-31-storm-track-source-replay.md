# 31.12.2026: reale KONRAD3D-Zellen und Push-Ereignisabgrenzung

## Reale Eingangsdaten

DWD KONRAD3D, sechs Original-XML-Dateien aus https://opendata.dwd.de/weather/radar/konrad3d/ (15:50–16:15 UTC); die unveränderten Originalbytes liegen im komprimierten Prüfdatensatz `scripts/fixtures/konrad-20261231/source-1550-1615.json.gz`. Die Original-MCD-Datei 16:05 UTC ist dort ebenfalls enthalten. Der 16:05-KONRAD-Scan wurde laut DWD-Verzeichnis um 16:09:57 UTC bereitgestellt. Veröffentlichung des WetterNah-Zellpakets: Git-Ref `76d817ab7ab51bf7a41ebb7ac25694aede12af30`. Die erneute Dekodierung der Original-XML mit dem ursprünglichen Erstellungszeitpunkt reproduziert den gesamten Paketinhalt einschließlich Zeiten, Diagnostik und Geometrien exakt.

| Zell-ID | Blitze / 5 Minuten | Hail / Rain / Gust (DWD-Flag) | Geschätztes Regenpotenzial / 60 min | Geschätzte maximale Böe |
| --- | ---: | --- | --- | --- |
| 2026123115500000000000 | 2 | 1 / 0 / 0 | 5,52 mm | 50,884 km/h |
| 2026123116050000000000 | 2 | 0 / 0 / 1 | 3,10 mm | 66,144 km/h |
| 2026123115550000000000 | 4 | 0 / 0 / 1 | 2,49 mm | 66,348 km/h |

Die drei Zellen sind am Messzeitpunkt blitzbestätigt. Hagelsignal (1,1875 km²) beziehungsweise Böenpotenziale sind Zell-Produktdiagnosen, keine nachgewiesenen Bodenschäden, Hagelgrößen oder Messböen am Zellzentrum. DWD-Flag ist keine unabhängig bestätigte WetterNah-Warnstufe. MCD 16:05 UTC enthält ein nicht räumlich verbundenes Objekt bei 13,471798° E / 52,856343° N. Die unabhängige Originaldatei hat SHA-256 `f997e0ea5d3b3692422a124a11c4f7af912c3051b88bb5ceb439554e0a38fdc9`. Keine Zuordnung nur nach Zeit und kein Tornadonachweis.

Der spätere, um 16:12:48 UTC erzeugte Modell-Warnsnapshot `d4d3d962bc7040f5543df72ba9f8b7694230118a` enthielt an den drei Zellzentren keine aktive Modellwarnung für Gewitter, Hagel, Starkregen oder Wind. Das ist keine Aussage über den lokalen Gefahrenzustand um 16:05. Die ebenfalls später veröffentlichte RY-Stundensumme (15:10–16:10 UTC) am jeweiligen Zellzentrum war 2,94 / 2,04 / 2,09 mm; RW hat ein anderes Zeitfenster und darf nicht darauf addiert werden. Nächste SYNOP-Berichte liefern keine zeitlich und räumlich eindeutigen Bodenmessungen innerhalb der Zellen. Keine Bestätigung einer warnwürdigen Böe oder Hagelgröße behauptet.

## Reale Zugbahnvalidierung

Nur eindeutige DWD-Zellidentitäten über sämtliche aufeinanderfolgenden 5-Minuten-Scans: explizite gleiche Vorgänger-ID, 100 % Zuordnungsangabe und keine Zellteilung/Verschmelzung. Eine nicht mehr beobachtete oder neu identifizierte Zelle wird nicht nach Nähe erzwungen. Distanz zwischen prognostiziertem und nachfolgend tatsächlich vom selben Produkt analysiertem Zellzentrum (Haversine):

| Vorhersagehorizont | Paare | Nicht zuordenbar | Mittlere Abweichung | Maximum |
| --- | ---: | ---: | ---: | ---: |
| 5 min | 8 | 3 | 1,265 km | 3,012 km |
| 10 min | 6 | 3 | 2,808 km | 5,965 km |
| 15 min | 4 | 2 | 4,711 km | 6,608 km |
| 20 min | 2 | 2 | 5,509 km | 7,128 km |
| 25 min | 0 | 2 | — | — |

Im 16:10-Scan hatten die beiden weiter verfolgten Zellen kein aktuelles Blitzsignal; beide hatten um 16:05 Blitze, und eine zeigte um 16:15 wieder Blitzaktivität. Ein einzelner fehlender Blitz in einem Scan ist keine Entwarnung. Die kleine Stichprobe aus einer Winterlage ist kein Gütenachweis für Gewittervorwarnung, Ankunftszeit, 60-/120-Minuten-Prognose, POD/FAR oder schwere sommerliche Systeme. Nicht zuordenbare Fälle werden sichtbar mitgezählt. 

## Reproduzierter Push-Codefehler und Änderung (nicht live)

In der bisherigen Push-Entscheidung `stormEvents()` entstehen bei einer blitzbestätigten Zelle mit qualifizierenden Begleiterscheinungs-Flags nebeneinander die Ereigniskategorien `storm`, `stormrain`, `rain`, `hail`, `stormwind`, `wind`. `selectEvents()` beseitigt nur Duplikate derselben Kategorie. Der mechanische Kontrolltest hat die bisherigen sechs Meldungen auf einer ausdrücklich synthetisch verschärften Kopie einer realen Zelle reproduziert. Das ist kein Nachweis eines realen L2-Hagelereignisses und kein tatsächlich ausgelöster Push; Push bleibt deaktiviert.

Die Korrektur fasst nur die zuvor in demselben Funktionsaufruf aus genau demselben KONRAD-Objekt gebildeten, ohnehin qualifizierten Begleitkomponenten unter dem vorhandenen Gewitterereignis mit bisheriger Maximalstufe und unverändertem Zeitraum zusammen. Ursprüngliche Komponenten, Stufen, Texte und Zeitfenster bleiben als Nachweis erhalten. Unabhängige Modellwarnungen werden nicht wegen einer zeitlichen Überlappung unterdrückt. Eine Verschärfung löst im mechanischen Test weiterhin eine Meldung aus; Wiederholungen nicht. Die drei echten L1-Zellen bleiben ohne Push. Keine Warnschwelle, Vorlaufzeit, allgemeine Warnmatrix oder Aktivierung geändert.

Noch offen: physikalisch validierte Zuordnung von Radar-Gefahrenindikatoren zu WetterNah-Warnschwellen, belastbare lokale Ankunftszeiten und Ereignisidentität über Modell-/Zellwechsel, echte schwere Gewitter mit unabhängigen Bodenbeobachtungen, Gleichheit aller produktiven Warn- und Push-Pfade. Der vorhandene Backend-Produktionsstand ist separat versioniert; dieser Quellcodeentwurf ist keine produktive Veröffentlichung und keine Freigabe zur Aktivierung von Push.
