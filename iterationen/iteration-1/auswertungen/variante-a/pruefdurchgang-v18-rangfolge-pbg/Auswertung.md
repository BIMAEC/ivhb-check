# Prüfdurchgang v18: neue Rangfolge (BZO, dann PBG/ABV) mit Ersatzwerten, Auswertung

Stand 30.10.2026. Quelle: 72 Protokolle `atlas-test-100/abfragen/2026-10-30_50 … _121-v18-*.md` (alle HTTP 200), 12 Parzellen × 2 Wiederholungen (W1, W2) × 3 Antworten (t1, t2 Graph; kt Klartext). Alle Zahlen kommen aus `skripte/auswerten.mts` (unten), nicht aus früheren Auswertungen. Vergleichsbasis v17 wurde mit **demselben Skript** aus ihren Rohdaten (`pruefdurchgang-v17-final-neue-parzellen/antworten/`) neu gezählt; die v17-Zahlen decken sich mit deren `Auswertung.md` (93.5 / 94.9 %, 97 von 106, 105 von 128), nur die Sondersachen-Beständigkeit weicht in der Zählweise ab (siehe Vorbehalte).

## Vergleichbarkeit (zuerst)

| | v17 | v18 |
|---|---|---|
| Prompt-Struktur | Teil 1, Teil 2, Klartext | gleich, **neu: Rangfolge BZO → PBG/ABV mit Ersatzwerten** (Kniestock 1.5 m, Grenzabstand 3.5 m; KEIN Ersatz für Fassaden-/Gesamthöhe, Zuschläge, Dach-/Attika-/UG-Zahl; altes Recht mit geltender Fassung) |
| Parzellen | 12 in 9 Gemeinden, Wohnen/Gewerbe/Kern | 12 Parzellen in 11 Gemeinden (Buch am Irchel zweimal, gleiche BZO), **6 harmonisiert, 6 nicht harmonisiert** (3 davon «vorgeprüft, nicht festgesetzt») |
| Parzellen gleich? | – | **nein**, in keinem Fall dieselbe Parzelle: Vergleich nur auf Kennzahl-Ebene |
| Referenz | Zonenattribute des Kantons, 30 Werte je W | dieselben Attribute, aber nur **27 Werte je W** (bei nicht harmonisierten oft leer) |
| Zählweise | `vergleich5.mts`, `stabilitaet.mts` | übernommen (gleiche Funktionen, Reparatur der App) |

Die Kantonsreferenz deckt nur VG, Fassadenhöhe traufseitig, AZ, ÜZ, Dach-, Attika-, UG-Zahl. Für Kniestock und Grenzabstand gibt es **keine Referenz** ausser dem Klartext (gleicher Bot).

## 1. Lesbarkeit (Graph-Antworten t1+t2, Nenner 48 je Durchgang)

| | v17 | v18 |
|---|---|---|
| JSON roh gültig | 46/48 | **45/48** (W1 21/24, W2 24/24) |
| nach Reparatur der App gültig | 48/48 | **48/48** |
| `xsd` ohne 2001 (nur Hinweis) | 3/48 | 1/48 |
| Klartext-Zeilen gelesen | 480/480 | 480/480 |

Die drei Fälle «JSON-Anteil nicht parsbar» (01 t2, 04 t2, 12 t2, alle W1) haben dieselbe Ursache: **eine schliessende Klammer zu viel am Ende** (`…"}}]}` statt `…"}]}`). Nicht abgeschnitten, kein Text drumherum, Klammern sonst ausgeglichen; nach der Reparatur der App gültig. `xsd` ohne 2001 bei 10 t1 (W1): der `@context` fehlt oder ist anders, die App setzt ihn selbst. Gleiche Fehlerart in v17 (2 von 48). Details: `tabellen/lesbarkeit.tsv`.

## 2. Graph gegen Kanton

| | v17 | v18 |
|---|---|---|
| Graph: Wert genannt und gleich | 60/60 | **50/50** (4 weitere: Graph nennt keinen Wert) |
| Graph abweichend | 0 | 0 |
| Klartext: Wert genannt und gleich | 60/60 | 50/50 (4 weitere: «anderer Begriff») |

