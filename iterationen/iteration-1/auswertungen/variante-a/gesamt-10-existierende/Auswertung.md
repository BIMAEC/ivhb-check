# Atlas-Linked-Data-Test: 10 Adressen × 10 Läufe

Erzeugt: 2026-10-10 20:10. Quelle: Atlas (app.squaretech.ch), «Direkt als JSON-LD»-Prompt der App (`buildTriplesPrompt(adresse, 'jsonld')`), je Lauf ein neuer Chat. Referenzwerte: amtlicher Kataster (geo.admin.ch / Kanton ZH WFS) und die im ÖREB-Kataster publizierten kommunalen BZO.

## 1. Kernergebnis

| Kennzahl | Wert |
|---|---|
| Läufe gesamt | 100 |
| Antwort enthält JSON | 99 (99 %) |
| von der App-Pipeline (`parseShapesAutoDetect`) akzeptiert | 99 (99 %) |
| Struktur exakt wie im Prompt-Muster | 96 (96 %) |
| … zusätzlich ohne Fliesstext/Zusatzfelder/Adressabweichung | 93 (93 %) |
| Läufe ohne jegliche Abweichung (Struktur + Konsistenz innerhalb der Adresse) | 68 (68 %) |
| Läufe, die **inhaltlich der Referenz entsprechen** (5 Prüfgrössen + Grundstücksfläche; bei nicht existierender Adresse: «nicht gefunden»), alle 10 Adressen | 88 (88 %) |
| … zusätzlich Kellergeschoss-Flag = false (unscharfe Referenz) | 35 (35 %) |

### Pro Prüfgrösse (nur Läufe, die die App akzeptiert)

| Prüfgrösse | Shape vorhanden | stimmt mit BZO-Referenz überein | gleich wie Modalwert der Adresse |
|---|---|---|---|
| Vollgeschosse | 63/99 (64 %) | 92/99 (93 %) | 96/99 (97 %) |
| Gesamthöhe | 0/99 (0 %) | 99/99 (100 %) | 99/99 (100 %) |
| Ausnützungsziffer | 23/99 (23 %) | 92/99 (93 %) | 96/99 (97 %) |
| Grenzabstand gross (Hauptwohnseite) | 81/99 (82 %) | 88/99 (89 %) | 91/99 (92 %) |
| Grenzabstand klein (übrige Seiten) | 81/99 (82 %) | 88/99 (89 %) | 91/99 (92 %) |
| Grundstücksfläche (±1 % zur Katasterfläche; bei nicht existierender Adresse: null) | 92/99 | 92/99 (93 %) | 96/99 |
| Kellergeschoss angerechnet = false (BZO/PBG) | 93/99 | 37/99 (37 %) | 76/99 |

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
| 1 | Bahnhofstrasse 35, 8706 Meilen | 10/10 | 10/10 | 4 | 50 % | 7/10 | – | 4 / - / - / 3.5 / 3.5 / 532 / false |
| 2 | Felseneggstrasse 25, 8132 Egg b. Zürich | 10/10 | 10/10 | 4 | 60 % | 3/10 | – | - / - / - / - / - / null / null |
| 3 | Bahnhofplatz 1, 8340 Hinwil | 10/10 | 10/10 | 2 | 60 % | 10/10 | – | - / - / - / 5 / 5 / 14484 / false |
| 4 | Im Rebenacker 2, 8332 Russikon | 10/10 | 10/10 | 2 | 70 % | 10/10 | – | 2 / - / 0.35 / 9 / 5 / 615 / false |
| 5 | Schulstrasse 1, 8542 Wiesendangen | 10/10 | 10/10 | 1 | 100 % | 10/10 | – | 2 / - / - / 8 / 4 / 3437 / true |
| 6 | Alfred Huggenberger-Strasse 1, 8352 Elsau | 10/10 | 10/10 | 2 | 90 % | 10/10 | – | 2 / - / 0.35 / 8 / 4 / 1741 / false |
| 7 | Dorfstrasse 1, 8332 Russikon | 10/10 | 10/10 | 4 | 70 % | 9/10 | – | - / - / - / - / - / 1372 / true |
| 8 | Dorfstrasse 1, 8484 Weisslingen | 9/10 | 9/10 | 2 | 56 % | 9/10 | – | - / - / - / 4 / 4 / 1499 / true |
| 9 | Fischeracherstrasse 2, 8315 Lindau | 10/10 | 10/10 | 2 | 90 % | 10/10 | – | 2 / - / - / 5 / 5 / 506 / true |
| 10 | Zentralstrasse 1, 8604 Volketswil | 10/10 | 10/10 | 1 | 100 % | 10/10 | – | 2 / - / - / 3.5 / 3.5 / 356 / true |

