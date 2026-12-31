# Gesamtscore der Atlas-Regelerzeugung (Variante «Generieren»)

Erzeugt von `skripte-generieren/score-v10.mjs` (Aufruf `node skripte-generieren/score-v10.mjs --versionen v8,v9,v10`) und `skripte-generieren/score-app.mts` (K5), Stand 2026-11-01. Logik aus `pruefe-v8.mjs` übernommen (Kopie Z. 33-616: Lesen, Reparatur C1, Analyse; Auswertung aus den Einzeldateien NN-rK.json dieses Ordners).

## Definition (Vorab-Festlegung, vor der Messung von v10; nicht nachträglich anpassen)

**Kerngrössen (K)** = Hauptwohnseite.grenzAbstand, AndereGebaeudeseite.grenzAbstand, gesamtHoehe, fassadenHoehe, Ausnuetzungsziffer, baumassenziffer, gebaeudeLaenge, gebaeudeBreite und (nur ab v10) lichteHoehe. Für v8 und v9 wurde lichteHoehe nicht abgefragt: die Zellen für lichteHoehe entfallen dort (8 statt 9 Kerngrössen).

| Komponente | Definition |
|---|---|
| K1 Format | Anteil der Teilantworten ohne Abruffehler, die ohne Reparatur lesbar sind UND deren Shapes alle im SHACL-Validator (strikt) Resultate liefern (C1 ∧ C3). Nenner = verwertbare Teilantworten. |
| K2 Abruf und Fläche | Anteil der Läufe, in denen alle Teile abruf «ok» haben UND die Fläche im Kopf gleich der amtlichen ist. |
| K3 Vollständigkeit | Anteil der Grössen der Version (klassenstreng, mit Klasse Kleinbaute/Anbaute bei gebaeudeAbstand und kleinbautenGrenzabstand), die eine Regel art «grund» oder einen keineRegel-Eintrag haben; nur Teile ohne Abruffehler. |
| K4 Kern-Konsistenz | Zellen = Parzelle × Kerngrösse mit mindestens 2 verwertbaren Läufen. Eine Zelle klappt, wenn in ALLEN verwertbaren Läufen (a) dieselbe Einstufung (Grundregel/keineRegel), (b) bei Grundregel derselbe Wert und dieselbe Vergleichsart, (c) dieselbe Fundstelle (normalisiert wie korrekturAuswerten). Gewicht des Ziels «immer klappen». |
| K5 App-Ausführbarkeit | Anteil der Kerngrössen-Grundregeln (pro Lauf), die der Normalisierer `normalisiereAtlasShapes` als klassischen Shape annimmt (nicht nichtAbgebildet, nicht mehrdeutig) UND die `validateAgainstShapes` gegen ein synthetisches Modell mit einem Verdikt ausführt (nicht «kein Grenzwert»). lichteHoehe ist in der App ein fester Sollwert («nicht abgebildet», feste Regel) und wird getrennt gezählt, nicht in K5. |

**Gesamtscore** = Mittelwert von K1 bis K5, gleichgewichtet; dazu die schwächste Komponente und die Zahl der Komponenten unter 90 %.

**Ziel:** Gesamtscore ≥ 90 % UND jede Komponente ≥ 90 %. (Projektteam: «Overall über 90 %; Shapes müssen funktionieren und Lösungen möglichst konsistent sein; Fokus auf Grenzabstand, Gesamthöhe, Fassadenhöhe, Ausnützungs-/Baumassenziffer, lichte Raumhöhe, Gebäudelänge/-breite: diese müssen immer klappen.»)

## Vorbehalte