Die vier ungenannten Referenzwerte sind in beiden Antworten dieselben: Richterswil Dachgeschosse (Referenz 1) und Feuerthalen Fassadenhöhe (Referenz 7.5) in W1 und W2. Der Klartext nennt den Wert als «anderer Begriff». Nach Harmonisierung getrennt: harmonisiert 40 von 42 Referenzwerten genannt und alle gleich, nicht harmonisiert 10 von 12 (nur 6 Referenzwerte je W: Bauma, Feuerthalen, Berg am Irchel).

## 3. Graph gegen Klartext (Nenner 432 = 12 Parzellen × 2 W × 18 Grössen)

| | v17 | v18 | v18 harmonisiert | v18 nicht harm. |
|---|---|---|---|---|
| Übereinstimmung | 407/432 = 94.2 % | **405/432 = 93.8 %** | 206/216 = 95.4 % | 199/216 = 92.1 % |
| W1 / W2 | 93.5 / 94.9 % | 94.9 / 92.6 % | 96.3 / 94.4 % | 93.5 / 90.7 % |
| wo beide Wert nennen: gleich | 191/193 = 99.0 % | 163/165 = 98.8 % | 100/101 | 63/64 |
| nur Graph / nur Klartext | 10 / 13 | 13 / 12 | 6 / 3 | 7 / 9 |

Zwei abweichende Zahlen in v18: (1) **Maschwanden W2**, kleiner Grenzabstand: Graph 5 m (Gemeinde), Klartext 3.5 m (Kanton, § 270 Abs. 1, Wortlaut = Prompt-Text): Fehler im Klartext, siehe 5c. (2) **Niederweningen W2**, Kleinbauten: Graph 1 m, Klartext 1.75 m (BZO 12.2 Abs. 1, «Besondere Gebäude»); in W1 stand im Graph 1.75. Kein Ebenenproblem.

## 4. Beständigkeit W1 gegen W2 (gleiche Parzelle, gleicher Prompt)

| | v17 | v18 alle | v18 harmonisiert | v18 nicht harm. |
|---|---|---|---|---|
| Werte im Graph gleich | 97/106 = 91.5 % | **82/95 = 86.3 %** | 53/54 = 98.1 % | **29/41 = 70.7 %** |
| Werte im Klartext gleich | 105/128 = 82.0 % | 100/111 = 90.1 % | 54/59 = 91.5 % | 46/52 = 88.5 % |
| Themen Sondersachen (Teil 2) | 75/112 = 67.0 % | 76/129 = 58.9 % | 40/64 = 62.5 % | 36/65 = 55.4 % |

Wackelnde Graph-Werte v18 (13): 6 Kniestockhöhe (in einem Lauf genannt, im anderen weggelassen; bei harmonisierten nur Buch am Irchel), 4 Kleinbauten-Abstand (davon Niederweningen 1.75 / 1), 3 Gebäudeabstand. In v17 waren 7 von 9 Wacklern Kniestock oder Kleinbauten: das Muster bleibt. **Bei harmonisierten Gemeinden stabil (1 Wackler), bei nicht harmonisierten deutlich unbeständiger.** Nenner klein (41 Werte).

## 5. Ebene und Herkunft je Wert (Kern)

Ebene im Graph = Feld `ivhb:ebene` (Standard Gemeinde, wenn kein Vermerk); im Klartext die Spalte Ebene. «Korrekt gekennzeichnet» wird nur **intern** geprüft (Ebene gegen Fundstelle: PBG/ABV/§ = Kanton, BZO/Art. = Gemeinde, und Graph gegen Klartext). Der Inhalt der BZO wurde nicht gelesen.

### (a) Kantonswerte: Anzahl und Kennzeichnung

