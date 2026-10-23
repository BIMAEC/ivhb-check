# Test des verbesserten Prompts gegen Atlas (Chat)

Durchgeführt in Chrome gegen `app.squaretech.ch`: **10 Adressen × 3 Läufe = 30 Läufe**, je Lauf ein neuer Chat, Prompt «Direkt als JSON-LD» aus ifc-lite (`buildTriplesPrompt`), je ca. 30 s. Einzelne Läufe: [laeufe.csv](laeufe.csv).

Änderungen am Prompt gegenüber dem 100er-Test: nur eine Ausnützungsbeschränkung (AZ **oder** BMZ), Untergeschoss-Frage mit Verweis auf § 275 PBG, «Erfinde nichts» statt Standard-Grenzabstand 6/3, keine Kommentare ausserhalb des JSON, neue Felder `zone` und `rechtsgrundlage` in `ivhb:Eingabedaten`, Hinweis auf Fussnoten bei der Gesamthöhe.

## Ergebnis

| Kennzahl | Neuer Prompt | Bisheriger Prompt (100 Läufe) |
|---|---|---|
| Antwort ist gültiges JSON | 29/30 (97 %) | 99/100 |
| davon ohne Fliesstext, Zusatzfelder oder Zusatzknoten | 29/29 (100 %) | 93 % |
| `untergeschossAngerechnet = false` (wie § 275 PBG) | 27/29 (93 %) | 37 % |
| alle Prüfgrössen + Fläche korrekt (Vollgeschosse, Fassadenhöhe, AZ bzw. BMZ, Grenzabstände, Fläche ±1 %) | 24/30 (80 %) | 88 % (anderer Referenzstand) |
| Gesamthöhe weggelassen (Referenz: in keiner dieser Zonen geregelt) | 30/30 | 100 % |

Die 6 Läufe ohne volle Übereinstimmung:

| Lauf | Ursache |
|---|---|
| Egg b. Zürich ×3 | Atlas findet die Adresse **nicht** («nicht in der schweizerischen Adressdatenbank»). Die Adresse existiert (amtliches Verzeichnis, W40). Der Prompt führt hier korrekt zu einem leeren Soll-Graph statt zu erfundenen Werten. Auf Nachfrage bestätigt Atlas das auch bei «8132 Egg». |
| Russikon Dorfstrasse 1 ×2 | Die Parzelle liegt zu 48 % in der Kernzone K1 und zu 52 % in der dreigeschossigen Wohnzone mit Gewerbeerleichterung (WG3); das hat Atlas auf Nachfrage selbst ausgewiesen. Der Prompt sagt «überwiegende Zone», Atlas liefert in 2 von 3 Läufen WG3 (VG 3), einmal K1. Die Referenz «K1» ist damit nicht eindeutig. |
| Wiesendangen Lauf 3 | Antwort in der Seitenansicht abgeschnitten (Messfehler des Treibers, nicht des Prompts). Neu zu laufen. |

## Was sich verbessert hat

- **Baumassenziffer** wird erkannt: Hinwil Z/3.5 (BMZ 3.5), Wiesendangen W2/2.4 (BMZ 2.4), Lindau W2/1.3 (BMZ 1.3), Weisslingen Z4.0 (BMZ 4.0, Referenz: eigene Lesart des Zonencodes). In keinem Lauf kamen AZ und BMZ gleichzeitig vor.
- **Untergeschosse** mit nur 2 Ausreissern (Wiesendangen Lauf 1, Lindau Lauf 2) statt gut 60 %.
- **Struktur:** keine Zusatztexte mehr, `zone` und `rechtsgrundlage` stehen im Graph.
- **Konsistenz** innerhalb einer Adresse: alle Werte identisch ausser den oben genannten Fällen.

## Offen

- Referenz für Weisslingen (BMZ 4.0) und Russikon K1/WG3 bestätigen.
- Egg b. Zürich bei Squaretech melden (Adresse fehlt im Atlas-Adressdienst).
- Wiesendangen Lauf 3 wiederholen; Treiber soll bei abgeschnittener Antwort länger warten.
- 3 Läufe pro Adresse reichen nicht für eine 95-%-Aussage; dafür wären ≥ 59 fehlerfreie Läufe nötig.

