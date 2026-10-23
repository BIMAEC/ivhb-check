# Atlas-Linked-Data-Test: 10 Adressen × 10 Läufe

Erzeugt: 2026-10-10 20:10. Quelle: Atlas (app.squaretech.ch), «Direkt als JSON-LD»-Prompt der App (`buildTriplesPrompt(adresse, 'jsonld')`), je Lauf ein neuer Chat. Referenzwerte: amtlicher Kataster (geo.admin.ch / Kanton ZH WFS) und die im ÖREB-Kataster publizierten kommunalen BZO.

## 1. Kernergebnis

| Kennzahl | Wert |
|---|---|
| Läufe gesamt | 40 |
| Antwort enthält JSON | 40 (100 %) |
| von der App-Pipeline (`parseShapesAutoDetect`) akzeptiert | 40 (100 %) |
| Struktur exakt wie im Prompt-Muster | 39 (98 %) |
| … zusätzlich ohne Fliesstext/Zusatzfelder/Adressabweichung | 36 (90 %) |
| Läufe ohne jegliche Abweichung (Struktur + Konsistenz innerhalb der Adresse) | 27 (68 %) |
| Läufe, die **inhaltlich der Referenz entsprechen** (5 Prüfgrössen + Grundstücksfläche; bei nicht existierender Adresse: «nicht gefunden»), alle 10 Adressen | 33 (83 %) |
| … zusätzlich Kellergeschoss-Flag = false (unscharfe Referenz) | 19 (48 %) |

### Pro Prüfgrösse (nur Läufe, die die App akzeptiert)

| Prüfgrösse | Shape vorhanden | stimmt mit BZO-Referenz überein | gleich wie Modalwert der Adresse |
|---|---|---|---|
| Vollgeschosse | 33/40 (83 %) | 33/40 (83 %) | 37/40 (93 %) |
| Gesamthöhe | 0/40 (0 %) | 40/40 (100 %) | 40/40 (100 %) |
| Ausnützungsziffer | 23/40 (58 %) | 33/40 (83 %) | 37/40 (93 %) |
| Grenzabstand gross (Hauptwohnseite) | 33/40 (83 %) | 33/40 (83 %) | 37/40 (93 %) |
| Grenzabstand klein (übrige Seiten) | 33/40 (83 %) | 33/40 (83 %) | 37/40 (93 %) |
| Grundstücksfläche (±1 % zur Katasterfläche; bei nicht existierender Adresse: null) | 33/40 | 33/40 (83 %) | 37/40 |
| Kellergeschoss angerechnet = false (BZO/PBG) | 34/40 | 19/40 (48 %) | 31/40 |

## 2. Referenzwerte (menschenlesbar, unabhängig von Atlas ermittelt)

«–» = in dieser Zone keine solche Beschränkung → laut Prompt muss das Shape **weggelassen** werden. «Existiert?» = Adresse im amtlichen Adressverzeichnis (geo.admin.ch).

| # | Adresse (Eingabe) | Existiert? | Zone (Referenzparzelle) | Fläche | Vollgeschosse | Gesamthöhe | AZ | Grenzabst. gross | Grenzabst. klein |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Felseneggstrasse 25, 8132 Egg b. Zürich | ja | W40 (Wohnzone W 40); Parz. 3052 | 465.3 m² | 2 | – | 0.4 | 8 m | 5 m |
| 2 | Alfred Huggenberger-Strasse 1, 8352 Elsau | ja | W2A (Wohnzone 2A); Parz. 3211 | 1740.2 m² | 2 | – | 0.35 | 8 m | 4 m |
| 3 | Fischeracherstrasse 2, 8315 Lindau | ja | W2/1.3 (Zweigeschossige Wohnzone 1.3); Parz. 1159 | 506.7 m² | 2 | – | – | 5 m | 5 m |
| 4 | Im Rebenacker 2, 8332 Russikon | ja | W2 (Wohnzone 2); Parz. 996 | 615.4 m² | 2 | – | 0.35 | 9 m | 5 m |


Quellen und Bemerkungen je Adresse:

