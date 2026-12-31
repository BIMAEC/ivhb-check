# Abdeckung_IVHB: Fliesstext-Regeln zu Elementen des Vokabulars im JSON-LD

Erzeugt von skripte-generieren/abdeckung.mjs (Abschnitt 5, Code in abdeckung-ivhb.mjs). Rein strukturell, kein Vergleich mit dem BZO-Wortlaut. Vorgabe Projektteam: Nur Elemente der Harmonisierung (Vokabular), alle Ebenen (Gemeinde, Kanton, Bund); jede Regel aus Atlas' Fliesstext zu einem solchen Element muss im JSON-LD stehen.

**Nenner_IVHB** = Fliesstext-Regeln mit Zahlenwert und Element (Zuordnung: zuordnung-elemente.md), Element-Wert-Paare dedupliziert. «ausserhalb» (Themen ohne Element im Vokabular) steht nicht im Nenner und ist separat gezählt (Abschnitt 7). **gedeckt** = Shape mit gleichem Element (sh:path; bei grenzAbstand Zielklasse Hauptwohnseite bzw. Andere Seite; bei Gesamthöhe von Kleinbauten Zielklasse Kleinbaute/Anbaute) UND gleichem Wert (Toleranz wie abdeckung.md). **relativ** = Angabe wie «Erhöhung um 3 m»: gedeckt, wenn eine Shape desselben Elements den Wert Basis ± Delta trägt (Basis = absolute Referenzwerte desselben Elements im selben Referenzsatz; für giebelseitige Fassadenhöhe auch die Fassadenhöhe); eigene Kategorie, in «absolut» nicht enthalten. **Fundstelle** (Artikel gleich/abweichend) ist ein Zusatz, keine Bedingung. **alt** = alter Schlüssel (Wert + Artikel) auf denselben absoluten Regeln. **nur Pfad** = Element und Wert stimmen, die Zielklasse darf abweichen.

## 1. Abdeckung_IVHB je Lauf gegen ref-r1

| Lauf | Nenner_IVHB (abs. / rel.) | gedeckt absolut | gedeckt relativ | Fundstelle gleich / abweichend (von gedeckten) | Ebene gleich (von gedeckten) | alt (Wert+Artikel) auf abs. | gedeckt, Zielklasse egal | Shapes (davon Kanton) |
|---|---|---|---|---|---|---|---|---|
| v1-p03-r1 | 19 (16 / 3) | 11 von 16 | 0 von 3 | 11 / 0 (von 11) | 11 von 11 | 11 von 16 | 11 von 19 | 18 (0) |
| v1-p07-r1 | 25 (14 / 11) | 13 von 14 | 6 von 11 | 19 / 0 (von 19) | 17 von 19 | 14 von 14 | 19 von 25 | 28 (1) |
| v1-p09-r1 | 9 (9 / 0) | 6 von 9 | 0 von 0 | 6 / 0 (von 6) | 6 von 6 | 7 von 9 | 6 von 9 | 15 (2) |
| v2-p03-r1 | 19 (16 / 3) | 11 von 16 | 1 von 3 | 12 / 0 (von 12) | 12 von 12 | 11 von 16 | 12 von 19 | 20 (0) |
| v2-p07-r1 | 25 (14 / 11) | 11 von 14 | 5 von 11 | 15 / 1 (von 16) | 15 von 16 | 13 von 14 | 16 von 25 | 26 (0) |
| v2-p09-r1 | 9 (9 / 0) | 8 von 9 | 0 von 0 | 8 / 0 (von 8) | 8 von 8 | 9 von 9 | 8 von 9 | 17 (6) |
| v2-p03-r2 | 19 (16 / 3) | 10 von 16 | 0 von 3 | 10 / 0 (von 10) | 10 von 10 | 11 von 16 | 10 von 19 | 21 (0) |
| v2-p07-r2 | 25 (14 / 11) | 13 von 14 | 7 von 11 | 20 / 0 (von 20) | 18 von 20 | 13 von 14 | 20 von 25 | 28 (0) |
| v3-p03-r1 | 19 (16 / 3) | 11 von 16 | 0 von 3 | 11 / 0 (von 11) | 11 von 11 | 11 von 16 | 11 von 19 | 20 (0) |
| v3-p07-r1 | 25 (14 / 11) | 14 von 14 | 6 von 11 | 20 / 0 (von 20) | 18 von 20 | 14 von 14 | 20 von 25 | 25 (1) |
| v3-p09-r1 | 9 (9 / 0) | 6 von 9 | 0 von 0 | 6 / 0 (von 6) | 6 von 6 | 7 von 9 | 6 von 9 | 8 (0) |
| v4-p03-r1 | 19 (16 / 3) | 11 von 16 | 3 von 3 | 14 / 0 (von 14) | 14 von 14 | 11 von 16 | 14 von 19 | 23 (3) |
| v4-p07-r1 | 25 (14 / 11) | 13 von 14 | 7 von 11 | 20 / 0 (von 20) | 18 von 20 | 13 von 14 | 20 von 25 | 30 (1) |
| v4-p09-r1 | 9 (9 / 0) | 6 von 9 | 0 von 0 | 6 / 0 (von 6) | 6 von 6 | 7 von 9 | 6 von 9 | 8 (0) |
| v4-p03-r2 | 19 (16 / 3) | 13 von 16 | 1 von 3 | 14 / 0 (von 14) | 14 von 14 | 13 von 16 | 14 von 19 | 32 (9) |
| v4-p07-r2 | 25 (14 / 11) | 12 von 14 | 6 von 11 | 18 / 0 (von 18) | 16 von 18 | 13 von 14 | 18 von 25 | 27 (1) |
| v4-p09-r2 | 9 (9 / 0) | 8 von 9 | 0 von 0 | 8 / 0 (von 8) | 8 von 8 | 9 von 9 | 8 von 9 | 17 (6) |
| v5-p03-r1 | 19 (16 / 3) | 13 von 16 | 0 von 3 | 13 / 0 (von 13) | 13 von 13 | 13 von 16 | 13 von 19 | 18 (4) |
| v5-p07-r1 | 25 (14 / 11) | 14 von 14 | 7 von 11 | 21 / 0 (von 21) | 19 von 21 | 14 von 14 | 21 von 25 | 31 (1) |
| v5-p09-r1 | 9 (9 / 0) | 6 von 9 | 0 von 0 | 6 / 0 (von 6) | 6 von 6 | 6 von 9 | 6 von 9 | 10 (1) |