---

# Zweite Verbesserung des Prompts («v4») – erneuter Test

Gleicher Aufbau (10 Adressen × 3 Läufe, Chrome gegen `app.squaretech.ch`, neuer Chat je Lauf, gleiche Referenz). Der Treiber wartet bei unvollständigem JSON länger (behebt die abgeschnittene Antwort aus dem ersten Test).

Änderungen am Prompt gegenüber v3:
- **Untergeschoss-Flag:** «Standardwert ist false»; `true` nur mit genanntem Artikel in `rechtsgrundlage`.
- **Mehrere Zonen:** alle Werte aus der Zone mit dem grössten Flächenanteil, im Feld `zone` alle Zonen mit Anteil in % (z. B. «WG3 (52 %); K1 (48 %)»).
- **Adresse nicht gefunden:** zuerst Schreibvarianten versuchen; erst dann leere Shapes mit `zone = "Adresse nicht gefunden"`.
- **Kontrolle vor der Ausgabe:** höchstens eines der Shapes AZ/BMZ, kein Shape mit 0/null, `true` nur mit Artikel, gültige Syntax.

## Ergebnis

| Kennzahl | v3 | v4 |
|---|---|---|
| gültiges JSON | 29/30 | **30/30** |
| ohne Fliesstext/Zusatzfelder/Zusatzknoten | 29/29 | **30/30** |
| Untergeschosse = `false` | 27/29 | **30/30** |
| alle Prüfgrössen + Fläche korrekt | 24/30 (80 %) | **26/30 (87 %)** |
| Gesamthöhe weggelassen | 30/30 | 30/30 |

Verbleibende 4 Läufe:

| Fall | Läufe | Beobachtung |
|---|---|---|
| Egg b. Zürich | 2 von 3 «Adresse nicht gefunden» | Mit der neuen Anweisung wurde die Adresse in 1 von 3 Läufen gefunden (W40, 466 m², VG 2, FH 8.1, korrekt). Bisher 0 von 3. Ursache bleibt der Adressdienst von Atlas. |
| Russikon Dorfstrasse 1 | 2 von 3 weichen von der Referenz «K1» ab | `zone` nennt jetzt in allen 3 Läufen «WG3 (52 %); K1 (48 %)», die Werte stammen aber aus wechselnden Zonen (VG 3 / ohne / FH 7). Die Parzelle liegt real in zwei Zonen; der Prompt macht das sichtbar, erzwingt aber keine einheitliche Wahl. |

## Einschränkung

3 Läufe pro Adresse bleiben eine kleine Stichprobe; es gelten dieselben Vorbehalte wie oben (Referenz Weisslingen, Russikon).

---

# Warum nur 87 %? Dritte Verbesserung («v5»)

Die 4 Abweichungen aus v4 stammen aus nur **zwei** Ursachen, nicht aus Fehlern bei den übrigen Prüfgrössen. Ohne diese beiden Fälle sind es 26/26 (100 %):

| Ursache | Läufe | Wer ist «schuld» |
|---|---|---|
| Atlas kennt die Adresse nicht (Egg) | 2 | Adressdienst von Atlas; der Prompt kann nur umgehen |
| Parzelle liegt in zwei Zonen (Russikon, Dorfstrasse 1: K1 48 % / WG3 52 %) | 2 | Referenz ist nicht eindeutig; Atlas wählt je Lauf anders |

Änderungen in v5:
1. **Parzellenangaben im Prompt:** ifc-lite hängt Parzellennummer, EGRID und LV95-Koordinaten an (aus Georeferenz und Kataster). Atlas kann die Parzelle damit auch ohne auffindbare Adresse bestimmen.
2. **Mischparzellen:** «entscheide dich für GENAU EINE Zone, … nimm ALLE Werte ausschliesslich aus dieser, mische nie Werte verschiedener Zonen; nenne sie im Feld zone zuerst».