- **Egg** – BZO Egg (2.9.2024), Art. 19bis Grundmasse Wohnzonen. Ausnützungsziffer max. 40 % (= 0.40); Vollgeschosse max. 2; Fassadenhöhe traufseitig max. 8.1 m (keine Gesamthöhe); kleiner Grundabstand 5 m, grosser 8 m; anrechenbares Untergeschoss in W40 nicht vorgesehen.
- **Elsau** – BZO Elsau (Fassung Nov. 2025), Art. 49 Grundmasse Wohnzonen. Ausnützungsziffer max. 35 % (= 0.35); Vollgeschosse 2; Fassadenhöhe traufseitig 7.5 m; kleiner Grundabstand 4 m, grosser 8 m; 1 Untergeschoss, 1 Dachgeschoss, 1 Attikageschoss.
- **Lindau** – BZO Lindau (Fassung 2023), Art. 15 Grundmasse Wohnzonen. Vollgeschosse max. 2; Baumassenziffer 1.3 m³/m² (keine AZ); Fassadenhöhe 7.5 m; Grenzabstand Hauptbauten min. 5 m.
- **Russikon** – BZO Russikon (Teilrevision 2.7.2024), Massvorschriften Wohnzonen W1/W2/W3/WG2/WG3. Ausnützungsziffer max. 35 % (= 0.35); Vollgeschosszahl max. 2; Fassadenhöhe max. 8.1 m; grosser Grenzabstand 9 m, kleiner 5 m.

Hinweise zur Referenz:
- Der Kanton Zürich kennt in den meisten dieser Zonen keine Ausnützungsziffer, sondern die **Baumassenziffer** (m³/m²); sie lässt sich im `ivhb:`-Muster nicht ausdrücken, das Shape muss deshalb entfallen. Ebenso ist in der Mehrzahl der Zonen die **Fassadenhöhe** (nicht die Gesamthöhe) limitiert.
- Kellergeschoss: Untergeschosse zählen nach § 275 PBG nicht als Vollgeschoss (die BZO regeln «anrechenbare Untergeschosse» separat); Referenzwert deshalb `false`. Das ist die weichste der Referenzen.

## 3. Ergebnisse je Adresse

| # | Adresse | Läufe mit JSON | App akzeptiert | Verschiedene Ausgabe-Varianten | Häufigste Variante | Läufe = Referenz (ohne Keller) | Läufe = aufgelöste Parzelle | Modalwerte (VG / GH / AZ / gross / klein / Fläche / Keller) |
|---|---|---|---|---|---|---|---|---|
| 1 | Felseneggstrasse 25, 8132 Egg b. Zürich | 10/10 | 10/10 | 4 | 60 % | 3/10 | – | - / - / - / - / - / null / null |
| 2 | Alfred Huggenberger-Strasse 1, 8352 Elsau | 10/10 | 10/10 | 2 | 90 % | 10/10 | – | 2 / - / 0.35 / 8 / 4 / 1741 / false |
| 3 | Fischeracherstrasse 2, 8315 Lindau | 10/10 | 10/10 | 2 | 90 % | 10/10 | – | 2 / - / - / 5 / 5 / 506 / true |
| 4 | Im Rebenacker 2, 8332 Russikon | 10/10 | 10/10 | 2 | 70 % | 10/10 | – | 2 / - / 0.35 / 9 / 5 / 615 / false |

### Wertverteilung je Adresse und Prüfgrösse

Format: Wert ×Anzahl (– = Shape weggelassen, null = explizit null). Fett = stimmt mit Referenz.

| # | Ort | Vollgeschosse | Gesamthöhe | AZ | gross | klein | Fläche | Keller |
|---|---|---|---|---|---|---|---|---|
| 1 | Egg | – ×7, **2** ×3 | **–** ×10 | – ×7, **0.4** ×3 | – ×7, **8** ×3 | – ×7, **5** ×3 | null ×7, 466 ×3 | null ×6, true ×2, false ×2 |
| 2 | Elsau | **2** ×10 | **–** ×10 | **0.35** ×10 | **8** ×10 | **4** ×10 | 1741 ×10 | false ×9, true ×1 |
| 3 | Lindau | **2** ×10 | **–** ×10 | **–** ×10 | **5** ×10 | **5** ×10 | 506 ×10 | true ×9, false ×1 |
| 4 | Russikon | **2** ×10 | **–** ×10 | **0.35** ×10 | **9** ×10 | **5** ×10 | 615 ×10 | false ×7, true ×3 |

### Atlas-GIS-Karte (von Atlas selbst angezeigte Rohdaten unter der Antwort)