## 2. p03 und p07: gegen ref-r1, ref-r2, Vereinigung r1∪r2 und Kern (r1∩r2)

Gleiche Regel in r1 und r2 = gleiche Elemente, gleicher Wert (bzw. gleiche relative Angabe), gleiche Zielklasse. Kern = stabile Regeln, die in beiden Referenzläufen vorkommen.

| Lauf | gegen ref-r1 | gegen ref-r2 | gegen Vereinigung | gegen Kern |
|---|---|---|---|---|
| v1-p03-r1 | 11 von 16 abs.; 0 von 3 rel. | 12 von 14 abs.; 0 von 1 rel. | 12 von 17 abs.; 0 von 3 rel. | 11 von 13 abs.; 0 von 1 rel. |
| v1-p07-r1 | 13 von 14 abs.; 6 von 11 rel. | 14 von 20 abs.; 3 von 8 rel. | 14 von 20 abs.; 6 von 14 rel. | 13 von 14 abs.; 3 von 5 rel. |
| v2-p03-r1 | 11 von 16 abs.; 1 von 3 rel. | 12 von 14 abs.; 1 von 1 rel. | 12 von 17 abs.; 1 von 3 rel. | 11 von 13 abs.; 1 von 1 rel. |
| v2-p07-r1 | 11 von 14 abs.; 5 von 11 rel. | 12 von 20 abs.; 3 von 8 rel. | 12 von 20 abs.; 5 von 14 rel. | 11 von 14 abs.; 3 von 5 rel. |
| v2-p03-r2 | 10 von 16 abs.; 0 von 3 rel. | 10 von 14 abs.; 0 von 1 rel. | 10 von 17 abs.; 0 von 3 rel. | 10 von 13 abs.; 0 von 1 rel. |
| v2-p07-r2 | 13 von 14 abs.; 7 von 11 rel. | 14 von 20 abs.; 4 von 8 rel. | 14 von 20 abs.; 7 von 14 rel. | 13 von 14 abs.; 4 von 5 rel. |
| v3-p03-r1 | 11 von 16 abs.; 0 von 3 rel. | 12 von 14 abs.; 0 von 1 rel. | 12 von 17 abs.; 0 von 3 rel. | 11 von 13 abs.; 0 von 1 rel. |
| v3-p07-r1 | 14 von 14 abs.; 6 von 11 rel. | 15 von 20 abs.; 3 von 8 rel. | 15 von 20 abs.; 6 von 14 rel. | 14 von 14 abs.; 3 von 5 rel. |
| v4-p03-r1 | 11 von 16 abs.; 3 von 3 rel. | 12 von 14 abs.; 1 von 1 rel. | 12 von 17 abs.; 3 von 3 rel. | 11 von 13 abs.; 1 von 1 rel. |
| v4-p07-r1 | 13 von 14 abs.; 7 von 11 rel. | 14 von 20 abs.; 4 von 8 rel. | 14 von 20 abs.; 7 von 14 rel. | 13 von 14 abs.; 4 von 5 rel. |
| v4-p03-r2 | 13 von 16 abs.; 1 von 3 rel. | 14 von 14 abs.; 1 von 1 rel. | 14 von 17 abs.; 1 von 3 rel. | 13 von 13 abs.; 1 von 1 rel. |
| v4-p07-r2 | 12 von 14 abs.; 6 von 11 rel. | 17 von 20 abs.; 4 von 8 rel. | 17 von 20 abs.; 6 von 14 rel. | 12 von 14 abs.; 4 von 5 rel. |
| v5-p03-r1 | 13 von 16 abs.; 0 von 3 rel. | 14 von 14 abs.; 0 von 1 rel. | 14 von 17 abs.; 0 von 3 rel. | 13 von 13 abs.; 0 von 1 rel. |
| v5-p07-r1 | 14 von 14 abs.; 7 von 11 rel. | 19 von 20 abs.; 4 von 8 rel. | 19 von 20 abs.; 7 von 14 rel. | 14 von 14 abs.; 4 von 5 rel. |