### Wertverteilung je Adresse und Prüfgrösse

Format: Wert ×Anzahl (– = Shape weggelassen, null = explizit null). Fett = stimmt mit Referenz.

| # | Ort | Vollgeschosse | Gesamthöhe | AZ | gross | klein | Fläche | Keller |
|---|---|---|---|---|---|---|---|---|
| 1 | Meilen | **4** ×10 | **–** ×10 | **–** ×10 | **3.5** ×7, – ×3 | **3.5** ×7, – ×3 | 532 ×10 | false ×6, true ×4 |
| 2 | Egg | – ×7, **2** ×3 | **–** ×10 | – ×7, **0.4** ×3 | – ×7, **8** ×3 | – ×7, **5** ×3 | null ×7, 466 ×3 | null ×6, true ×2, false ×2 |
| 3 | Hinwil | **–** ×10 | **–** ×10 | **–** ×10 | **5** ×10 | **5** ×10 | 14484 ×10 | false ×6, true ×4 |
| 4 | Russikon | **2** ×10 | **–** ×10 | **0.35** ×10 | **9** ×10 | **5** ×10 | 615 ×10 | false ×7, true ×3 |
| 5 | Wiesendangen | **2** ×10 | **–** ×10 | **–** ×10 | **8** ×10 | **4** ×10 | 3437 ×10 | true ×10 |
| 6 | Elsau | **2** ×10 | **–** ×10 | **0.35** ×10 | **8** ×10 | **4** ×10 | 1741 ×10 | false ×9, true ×1 |
| 7 | Russikon | **–** ×10 | **–** ×10 | **–** ×10 | **–** ×8, **3.5** ×1, 6 ×1 | **–** ×8, **3.5** ×1, 3 ×1 | 1372 ×10 | true ×8, false ×2 |
| 8 | Weisslingen | **–** ×9 | **–** ×9 | **–** ×9 | **4** ×9 | **4** ×9 | 1499 ×9 | true ×5, false ×4 |
| 9 | Lindau | **2** ×10 | **–** ×10 | **–** ×10 | **5** ×10 | **5** ×10 | 506 ×10 | true ×9, false ×1 |
| 10 | Volketswil | **2** ×10 | **–** ×10 | **–** ×10 | **3.5** ×10 | **3.5** ×10 | 356 ×10 | true ×10 |

### Atlas-GIS-Karte (von Atlas selbst angezeigte Rohdaten unter der Antwort)

Atlas blendet unter der JSON-Antwort eine Karte mit den strukturierten GIS-Daten ein, aus denen die Antwort entsteht. Sie war je Adresse in allen Läufen identisch (10 verschiedene Karten in 92 Läufen). Karte nur in einem Teil der Läufe: Egg (3/10), Weisslingen (9/10) – in den übrigen Läufen meldet Atlas «Adresse nicht gefunden».