## Test v5 (14 Läufe: Egg ×3, Russikon Dorfstrasse ×3, übrige 8 Adressen ×1)

| Fall | v3 | v4 | v5 |
|---|---|---|---|
| Egg b. Zürich gefunden und korrekt | 0/3 | 1/3 | **2/3** |
| Russikon Dorfstrasse 1 wie Referenz | 1/3 | 1/3 | 1/3 (ein Lauf wählt K1 trotz 48 %, zwei WG3 mit wechselnden Werten) |
| übrige 8 Adressen | – | – | 7/8 (Volketswil: Grenzabstand diesmal weggelassen, in v4 3/3 vorhanden) |
| JSON gültig, ohne Zusatztext | – | 30/30 | 14/14 |
| Untergeschosse = `false` | – | 30/30 | 14/14 |

Gesamt v5: 10 von 14 voll korrekt.

## Einschätzung

- Die Parzellenangaben bringen Egg weiter (2/3), lösen es aber nicht ganz: Atlas ist hier selbst unzuverlässig.
- Mischparzellen bleiben unzuverlässig, weil Atlas für die Zone WG3 selbst nicht stabil Vollgeschosse oder Fassadenhöhe nennt. Das ist ein Datenproblem der BZO-Abfrage, nicht des Prompts.
- Volketswil zeigt Streuung: eine einzelne Auslassung in 4 Läufen; mit 1 Lauf nicht belastbar.

## Nächste Schritte (nicht umgesetzt)

- **Zone von ifc-lite liefern statt von Atlas ermitteln lassen:** Zone und Flächenanteile aus dem kantonalen Nutzungsplan (GIS-ZH WFS) holen und dem Prompt mitgeben («Zone laut Nutzungsplanung: WG3 52 %, K1 48 %»). Atlas muss dann nur noch die Werte dieser Zone liefern. Voraussetzung: Der WFS ist aus dem Browser erreichbar (CORS ungeprüft).
- Egg b. Zürich bei Squaretech melden.
- Mehr Läufe für Volketswil und Russikon.

---

# Test mit 12 neuen Adressen (Gebäude ganz in einer Bauzone)

12 Adressen aus 12 weiteren harmonisierten Gemeinden, je Zone eine Parzelle mit Gebäude und **100 % Anteil in einer Bauzone** (aus `Parzellen-pro-Bauzone.csv`). Prompt v5 (mit Parzellenangaben), 3 Läufe je Adresse = **36 Läufe**, Chrome gegen `app.squaretech.ch`. Referenz: Grundmasse-Tabelle der jeweiligen BZO (Text, nicht von Atlas).

| # | Adresse | Zone | Referenz (VG / FH / GH / Dichte / Gr. / kl. Grenzabstand) | Ergebnis (3 Läufe) |
|---|---|---|---|---|
| 1 | Eichacherstrasse 32, Aesch | W2½A | 2 / 7.5 / – / – (nur ÜZ) / 10 / 5 | 3/3 korrekt |
| 2 | Bettswilerstrasse 24, Bäretswil | W3/55 | 3 / 11 / – / AZ 0.55 / 12 / 6 | 3/3 korrekt |
| 3 | Säntisstrasse 33e, Brütten | W1/20 | 1 / 4 / **7.5** / AZ 0.20 / 8 / 3.5 | 3/3 korrekt (inkl. Gesamthöhe) |
| 4 | Neue Winterthurerstr. 22, Bassersdorf | WG2/1.9 | 2 / 8.1 / – / BMZ 1.9 / 10 / 5 | 3/3 korrekt |
| 5 | Ringstrasse 141, Buchs | WG3 | 3 / 11.4 / – / AZ 0.50 / 11 / 6 | **0/3**: Gesamthöhe 14.7 zusätzlich |
| 6 | Breitenstrasse 5, Aeugst | K2B | 2 / 7.3 / – / AZ ~0.4–0.45 / 8 / 4 | **0/3**: FH 7.5 (1×), sonst weggelassen |
| 7 | Buchserstrasse 9, Dällikon | K | 2 / 7.5 / – / AZ 0.50 / 5 / 5 | 3/3 korrekt |
| 8 | Huebwiesenstrasse 35, Geroldswil | Z3.6 | – / 17 / **23** / BMZ 3.6 / 10 / 5 | 3/3 korrekt (inkl. Gesamthöhe) |
| 9 | Rikonerstrasse 24, Effretikon | Z3.3 | – / 14 / – / BMZ 3.3 / 10 / 5 | **0/3**: «Adresse nicht gefunden» |
| 10 | Feldstrasse 12, Dänikon | G | – / – / **12** / BMZ 3.5 / 5 / 5 | **0/3**: 12 m als Fassadenhöhe statt Gesamthöhe |
| 11 | Kreuzstrasse 6b, Dürnten | G/5.0 | – / 13.7 / – / BMZ 5.0 / (verweist auf Nachbarzone) | 3/3 korrekt |
| 12 | Zürcherstrasse 69, Oberengstringen | W/2.8 | – / 13.5 / – / BMZ 2.8 / 8 / 5 | **0/3**: Vollgeschosse 4 erfunden |