## 3. Kurzfassung Version × Parzelle (absolut, k von n, dazu relativ; ref-r1 | Kern)

| Version | p03 | p07 | p09 |
|---|---|---|---|
| v1 | 11 von 16 (+0/3 rel.) \| 11 von 13 (+0/1 rel.) | 13 von 14 (+6/11 rel.) \| 13 von 14 (+3/5 rel.) | 6 von 9 (+0/0 rel.) \| kein Kern |
| v2-r1 | 11 von 16 (+1/3 rel.) \| 11 von 13 (+1/1 rel.) | 11 von 14 (+5/11 rel.) \| 11 von 14 (+3/5 rel.) | 8 von 9 (+0/0 rel.) \| kein Kern |
| v2-r2 | 10 von 16 (+0/3 rel.) \| 10 von 13 (+0/1 rel.) | 13 von 14 (+7/11 rel.) \| 13 von 14 (+4/5 rel.) | – |
| v3 | 11 von 16 (+0/3 rel.) \| 11 von 13 (+0/1 rel.) | 14 von 14 (+6/11 rel.) \| 14 von 14 (+3/5 rel.) | 6 von 9 (+0/0 rel.) \| kein Kern |
| v4-r1 | 11 von 16 (+3/3 rel.) \| 11 von 13 (+1/1 rel.) | 13 von 14 (+7/11 rel.) \| 13 von 14 (+4/5 rel.) | 6 von 9 (+0/0 rel.) \| kein Kern |
| v4-r2 | 13 von 16 (+1/3 rel.) \| 13 von 13 (+1/1 rel.) | 12 von 14 (+6/11 rel.) \| 12 von 14 (+4/5 rel.) | 8 von 9 (+0/0 rel.) \| kein Kern |
| v5 | 13 von 16 (+0/3 rel.) \| 13 von 13 (+0/1 rel.) | 14 von 14 (+7/11 rel.) \| 14 von 14 (+4/5 rel.) | 6 von 9 (+0/0 rel.) \| kein Kern |

## 4. Summen je Version (Parzellen zusammen; Nenner = Summe der Paare)