| # | Läufe mit Karte | Standort (Atlas) | Parz. | Fläche | Zone (Atlas) | Zonenbezeichnung | Fassadenhöhe | BMZ | Max. VG | Max. DG | Max. UG | Zone laut Referenz |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 10/10 | Bahnhofstrasse 35, Meilen | 420 | 532 m² | QEZ | Quartiererhaltungszone | – | – | – | – | – | QEZ (Quartiererhaltungszone «Bahnhofstrasse») |
| 2 | 3/10 | Felseneggstrasse 25, Egg | 3052 | 466 m² | W40 | Wohnzone W 40 | 11.4 m | – | 2 | 2 | – | W40 (Wohnzone W 40) |
| 3 | 10/10 | Bahnhofplatz 1, Hinwil | 7897 | 14’484 m² | Z/3.5 | Zentrumszone 3.5 | 13.5 m | 3.5 | – | – | – | Z/3.5 (Zentrumszone 3.5) |
| 4 | 10/10 | Im Rebenacker 2, Russikon | 996 | 615 m² | W2 | Wohnzone 2 | 8.1 m | – | 2 | 1 | – | W2 (Wohnzone 2) |
| 5 | 10/10 | Schulstrasse 1, Wiesendangen | WD4445 | 3’437 m² | W2/2.4 | Wohnzone 2/2.4 | – | 2.4 | 2 | 2 | 1 | W2/2.4 (Wohnzone 2/2.4) |
| 6 | 10/10 | Alfred Huggenberger-Strasse 1, Elsau | 3211 | 1’741 m² | W2A | Wohnzone 2A | – | – | 2 | 1 | 1 | W2A (Wohnzone 2A) |
| 7 | 10/10 | Dorfstrasse 1, Russikon | 1850 | 1’372 m² | K1 | Kernzone 1 | 7 m | – | – | 2 | – | K1 (Kernzone 1) |
| 8 | 9/10 | Dorfstrasse 1, Weisslingen | 2705 | 1’499 m² | Z 4.0 | Zentrumszone 4.0 | 12 m | 4 | – | – | – | Z4.0 (Zentrumszone 4.0) |
| 9 | 10/10 | Fischeracherstrasse 2, Lindau | 1159 | 506 m² | W2/1.3 | Zweigeschossige Wohnzone 1.3 | 7.5 m | 1.3 | 2 | 1 | 1 | W2/1.3 (Zweigeschossige Wohnzone 1.3) |
| 10 | 10/10 | Zentralstrasse 1, Volketswil | 2977 | 356 m² | KI | Kernzone I | 7.5 m | – | 2 | 2 | 1 | KI (Kernzone I) |

## 4. Abweichungen nach Art

Konsistenz- und Strukturabweichungen (gegenüber Prompt-Muster bzw. Modalwert der eigenen Adresse):

| Art | Anzahl Läufe | Läufe (Adresse-Lauf) |
|---|---|---|
| Kellergeschoss-Flag weicht vom Modalwert ab  | 23 | 8-2, 1-3, 1-4, 3-4, 8-4, 3-5, 7-5, 1-6, 3-7, 8-8, 1-9, 8-9, 3-10, 7-10, 2-3, 6-3, 2-4, 4-4, 2-7, 4-7, 2-8, 9-9, 4-10 |
| GR weicht vom Modalwert ab  | 8 | 7-1, 1-2, 1-6, 1-9, 7-10, 2-4, 2-7, 2-8 |
| KL weicht vom Modalwert ab  | 8 | 7-1, 1-2, 1-6, 1-9, 7-10, 2-4, 2-7, 2-8 |
| Struktur weicht vom Muster ab | 3 | 10-6, 5-9, 6-9 |
| VG weicht vom Modalwert ab  | 3 | 2-4, 2-7, 2-8 |
| AZ weicht vom Modalwert ab  | 3 | 2-4, 2-7, 2-8 |
| Grundstücksfläche weicht vom Modalwert ab  | 3 | 2-4, 2-7, 2-8 |
| Adresse in Ausgabe abweichend: «…» | 3 | 2-5, 2-9, 2-10 |
| @context weicht ab | 2 | 10-6, 6-9 |
| LEERE ANTWORT  | 1 | 8-1 |

