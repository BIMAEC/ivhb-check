# Atlas-IVHB-API-Test: 10 Adressen × 10 Aufrufe (über die App-Variante)

Erzeugt: 2026-10-13 14:35. Quelle: Atlas-IVHB-API (Staging, POST /api/v1/ivhb/bauvorschriften) über die Relay-Route /api/atlas-ivhb der App und den App-Client fetchAtlasSollGraph; sequenziell mit Pausen und Backoff bei HTTP 429. Referenzwerte: amtlicher Kataster (geo.admin.ch / Kanton ZH WFS) und die im ÖREB-Kataster publizierten kommunalen BZO.

## 1. Kernergebnis

| Kennzahl | Wert |
|---|---|
| Läufe gesamt | 100 |
| Antwort enthält JSON | 91 (91 %) |
| von der App-Pipeline (`parseShapesAutoDetect`) akzeptiert | 91 (91 %) |
| Struktur exakt wie im Prompt-Muster | 91 (91 %) |
| … zusätzlich ohne Fliesstext/Zusatzfelder/Adressabweichung | 91 (91 %) |
| Läufe ohne jegliche Abweichung (Struktur + Konsistenz innerhalb der Adresse) | 67 (67 %) |
| Läufe, die **inhaltlich der Referenz entsprechen** (5 Prüfgrössen + Grundstücksfläche; bei nicht existierender Adresse: «nicht gefunden»), alle 10 Adressen | 89 (89 %) |
| … zusätzlich Kellergeschoss-Flag = false (unscharfe Referenz) | 31 (31 %) |

### Pro Prüfgrösse (nur Läufe, die die App akzeptiert)

| Prüfgrösse | Shape vorhanden | stimmt mit BZO-Referenz überein | gleich wie Modalwert der Adresse |
|---|---|---|---|
| Vollgeschosse | 61/91 (67 %) | 91/91 (100 %) | 91/91 (100 %) |
| Gesamthöhe | 0/91 (0 %) | 91/91 (100 %) | 91/91 (100 %) |
| Ausnützungsziffer | 21/91 (23 %) | 91/91 (100 %) | 91/91 (100 %) |
| Grenzabstand gross (Hauptwohnseite) | 80/91 (88 %) | 89/91 (98 %) | 88/91 (97 %) |
| Grenzabstand klein (übrige Seiten) | 80/91 (88 %) | 89/91 (98 %) | 88/91 (97 %) |
| Grundstücksfläche (±1 % zur Katasterfläche; bei nicht existierender Adresse: null) | 91/91 | 91/91 (100 %) | 91/91 |
| Kellergeschoss angerechnet = false (BZO/PBG) | 91/91 | 31/91 (34 %) | 69/91 |

## 2. Referenzwerte (menschenlesbar, unabhängig von Atlas ermittelt)

«–» = in dieser Zone keine solche Beschränkung → laut Prompt muss das Shape **weggelassen** werden. «Existiert?» = Adresse im amtlichen Adressverzeichnis (geo.admin.ch).