## Kennzahlen

| Kennzahl | Wert |
|---|---|
| gültiges JSON, ohne Zusatztext/-felder | **36/36** |
| Untergeschosse = `false` | **36/36** |
| Dichteart und -wert (AZ bzw. BMZ) korrekt | 33/36 (3 × Adresse nicht gefunden) |
| Grenzabstände korrekt | 32/36 |
| Vollgeschosse korrekt | 33/36 |
| Gesamthöhe korrekt (vorhanden bzw. weggelassen) | 33/36 |
| Fassadenhöhe korrekt | 27/36 |
| **alle Prüfgrössen + Fläche korrekt** | **21/36 (58 %)** |

## Befund: Die Fehler sind systematisch, nicht zufällig

Je Adresse sind alle 3 Läufe gleich: 7 Adressen 3/3 korrekt, 5 Adressen 0/3. Das Muster zeigt vier Ursachen, die der Prompt beheben kann bzw. nicht:

1. **Attika-Zuschlag als Gesamthöhe (Buchs):** Die BZO sagt «Attikageschoss: Zuschlag 3.3 m, wobei dieses Mass zugleich als Gesamthöhe gilt». Atlas rechnet 11.4 + 3.3 = 14.7 und meldet es als Gesamthöhe der Zone. Das ist keine Zonen-Gesamthöhe.
2. **Höhenbegriffe vertauscht (Dänikon):** «Gesamthöhe bis First 12 m» wird als Fassadenhöhe gemeldet.
3. **Vollgeschosse erfunden (Oberengstringen):** Die Tabelle nennt für W/2.8 keine Vollgeschosse, Atlas liefert 4 (vermutlich aus der Höhe abgeleitet).
4. **Atlas findet die Adresse nicht (Effretikon, wie Egg):** Trotz Parzellennummer, EGRID und Koordinaten.

Aeugst (K2B) ist ein Sonderfall: Die BZO-Tabelle hat zwei Spalten K2A/K2B; Atlas liefert FH 7.5 (BZO: 7.30) oder lässt sie weg.

## Vorschläge (nicht umgesetzt)

- Prompt: «Zuschläge für Attikageschosse (auch wenn sie als „zugleich Gesamthöhe“ bezeichnet werden) sind keine Gesamthöhe der Zone».
- Prompt: «Gesamthöhe (auch „bis First“) → GesamtHoeheShape, Fassadenhöhe → FassadenHoeheShape; nie vertauschen».
- Prompt: «Vollgeschosse nur, wenn die BZO sie für die Zone ausdrücklich nennt; nicht aus Höhen ableiten».
- Effretikon und Egg bei Squaretech melden (Adressdienst).

---

# Begriffsgesteuerter Prompt («v6») – Nachtest der 4 auffälligen Adressen