Atlas blendet unter der JSON-Antwort eine Karte mit den strukturierten GIS-Daten ein, aus denen die Antwort entsteht. Sie war je Adresse in allen Läufen identisch (4 verschiedene Karten in 33 Läufen). Karte nur in einem Teil der Läufe: Egg (3/10) – in den übrigen Läufen meldet Atlas «Adresse nicht gefunden».

| # | Läufe mit Karte | Standort (Atlas) | Parz. | Fläche | Zone (Atlas) | Zonenbezeichnung | Fassadenhöhe | BMZ | Max. VG | Max. DG | Max. UG | Zone laut Referenz |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3/10 | Felseneggstrasse 25, Egg | 3052 | 466 m² | W40 | Wohnzone W 40 | 11.4 m | – | 2 | 2 | – | W40 (Wohnzone W 40) |
| 2 | 10/10 | Alfred Huggenberger-Strasse 1, Elsau | 3211 | 1’741 m² | W2A | Wohnzone 2A | – | – | 2 | 1 | 1 | W2A (Wohnzone 2A) |
| 3 | 10/10 | Fischeracherstrasse 2, Lindau | 1159 | 506 m² | W2/1.3 | Zweigeschossige Wohnzone 1.3 | 7.5 m | 1.3 | 2 | 1 | 1 | W2/1.3 (Zweigeschossige Wohnzone 1.3) |
| 4 | 10/10 | Im Rebenacker 2, Russikon | 996 | 615 m² | W2 | Wohnzone 2 | 8.1 m | – | 2 | 1 | – | W2 (Wohnzone 2) |

## 4. Abweichungen nach Art

Konsistenz- und Strukturabweichungen (gegenüber Prompt-Muster bzw. Modalwert der eigenen Adresse):

| Art | Anzahl Läufe | Läufe (Adresse-Lauf) |
|---|---|---|
| Kellergeschoss-Flag weicht vom Modalwert ab  | 9 | 1-3, 2-3, 1-4, 4-4, 1-7, 4-7, 1-8, 3-9, 4-10 |
| VG weicht vom Modalwert ab  | 3 | 1-4, 1-7, 1-8 |
| AZ weicht vom Modalwert ab  | 3 | 1-4, 1-7, 1-8 |
| GR weicht vom Modalwert ab  | 3 | 1-4, 1-7, 1-8 |
| KL weicht vom Modalwert ab  | 3 | 1-4, 1-7, 1-8 |
| Grundstücksfläche weicht vom Modalwert ab  | 3 | 1-4, 1-7, 1-8 |
| Adresse in Ausgabe abweichend: «…» | 3 | 1-5, 1-9, 1-10 |
| Struktur weicht vom Muster ab | 1 | 2-9 |
| @context weicht ab | 1 | 2-9 |

Kellergeschoss-Flag (unscharfe Referenz, separat gezählt):

| Art | Anzahl | Läufe |
|---|---|---|
| Kellergeschoss-Flag fehlt (null) | 6 | 1-1, 1-2, 1-5, 1-6, 1-9, 1-10 |
| Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) | 15 | 3-1, 3-2, 1-3, 2-3, 3-3, 1-4, 3-4, 4-4, 3-5, 3-6, 3-7, 4-7, 3-8, 3-10, 4-10 |

Abweichungen gegenüber der Referenz (ohne Kellergeschoss):

| Art (Beispiel) | Anzahl | Läufe |
|---|---|---|
| VG: fehlt (Referenz: 2) | 7 | 1-1, 1-2, 1-3, 1-5, 1-6, 1-9, 1-10 |
| AZ: fehlt (Referenz: 0.4) | 7 | 1-1, 1-2, 1-3, 1-5, 1-6, 1-9, 1-10 |
| GR: fehlt (Referenz: 8) | 7 | 1-1, 1-2, 1-3, 1-5, 1-6, 1-9, 1-10 |
| KL: fehlt (Referenz: 5) | 7 | 1-1, 1-2, 1-3, 1-5, 1-6, 1-9, 1-10 |
| Grundstücksfläche fehlt (null) | 7 | 1-1, 1-2, 1-3, 1-5, 1-6, 1-9, 1-10 |

## 5. Alle 100 Läufe im Überblick

Spalten: Wert je Shape (– = weggelassen), ✓/✗ = gegenüber BZO-Referenz der Adresse. Markierung ⚠ = Abweichung (Konsistenz/Struktur), ✗ = Abweichung zur Referenz, ◇ = Kellergeschoss-Flag ≠ false (unscharfe Referenz), ℹ = Formathinweis.