| # | Adresse (Eingabe) | Existiert? | Zone (Referenzparzelle) | Fläche | Vollgeschosse | Gesamthöhe | AZ | Grenzabst. gross | Grenzabst. klein |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Bahnhofstrasse 35, 8706 Meilen | ja | QEZ (Quartiererhaltungszone «Bahnhofstrasse»); Parz. 420 | 531.3 m² | 4 | – | – | 3.5 m | 3.5 m |
| 2 | Felseneggstrasse 25, 8132 Egg b. Zürich | ja | W40 (Wohnzone W 40); Parz. 3052 | 465.3 m² | 2 | – | 0.4 | 8 m | 5 m |
| 3 | Bahnhofplatz 1, 8340 Hinwil | ja | Z/3.5 (Zentrumszone 3.5); Parz. 7897 | 14487.8 m² | – | – | – | 5 m | 5 m |
| 4 | Im Rebenacker 2, 8332 Russikon | ja | W2 (Wohnzone 2); Parz. 996 | 615.4 m² | 2 | – | 0.35 | 9 m | 5 m |
| 5 | Schulstrasse 1, 8542 Wiesendangen | ja | W2/2.4 (Wohnzone 2/2.4); Parz. WD4445 | 3437.2 m² | 2 | – | – | 8 m | 4 m |
| 6 | Alfred Huggenberger-Strasse 1, 8352 Elsau | ja | W2A (Wohnzone 2A); Parz. 3211 | 1740.2 m² | 2 | – | 0.35 | 8 m | 4 m |
| 7 | Dorfstrasse 1, 8332 Russikon | ja | K1 (Kernzone 1); Parz. 1850 | 1371.2 m² | – | – | – | (3.5 m, optional) | (3.5 m, optional) |
| 8 | Dorfstrasse 1, 8484 Weisslingen | ja | Z4.0 (Zentrumszone 4.0); Parz. 2705 | 1497.2 m² | – | – | – | 4 m | 4 m |
| 9 | Fischeracherstrasse 2, 8315 Lindau | ja | W2/1.3 (Zweigeschossige Wohnzone 1.3); Parz. 1159 | 506.7 m² | 2 | – | – | 5 m | 5 m |
| 10 | Zentralstrasse 1, 8604 Volketswil | ja | KI (Kernzone I); Parz. 2977 | 355.9 m² | 2 | – | – | 3.5 m | 3.5 m |


Quellen und Bemerkungen je Adresse:

- **Meilen** – BZO Meilen 2020, Art. 19 Abs. 2 lit. b und Abs. 3 (QEZ Bahnhofstrasse). Max. 4 Vollgeschosse; minimaler Grenzabstand 3.5 m; keine Gesamthöhe, keine AZ/BMZ in der QEZ.
- **Egg** – BZO Egg (2.9.2024), Art. 19bis Grundmasse Wohnzonen. Ausnützungsziffer max. 40 % (= 0.40); Vollgeschosse max. 2; Fassadenhöhe traufseitig max. 8.1 m (keine Gesamthöhe); kleiner Grundabstand 5 m, grosser 8 m; anrechenbares Untergeschoss in W40 nicht vorgesehen.
- **Hinwil** – BZO Hinwil (Paket 1/2), Ziffer 4.1.1 Tabelle Zentrumszone. Baumassenziffer 3.5 m³/m²; Fassadenhöhe max. 13.5 m (keine Gesamthöhe); allseitiger Grundabstand min. 5.0 m; keine Vollgeschossbeschränkung.
- **Russikon** – BZO Russikon (Teilrevision 2.7.2024), Massvorschriften Wohnzonen W1/W2/W3/WG2/WG3. Ausnützungsziffer max. 35 % (= 0.35); Vollgeschosszahl max. 2; Fassadenhöhe max. 8.1 m; grosser Grenzabstand 9 m, kleiner 5 m.
- **Wiesendangen** – BZO Wiesendangen (Fassung 24.5.2025), Art. 25 Grundmasse Wohnzone. Vollgeschosse max. 2; Baumassenziffer 2.4; Fassadenhöhe traufseitig 8.1 m; kl. Grundabstand 4.0 m, gr. Grundabstand 8.0 m; anrechenbares Untergeschoss max. 1.
- **Elsau** – BZO Elsau (Fassung Nov. 2025), Art. 49 Grundmasse Wohnzonen. Ausnützungsziffer max. 35 % (= 0.35); Vollgeschosse 2; Fassadenhöhe traufseitig 7.5 m; kleiner Grundabstand 4 m, grosser 8 m; 1 Untergeschoss, 1 Dachgeschoss, 1 Attikageschoss.
- **Russikon** – BZO Russikon (Teilrevision 2.7.2024), Art. 12–14 Kernzonen K1/KW (Grundmasse Neubauten Bautyp B). Fassadenhöhe max. 7.0 m; Dachgeschosse max. 2; Grundabstand 3.5 m bzw. Baubegrenzungslinie; keine Vollgeschosszahl, keine AZ in K1. Das BZO nennt «Grundabstand max. 3.5 m bzw. Baubegrenzungslinie» (keine Mindest-Vorgabe): Shape weglassen oder 3.5 sind beide vertretbar.
- **Weisslingen** – BZO Weisslingen (9.4.2018, Stand 4.12.2023), Grundmasse-Tabelle Zentrumszone Z4.0. Baumassenziffer 4.0 m³/m²; Fassadenhöhe max. 12.0 m (keine Gesamthöhe); Grundabstand gross/klein je 4.00 m; keine Geschosszahl.
- **Lindau** – BZO Lindau (Fassung 2023), Art. 15 Grundmasse Wohnzonen. Vollgeschosse max. 2; Baumassenziffer 1.3 m³/m² (keine AZ); Fassadenhöhe 7.5 m; Grenzabstand Hauptbauten min. 5 m.
- **Volketswil** – BZO Volketswil (Teilrevision Baubegriffe, genehmigt 19.3.2024), Kernzone I Art. 9 Abs. 6 Grundmasse Neubauten. Vollgeschosse max. 2; Dachgeschosse max. 2; anrechenbares Untergeschoss max. 1; Grundabstände min. 3.5 m; Fassadenhöhe max. 7.5 m; keine AZ.