- Der Mittelwert ist eine **Konvention**, keine statistische Grösse; die Gewichtung ist **gleich** (jede Komponente 20 %). Die Komponenten haben verschiedene Nenner (Teilantworten, Läufe, Grössen, Zellen, Grundregeln); der Mittelwert mittelt Anteile, nicht Einzelfälle.
- Die Zahlen messen **Beständigkeit und Ausführbarkeit, nicht Richtigkeit**: es gibt keinen Referenzwert «plan». Eine in allen Läufen gleiche falsche Antwort zählt als «klappt».
- Wilson-95-%-Intervalle gehen von unabhängigen Fällen aus; Teilantworten derselben Parzelle sind das nicht (gleiche BZO), die Intervalle sind daher zu eng.
- K4: eine Zelle «klappt» auch, wenn alle Läufe übereinstimmend «keineRegel» sagen (kein Wert, keine Fundstelle). Zellen mit weniger als 2 verwertbaren Läufen sind nicht beurteilbar und stehen nicht im Nenner.
- K5 prüft die Ausführbarkeit an einem synthetischen Modell (Werte aus atlasShapesNormalisieren.test.ts, ergänzt um baumassenziffer), nicht an einem echten IFC-Modell; ob Messwert und Grenzwert fachlich zusammenpassen, wird nicht geprüft.
- Fehlende Zahlen stehen als «n. b.» mit Grund; sie werden nicht geschätzt. Bei nicht bestimmbarer Komponente mittelt der Gesamtscore über die übrigen (ausgewiesen).

## Übersicht

| Version | K1 | K2 | K3 | K4 | K5 | Gesamt | schwächste | Komponenten < 90 % |
|---|---|---|---|---|---|---|---|---|
| v8 | 100.0 % (40/40) | 76.0 % (19/25) | 100.0 % (356/356) | 85.9 % (55/64) | 100.0 % (78/78) | **92.4 %** | K2 76.0 % | 2 |
| v9 | 100.0 % (50/50) | 100.0 % (25/25) | 99.6 % (448/450) | 90.0 % (72/80) | 100.0 % (100/100) | **97.9 %** | K4 90.0 % | 0 |
| v10 | 100.0 % (50/50) | 100.0 % (30/30) | 100.0 % (470/470) | 93.3 % (84/90) | 100.0 % (107/107) | **98.7 %** | K4 93.3 % | 0 |

## v8

- 25 Läufe (Parzelle × Wiederholung), 50 Teilantworten, davon 40 verwertbar (ohne Abruffehler); Teile 1/2, höchste Wiederholung je Teil: T1=r3, T2=r3
- lichteHoehe in dieser Version nicht abgefragt: die Zellen für lichteHoehe entfallen (8 statt 9 Kerngrössen).

| Komponente | x von n (p %) | Wilson 95 % | Ziel ≥ 90 % |
|---|---|---|---|
| K1 Format (C1 ∧ C3) | 40 von 40 (100.0 %) | 91.2–100.0 % | ja |
| K2 Abruf und Fläche | 19 von 25 (76.0 %) | 56.6–88.5 % | NEIN |
| K3 Vollständigkeit | 356 von 356 (100.0 %) | 98.9–100.0 % | ja |
| K4 Kern-Konsistenz | 55 von 64 (85.9 %) | 75.4–92.4 % | NEIN |
| K5 App-Ausführbarkeit | 78 von 78 (100.0 %) | 95.3–100.0 % | ja |

**Gesamtscore v8: 92.4 %** (Mittelwert von K1, K2, K3, K4, K5). Schwächste Komponente: K2 (76.0 %). Komponenten unter 90 %: 2 (K2, K4). Ziel (Gesamt ≥ 90 % und jede Komponente ≥ 90 %): NICHT erreicht.

### Regeln und Ausfälle

- **K1**: Teilantwort ohne Abruffehler: ohne Reparatur lesbar (C1) UND alle Shapes liefern im strikten Validator Resultate (C3 strikt, shapes = liefertResultate; 0 Shapes gilt als erfüllt, Zahl genannt)
- **K2**: Lauf = Parzelle × Wiederholung; alle erwarteten Teile (Wiederholung ≤ höchste Wiederholung des Teils in dieser Version) vorhanden mit abruf «ok» (kein Abruffehler, Kopf regel:abruf = ok) UND Kopffläche = amtliche Fläche (Toleranz 1 m², Teil 1)
- **K3**: Grössen der Version in Teilantworten ohne Abruffehler mit Regel art «grund» (klassenstreng; bei gebaeudeAbstand/kleinbautenGrenzabstand auch Klasse Kleinbaute/Anbaute) oder keineRegel-Eintrag (= abdeckung.proGroesse[].strengV7 von pruefe-v8.mjs)
- **K4**: Zelle = Parzelle × Kerngrösse mit ≥ 2 verwertbaren Läufen; klappt, wenn in allen verwertbaren Läufen gleiche Einstufung (Grundregel/keineRegel; «nichts» zählt als Nichtklappen), bei Grundregel gleicher Wert (Menge der Zahlwerte), gleiche Vergleichsart (max/min) und gleiche Fundstelle (Art./Abs./§-Tokens, wie korrekturAuswerten)
- **K5**: Kerngrössen-Grundregeln (je Lauf, verwertbare Teile; ohne lichteHoehe): vom Normalisierer normalisiereAtlasShapes als klassischer Shape angenommen (nicht mehrdeutig, Schwelle vorhanden) UND validateAgainstShapes liefert ein Verdikt (pruefumfang «geprueft»); lichteHoehe = fester Sollwert der App = nicht abgebildet, getrennt gezählt