| Gruppe | Läufe | ref-r1: absolut | ref-r1: relativ | ref-r1 gesamt | Kern (p03, p07): absolut | Kern: gesamt | Vereinigung (p03, p07): gesamt |
|---|---|---|---|---|---|---|---|
| v1 | 3 | 30 von 39 | 6 von 14 | 36 von 53 | 24 von 27 (2 Läufe) | 27 von 33 | 32 von 54 |
| v2-r1 | 3 | 30 von 39 | 6 von 14 | 36 von 53 | 22 von 27 (2 Läufe) | 26 von 33 | 30 von 54 |
| v2-r2 | 2 | 23 von 30 | 7 von 14 | 30 von 44 | 23 von 27 (2 Läufe) | 27 von 33 | 31 von 54 |
| v3 | 3 | 31 von 39 | 6 von 14 | 37 von 53 | 25 von 27 (2 Läufe) | 28 von 33 | 33 von 54 |
| v4-r1 | 3 | 30 von 39 | 10 von 14 | 40 von 53 | 24 von 27 (2 Läufe) | 29 von 33 | 36 von 54 |
| v4-r2 | 3 | 33 von 39 | 7 von 14 | 40 von 53 | 25 von 27 (2 Läufe) | 30 von 33 | 38 von 54 |
| v5 | 3 | 33 von 39 | 7 von 14 | 40 von 53 | 27 von 27 (2 Läufe) | 31 von 33 | 40 von 54 |

## 5. Abdeckung_Kanton und Anteil Kanton-Shapes

Abdeckung_Kanton = ref-Regeln mit Ebene «Kanton» (Nenner_IVHB), die gedeckt sind (absolut und relativ zusammen); Kern nur p03/p07. Anteil Kanton-Shapes = Shapes des Laufs mit regel:ebene «Kanton».

| Lauf | Shapes mit Ebene Kanton | Abdeckung_Kanton (ref-r1) | Abdeckung_Kanton (Kern) | alt auf abs. Kanton-Regeln (ref-r1) |
|---|---|---|---|---|
| v1-p03-r1 | 0 von 18 | 0 von 6 | 0 von 2 | 0 von 4 |
| v1-p07-r1 | 1 von 28 | 3 von 5 | 3 von 3 | 3 von 3 |
| v1-p09-r1 | 2 von 15 | 0 von 2 | – | 0 von 2 |
| v2-p03-r1 | 0 von 20 | 0 von 6 | 0 von 2 | 0 von 4 |
| v2-p07-r1 | 0 von 26 | 1 von 5 | 1 von 3 | 2 von 3 |
| v2-p09-r1 | 6 von 17 | 2 von 2 | – | 2 von 2 |
| v2-p03-r2 | 0 von 21 | 0 von 6 | 0 von 2 | 0 von 4 |
| v2-p07-r2 | 0 von 28 | 2 von 5 | 2 von 3 | 2 von 3 |
| v3-p03-r1 | 0 von 20 | 0 von 6 | 0 von 2 | 0 von 4 |
| v3-p07-r1 | 1 von 25 | 3 von 5 | 3 von 3 | 3 von 3 |
| v3-p09-r1 | 0 von 8 | 0 von 2 | – | 0 von 2 |
| v4-p03-r1 | 3 von 23 | 2 von 6 | 0 von 2 | 0 von 4 |
| v4-p07-r1 | 1 von 30 | 2 von 5 | 2 von 3 | 2 von 3 |
| v4-p09-r1 | 0 von 8 | 0 von 2 | – | 0 von 2 |
| v4-p03-r2 | 9 von 32 | 2 von 6 | 2 von 2 | 2 von 4 |
| v4-p07-r2 | 1 von 27 | 2 von 5 | 2 von 3 | 2 von 3 |
| v4-p09-r2 | 6 von 17 | 2 von 2 | – | 2 von 2 |
| v5-p03-r1 | 4 von 18 | 2 von 6 | 2 von 2 | 2 von 4 |
| v5-p07-r1 | 1 von 31 | 3 von 5 | 3 von 3 | 3 von 3 |
| v5-p09-r1 | 1 von 10 | 0 von 2 | – | 0 von 2 |

| Gruppe | Shapes mit Ebene Kanton | Abdeckung_Kanton (ref-r1) |
|---|---|---|
| v1 | 3 von 61 | 3 von 13 |
| v2-r1 | 6 von 63 | 3 von 13 |
| v2-r2 | 0 von 49 | 2 von 11 |
| v3 | 1 von 53 | 3 von 13 |
| v4-r1 | 4 von 61 | 4 von 13 |
| v4-r2 | 16 von 76 | 6 von 13 |
| v5 | 6 von 59 | 5 von 13 |

## 6. Streuung der Referenz selbst (ref-r1 gegen ref-r2)

Gleiche Element-Wert-Paare in beiden Läufen (k von n); relative Angaben eingeschlossen.