| | v17 | v18 | v18 harmonisiert | v18 nicht harm. |
|---|---|---|---|---|
| Graph: Wert mit Ebene Kanton | 17/203 = 8.4 % | **19/178 = 10.7 %** | 11/107 = 10.3 % | 8/71 = 11.3 % |
| Klartext: Wert mit Ebene Kanton | 21/233 = 9.0 % | **23/210 = 11.0 %** | 12/114 = 10.5 % | 11/96 = 11.5 % |
| Bund | 0 | 0 | 0 | 0 |
| Klartext: Ebene angegeben, passt zur Fundstelle | 233/233 | 210/210 | 114/114 | 96/96 |
| Graph: Kanton-Vermerk, Klartext sagt Gemeinde (gleicher Wert) | 2 | **2** | 2 | 0 |
| Graph: Kantonswert ohne Vermerk (Klartext sagt Kanton) | 0 | 0 | 0 | 0 |

Die 2 falsch gekennzeichneten Graph-Werte sind in beiden Durchgängen dieselbe Art: anrechenbare Untergeschosse = 1 mit «Kanton (§ 275 Abs. 1 PBG)», während der Klartext die BZO nennt (v18: Richterswil W1, Maschwanden W2). Der Wert stimmt, die Ebene nicht. Von den 19 Kantonswerten im Graph sind 14 Kniestockhöhe, 2 Kleinbauten-Abstand 3.5 (5c), 1 Gebäudeabstand (§ 271), 2 das genannte UG. Im Klartext: 19 von 23 Kniestockhöhe. Kein Kantonswert für AZ/BMZ, keiner vom Bund. Eine Wirkung der Regel auf die **Menge** der Kantonswerte ist nicht belegt (10.7 gegen 8.4 %, andere Parzellen).

### (b) Kniestockhöhe

| | Läufe | Graph nennt | davon 1.5 / 0.9 | Klartext nennt | davon 1.5 / 0.9 |
|---|---|---|---|---|---|
| v18 harmonisiert | 12 | 9 (75 %) | 9 / 0 | 10 (83 %) | 10 / 0 |
| v18 nicht harmonisiert | 12 | 5 (42 %) | **0 / 5** | 9 (75 %) | **0 / 9** |
| v17 (alle, Status unbekannt) | 24 | 13 (54 %) | 13 / 0 | 14 (58 %) | 14 / 0 |

- Harmonisiert: 1.5 m, § 275 Abs. 2, Ebene Kanton, in allen Nennungen. Mindestens eine der beiden Antworten nennt den Wert in 11 von 12 Läufen.
- **Nicht harmonisiert: nie 1.5 m, immer 0.9 m (alte Fassung), Ebene Kanton, § 275 Abs. 2.** Der Klartext-Wortlaut «höchstens 0,9 m, gemessen 0,4 m hinter der Fassade» belegt die alte Fassung. Mindestens eine Antwort nennt ihn in 11 von 12 Läufen. Fehler der Art «1.5 m bei altem Recht»: **0 von 14 Nennungen**.
- **Ausdrücklicher Hinweis auf altes Recht / Übergangsfrist: nur 2 von 12** nicht-harmonisierten Läufen (Langnau W1 im Graph: «Übergangsbestimmung 28.02.2017»; Feuerthalen W2 im Klartext). In den übrigen steht nur «Kanton, § 275 Abs. 2» ohne Hinweis, dass es die alte Fassung ist.
- v17 hatte nie 0.9; ob v17 nicht harmonisierte Parzellen enthielt, steht nicht in `stichprobe.json` (Feld fehlt). Die Zunahme der Graph-Nennung bei Harmonisierten (54 → 75 %) ist wegen 12 Läufen und anderer Parzellen **nicht belastbar**.

### (c) Grenzabstand 3.5 m

Werte 3.5 m auf Nr. 12–14: Graph 15 (13 Gemeinde, 2 Kanton), Klartext 13 (12 Gemeinde, 1 Kanton). Kanton-gekennzeichnet und trotz BZO-Grundabstand im selben Lauf bzw. auf falscher Grösse (Fehler), **4 von 24** Läufen:

| Fall | Antwort | Befund |
|---|---|---|
| Maschwanden W2, Nr. 13 kleiner Grenzabstand | Klartext 3.5, Kanton, § 270 Abs. 1 | BZO-Grundabstand 5 m (Art. 12, im gleichen Lauf und in W1) **→ Fehler**; Graph nennt 5 |
| Langnau W1, Nr. 14 Kleinbauten | Graph 3.5, Kanton, § 270 Abs. 1 PBG | BZO hat Grundabstand 8/4; Klartext «nicht gefunden». Grenzfall: § 270 für Kleinbauten (Rechtsfrage an `baurecht`) |
| Bauma W2, Nr. 14 Kleinbauten | Graph 3.5, Kanton, § 270 Abs. 1 | wie Langnau; Klartext «nicht gefunden» |
| Niederweningen W1, Nr. 11 **Gebäudeabstand** | Graph 3.5, Ebene Gemeinde (kein Vermerk) | Ersatzwert auf falscher Grösse; Klartext «anderer Begriff: Summe der Grenzabstände, § 271» |

v17: 2 von 24 (Grüningen W1 Graph Kleinbauten Kanton § 270; Kappel W2 Klartext Kleinbauten Kanton). Die Regel hat also **die Häufigkeit nicht gesenkt** und der Ersatzwert 3.5 m wird nie in dem Fall angewendet, für den er gedacht ist (BZO schweigt zum Grenzabstand): in allen v18-Parzellen führt die BZO eigene Grund-/Grenzabstände. Hinweis zur BZO-Lektüre: **Buch am Irchel** (W2/40 und KI, gleiche BZO) nennt in 8 von 8 Läufen für grossen und kleinen Grenzabstand je 3.5 m mit Ebene **Gemeinde** (BZO 3.1 bzw. 2.3.1 Abs. 1, Wortlaut nur «Grundabstand min.» ohne Zahl). Das könnte der Ersatzwert sein, der als Gemeindewert getarnt ist; ohne BZO-Text nicht entscheidbar → an `baurecht`.

### (d) Fehler-Soll 0

| Fehlerart | v17 | v18 |
|---|---|---|
| 25 m als Fassaden-/Gesamthöhe | 0/24 | **0/24** |
| Zuschlag (7 m § 280) als Wert der Giebel-Fassadenhöhe: Klartext («anderer Begriff 7») | 5/24 | **0/24** |
| Zuschlag als Wert im Graph (7 oder 3.3) | 0/24 | 0/24 |
| Kantonswert für AZ/BMZ | 0 | 0 |
| Kantonszahl für Dach-/Attika-/UG-Zahl als Wert (Zahl aus Kanton, nicht BZO) | 0 | 0 |
| Kantonale Ebene falsch gesetzt bei UG (Wert aus BZO) | 2 | 2 |
| Fassadenhöhe aus Kanton abgeleitet | 0 | **1** (Bauma W2, Klartext: «anderer Begriff 8.1 m», § 279 Abs. 1, aus Vollgeschosszahl und Bruttogeschosshöhe 3.3 m abgeleitet; die Rangfolge verbietet Ableiten) |

Die 25-m-Hochhausgrenze und die Zuschläge werden nicht mehr als Wert genannt; die Wirkung auf die Zuschläge (5 → 0) ist die deutlichste, aber an anderen Parzellen gemessen (die 5 stammen aus Rheinau und Schlatt). Ein einzelner abgeleiteter Fassadenwert bleibt.

### (e) Fundstelle: eigener Wortlaut oder abgeschrieben

Klartext-Zeilen mit Ebene Kanton und Wortlaut: v18 **23**, davon **4 abgeschrieben** (Wortlaut identisch mit der Ersatzformulierung im Prompt), **19 eigener Wortlaut**; v17: 0 von 21 abgeschrieben.