- K1 nicht ohne Reparatur lesbar: keine; C3 strikt nicht alle Shapes: keine; C3 fehlt: keine; erfüllt ohne Shapes (0/0): 4
- K2 nicht erfüllt: 02-r1: T2 Abruffehler; 02-r2: T1 Abruffehler, T2 Abruffehler, Fläche null (null statt 1143); 02-r3: T1 Abruffehler, T2 Abruffehler, Fläche null (null statt 1143); 05-r1: T1 Abruffehler, T2 Abruffehler, Fläche null (null statt 2515); 05-r2: T2 Abruffehler; 05-r3: T1 Abruffehler, T2 Abruffehler, Fläche null (null statt 2515)
- K3 fehlende Grössen (0): keine
- K5: von 78 Kerngrössen-Grundregeln angenommen 78, ausgeführt 78; lichteHoehe-Grundregeln (feste Regel, nicht abgebildet, nicht in K5): 0

### K4 Kern-Konsistenz je Kerngrösse

| Kerngrösse | Teil | Zellen klappen | davon Grundregel / keineRegel | nicht beurteilbar (< 2 verwertbar) | Ursachen des Nichtklappens |
|---|---|---|---|---|---|
| Hauptwohnseite.grenzAbstand | 1 | 4 von 8 (50.0 %) | 3 / 1 | 2 | Fundstelle (normalisiert) wechselt: 3; Einstufung (Grundregel/keineRegel) wechselt: 1 |
| AndereGebaeudeseite.grenzAbstand | 1 | 5 von 8 (62.5 %) | 4 / 1 | 2 | Fundstelle (normalisiert) wechselt: 2; Einstufung (Grundregel/keineRegel) wechselt: 1 |
| Gebaeude.gesamtHoehe | 1 | 8 von 8 (100.0 %) | 0 / 8 | 2 | – |
| Gebaeude.fassadenHoehe | 1 | 7 von 8 (87.5 %) | 6 / 1 | 2 | Einstufung (Grundregel/keineRegel) wechselt: 1 |
| Grundstueck.Ausnuetzungsziffer | 1 | 8 von 8 (100.0 %) | 0 / 8 | 2 | – |
| Grundstueck.baumassenziffer | 1 | 8 von 8 (100.0 %) | 4 / 4 | 2 | – |
| Gebaeude.gebaeudeLaenge | 2 | 7 von 8 (87.5 %) | 3 / 4 | 2 | Einstufung (Grundregel/keineRegel) wechselt: 1 |
| Gebaeude.gebaeudeBreite | 2 | 8 von 8 (100.0 %) | 1 / 7 | 2 | – |
| lichteHoehe | – | entfällt | – | – | in dieser Version nicht abgefragt |

### K4 Kern-Konsistenz je Parzelle

| Parzelle | Gemeinde | Zellen klappen | nicht beurteilbar |
|---|---|---|---|
| 01 | Hüttikon | 6 von 8 (75.0 %) | 0 |
| 02 | Egg | n. b. | 8 |
| 03 | Meilen | 7 von 8 (87.5 %) | 0 |
| 04 | Bassersdorf | 6 von 8 (75.0 %) | 0 |
| 05 | Lindau | n. b. | 8 |
| 06 | Niederhasli | 7 von 8 (87.5 %) | 0 |
| 07 | Zell (ZH) | 8 von 8 (100.0 %) | 0 |
| 08 | Fällanden | 5 von 8 (62.5 %) | 0 |
| 09 | Russikon | 8 von 8 (100.0 %) | 0 |
| 10 | Obfelden | 8 von 8 (100.0 %) | 0 |