| Parzelle | Paare r1 | Paare r2 | gleich | gleich von r1 | gleich von r2 | Vereinigung | Kanton-Paare r1 / r2 / gleich |
|---|---|---|---|---|---|---|---|
| p03 | 19 | 15 | 14 | 14 von 19 | 14 von 15 | 20 | 6 / 3 / 2 |
| p07 | 25 | 28 | 19 | 19 von 25 | 19 von 28 | 34 | 5 / 4 / 3 |
| p03+p07 | 44 | 43 | 33 | 33 von 44 | 33 von 43 | | |

- p03 nur in r1 (5): Gesamthöhe für kleinere Kleinbauten und Anbauten mit reduziertem Grenzabstand höchstens 3 m; Erhöhung der Fassadenhöhe giebelseitig höchstens 7 m; Erhöhung der Fassadenhöhe bei Attikageschossen 3.3 m; Grenz- und Gebäudeabstand für sehr kleine Gebäude 0 m; Gesamthöhe für sehr kleine Gebäude ohne Grenz- und Gebäudeabstand höchstens 1.5 m
- p03 nur in r2 (1): Gebäudeabstand für Kleinbauten und Anbauten mindestens 3.5 m von andern Gebäuden
- p07 nur in r1 (6): Vollgeschosse Reduktion um 1 Vollgeschoss; Fassadenhöhe Reduktion um 2 m; giebelseitige Fassadenhöhe für Dachgeschosse Reduktion um 2 m; Gesamthöhe Reduktion um 2 m; Fassadenhöhe bei Wärmedämmung Überschreitung höchstens 25 cm; Fassadenhöhe aufgrund der Verkehrsbaulinien um einen Neuntel vergrösserter Abstand der Verkehrsbaulinien
- p07 nur in r2 (9): Grenzabstand für andere Gebäude mindestens 3.5 m; Grenzabstand für andere Gebäude ab 12 m über massgebendem Terrain Vergrösserung um das Mass der Mehrhöhe, höchstens auf 16.5 m; Ausnützungsziffer im Zena-Areal höchstens 180 %; Fassadenhöhe im Zena-Areal höchstens 17 m; Überschreitung der Fassadenhöhe im Zena-Areal höchstens 22 m Fassadenhöhe auf höchstens 40 % anrechenbarer Gebäudefläche; Überschreitung der Fassadenhöhe im Zena-Areal höchstens 25 m Fassadenhöhe auf höchstens 45 % anrechenbarer Gebäudefläche; Anrechenbare Dach- oder Attikageschosse im Zena-Areal höchstens 1; Gebäudelänge im Zena-Areal höchstens 44 m; Grünflächenziffer im Zena-Areal mindestens 30 %

## 7. Zählung ausserhalb / ohne Zahlenwert (nicht im Nenner)

| Referenz | Zahl mit Element (vor Dedup.) | Zahl, ausserhalb | ohne Zahlenwert (davon mit Element) | Dedup. zusammengefallen |
|---|---|---|---|---|
| p03-r1 | 21 | 21 | 6 (2) | 2 |
| p03-r2 | 17 | 17 | 5 (0) | 2 |
| p07-r1 | 27 | 8 | 6 (0) | 2 |
| p07-r2 | 29 | 15 | 6 (0) | 1 |
| p09-r1 | 11 | 12 | 7 (0) | 2 |

## 8. Häufigste nicht gedeckte Element-Regeln (ref-r1; n = Läufe der Parzelle, in denen sie nicht gedeckt ist; «Element da» = in so vielen davon gibt es Shapes desselben Elements, aber mit anderem Wert oder anderer Zielklasse)