Kellergeschoss-Flag (unscharfe Referenz, separat gezählt):

| Art | Anzahl | Läufe |
|---|---|---|
| Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) | 56 | 5-1, 7-1, 10-1, 5-2, 7-2, 10-2, 1-3, 5-3, 7-3, 8-3, 10-3, 1-4, 3-4, 5-4, 7-4, 10-4, 3-5, 5-5, 8-5, 10-5, 1-6, 5-6, 7-6, 8-6, 10-6, 3-7, 5-7, 7-7, 8-7, 10-7, 5-8, 7-8, 10-8, 1-9, 5-9, 7-9, 10-9, 3-10, 5-10, 8-10, 10-10, 9-1, 9-2, 2-3, 6-3, 9-3, 2-4, 9-4, 4-4, 9-5, 9-6, 9-7, 4-7, 9-8, 9-10, 4-10 |
| Kellergeschoss-Flag fehlt (null) | 6 | 2-1, 2-2, 2-5, 2-6, 2-9, 2-10 |

Abweichungen gegenüber der Referenz (ohne Kellergeschoss):

| Art (Beispiel) | Anzahl | Läufe |
|---|---|---|
| GR: fehlt (Referenz: 3.5) | 10 | 1-2, 1-6, 1-9, 2-1, 2-2, 2-3, 2-5, 2-6, 2-9, 2-10 |
| KL: fehlt (Referenz: 3.5) | 10 | 1-2, 1-6, 1-9, 2-1, 2-2, 2-3, 2-5, 2-6, 2-9, 2-10 |
| VG: fehlt (Referenz: 2) | 7 | 2-1, 2-2, 2-3, 2-5, 2-6, 2-9, 2-10 |
| AZ: fehlt (Referenz: 0.4) | 7 | 2-1, 2-2, 2-3, 2-5, 2-6, 2-9, 2-10 |
| Grundstücksfläche fehlt (null) | 7 | 2-1, 2-2, 2-3, 2-5, 2-6, 2-9, 2-10 |
| GR: 6 statt (optional) 3.5 | 1 | 7-10 |
| KL: 3 statt (optional) 3.5 | 1 | 7-10 |
| Grenzabstände 6/3 = Prompt-Default übernommen (nicht aus BZO/PBG) | 1 | 7-10 |

## 5. Alle 100 Läufe im Überblick

Spalten: Wert je Shape (– = weggelassen), ✓/✗ = gegenüber BZO-Referenz der Adresse. Markierung ⚠ = Abweichung (Konsistenz/Struktur), ✗ = Abweichung zur Referenz, ◇ = Kellergeschoss-Flag ≠ false (unscharfe Referenz), ℹ = Formathinweis.