Hinweise zur Referenz:
- Der Kanton Zürich kennt in den meisten dieser Zonen keine Ausnützungsziffer, sondern die **Baumassenziffer** (m³/m²); sie lässt sich im `ivhb:`-Muster nicht ausdrücken, das Shape muss deshalb entfallen. Ebenso ist in der Mehrzahl der Zonen die **Fassadenhöhe** (nicht die Gesamthöhe) limitiert.
- Kellergeschoss: Untergeschosse zählen nach § 275 PBG nicht als Vollgeschoss (die BZO regeln «anrechenbare Untergeschosse» separat); Referenzwert deshalb `false`. Das ist die weichste der Referenzen.

## 3. Ergebnisse je Adresse

| # | Adresse | Läufe mit JSON | App akzeptiert | Verschiedene Ausgabe-Varianten | Häufigste Variante | Läufe = Referenz (ohne Keller) | Läufe = aufgelöste Parzelle | Modalwerte (VG / GH / AZ / gross / klein / Fläche / Keller) |
|---|---|---|---|---|---|---|---|---|
| 1 | Bahnhofstrasse 35, 8706 Meilen | 10/10 | 10/10 | 3 | 60 % | 9/10 | – | 4 / - / - / 3.5 / 3.5 / 532 / false |
| 2 | Felseneggstrasse 25, 8132 Egg b. Zürich | 1/10 | 1/10 | 1 | 100 % | 1/10 | – | 2 / - / 0.4 / 8 / 5 / 466 / false |
| 3 | Bahnhofplatz 1, 8340 Hinwil | 10/10 | 10/10 | 2 | 70 % | 10/10 | – | - / - / - / 5 / 5 / 14484 / false |
| 4 | Im Rebenacker 2, 8332 Russikon | 10/10 | 10/10 | 2 | 50 % | 10/10 | – | 2 / - / 0.35 / 9 / 5 / 615 / true |
| 5 | Schulstrasse 1, 8542 Wiesendangen | 10/10 | 10/10 | 1 | 100 % | 10/10 | – | 2 / - / - / 8 / 4 / 3437 / true |
| 6 | Alfred Huggenberger-Strasse 1, 8352 Elsau | 10/10 | 10/10 | 2 | 80 % | 10/10 | – | 2 / - / 0.35 / 8 / 4 / 1741 / true |
| 7 | Dorfstrasse 1, 8332 Russikon | 10/10 | 10/10 | 3 | 50 % | 10/10 | – | - / - / - / - / - / 1372 / true |
| 8 | Dorfstrasse 1, 8484 Weisslingen | 10/10 | 10/10 | 2 | 60 % | 10/10 | – | - / - / - / 4 / 4 / 1499 / false |
| 9 | Fischeracherstrasse 2, 8315 Lindau | 10/10 | 10/10 | 1 | 100 % | 10/10 | – | 2 / - / - / 5 / 5 / 506 / true |
| 10 | Zentralstrasse 1, 8604 Volketswil | 10/10 | 10/10 | 2 | 90 % | 9/10 | – | 2 / - / - / 3.5 / 3.5 / 356 / true |