Zellen, die nicht klappen (9): 01 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 01 AndereGebaeudeseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 03 Gebaeude.gebaeudeLaenge: Einstufung (Grundregel/keineRegel) wechselt; 04 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 04 AndereGebaeudeseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 06 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 08 Hauptwohnseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 08 AndereGebaeudeseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 08 Gebaeude.fassadenHoehe: Einstufung (Grundregel/keineRegel) wechselt

Nicht beurteilbar: 02 Hauptwohnseite.grenzAbstand (1 verwertbar); 02 AndereGebaeudeseite.grenzAbstand (1 verwertbar); 02 Gebaeude.gesamtHoehe (1 verwertbar); 02 Gebaeude.fassadenHoehe (1 verwertbar); 02 Grundstueck.Ausnuetzungsziffer (1 verwertbar); 02 Grundstueck.baumassenziffer (1 verwertbar); 02 Gebaeude.gebaeudeLaenge (0 verwertbar); 02 Gebaeude.gebaeudeBreite (0 verwertbar); 05 Hauptwohnseite.grenzAbstand (1 verwertbar); 05 AndereGebaeudeseite.grenzAbstand (1 verwertbar); 05 Gebaeude.gesamtHoehe (1 verwertbar); 05 Gebaeude.fassadenHoehe (1 verwertbar); 05 Grundstueck.Ausnuetzungsziffer (1 verwertbar); 05 Grundstueck.baumassenziffer (1 verwertbar); 05 Gebaeude.gebaeudeLaenge (0 verwertbar); 05 Gebaeude.gebaeudeBreite (0 verwertbar)

### K5 je Kerngrösse (ausgeführt von Grundregeln)

- Hauptwohnseite.grenzAbstand: 18 von 18
- AndereGebaeudeseite.grenzAbstand: 18 von 18
- Gebaeude.gesamtHoehe: keine Grundregel in den Läufen
- Gebaeude.fassadenHoehe: 18 von 18
- Grundstueck.Ausnuetzungsziffer: 1 von 1
- Grundstueck.baumassenziffer: 12 von 12
- Gebaeude.gebaeudeLaenge: 9 von 9
- Gebaeude.gebaeudeBreite: 2 von 2

## v9

- 25 Läufe (Parzelle × Wiederholung), 50 Teilantworten, davon 50 verwertbar (ohne Abruffehler); Teile 1/2, höchste Wiederholung je Teil: T1=r3, T2=r3
- lichteHoehe in dieser Version nicht abgefragt: die Zellen für lichteHoehe entfallen (8 statt 9 Kerngrössen).

| Komponente | x von n (p %) | Wilson 95 % | Ziel ≥ 90 % |
|---|---|---|---|
| K1 Format (C1 ∧ C3) | 50 von 50 (100.0 %) | 92.9–100.0 % | ja |
| K2 Abruf und Fläche | 25 von 25 (100.0 %) | 86.7–100.0 % | ja |
| K3 Vollständigkeit | 448 von 450 (99.6 %) | 98.4–99.9 % | ja |
| K4 Kern-Konsistenz | 72 von 80 (90.0 %) | 81.5–94.8 % | ja |
| K5 App-Ausführbarkeit | 100 von 100 (100.0 %) | 96.3–100.0 % | ja |

**Gesamtscore v9: 97.9 %** (Mittelwert von K1, K2, K3, K4, K5). Schwächste Komponente: K4 (90.0 %). Komponenten unter 90 %: 0. Ziel (Gesamt ≥ 90 % und jede Komponente ≥ 90 %): ERREICHT.

### Regeln und Ausfälle