| n | Schlüssel (Elemente \| Wert \| Klasse) | Grösse und Grenzwert (Fliesstext) [Ebene] | Element da |
|---|---|---|---|
| 7 von 7 (p03) | gesamtHoehe/3/Klein | Gesamthöhe für kleinere Kleinbauten und Anbauten mit reduziertem Grenzabstand höchstens 3 m [Gemeinde] p03 | 2 |
| 7 von 7 (p03) | gebaeudeAbstand+kleinbautenGrenzabstand/0/beliebig | Grenz- und Gebäudeabstand für sehr kleine Gebäude 0 m [Kanton] p03 | 6 |
| 7 von 7 (p03) | gesamtHoehe/1.5/beliebig | Gesamthöhe für sehr kleine Gebäude ohne Grenz- und Gebäudeabstand höchstens 1.5 m [Kanton] p03 | 2 |
| 7 von 7 (p07) | gesamtHoehe/rel-2/Gebaeude | Gesamthöhe Reduktion um 2 m [Gemeinde] p07 | 0 |
| 7 von 7 (p07) | gesamtHoehe/rel+3/Gebaeude | Gesamthöhe Erhöhung um 3 m [Gemeinde] p07 | 0 |
| 7 von 7 (p07) | fassadenHoehe/rel+0.25/Gebaeude | Fassadenhöhe bei Wärmedämmung Überschreitung höchstens 25 cm [Kanton] p07 | 7 |
| 7 von 7 (p07) | fassadenHoehe/rel?/Gebaeude | Fassadenhöhe aufgrund der Verkehrsbaulinien um einen Neuntel vergrösserter Abstand der Verkehrsbaulinien [Kanton] p07 | 7 |
| 6 von 7 (p03) | giebelFassadenHoehe/rel+7/Gebaeude | Erhöhung der Fassadenhöhe giebelseitig höchstens 7 m [Kanton] p03 | 0 |
| 6 von 7 (p03) | fassadenHoehe/rel+3.3/Gebaeude | Erhöhung der Fassadenhöhe bei Attikageschossen 3.3 m [Kanton] p03 | 6 |
| 6 von 6 (p09) | gebaeudeLaenge/40/Gebaeude | Gesamtlänge höchstens 40.0 m [Gemeinde] p09 | 6 |
| 5 von 7 (p03) | gesamtHoehe/4/Klein | Gesamthöhe von Kleinbauten höchstens 4.0 m [Kanton] p03 | 0 |
| 5 von 7 (p03) | gesamtHoehe/5/Klein | Gesamthöhe von Kleinbauten mit Schrägdach höchstens 5.0 m [Kanton] p03 | 0 |
| 4 von 7 (p03) | fassadenHoehe/rel+1/Gebaeude | Erhöhung der Fassadenhöhe traufseitig höchstens 1 m [Gemeinde] p03 | 4 |
| 4 von 6 (p09) | gesamtHoehe/4/Klein | Gesamthöhe von Kleinbauten höchstens 4.0 m [Kanton] p09 | 4 |
| 4 von 6 (p09) | gesamtHoehe/5/Klein | Gesamthöhe von Kleinbauten mit Schrägdach höchstens 5.0 m [Kanton] p09 | 4 |
| 4 von 7 (p07) | gebaeudeAbstand/3.5/beliebig | Gebäudeabstand für Kleinbauten und Anbauten mindestens 3.5 m [Kanton] p07 | 0 |
| 3 von 7 (p07) | grenzAbstand@Andere+grenzAbstand@Haupt/6/beliebig | Grundabstand mindestens 6 m [Gemeinde] p07 | 3 |
| 3 von 7 (p07) | Ausnuetzungsziffer/rel+*0.1667/beliebig | Ausnützungsziffer Erhöhung um +1/6 der zonengemässen Ausnützung [Gemeinde] p07 | 3 |
| 2 von 7 (p07) | vollgeschossZahl/rel-1/Gebaeude | Vollgeschosse Reduktion um 1 Vollgeschoss [Gemeinde] p07 | 2 |
| 1 von 7 (p07) | fassadenHoehe/15.5/Gebaeude | Fassadenhöhe für Attikageschosse höchstens 15.5 m [Kanton] p07 | 1 |

### Nach Element (Läufe × Regeln nicht gedeckt, ref-r1)

Nenner: 362 Läufe × Regeln insgesamt.

| Element | nicht gedeckt |
|---|---|
| gesamtHoehe (Kanton) | 25 |
| gesamtHoehe | 21 |
| fassadenHoehe (Kanton) | 21 |
| gebaeudeAbstand+kleinbautenGrenzabstand (Kanton) | 7 |
| giebelFassadenHoehe (Kanton) | 6 |
| gebaeudeLaenge | 6 |
| fassadenHoehe | 4 |
| gebaeudeAbstand (Kanton) | 4 |
| grenzAbstand@Andere+grenzAbstand@Haupt | 3 |
| Ausnuetzungsziffer | 3 |
| vollgeschossZahl | 2 |
| gebaeudeAbstand+kleinbautenGrenzabstand | 1 |