### Wertverteilung je Adresse und Prüfgrösse

Format: Wert ×Anzahl (– = Shape weggelassen, null = explizit null). Fett = stimmt mit Referenz.

| # | Ort | Vollgeschosse | Gesamthöhe | AZ | gross | klein | Fläche | Keller |
|---|---|---|---|---|---|---|---|---|
| 1 | Meilen | **4** ×10 | **–** ×10 | **–** ×10 | **3.5** ×9, – ×1 | **3.5** ×9, – ×1 | 532 ×10 | false ×6, true ×4 |
| 2 | Egg | **2** ×1 | **–** ×1 | **0.4** ×1 | **8** ×1 | **5** ×1 | 466 ×1 | false ×1 |
| 3 | Hinwil | **–** ×10 | **–** ×10 | **–** ×10 | **5** ×10 | **5** ×10 | 14484 ×10 | false ×7, true ×3 |
| 4 | Russikon | **2** ×10 | **–** ×10 | **0.35** ×10 | **9** ×10 | **5** ×10 | 615 ×10 | true ×5, false ×5 |
| 5 | Wiesendangen | **2** ×10 | **–** ×10 | **–** ×10 | **8** ×10 | **4** ×10 | 3437 ×10 | true ×10 |
| 6 | Elsau | **2** ×10 | **–** ×10 | **0.35** ×10 | **8** ×10 | **4** ×10 | 1741 ×10 | true ×8, false ×2 |
| 7 | Russikon | **–** ×10 | **–** ×10 | **–** ×10 | **–** ×9, **3.5** ×1 | **–** ×9, **3.5** ×1 | 1372 ×10 | true ×6, false ×4 |
| 8 | Weisslingen | **–** ×10 | **–** ×10 | **–** ×10 | **4** ×10 | **4** ×10 | 1499 ×10 | false ×6, true ×4 |
| 9 | Lindau | **2** ×10 | **–** ×10 | **–** ×10 | **5** ×10 | **5** ×10 | 506 ×10 | true ×10 |
| 10 | Volketswil | **2** ×10 | **–** ×10 | **–** ×10 | **3.5** ×9, – ×1 | **3.5** ×9, – ×1 | 356 ×10 | true ×10 |

## 4. Abweichungen nach Art

Konsistenz- und Strukturabweichungen (gegenüber Prompt-Muster bzw. Modalwert der eigenen Adresse):

| Art | Anzahl Läufe | Läufe (Adresse-Lauf) |
|---|---|---|
| Kellergeschoss-Flag weicht vom Modalwert ab  | 22 | 1-3, 1-4, 1-9, 1-10, 3-2, 3-3, 3-8, 4-2, 4-4, 4-5, 4-6, 4-7, 6-2, 6-4, 7-4, 7-6, 7-7, 7-8, 8-1, 8-2, 8-4, 8-9 |
| API: Adresse nicht aufgelöst  | 9 | 2-1, 2-2, 2-3, 2-5, 2-6, 2-7, 2-8, 2-9, 2-10 |
| GR weicht vom Modalwert ab  | 3 | 1-3, 7-10, 10-1 |
| KL weicht vom Modalwert ab  | 3 | 1-3, 7-10, 10-1 |

Kellergeschoss-Flag (unscharfe Referenz, separat gezählt):