- **K1**: Teilantwort ohne Abruffehler: ohne Reparatur lesbar (C1) UND alle Shapes liefern im strikten Validator Resultate (C3 strikt, shapes = liefertResultate; 0 Shapes gilt als erfüllt, Zahl genannt)
- **K2**: Lauf = Parzelle × Wiederholung; alle erwarteten Teile (Wiederholung ≤ höchste Wiederholung des Teils in dieser Version) vorhanden mit abruf «ok» (kein Abruffehler, Kopf regel:abruf = ok) UND Kopffläche = amtliche Fläche (Toleranz 1 m², Teil 1)
- **K3**: Grössen der Version in Teilantworten ohne Abruffehler mit Regel art «grund» (klassenstreng; bei gebaeudeAbstand/kleinbautenGrenzabstand auch Klasse Kleinbaute/Anbaute) oder keineRegel-Eintrag (= abdeckung.proGroesse[].strengV7 von pruefe-v8.mjs)
- **K4**: Zelle = Parzelle × Kerngrösse mit ≥ 2 verwertbaren Läufen; klappt, wenn in allen verwertbaren Läufen gleiche Einstufung (Grundregel/keineRegel; «nichts» zählt als Nichtklappen), bei Grundregel gleicher Wert (Menge der Zahlwerte), gleiche Vergleichsart (max/min) und gleiche Fundstelle (Art./Abs./§-Tokens, wie korrekturAuswerten)
- **K5**: Kerngrössen-Grundregeln (je Lauf, verwertbare Teile; ohne lichteHoehe): vom Normalisierer normalisiereAtlasShapes als klassischer Shape angenommen (nicht mehrdeutig, Schwelle vorhanden) UND validateAgainstShapes liefert ein Verdikt (pruefumfang «geprueft»); lichteHoehe = fester Sollwert der App = nicht abgebildet, getrennt gezählt

- K1 nicht ohne Reparatur lesbar: keine; C3 strikt nicht alle Shapes: keine; C3 fehlt: keine; erfüllt ohne Shapes (0/0): 2
- K2 nicht erfüllt: keine
- K3 fehlende Grössen (2): 03-r1 T2 Gebaeude.giebelFassadenHoehe; 03-r1 T2 Gebaeude.gebaeudeBreite
- K5: von 100 Kerngrössen-Grundregeln angenommen 100, ausgeführt 100; lichteHoehe-Grundregeln (feste Regel, nicht abgebildet, nicht in K5): 0

### K4 Kern-Konsistenz je Kerngrösse

| Kerngrösse | Teil | Zellen klappen | davon Grundregel / keineRegel | nicht beurteilbar (< 2 verwertbar) | Ursachen des Nichtklappens |
|---|---|---|---|---|---|
| Hauptwohnseite.grenzAbstand | 1 | 7 von 10 (70.0 %) | 6 / 1 | 0 | Fundstelle (normalisiert) wechselt: 1; Einstufung (Grundregel/keineRegel) wechselt: 2 |
| AndereGebaeudeseite.grenzAbstand | 1 | 7 von 10 (70.0 %) | 6 / 1 | 0 | Fundstelle (normalisiert) wechselt: 1; Einstufung (Grundregel/keineRegel) wechselt: 2 |
| Gebaeude.gesamtHoehe | 1 | 10 von 10 (100.0 %) | 0 / 10 | 0 | – |
| Gebaeude.fassadenHoehe | 1 | 9 von 10 (90.0 %) | 8 / 1 | 0 | Einstufung (Grundregel/keineRegel) wechselt: 1 |
| Grundstueck.Ausnuetzungsziffer | 1 | 10 von 10 (100.0 %) | 1 / 9 | 0 | – |
| Grundstueck.baumassenziffer | 1 | 10 von 10 (100.0 %) | 5 / 5 | 0 | – |
| Gebaeude.gebaeudeLaenge | 2 | 10 von 10 (100.0 %) | 6 / 4 | 0 | – |
| Gebaeude.gebaeudeBreite | 2 | 9 von 10 (90.0 %) | 1 / 8 | 0 | in mindestens einem Lauf weder Grundregel noch keineRegel: 1 |
| lichteHoehe | – | entfällt | – | – | in dieser Version nicht abgefragt |

### K4 Kern-Konsistenz je Parzelle

| Parzelle | Gemeinde | Zellen klappen | nicht beurteilbar |
|---|---|---|---|
| 01 | Hüttikon | 8 von 8 (100.0 %) | 0 |
| 02 | Egg | 6 von 8 (75.0 %) | 0 |
| 03 | Meilen | 7 von 8 (87.5 %) | 0 |
| 04 | Bassersdorf | 8 von 8 (100.0 %) | 0 |
| 05 | Lindau | 8 von 8 (100.0 %) | 0 |
| 06 | Niederhasli | 8 von 8 (100.0 %) | 0 |
| 07 | Zell (ZH) | 8 von 8 (100.0 %) | 0 |
| 08 | Fällanden | 5 von 8 (62.5 %) | 0 |
| 09 | Russikon | 6 von 8 (75.0 %) | 0 |
| 10 | Obfelden | 8 von 8 (100.0 %) | 0 |