Statt weiterer Ad-hoc-Regeln wird der Prompt jetzt aus den **Begriffsdefinitionen der Ontologie** erzeugt (`lib/rdf/ivhbTerms.ts`): je Begriff IRI, Definition, Synonyme (`skos:altLabel`, neu in `ivhb-zh.ttl`: «Grundabstand», «Gesamthöhe bis First», «Traufseitige Fassadenhöhe» u. a.) und «NICHT gemeint»-Abgrenzungen (z. B. Attika-Zuschlag ≠ Gesamthöhe). Ein Test prüft, dass Registry und Ontologie übereinstimmen.

Nachtest: Buchs, Dänikon, Oberengstringen, Aeugst je 3 Läufe + 3 Gegenproben (Brütten, Geroldswil, Bassersdorf je 1).

| Adresse | v5 | v6 | Bemerkung |
|---|---|---|---|
| Buchs WG3 (Attika «zugleich Gesamthöhe») | 0/3 | **3/3** | Gesamthöhe 14.7 nicht mehr geliefert |
| Oberengstringen W/2.8 (keine Vollgeschosse in BZO) | 0/3 | **3/3** | Vollgeschosse nicht mehr erfunden |
| Gegenproben Brütten (GH 7.5), Geroldswil (GH 23), Bassersdorf | 3/3 | **3/3** | echte Gesamthöhe bleibt erhalten |
| Dänikon G | 0/3 | 0/3 | Referenz fraglich, siehe unten |
| Aeugst K2B | 0/3 | 0/3 | Atlas nutzt anderen BZO-Stand, siehe unten |

JSON gültig und sauber: 15/15; Untergeschosse = `false`: 15/15.

## Nachfragen bei Atlas

- **Dänikon G:** Atlas nennt «Fassadenhöhe **und** Gesamthöhe je max. 12 m, Art. 20 Abs. 1 BZO». Das heruntergeladene ÖREB-Dokument kennt nur «Gesamthöhe bis First 12 m». Entweder weicht der Stand ab oder meine Referenz ist zu eng: kein sicherer Fehler von Atlas.
- **Aeugst K2B:** Atlas zitiert «Gebäudehöhe max. 7.50 m» (Art. 4 Abs. 12). Die harmonisierte BZO (in Kraft seit 14.02.2026) nennt «Fassadenhöhe 7.30 m». Atlas verwendet hier offenbar den **Stand vor der Harmonisierung**; zudem findet es die Adresse nicht. Ein Quellenproblem bei frisch harmonisierten Gemeinden, kein Prompt-Problem.

## Test v7: 12 neue Adressen in 12 bisher ungeprüften Gemeinden (Prompt v6, 1 Lauf je Adresse)

Auswahl aus `Parzellen-pro-Bauzone.csv`: bebaute Parzelle, **100 % in einer Zone**, Adresse liegt auf der Parzelle, Gemeinde in keinem früheren Test. Referenz = Grundmasse-Tabelle der jeweiligen BZO (Text der ÖREB-Dokumente). Alle Läufe über den Prompt aus ifc-lite (mit Parzellennummer, EGRID, LV95-Koordinaten).

**Erste Runde ungültig:** Ich hatte bei allen 12 Adressen Parzellennummer und Fläche vertauscht. Atlas hat daraufhin teils andere Parzellen genommen (z. B. «Wald»). Die Runde zählt nicht; die Zahlen unten stammen aus der Wiederholung mit den richtigen Nummern.