| Art | Anzahl | Läufe |
|---|---|---|
| Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) | 60 | 1-3, 1-4, 1-9, 1-10, 3-2, 3-3, 3-8, 4-1, 4-3, 4-8, 4-9, 4-10, 5-1, 5-2, 5-3, 5-4, 5-5, 5-6, 5-7, 5-8, 5-9, 5-10, 6-1, 6-3, 6-5, 6-6, 6-7, 6-8, 6-9, 6-10, 7-1, 7-2, 7-3, 7-5, 7-9, 7-10, 8-1, 8-2, 8-4, 8-9, 9-1, 9-2, 9-3, 9-4, 9-5, 9-6, 9-7, 9-8, 9-9, 9-10, 10-1, 10-2, 10-3, 10-4, 10-5, 10-6, 10-7, 10-8, 10-9, 10-10 |

Abweichungen gegenüber der Referenz (ohne Kellergeschoss):

| Art (Beispiel) | Anzahl | Läufe |
|---|---|---|
| GR: fehlt (Referenz: 3.5) | 2 | 1-3, 10-1 |
| KL: fehlt (Referenz: 3.5) | 2 | 1-3, 10-1 |

## 5. Alle 100 Läufe im Überblick

Spalten: Wert je Shape (– = weggelassen), ✓/✗ = gegenüber BZO-Referenz der Adresse. Markierung ⚠ = Abweichung (Konsistenz/Struktur), ✗ = Abweichung zur Referenz, ◇ = Kellergeschoss-Flag ≠ false (unscharfe Referenz), ℹ = Formathinweis.