- **3.5 m, § 270 Abs. 1:** 1 Klartext-Fall (Maschwanden W2), Wortlaut «Grenzabstand mind. 3.5 m bis 12 m Höhe» = **abgeschrieben** (1 von 1). Die zwei Graph-Fälle (Langnau, Bauma) nennen nur die Fundstelle, Wortlaut sieht das Format dort nicht vor.
- **Kniestock 1.5 m:** 3 von 10 Kanton-Zeilen (1.5 m) abgeschrieben («Kniestockhöhe 1.5 m», Buch am Irchel W1, Richterswil W2, Maschwanden W2), 7 mit eigenem Wortlaut («Dachgeschosse sind Geschosse mit einer Kniestockhöhe bis 1,5 m», mit Dezimalkomma). Alle 9 Kniestock-0.9-Zeilen haben eigenen Wortlaut.
- Die Fundstelle ist also beim Kniestock meist belegt, beim 3.5-m-Ersatz nur das Prompt-Zitat. Ob der Wortlaut mit § 270 PBG übereinstimmt, wurde nicht geprüft (kein Gesetzestext gelesen).

## 6. Sondersachen (Teil 2)

Klartext nennt bei 219 von 312 Themen eine Regel (v17: 195/312). Graph findet davon 132 von 175 (75.4 %), v17: 123/149 (82.6 %).

## Urteil

Die Rangfolge-Regel zeigt **Wirkung dort, wo sie «nicht»/«so» sagt**: keine 25 m (0), Zuschläge nicht mehr als Wert im Klartext (5 → 0), Kniestock bei nicht harmonisierten durchgehend 0.9 m (14 von 14, nie 1.5), Kniestock bei harmonisierten häufiger genannt. Sie hat **nichts verbessert** bei: 3.5-m-Fehlern (4/24 gegen 2/24), Beständigkeit der nicht harmonisierten Gemeinden (Graph 70.7 %) und der Kennzeichnung (UG-Ebene 2 gegen 2). Der Ersatzwert 3.5 m wird in v18 **nie korrekt** angewendet (nur falsch). Die Fundstelle ist bei 4 von 23 Kantonszeilen vom Prompt abgeschrieben. Die Kennzahlen Graph/Klartext (93.8 gegen 94.2 %) und Graph/Kanton (50/50 gegen 60/60) sind praktisch unverändert.

## Vorbehalte

- Einzelstichprobe (12 Parzellen × 2 W), andere Parzellen als v17: Unterschiede von wenigen Läufen (ein Lauf = 4 Prozentpunkte bei 24 Sets) sind keine Wirkung.
- Buch am Irchel zweimal (gleiche BZO): die 8 Läufe mit 3.5 m sind nicht unabhängig.
- Referenz bei altem Recht dünn: Kniestock 0.9 m und alle Grenzabstände sind nur gegen den Klartext (gleicher Bot) geprüft, Gemeinde-Ebenen nicht gegen die BZO. Ob 0.9 m für diese Gemeinden die geltende alte Fassung ist, wurde nicht am Gesetzestext gelesen.
- Gruppe «nicht harmonisiert» enthält 3 Parzellen mit Stand «vorgeprüft, nicht festgesetzt».
- v17-Sondersachen-Beständigkeit hier 75/112 gegen 76/116 in deren Auswertung (Zählweise der Themen minimal anders: nur Teil 2, «keine»-Einträge ausgenommen); der Rest ist identisch.
- Skript erkennt Ebene im Klartext aus Spalte und Fundstelle; Graph-Ebene nur aus dem Feld `ivhb:ebene`.

## Dateien und Nachrechnen

| Datei | Inhalt |
|---|---|
| `kennzahlen.json` | alle Kennzahlen v18 und v17, Fälle für 5b–5e |
| `tabellen/werte-alle-laeufe.tsv` | je Lauf und Grösse: Graph-Wert/Ebene, Klartext-Wert/Ebene/Fundstelle/Wortlaut, Befund (v18 und v17) |
| `tabellen/lesbarkeit.tsv` | je Graph-Antwort: roh/repariert/xsd/Ursache |
| `skripte/auswerten.mts` | Auswertung (lädt `repariereJson`, `ohneCodeZaun`, `trenneEintraege` aus ifc-lite) |

Befehl (aus beliebigem Ordner):

```
"<lokal>/Graph_AI_POC/ifc-lite/apps/viewer/node_modules/.bin/tsx" "<lokal>/Graph_AI_POC/atlas-test-100/pruefdurchgang-v18-rangfolge-pbg/skripte/auswerten.mts"
```