| Lauf | Zeit | s | VG | GH | AZ | gross | klein | Fläche | Keller | App | Abweichungen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1-1 Meilen | 17:17:01 | 26 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-2 Meilen | 17:22:39 | 26 | 4 ✓ | – ✓ | – ✓ | – ✗ | – ✗ | 532 ✓ | false ✓ | ok | ⚠ GR weicht vom Modalwert ab (– statt 3.5); ⚠ KL weicht vom Modalwert ab (– statt 3.5); ✗ GR: fehlt (Referenz: 3.5); ✗ KL: fehlt (Referenz: 3.5) |
| 1-3 Meilen | 17:27:04 | 25 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-4 Meilen | 17:31:30 | 28 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-5 Meilen | 17:35:51 | 26 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-6 Meilen | 17:40:17 | 25 | 4 ✓ | – ✓ | – ✓ | – ✗ | – ✗ | 532 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (– statt 3.5); ⚠ KL weicht vom Modalwert ab (– statt 3.5); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ✗ GR: fehlt (Referenz: 3.5); ✗ KL: fehlt (Referenz: 3.5); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-7 Meilen | 17:44:43 | 23 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-8 Meilen | 17:48:57 | 25 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 1-9 Meilen | 17:53:06 | 31 | 4 ✓ | – ✓ | – ✓ | – ✗ | – ✗ | 532 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (– statt 3.5); ⚠ KL weicht vom Modalwert ab (– statt 3.5); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ✗ GR: fehlt (Referenz: 3.5); ✗ KL: fehlt (Referenz: 3.5); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-10 Meilen | 17:57:21 | 22 | 4 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 532 ✓ | false ✓ | ok | – |
| 2-1 Egg | 19:50:21 | 20 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-2 Egg | 19:51:58 | 20 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-3 Egg | 19:53:39 | 25 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 2-4 Egg | 19:55:25 | 25 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | true ◇ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-5 Egg | 19:57:11 | 23 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich — Adresse in der schweizerischen Adressdatenbank nicht gefunden; möglicherweise existiert sie nicht in der Schweiz oder enthält einen Tippfehler in Strasse oder Hausnummer.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-6 Egg | 19:58:48 | 21 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-7 Egg | 20:00:32 | 23 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | false ✓ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 2-8 Egg | 20:02:27 | 22 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | false ✓ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 2-9 Egg | 20:04:05 | 21 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich — Adresse in der schweizerischen Adressdatenbank nicht gefunden; bitte Schreibweise und Hausnummer prüfen.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-10 Egg | 20:05:49 | 23 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich wurde in der schweizerischen Adressdatenbank nicht gefunden. Die Adresse existiert möglicherweise nicht in der Schweiz oder enthält einen Tippfehler; bitte Schreibweise und Hausnummer prüfen.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 3-1 Hinwil | 17:18:28 | 26 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-2 Hinwil | 17:23:30 | 23 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-3 Hinwil | 17:27:57 | 22 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-4 Hinwil | 17:32:21 | 23 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-5 Hinwil | 17:36:41 | 23 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-6 Hinwil | 17:41:11 | 25 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-7 Hinwil | 17:45:31 | 22 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-8 Hinwil | 17:49:45 | 25 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-9 Hinwil | 17:54:00 | 23 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-10 Hinwil | 17:58:07 | 22 | – ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 14484 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 4-1 Russikon | 19:51:33 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-2 Russikon | 19:53:12 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-3 Russikon | 19:54:57 | 26 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-4 Russikon | 19:56:44 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-5 Russikon | 19:58:24 | 22 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-6 Russikon | 20:00:07 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-7 Russikon | 20:02:01 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 4-8 Russikon | 20:03:41 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | – |
| 4-9 Russikon | 20:05:25 | 22 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 4-10 Russikon | 20:07:14 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 9 ✓ | 5 ✓ | 615 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-1 Wiesendangen | 17:19:20 | 31 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-2 Wiesendangen | 17:24:17 | 26 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-3 Wiesendangen | 17:28:40 | 25 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-4 Wiesendangen | 17:33:09 | 29 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-5 Wiesendangen | 17:37:31 | 23 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-6 Wiesendangen | 17:41:59 | 28 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-7 Wiesendangen | 17:46:25 | 27 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-8 Wiesendangen | 17:50:34 | 25 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 5-9 Wiesendangen | 17:54:50 | 24 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ⚠ Struktur weicht vom Muster ab: /@graph/0..2/sh:property/sh:message: Zusatztext (Zone, Rechtsgrundlage) an der Meldung angehängt; ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 5-10 Wiesendangen | 17:58:52 | 31 | 2 ✓ | – ✓ | – ✓ | 8 ✓ | 4 ✓ | 3437 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-1 Elsau | 19:50:43 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 6-2 Elsau | 19:52:20 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 6-3 Elsau | 19:54:06 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 6-4 Elsau | 19:55:51 | 26 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-5 Elsau | 19:57:36 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-6 Elsau | 19:59:10 | 30 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-7 Elsau | 20:00:57 | 26 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-8 Elsau | 20:02:51 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 6-9 Elsau | 20:04:28 | 29 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ⚠ Struktur weicht vom Muster ab: /@context/xsd: "http://www.w3.org/XMLSchema#" ≠ "http://www.w3.org/2001/XMLSchema#"; ⚠ @context weicht ab; ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 6-10 Elsau | 20:06:13 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 7-1 Russikon | 17:20:17 | 28 | – ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 1372 ✓ | true ◇ | ok | ⚠ GR weicht vom Modalwert ab (3.5 statt -); ⚠ KL weicht vom Modalwert ab (3.5 statt -); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-2 Russikon | 17:25:09 | 31 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-3 Russikon | 17:29:32 | 28 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-4 Russikon | 17:34:05 | 25 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-5 Russikon | 17:38:20 | 28 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 7-6 Russikon | 17:42:59 | 25 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-7 Russikon | 17:47:17 | 23 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-8 Russikon | 17:51:23 | 25 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-9 Russikon | 17:55:40 | 22 | – ✓ | – ✓ | – ✓ | – ✓ | – ✓ | 1372 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 7-10 Russikon | 17:59:48 | 27 | – ✓ | – ✓ | – ✓ | 6 ✗ | 3 ✗ | 1372 ✓ | false ✓ | ok | ⚠ GR weicht vom Modalwert ab (6 statt -); ⚠ KL weicht vom Modalwert ab (3 statt -); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ✗ GR: 6 statt (optional) 3.5; ✗ KL: 3 statt (optional) 3.5; ✗ Grenzabstände 6/3 = Prompt-Default übernommen (nicht aus BZO/PBG); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-1 Weisslingen | 17:20:47 | 49 | · | · | · | · | · | · | · | FEHLER | LEERE ANTWORT (kein JSON, keine Daten) |
| 8-2 Weisslingen | 17:25:41 | 22 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-3 Weisslingen | 17:30:01 | 25 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-4 Weisslingen | 17:34:32 | 25 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-5 Weisslingen | 17:38:50 | 32 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-6 Weisslingen | 17:43:25 | 22 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-7 Weisslingen | 17:47:42 | 23 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-8 Weisslingen | 17:51:49 | 22 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-9 Weisslingen | 17:56:04 | 22 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 8-10 Weisslingen | 18:00:16 | 23 | – ✓ | – ✓ | – ✓ | 4 ✓ | 4 ✓ | 1499 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-1 Lindau | 19:51:08 | 23 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-2 Lindau | 19:52:46 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-3 Lindau | 19:54:32 | 24 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-4 Lindau | 19:56:19 | 23 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-5 Lindau | 19:58:00 | 22 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-6 Lindau | 19:59:41 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 9-7 Lindau | 20:01:25 | 34 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-8 Lindau | 20:03:16 | 24 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-9 Lindau | 20:04:58 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 9-10 Lindau | 20:06:38 | 34 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 10-1 Volketswil | 17:22:08 | 30 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-2 Volketswil | 17:26:31 | 31 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-3 Volketswil | 17:30:54 | 34 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-4 Volketswil | 17:35:25 | 25 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-5 Volketswil | 17:39:50 | 25 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-6 Volketswil | 17:44:15 | 26 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ⚠ Struktur weicht vom Muster ab: /@context/xsd: "http://www.w3.org/XMLSchema#" ≠ "http://www.w3.org/2001/XMLSchema#"; ⚠ @context weicht ab; ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-7 Volketswil | 17:48:32 | 23 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-8 Volketswil | 17:52:38 | 27 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-9 Volketswil | 17:56:56 | 24 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 10-10 Volketswil | 18:01:08 | 30 | 2 ✓ | – ✓ | – ✓ | 3.5 ✓ | 3.5 ✓ | 356 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