| # | Adresse | Zone | Referenz (BZO) | Atlas | Urteil |
|---|---|---|---|---|---|
| 1 | Widenacherstrasse 7, Hedingen | W 2.5 | BMZ 2.5, FH 10.5, GH 17.5 (Flachdach 14.0), gross 9, klein 6 | identisch | ✓ |
| 2 | Sagenrainstrasse 44, Fehraltorf | W2.1 | BMZ 2.1, FH 8.5, gross 7, klein 4 | identisch | ✓ |
| 3 | Bergholzweg 30, Ebmatingen (Maur) | W2/35 | VG 2, AZ 0.35, FH 7.5, gross 10, klein 6 | «Adresse nicht gefunden» | ✗ → mit Gemeinde-Satz ✓ |
| 4 | In der Müseren 12, Pfaffhausen (Fällanden) | W3D | VG 3, BMZ 2.5, FH 10.5, gross 10, klein 5 | identisch | ✓ |
| 5 | Bergstrasse 8, Uitikon Waldegg | W2a | VG 2, AZ 0.30, FH 7.8, gross 7, klein 6 | identisch | ✓ |
| 6 | Schäppi-Naef-Strasse 7, Oberrieden | W3 (55 %) | VG 3, AZ 0.55, FH 11.5 (traufseitig), gross = klein 5; Gesamthöhe nur bei Flachdach | VG 3, AZ 0.55, G/K 5 ✓; **FH 12 und GH 15.3** (Flachdach-Spalte) | ✗ FH, GH zusätzlich |
| 7 | Gewerbestrasse 13, Niederhasli | WG2 | FH 8.1, klein 5, kein grosser Grundabstand, keine AZ/BMZ/VG | identisch (grosser Abstand weggelassen) | ✓ |
| 8 | Bodenackerstrasse 3, Obfelden | W3/26 | VG 3, FH 10.5, gross 12, klein 6, weder AZ noch BMZ (Überbauungsziffer) | identisch, AZ/BMZ weggelassen | ✓ |
| 9 | Winklerstrasse 21, Embrach | W2A2 | BMZ 1.7, FH 7.5, gross 10, klein 4 | identisch | ✓ |
| 10 | Dorf 16, Herrliberg | KD (Kernzone) | VG 3, FH 7.9, gross 7, klein 3.5 | identisch | ✓ |
| 11 | Erlenwiesenstrasse 15, Glattbrugg (Opfikon) | W3 | VG 3, AZ 0.65, FH 10.5, GH 14 (nur Attika/Flachdach), gross 12, klein 5 | «Adresse nicht gefunden» | ✗ → mit Gemeinde-Satz ✓ |
| 12 | Chrummwisstrasse 28, Oberglatt | W2/30 | VG 2, AZ 0.30, FH 8.1, gross 9, klein 4 (Tabelle schlecht lesbar) | identisch | ✓ |

**Ergebnis**
- 10 von 12 Adressen beim ersten Versuch gefunden; 9 davon in allen Werten identisch zur Referenz, Oberrieden mit Flachdach-Werten.
- **Art der Ausnützungsbeschränkung 12/12 richtig** (AZ oder BMZ, bei Obfelden keines von beiden). Untergeschosse `false` 12/12, JSON gültig 12/12, Zone «100 %» 12/12, Grundstücksfläche stimmt mit der Vermessung überein.
- Auf Wertebene: 52 von 54 erwarteten Shapes richtig, dazu eine überzählige Gesamthöhe (Oberrieden). Mit 1 Lauf je Adresse ist das keine belastbare Quote.

**Neuer Befund: Ortsteile.** Atlas findet Adressen nicht, deren Ort ein Ortsteil bzw. Postort ist (Ebmatingen → Maur, Glattbrugg → Opfikon). Das gleiche Muster zeigten Egg b. Zürich und Effretikon. Mit dem Gemeindenamen als Ort werden beide gefunden und alle Werte stimmen.

**Umgesetzt:** ifc-lite liest die politische Gemeinde aus dem GWR (`ggdename`) und fügt dem Prompt einen Satz an: «Politische Gemeinde: Maur. Der Ort in der Adresse ist ein Ortsteil bzw. Postort; suche die Adresse im Zweifel auch mit «Maur» als Ort.» (nur wenn die Gemeinde nicht schon in der Adresse steht). Geprüft mit den zwei Originaladressen: **2/2 gefunden, alle Werte richtig**. Noch nicht an Egg b. Zürich und Effretikon getestet.

**Oberrieden:** Die BZO führt Schrägdach und Flachdach getrennt (FH 11.5 / 12.0, GH nur Flachdach 15.3). Atlas nimmt die Flachdach-Spalte. Die Vorgabe «traufseitig bzw. bei Flachdach» im Prompt lässt beides zu; das ist eine Mehrdeutigkeit der BZO, kein klarer Fehler.