Zellen, die nicht klappen (8): 02 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 02 AndereGebaeudeseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 03 Gebaeude.gebaeudeBreite: in mindestens einem Lauf weder Grundregel noch keineRegel; 08 Hauptwohnseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 08 AndereGebaeudeseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 08 Gebaeude.fassadenHoehe: Einstufung (Grundregel/keineRegel) wechselt; 09 Hauptwohnseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 09 AndereGebaeudeseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt

### K5 je Kerngrösse (ausgeführt von Grundregeln)

- Hauptwohnseite.grenzAbstand: 21 von 21
- AndereGebaeudeseite.grenzAbstand: 21 von 21
- Gebaeude.gesamtHoehe: keine Grundregel in den Läufen
- Gebaeude.fassadenHoehe: 22 von 22
- Grundstueck.Ausnuetzungsziffer: 3 von 3
- Grundstueck.baumassenziffer: 14 von 14
- Gebaeude.gebaeudeLaenge: 17 von 17
- Gebaeude.gebaeudeBreite: 2 von 2

## v10

- 30 Läufe (Parzelle × Wiederholung), 50 Teilantworten, davon 50 verwertbar (ohne Abruffehler); Teile 1/2, höchste Wiederholung je Teil: T1=r3, T2=r2

| Komponente | x von n (p %) | Wilson 95 % | Ziel ≥ 90 % |
|---|---|---|---|
| K1 Format (C1 ∧ C3) | 50 von 50 (100.0 %) | 92.9–100.0 % | ja |
| K2 Abruf und Fläche | 30 von 30 (100.0 %) | 88.6–100.0 % | ja |
| K3 Vollständigkeit | 470 von 470 (100.0 %) | 99.2–100.0 % | ja |
| K4 Kern-Konsistenz | 84 von 90 (93.3 %) | 86.2–96.9 % | ja |
| K5 App-Ausführbarkeit | 107 von 107 (100.0 %) | 96.5–100.0 % | ja |

**Gesamtscore v10: 98.7 %** (Mittelwert von K1, K2, K3, K4, K5). Schwächste Komponente: K4 (93.3 %). Komponenten unter 90 %: 0. Ziel (Gesamt ≥ 90 % und jede Komponente ≥ 90 %): ERREICHT.

### Regeln und Ausfälle

- **K1**: Teilantwort ohne Abruffehler: ohne Reparatur lesbar (C1) UND alle Shapes liefern im strikten Validator Resultate (C3 strikt, shapes = liefertResultate; 0 Shapes gilt als erfüllt, Zahl genannt)
- **K2**: Lauf = Parzelle × Wiederholung; alle erwarteten Teile (Wiederholung ≤ höchste Wiederholung des Teils in dieser Version) vorhanden mit abruf «ok» (kein Abruffehler, Kopf regel:abruf = ok) UND Kopffläche = amtliche Fläche (Toleranz 1 m², Teil 1)
- **K3**: Grössen der Version in Teilantworten ohne Abruffehler mit Regel art «grund» (klassenstreng; bei gebaeudeAbstand/kleinbautenGrenzabstand auch Klasse Kleinbaute/Anbaute) oder keineRegel-Eintrag (= abdeckung.proGroesse[].strengV7 von pruefe-v8.mjs)
- **K4**: Zelle = Parzelle × Kerngrösse mit ≥ 2 verwertbaren Läufen; klappt, wenn in allen verwertbaren Läufen gleiche Einstufung (Grundregel/keineRegel; «nichts» zählt als Nichtklappen), bei Grundregel gleicher Wert (Menge der Zahlwerte), gleiche Vergleichsart (max/min) und gleiche Fundstelle (Art./Abs./§-Tokens, wie korrekturAuswerten)
- **K5**: Kerngrössen-Grundregeln (je Lauf, verwertbare Teile; ohne lichteHoehe): vom Normalisierer normalisiereAtlasShapes als klassischer Shape angenommen (nicht mehrdeutig, Schwelle vorhanden) UND validateAgainstShapes liefert ein Verdikt (pruefumfang «geprueft»); lichteHoehe = fester Sollwert der App = nicht abgebildet, getrennt gezählt