| Lauf | Zeit | s | VG | GH | AZ | gross | klein | Fläche | Keller | App | Abweichungen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1-1 Egg | 19:50:21 | 20 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 1-2 Egg | 19:51:58 | 20 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 1-3 Egg | 19:53:39 | 25 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 1-4 Egg | 19:55:25 | 25 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | true ◇ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 1-5 Egg | 19:57:11 | 23 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich — Adresse in der schweizerischen Adressdatenbank nicht gefunden; möglicherweise existiert sie nicht in der Schweiz oder enthält einen Tippfehler in Strasse oder Hausnummer.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 1-6 Egg | 19:58:48 | 21 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 1-7 Egg | 20:00:32 | 23 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | false ✓ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 1-8 Egg | 20:02:27 | 22 | 2 ✓ | – ✓ | 0.4 ✓ | 8 ✓ | 5 ✓ | 466 ✓ | false ✓ | ok | ⚠ VG weicht vom Modalwert ab (2 statt -); ⚠ AZ weicht vom Modalwert ab (0.4 statt -); ⚠ GR weicht vom Modalwert ab (8 statt -); ⚠ KL weicht vom Modalwert ab (5 statt -); ⚠ Grundstücksfläche weicht vom Modalwert ab (466); ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false) |
| 1-9 Egg | 20:04:05 | 21 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich — Adresse in der schweizerischen Adressdatenbank nicht gefunden; bitte Schreibweise und Hausnummer prüfen.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 1-10 Egg | 20:05:49 | 23 | – ✗ | – ✓ | – ✗ | – ✗ | – ✗ | null ✗ | null ◇ | ok | ⚠ Adresse in Ausgabe abweichend: «Felseneggstrasse 25, 8132 Egg b. Zürich wurde in der schweizerischen Adressdatenbank nicht gefunden. Die Adresse existiert möglicherweise nicht in der Schweiz oder enthält einen Tippfehler; bitte Schreibweise und Hausnummer prüfen.»; ✗ VG: fehlt (Referenz: 2); ✗ AZ: fehlt (Referenz: 0.4); ✗ GR: fehlt (Referenz: 8); ✗ KL: fehlt (Referenz: 5); ✗ Grundstücksfläche fehlt (null); ◇ Kellergeschoss-Flag fehlt (null) |
| 2-1 Elsau | 19:50:43 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 2-2 Elsau | 19:52:20 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 2-3 Elsau | 19:54:06 | 25 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | true ◇ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (true); ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 2-4 Elsau | 19:55:51 | 26 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-5 Elsau | 19:57:36 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-6 Elsau | 19:59:10 | 30 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-7 Elsau | 20:00:57 | 26 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-8 Elsau | 20:02:51 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 2-9 Elsau | 20:04:28 | 29 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | ⚠ Struktur weicht vom Muster ab: /@context/xsd: "http://www.w3.org/XMLSchema#" ≠ "http://www.w3.org/2001/XMLSchema#"; ⚠ @context weicht ab; ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 2-10 Elsau | 20:06:13 | 23 | 2 ✓ | – ✓ | 0.35 ✓ | 8 ✓ | 4 ✓ | 1741 ✓ | false ✓ | ok | – |
| 3-1 Lindau | 19:51:08 | 23 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-2 Lindau | 19:52:46 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 3-3 Lindau | 19:54:32 | 24 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-4 Lindau | 19:56:19 | 23 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-5 Lindau | 19:58:00 | 22 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-6 Lindau | 19:59:41 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss) |
| 3-7 Lindau | 20:01:25 | 34 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-8 Lindau | 20:03:16 | 24 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-9 Lindau | 20:04:58 | 25 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | false ✓ | ok | ⚠ Kellergeschoss-Flag weicht vom Modalwert ab (false); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
| 3-10 Lindau | 20:06:38 | 34 | 2 ✓ | – ✓ | – ✓ | 5 ✓ | 5 ✓ | 506 ✓ | true ◇ | ok | ◇ Kellergeschoss = true (Referenz false, unscharf: «anrechenbares Untergeschoss» zählt nicht als Vollgeschoss); ℹ Zahlenformat in sh:message (z. B. 5.0 statt 5) – semantisch identisch |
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