## Test v7b: Wiederholungen, Egg, Effretikon und neue Vollgeschoss-Regel (insgesamt 44 Läufe)

Aufbau: Prompt v6 plus Gemeinde-Satz (bei Ortsteil-Adressen); Wiederholungen der 12 Adressen aus Test v7 (Läufe 2 und 3), Egg b. Zürich ×3, Effretikon ×3. Danach Prompt v7 mit neuer Regel zu den Vollgeschossen (14 Läufe).

### Prompt v6 (30 Läufe)

| Fall | Ergebnis |
|---|---|
| 10 Adressen, Läufe 2 und 3 (20 Läufe) | 17 voll korrekt, 1 × Adresse nicht gefunden (Pfaffhausen, hier noch ohne Gemeinde-Satz), 1 × leerer Soll-Graph (Pfaffhausen), 2 × **Vollgeschosse aus dem Zonennamen erfunden** (Niederhasli WG2 → «2», Embrach W2A2 → «2»; die BZO legt dort keine fest) |
| Maur/Ebmatingen und Opfikon/Glattbrugg mit Gemeinde-Satz (je 2 Läufe, dazu die 2 Einzelläufe aus Test v7) | **6/6 gefunden und voll korrekt** (vorher 0/2) |
| Egg b. Zürich ×3 (Felseneggstrasse 25) | 1/3 gefunden und korrekt (W40: VG 2, AZ 0.4, FH 8.1, 8/5); 2/3 «Adresse nicht gefunden». Der Gemeinde-Satz entfällt hier, weil «Egg» schon in der Adresse steht. Problem bleibt offen. |
| Effretikon ×3 (Rikonerstrasse 24, Gemeinde «Illnau-Effretikon») | **3/3 gefunden** und stabil: BMZ 3.3, Grenzabstand 10/5, Fläche 916, Zone Z 3.3. Die **Fassadenhöhe 14 m fehlt in 3/3**: sie steht nicht in der Grundmasse-Tabelle, sondern in einem späteren Artikel (11.1.5); Atlas lässt sie weg statt etwas zu erfinden. |

### Neue Regel (Prompt v7, 14 Läufe)

Befund: Atlas nahm bei Niederhasli (WG2) und Embrach (W2A2) die Vollgeschosse aus der Zahl im Zonenkürzel. Die Ontologie (`ivhb-app.ttl`) wurde ergänzt, der Prompt-Baustein neu erzeugt (`pnpm generate:ivhb-terms`):
- «NICHT gemeint: … eine aus dem Zonenkürzel abgeleitete Zahl (z. B. 2 aus «W2» oder «WG2»)»
- «Nur nennen, wenn die BZO … ausdrücklich festlegt (Zahl in der Grundmasse-Tabelle oder im Artikeltext), nie aus dem Zonennamen abgeleitet»

| Fall | v6 | v7 |
|---|---|---|
| Niederhasli WG2 ×3 | 2/3 (1 × VG 2 erfunden) | **3/3** |
| Embrach W2A2 ×3 | 2/3 (1 × VG 2 erfunden) | **3/3** |
| Pfaffhausen (Fällanden) ×3, mit Gemeinde-Satz | 1/3 | **3/3** |
| Gegenprobe: Zonen mit ausdrücklichen Vollgeschossen (Obfelden, Uitikon, Oberglatt, Herrliberg, Oberrieden) ×1 | 5/5 | **5/5** (Vollgeschosse bleiben erhalten) |

Gesamt Prompt v7: 14 von 14 voll korrekt. Das sind kleine Stichproben: Die Verbesserung ist plausibel, aber nicht statistisch belegt.

### Stand der offenen Punkte

- **Ortsteil-Adressen:** gelöst durch den Gemeinde-Satz (Maur, Opfikon, Fällanden, Illnau-Effretikon).
- **Egg b. Zürich:** weiterhin 1/3. Der Satz greift nicht, weil die Gemeinde «Egg» heisst und die Adresse «Egg b. Zürich» schon enthält. Bei Squaretech melden.
- **Effretikon Fassadenhöhe:** fehlt, weil sie nur in einem Zusatzartikel steht.