- K1 nicht ohne Reparatur lesbar: keine; C3 strikt nicht alle Shapes: keine; C3 fehlt: keine; erfüllt ohne Shapes (0/0): 5
- K2 nicht erfüllt: keine
- K3 fehlende Grössen (0): keine
- K5: von 107 Kerngrössen-Grundregeln angenommen 107, ausgeführt 107; lichteHoehe-Grundregeln (feste Regel, nicht abgebildet, nicht in K5): 0

### K4 Kern-Konsistenz je Kerngrösse

| Kerngrösse | Teil | Zellen klappen | davon Grundregel / keineRegel | nicht beurteilbar (< 2 verwertbar) | Ursachen des Nichtklappens |
|---|---|---|---|---|---|
| Hauptwohnseite.grenzAbstand | 1 | 7 von 10 (70.0 %) | 5 / 2 | 0 | Fundstelle (normalisiert) wechselt: 2; Einstufung (Grundregel/keineRegel) wechselt: 1 |
| AndereGebaeudeseite.grenzAbstand | 1 | 7 von 10 (70.0 %) | 5 / 2 | 0 | Fundstelle (normalisiert) wechselt: 2; Einstufung (Grundregel/keineRegel) wechselt: 1 |
| Gebaeude.gesamtHoehe | 1 | 10 von 10 (100.0 %) | 0 / 10 | 0 | – |
| Gebaeude.fassadenHoehe | 1 | 10 von 10 (100.0 %) | 8 / 2 | 0 | – |
| Grundstueck.Ausnuetzungsziffer | 1 | 10 von 10 (100.0 %) | 1 / 9 | 0 | – |
| Grundstueck.baumassenziffer | 1 | 10 von 10 (100.0 %) | 5 / 5 | 0 | – |
| Gebaeude.gebaeudeLaenge | 1 | 10 von 10 (100.0 %) | 6 / 4 | 0 | – |
| Gebaeude.gebaeudeBreite | 1 | 10 von 10 (100.0 %) | 1 / 9 | 0 | – |
| Geschoss.lichteHoehe | 1 | 10 von 10 (100.0 %) | 0 / 10 | 0 | – |

### K4 Kern-Konsistenz je Parzelle

| Parzelle | Gemeinde | Zellen klappen | nicht beurteilbar |
|---|---|---|---|
| 01 | Hüttikon | 7 von 9 (77.8 %) | 0 |
| 02 | Egg | 7 von 9 (77.8 %) | 0 |
| 03 | Meilen | 9 von 9 (100.0 %) | 0 |
| 04 | Bassersdorf | 9 von 9 (100.0 %) | 0 |
| 05 | Lindau | 9 von 9 (100.0 %) | 0 |
| 06 | Niederhasli | 9 von 9 (100.0 %) | 0 |
| 07 | Zell (ZH) | 9 von 9 (100.0 %) | 0 |
| 08 | Fällanden | 9 von 9 (100.0 %) | 0 |
| 09 | Russikon | 7 von 9 (77.8 %) | 0 |
| 10 | Obfelden | 9 von 9 (100.0 %) | 0 |

Zellen, die nicht klappen (6): 01 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 01 AndereGebaeudeseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 02 Hauptwohnseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 02 AndereGebaeudeseite.grenzAbstand: Fundstelle (normalisiert) wechselt; 09 Hauptwohnseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt; 09 AndereGebaeudeseite.grenzAbstand: Einstufung (Grundregel/keineRegel) wechselt

### K5 je Kerngrösse (ausgeführt von Grundregeln)

- Hauptwohnseite.grenzAbstand: 22 von 22
- AndereGebaeudeseite.grenzAbstand: 22 von 22
- Gebaeude.gesamtHoehe: keine Grundregel in den Läufen
- Gebaeude.fassadenHoehe: 24 von 24
- Grundstueck.Ausnuetzungsziffer: 3 von 3
- Grundstueck.baumassenziffer: 15 von 15
- Gebaeude.gebaeudeLaenge: 18 von 18
- Gebaeude.gebaeudeBreite: 3 von 3