| Lauf | Zeit | s | VG | GH | AZ | gross | klein | Fläche | Keller | App | Abweichungen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1-1 Meilen | 14:02:05 | 13 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-2 Meilen | 14:03:47 | 11 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-3 Meilen | 14:07:09 | 17 | 4 ✓ | – ✓ | – ✓ | – ✗ | – ✗ | 532 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (– statt 3.5); ⚠ KL weicht vom Modalwert ab (– statt 3.5); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ✗ GR: fehlt (Referenz: 3.5); ✗ KL: fehlt (Referenz: 3.5); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-4 Meilen | 14:10:31 | 14 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-5 Meilen | 14:13:52 | 10 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-6 Meilen | 14:17:04 | 11 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-7 Meilen | 14:20:26 | 12 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-8 Meilen | 14:23:37 | 11 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-9 Meilen | 14:26:58 | 13 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-10 Meilen | 14:30:28 | 17 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 2-1 Egg | 14:02:05 | 10 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-2 Egg | 14:04:06 | 9 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-3 Egg | 14:07:34 | 4 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-4 Egg | 14:10:53 | 13 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | false ✓ | ok | – |
| 2-5 Egg | 14:14:10 | 5 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-6 Egg | 14:17:23 | 6 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-7 Egg | 14:20:46 | 5 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-8 Egg | 14:23:56 | 5 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-9 Egg | 14:27:19 | 5 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 2-10 Egg | 14:30:53 | 5 | · | · | · | · | · | · | · | FEHLER | API: Adresse nicht aufgelöst (HTTP 404) |
| 3-1 Hinwil | 14:02:05 | 16 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-2 Hinwil | 14:04:23 | 13 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-3 Hinwil | 14:07:46 | 11 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-4 Hinwil | 14:11:14 | 11 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-5 Hinwil | 14:14:23 | 11 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-6 Hinwil | 14:17:37 | 14 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-7 Hinwil | 14:20:59 | 11 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-8 Hinwil | 14:24:09 | 13 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-9 Hinwil | 14:27:32 | 11 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-10 Hinwil | 14:31:05 | 13 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 4-1 Russikon | 14:02:16 | 16 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-2 Russikon | 14:04:43 | 11 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 4-3 Russikon | 14:08:05 | 12 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-4 Russikon | 14:11:33 | 11 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 4-5 Russikon | 14:14:42 | 12 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 4-6 Russikon | 14:17:59 | 15 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 4-7 Russikon | 14:21:18 | 10 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 4-8 Russikon | 14:24:30 | 14 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-9 Russikon | 14:27:51 | 12 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-10 Russikon | 14:31:26 | 15 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-1 Wiesendangen | 14:02:19 | 13 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-2 Wiesendangen | 14:05:02 | 12 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-3 Wiesendangen | 14:08:25 | 11 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-4 Wiesendangen | 14:11:52 | 10 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-5 Wiesendangen | 14:15:01 | 10 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-6 Wiesendangen | 14:18:22 | 11 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-7 Wiesendangen | 14:21:36 | 15 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-8 Wiesendangen | 14:24:52 | 10 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-9 Wiesendangen | 14:28:11 | 12 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-10 Wiesendangen | 14:31:49 | 12 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-1 Elsau | 14:02:22 | 14 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-2 Elsau | 14:05:22 | 10 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 6-3 Elsau | 14:08:44 | 16 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-4 Elsau | 14:12:11 | 11 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 6-5 Elsau | 14:15:20 | 16 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-6 Elsau | 14:18:41 | 17 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-7 Elsau | 14:21:59 | 14 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-8 Elsau | 14:25:10 | 15 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-9 Elsau | 14:28:31 | 17 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-10 Elsau | 14:32:09 | 14 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-1 Russikon | 14:02:31 | 11 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-2 Russikon | 14:05:40 | 14 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-3 Russikon | 14:09:08 | 16 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-4 Russikon | 14:12:29 | 11 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 7-5 Russikon | 14:15:44 | 11 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-6 Russikon | 14:19:06 | 12 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 7-7 Russikon | 14:22:21 | 11 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 7-8 Russikon | 14:25:32 | 11 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 7-9 Russikon | 14:28:56 | 16 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-10 Russikon | 14:32:31 | 14 | – ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 1372 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (3.5 statt -); ⚠ KL weicht vom Modalwert ab (3.5 statt -); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 8-1 Weisslingen | 14:02:32 | 11 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 8-2 Weisslingen | 14:06:02 | 17 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 8-3 Weisslingen | 14:09:32 | 9 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | – |
| 8-4 Weisslingen | 14:12:48 | 11 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 8-5 Weisslingen | 14:16:03 | 11 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | – |
| 8-6 Weisslingen | 14:19:26 | 10 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | – |
| 8-7 Weisslingen | 14:22:40 | 10 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-8 Weisslingen | 14:25:51 | 14 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | – |
| 8-9 Weisslingen | 14:29:20 | 15 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 8-10 Weisslingen | 14:32:53 | 13 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | – |
| 9-1 Lindau | 14:02:35 | 12 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-2 Lindau | 14:06:27 | 12 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-3 Lindau | 14:09:49 | 14 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-4 Lindau | 14:13:08 | 16 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-5 Lindau | 14:16:22 | 14 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-6 Lindau | 14:19:44 | 12 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-7 Lindau | 14:22:57 | 13 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-8 Lindau | 14:26:13 | 12 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-9 Lindau | 14:29:43 | 12 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-10 Lindau | 14:33:14 | 11 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-1 Volketswil | 14:02:42 | 15 | 2 ✓ | – ✓ | – ✓ | – ✗ | – ✗ | 356 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (– statt 3.5); ⚠ KL weicht vom Modalwert ab (– statt 3.5); ✗ GR: fehlt (Referenz: 3.5); ✗ KL: fehlt (Referenz: 3.5); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-2 Volketswil | 14:06:47 | 14 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-3 Volketswil | 14:10:11 | 12 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-4 Volketswil | 14:13:31 | 13 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-5 Volketswil | 14:16:44 | 12 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-6 Volketswil | 14:20:04 | 15 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-7 Volketswil | 14:23:18 | 11 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-8 Volketswil | 14:26:33 | 17 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-9 Volketswil | 14:30:03 | 17 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-10 Volketswil | 14:33:33 | 17 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
