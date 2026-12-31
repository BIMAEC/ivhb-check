# Prozentwerte je Prompt-Version (Iterationen)

Erzeugt von `skripte-generieren/iterationen-prozent.mjs` aus den Einzelauswertungen `generieren-auswertung/<version>/*.json`, den Protokollen `atlas-test-100/abfragen/*.md` (nur v6, Vollständigkeit), `abdeckung/abdeckung-ivhb.json`, `abdeckung/abdeckung-normal.json` und den Kopfdateien `prompts-generieren/*.kopf.txt`. Aufruf: `node skripte-generieren/iterationen-prozent.mjs --versionen v1,v2,v3,v4,v5,v6,v7,v8,v9` (fehlende Versionen werden ausgelassen). Jede Zahl steht als «x von n (p %)». Nicht berechenbare Zahlen sind «n. b.» mit Grund, nichts ist geschätzt.

## Vergleichbarkeit (bitte zuerst lesen)

- **Die Parzellenmengen sind verschieden**: v1 bis v6 laufen auf den 3 Entwicklungsparzellen p03/p07/p09 (je 1 Lauf, v2 und v4 zusätzlich ein zweiter Lauf), v7 auf 6 neuen Parzellen (Teil 1 nur in r1, r2 nur Teil 2), v8 auf 10 neuen Parzellen mit 2 bis 3 Läufen. Auch die Läufe-Zahl ist verschieden. **Prozentwerte verschiedener Versionen sind nur eingeschränkt vergleichbar**; die Entwicklungsparzellen sind zudem die, an denen die Prompts verbessert wurden (Gefahr der Überanpassung), v7 und v8 sind frische Parzellen.
- **Keine Scheingenauigkeit**: Prozente sind auf ganze Prozent gerundet; bei kleinem n (3 bis 50 Läufe oder Antworten) sind die Unsicherheiten gross. Das Wilson-Konfidenzintervall (95 %) steht in Tabelle 2. Läufe derselben Parzelle sind nicht unabhängig, die Intervalle sind daher eher zu schmal.
- **Kein Gesamtprozent**: Die Kennzahlen messen Verschiedenes (Lesbarkeit, Vokabular, Ausführbarkeit, Treffer, Vollständigkeit, Abruf). Es wird bewusst kein Mittel über Kennzahlen gebildet. Stattdessen sagt Tabelle 3 je Kennzahl, ob die Version das Ziel erreicht.
- **Nenner wechseln mit der Zählweise**: C1 zählt bis v6 Läufe, ab v7 Antworten (Teile). C2 zählt bis v6 die Verwendungen in Shapes, ab v7 in Shapes und Kopf. C3 zählt Shapes. A zählt Referenzwerte (nur v1 bis v6).

## Tabelle 1: Kennzahlen je Version («x von n (p %)»)

| Version | Lesbar (C1) | Ontologiekonform (C2) | Ausführbar (C3 strikt) | Treffer gegen Kanton (A) | Vollständigkeit 18 Grössen klassenstreng | … mit Klasse Kleinbaute/Anbaute | Eindeutigkeit | Abruf: Läufe ohne Abruffehler | Abruf: Parzellen ohne Abruffehler | Fläche = amtlich |
|---|---|---|---|---|---|---|---|---|---|---|
| v1 | 3 von 3 (100 %) | 152 von 152 (100 %) | 0 von 61 (0 %) | 13 von 13 (100 %); ohne FH_ALLG 12 von 12 | n. b. (erst ab v6 definiert, Prompt kannte die 18 Grössen nicht) | n. b. (erst ab v6 definiert) | 2 von 3 (67 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v2 | 5 von 5 (100 %) | 259 von 259 (100 %) | 77 von 112 (69 %) | 23 von 23 (100 %); ohne FH_ALLG 21 von 21 | n. b. (erst ab v6 definiert, Prompt kannte die 18 Grössen nicht) | n. b. (erst ab v6 definiert) | 3 von 5 (60 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v3 | 3 von 3 (100 %) | 112 von 112 (100 %) | 43 von 53 (81 %) | 13 von 13 (100 %); ohne FH_ALLG 12 von 12 | n. b. (erst ab v6 definiert, Prompt kannte die 18 Grössen nicht) | n. b. (erst ab v6 definiert) | 2 von 3 (67 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v4 | 6 von 6 (100 %) | 314 von 314 (100 %) | 103 von 137 (75 %) | 26 von 26 (100 %); ohne FH_ALLG 24 von 24 | n. b. (erst ab v6 definiert, Prompt kannte die 18 Grössen nicht) | n. b. (erst ab v6 definiert) | 4 von 6 (67 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v5 | 3 von 3 (100 %) | 170 von 170 (100 %) | 59 von 59 (100 %) | 13 von 13 (100 %); ohne FH_ALLG 12 von 12 | n. b. (erst ab v6 definiert, Prompt kannte die 18 Grössen nicht) | n. b. (erst ab v6 definiert) | 2 von 3 (67 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v6 | 3 von 3 (100 %) | 131 von 131 (100 %) | 49 von 49 (100 %) | 13 von 13 (100 %); ohne FH_ALLG 12 von 12 | 52 von 54 (96 %) | 53 von 54 (98 %) | 3 von 3 (100 %) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Abruf erst ab v7 erfasst) | n. b. (Fläche erst ab v7 im Kopf) |
| v7 | 15 von 15 (100 %) | 357 von 357 (100 %) | 75 von 75 (100 %) | n. b. (kein Referenzwert, neue Parzellen ohne plan) | 116 von 119 (97 %) | 119 von 119 (100 %) | 7 von 7 (100 %) | 7 von 9 (78 %) | 4 von 6 (67 %) | 6 von 6 (100 %) |
| v8 | 50 von 50 (100 %) | 1107 von 1107 (100 %) | 258 von 258 (100 %) | n. b. (kein Referenzwert, neue Parzellen ohne plan) | 348 von 356 (98 %) | 356 von 356 (100 %) | 18 von 18 (100 %) | 19 von 25 (76 %) | 8 von 10 (80 %) | 21 von 25 (84 %) |
| v9 | 50 von 50 (100 %) | 1362 von 1363 (100 %) | 362 von 362 (100 %) | n. b. (kein Referenzwert, neue Parzellen ohne plan) | 427 von 450 (95 %) | 448 von 450 (100 %) | 22 von 22 (100 %) | 25 von 25 (100 %) | 10 von 10 (100 %) | 25 von 25 (100 %) |

Zusatz zu C3: «strikt» heisst JSON-LD wörtlich nach dem @context der Antwort, ohne Typzwang. v1 hat strikt 0, weil im @context die Typangabe `@type:@id` für sh:path, sh:targetClass und regel:siehe fehlt (Pfad und Zielklasse werden als Zeichenketten gelesen, nicht als IRI); mit nachträglichem Typzwang wären es bei v1 46 von 61 (75 %).

## Tabelle 2: Wilson-Konfidenzintervall (95 %) der Anteile aus Tabelle 1

| Version | C1 | C2 | C3 strikt | A | Vollst. streng | Vollst. mit Kleinb. | Eindeutigkeit | Abruf Läufe | Abruf Parzellen | Fläche |
|---|---|---|---|---|---|---|---|---|---|---|
| v1 | 44–100 % | 98–100 % | 0–6 % | 77–100 % | n. b. | n. b. | 21–94 % | n. b. | n. b. | n. b. |
| v2 | 57–100 % | 99–100 % | 60–77 % | 86–100 % | n. b. | n. b. | 23–88 % | n. b. | n. b. | n. b. |
| v3 | 44–100 % | 97–100 % | 69–89 % | 77–100 % | n. b. | n. b. | 21–94 % | n. b. | n. b. | n. b. |
| v4 | 61–100 % | 99–100 % | 67–82 % | 87–100 % | n. b. | n. b. | 30–90 % | n. b. | n. b. | n. b. |
| v5 | 44–100 % | 98–100 % | 94–100 % | 77–100 % | n. b. | n. b. | 21–94 % | n. b. | n. b. | n. b. |
| v6 | 44–100 % | 97–100 % | 93–100 % | 77–100 % | 87–99 % | 90–100 % | 44–100 % | n. b. | n. b. | n. b. |
| v7 | 80–100 % | 99–100 % | 95–100 % | n. b. | 93–99 % | 97–100 % | 65–100 % | 45–94 % | 30–90 % | 61–100 % |
| v8 | 93–100 % | 100–100 % | 99–100 % | n. b. | 96–99 % | 99–100 % | 82–100 % | 57–89 % | 49–94 % | 65–94 % |
| v9 | 93–100 % | 100–100 % | 99–100 % | n. b. | 92–97 % | 98–100 % | 85–100 % | 87–100 % | 72–100 % | 87–100 % |

## Tabelle 3: Erreicht die Version das Ziel?

Ziel je Kennzahl 100 % (alle Anteile k = n). «ja» nur bei k = n; sonst «nein» mit Anteil. Das ist eine Ja-Nein-Aussage je Kennzahl, kein Gesamturteil.

| Version | C1 (Ziel 100 %) | C2 (Ziel 100 %) | C3 strikt (Ziel 100 %) | A (Ziel 100 %) | Vollständigkeit klassenstreng (Ziel 100 %) | Vollständigkeit mit Kleinb. (Ziel 100 %) | Eindeutigkeit (Ziel 100 %) | Abruf Läufe (Ziel 100 %) | Fläche (Ziel 100 %) |
|---|---|---|---|---|---|---|---|---|---|
| v1 | ja | ja | nein (0 von 61) | ja | n. b. | n. b. | nein (2 von 3) | n. b. | n. b. |
| v2 | ja | ja | nein (77 von 112) | ja | n. b. | n. b. | nein (3 von 5) | n. b. | n. b. |
| v3 | ja | ja | nein (43 von 53) | ja | n. b. | n. b. | nein (2 von 3) | n. b. | n. b. |
| v4 | ja | ja | nein (103 von 137) | ja | n. b. | n. b. | nein (4 von 6) | n. b. | n. b. |
| v5 | ja | ja | ja | ja | n. b. | n. b. | nein (2 von 3) | n. b. | n. b. |
| v6 | ja | ja | ja | ja | nein (52 von 54) | nein (53 von 54) | ja | n. b. | n. b. |
| v7 | ja | ja | ja | n. b. | nein (116 von 119) | ja | ja | nein (7 von 9) | ja |
| v8 | ja | ja | ja | n. b. | nein (348 von 356) | ja | ja | nein (19 von 25) | nein (21 von 25) |
| v9 | ja | nein (1362 von 1363) | ja | n. b. | nein (427 von 450) | nein (448 von 450) | ja | ja | ja |

Abdeckung (Tabelle 4) und Beständigkeit (Tabelle 5) haben kein festes Ziel: Die Abdeckung misst gegen eine Referenz, die selbst Atlas ist; Beständigkeit ist nicht Richtigkeit.

## Tabelle 4: Abdeckung der IVHB-Elemente gegen die Referenzabfragen (nur wo berechnet)

**Die Referenz ist selbst Atlas** (ref-freitext: Atlas-Antwort als Fliesstext; ref-normal: normale Atlas-Abfrage ohne Formatvorgabe), also zirkulär und keine unabhängige Wahrheit. Die Nenner sind je Version verschieden (Zahl der Läufe; je Lauf die Referenzregeln der jeweiligen Parzelle), und die Referenz selbst schwankt zwischen Läufen. Zahlen aus den Skriptausgaben `abdeckung-ivhb.json` und `abdeckung-normal.json` übernommen, nicht neu codiert; für Versionen ohne Eintrag liegen keine Abdeckungszahlen vor.

| Version | gegen ref-freitext (absolute Regeln, gedeckt) | Läufe | gegen ref-normal (gedeckt) | Läufe |
|---|---|---|---|---|
| v1 | 30 von 39 (77 %) | 3 | n. b. (nicht berechnet) | – |
| v2 | 53 von 69 (77 %) | 5 | 34 von 41 (83 %) | 3 |
| v3 | 31 von 39 (79 %) | 3 | n. b. (nicht berechnet) | – |
| v4 | 63 von 78 (81 %) | 6 | 74 von 82 (90 %) | 6 |
| v5 | 33 von 39 (85 %) | 3 | 39 von 41 (95 %) | 3 |
| v6 | n. b. (nicht berechnet) | – | n. b. (nicht berechnet) | – |
| v7 | n. b. (nicht berechnet) | – | n. b. (nicht berechnet) | – |
| v8 | n. b. (nicht berechnet) | – | n. b. (nicht berechnet) | – |
| v9 | n. b. (nicht berechnet) | – | n. b. (nicht berechnet) | – |

## Tabelle 5: Beständigkeit (nur Versionen mit mindestens 2 verwertbaren Läufen je Parzelle)

| Version | Läufe je Parzelle | Grundregel-Wert in allen verwertbaren Läufen gleich | Fundstelle gleich (streng) | Fundstelle gleich (normalisiert) | Sonderregeln Jaccard (Mittel ohne leere Paare) | Einstufung wechselnd |
|---|---|---|---|---|---|---|
| v1 | 1 bis 1 | n. b. (nur 1 Lauf je Parzelle (3 Parzellen)) | n. b. | n. b. | n. b. | n. b. |
| v2 | 1 bis 2; Parzellen mit ≥ 2 verwertbaren Läufen: 2 von 3 | 16 von 19 (84 %) | 0 von 17 (0 %) | 17 von 17 (100 %) | 0.55 (2 Paare, 0 beide leer) | n. b. (keineRegel-Einstufung im Rohdaten-JSON nicht gespeichert) |
| v3 | 1 bis 1 | n. b. (nur 1 Lauf je Parzelle (3 Parzellen)) | n. b. | n. b. | n. b. | n. b. |
| v4 | 2 bis 2; Parzellen mit ≥ 2 verwertbaren Läufen: 3 von 3 | 26 von 28 (93 %) | 17 von 26 (65 %) | 25 von 26 (96 %) | 0.19 (3 Paare, 0 beide leer) | n. b. (keineRegel-Einstufung im Rohdaten-JSON nicht gespeichert) |
| v5 | 1 bis 1 | n. b. (nur 1 Lauf je Parzelle (3 Parzellen)) | n. b. | n. b. | n. b. | n. b. |
| v6 | 1 bis 1 | n. b. (nur 1 Lauf je Parzelle (3 Parzellen)) | n. b. | n. b. | n. b. | n. b. |
| v7 | 1 bis 2; Parzellen mit ≥ 2 verwertbaren Läufen: 1 von 6 | n. b. (Nenner 0) | n. b. (Fundstellen im Rohdaten-JSON nicht gespeichert) | n. b. (Fundstellen im Rohdaten-JSON nicht gespeichert) | n. b. (keine Paare mit Sonderregeln oder Sonderregeln nicht gespeichert) | n. b. (keineRegel-Einstufung im Rohdaten-JSON nicht gespeichert) |
| v8 | 2 bis 3; Parzellen mit ≥ 2 verwertbaren Läufen: 8 von 10 | 41 von 54 (76 %) | 26 von 41 (63 %) | 36 von 41 (88 %) | 0.27 (22 Paare, 6 beide leer) | 13 von 144 (9 %) |
| v9 | 2 bis 3; Parzellen mit ≥ 2 verwertbaren Läufen: 10 von 10 | 60 von 82 (73 %) | 56 von 60 (93 %) | 56 von 60 (93 %) | 0.50 (36 Paare, 4 beide leer) | 24 von 180 (13 %) |

## Tabelle 6: Stichprobe, Parzellenmenge und Hauptänderung je Version

| Version | Parzellen | Läufe | Atlas-Aufrufe | Hauptänderung gegenüber der Vorversion (Kurzfassung, Quelle: Kopfdatei) |
|---|---|---|---|---|
| v1 | 3 Entwicklungsparzellen: p03, p07, p09 | 3 | 3 (1 Aufruf je Lauf) | Erstfassung: Atlas schreibt Regeln frei als SHACL-JSON-LD (RASE/OTCVU), Vokabular als Namensliste; keine Vorversion |
| v2 | 3 Entwicklungsparzellen: p03, p07, p09 | 5 | 5 (1 Aufruf je Lauf) | Typzwang im @context (@type:@id) UND Zonenrahmen im Kopf (zwei Änderungen auf Anweisung von Projektteam) |
| v3 | 3 Entwicklungsparzellen: p03, p07, p09 | 3 | 3 (1 Aufruf je Lauf) | auswahl/anwendbarkeit nennen nur Einschränkungen über Zielklasse und Zone hinaus (Basis v2) |
| v4 | 3 Entwicklungsparzellen: p03, p07, p09 | 6 | 6 (1 Aufruf je Lauf) | Kappung 30 auf 60 und «keine Bauvorschrift mit Grenzwert weglassen» (Basis v2, nicht v3) |
| v5 | 3 Entwicklungsparzellen: p03, p07, p09 | 3 | 3 (1 Aufruf je Lauf) | Umfang nur IVHB-Elemente, alle Ebenen (Kanton wo BZO schweigt), Kappung 40 (Basis v4) |
| v6 | 3 Entwicklungsparzellen: p03, p07, p09 | 3 | 3 (1 Aufruf je Lauf) | alle 18 Grössen je Regel oder keineRegel, höchstens eine Grundregel je Grösse, gleiche Semantik wie Abfüllen (Basis v5) |
| v7 | 6 neue Parzellen: Illnau-Effretikon, Opfikon, Geroldswil, Dürnten, Neerach, Maur | 9 | 15 (1 Aufruf je vorhandenem Teil) | Aufteilung in zwei Prompts (Teil 1: 7, Teil 2: 11 Grössen) und Grundstücksfläche im Kopf (Basis v6) |
| v8 | 10 neue Parzellen: Hüttikon, Egg, Meilen, Bassersdorf, Lindau, Niederhasli, Zell (ZH), Fällanden, Russikon, Obfelden | 25 | 50 (1 Aufruf je vorhandenem Teil) | A Abruf kennzeichnen (regel:abruf), B Parzellenkontext im Kopf von Teil 2, C siehe Kopfdatei (Basis v7) |
| v9 | 10 neue Parzellen: Hüttikon, Egg, Meilen, Bassersdorf, Lindau, Niederhasli, Zell (ZH), Fällanden, Russikon, Obfelden | 25 | 50 (1 Aufruf je vorhandenem Teil) | keine Kurzfassung im Skript hinterlegt, siehe Kopfdatei |

Zeile «Version:» der Kopfdateien (wörtlich, gekürzt):

- v1 (v1-frei-rase-otcvu.kopf.txt): Version: v1 «Regeln frei erzeugen», Ausgabe JSON-LD mit SHACL, Schema nach RASE und OTCVU. Erste Fassung, keine Vorversion.
- v2 (v2-frei-iri-zonenrahmen.kopf.txt): Version: v2, Nachfolger von v1-frei-rase-otcvu.txt. Zwei Änderungen auf Anweisung von Projektteam, je mit eigener Hypothese und getrennt messbar (C3 hängt nur an Änderung 1, E nur an Änderung 2). Sonst unverändert (A 13 von 13, C1 3 von 3, C2 erfunden 0 von 152 bleiben Kontrolle). | Änderungen: ÄNDERUNG 1: Typzwang im @context / ÄNDERUNG 2: Zonenrahmen im Kopf, anwendbarkeit nur darüber hinaus
- v3 (v3-frei-nichttrivial.kopf.txt): Version: v3, Nachfolger von v2-frei-iri-zonenrahmen.txt. GENAU EINE Änderung.
- v4 (v4-frei-vollstaendig.kopf.txt): Version: v4 = v2-frei-iri-zonenrahmen.txt (NICHT v3) mit GENAU EINER Aenderung (ein Satz ersetzt «Hoechstens 30 Regeln: …»).
- v5 (v5-frei-ivhb-elemente.kopf.txt): Version: v5 = v4-frei-vollstaendig.txt, Paket «Umfang = IVHB-Elemente, alle Ebenen» (5 Zeilen: 8, 29, 31, 32, 35).
- v6 (v6-frei-alle-pruefgroessen.kopf.txt): Version: v6 = v5-frei-ivhb-elemente.txt, Paket «Vollstaendigkeit, Eindeutigkeit, gleiche Semantik wie das Abfuellen» (untrennbar: alle drei dienen einer Forderung, der identischen Pruefung beider Ansaetze).
- v7 (v7.kopf.txt): Version: v7 = v6-frei-alle-pruefgroessen.txt, aufgeteilt in ZWEI Prompts (Teil 1, Teil 2), dazu die Grundstuecksflaeche. Auftrag Projektteam (Logbuch 2026-11-01 11:30 und Folgewunsch): «Ergaenze die Grundstuecksflaeche im Prompt, nutze allenfalls 2 Prompts (wenn 10 000 Zeichen zu knapp werden).» Die Aenderungen a) bis c) lassen sich nicht trennen: Die Flaeche passt nicht mehr in den einen Prompt (v6 958
- v8 (v8.kopf.txt): Version: v8 = v7 (zwei Teile) mit drei Aenderungen A bis C. Auftrag Projektteam: «Verbessere den Prompt erneut und pruefe ihn gegen» 10 neue Parzellen in harmonisierten Gemeinden, je 3 Laeufe (Beständigkeit der Antworten). Alles Uebrige wie v7 (Schema, 7 + 11 Groessen und Teilung, R101-Nummerierung ab Teil 2, Klassen-Regel fuer Kleinbauten, Grundstuecksflaeche im Kopf von Teil 1, Zeilen 3-5 mit «Im Bode | Änderungen: A. ABRUF KENNZEICHNEN / B. PARZELLENKONTEXT IM KOPF VON TEIL 2 / C. HARMONISIERUNG
- v9 (v9.kopf.txt): Version: v9 = v8 (zwei Teile) mit drei Änderungen B, C, D (A «regel:abruf» bleibt aus v8). Auftrag Projektteam: «Mache noch eine Verbesserungsiteration» (nur RDF-/Generieren-Variante). Alles Übrige wie v8: Schema, Teilung in zwei Abfragen, Abruf-Feld, Kontext im Kopf von Teil 2, Harmonisierungssatz (Zeile 7), R101 ab Teil 2, Klassenregel für Kleinbauten, Grundstücksfläche im Kopf von Teil 1, Zeilen 3-5  | Änderungen: B. FUNDSTELLE NORMIEREN / C. SYSTEMATIK

## Definitionen, Quellen, Grenzen je Kennzahl

1. **Lesbar (C1)**: Anteil der Antworten, die sich ohne Reparatur als JSON-LD lesen lassen (`C1.lesbarOhneReparatur`). Nenner bis v6: Läufe (eine Antwort je Lauf); ab v7: Antworten = Teile (zwei je Lauf). Quelle: Einzel-JSON, `C1`. Grenze: nur Syntax, nicht Inhalt.
2. **Ontologiekonform (C2)**: Anteil der `ivhb:`-Verwendungen (sh:targetClass, sh:path, regel:begriff; ab v7 auch Schlüssel im Kopf), die im Vokabular `ontologie/ivhb*.ttl` stehen, = 1 − erfunden/Verwendungen. Als «ausserhalb»/«unbekannt» gekennzeichnete Begriffe sind keine erfundenen Namen und zählen nicht als Fehler. Grenze: Der hohe Wert sagt nichts über die Richtigkeit des Inhalts; die Kennzeichnung «ausserhalb» kann Vokabularlücken verdecken (Zahlen dazu in den zusammenfassung.md).
3. **Ausführbar (C3 strikt)**: Anteil der Shapes, die im SHACL-Validator (rdf-validate-shacl) an synthetischen Knoten Resultate liefern, strikt = JSON-LD wörtlich nach dem @context der Antwort, ohne Typzwang. v1 strikt 0, weil im @context `@type:@id` fehlt. Quelle: `C3.strikt.liefertResultate / shapes`. Grenze: geprüft werden nur Grenzwerte (maxInclusive/minInclusive); Bedingungen (anwendbarkeit/auswahl/ausnahme) werden nicht ausgeführt.
4. **Treffer gegen den Kanton (A)**: Anteil der Referenzwerte (Grundregeln art «grund», Zonenattribute GIS-ZH, `plan` in `stichprobe.json`), die getroffen wurden. Nur für die Entwicklungsparzellen p03/p07/p09 (v1 bis v6); v7 und v8 laufen auf neuen Parzellen ohne Referenzwert: n. b. «ohne FH_ALLG» = ohne den Referenzwert FH_ALLG. Grenze: 13 Referenzwerte, Wilson-Intervall breit.
5. **Abdeckung IVHB-Elemente**: Tabelle 4; zirkuläre Referenz (Atlas gegen Atlas), Nenner je Version verschieden. ref-freitext: absolute Referenzregeln mit Element, Treffer = gleiches Element und gleicher Wert (ref-r1, alle Läufe der Version, bei v2 und v4 also beide Läufe zusammengezählt). ref-normal: nur für Versionen mit Eintrag in abdeckung-normal.json.
6. **Vollständigkeit der 18 Grössen**: Anteil der Grössen mit Grundregel oder keineRegel-Eintrag; «klassenstreng» = Zielklasse wie in der Prüfgrössen-Tabelle, «mit Klasse Kleinbaute/Anbaute» = bei gebaeudeAbstand und kleinbautenGrenzabstand auch diese Klassen. v7/v8: nur Teile ohne Abruffehler (Nenner 7 bzw. 11 Grössen je Teil, Teile ohne Abruffehler im JSON unter `vollstaendig.*.teile`); v6: aus den Protokollen berechnet (Läufe × 18; Abruffehler in v6 nicht erfasst); v1 bis v5: nicht definiert, der Prompt kannte die 18 Grössen nicht. Grenze: Eine Grösse mit keineRegel gilt als abgedeckt, auch wenn der Grund «nicht gefunden» wäre; Abruffehler werden daher ausgeschlossen (nicht in v6).
7. **Eindeutigkeit**: Anteil der Läufe, in denen keine Grösse (Klasse und Pfad) mehrere Grundregeln mit verschiedenen Zahlwerten hat. Nenner: Läufe mit mindestens einer Grundregel (Läufe ohne Regeln würden sonst trivial als eindeutig zählen).
8. **Abruf**: Anteil der Läufe (und Parzellen) ohne Abruffehler. v7: per Textmuster in der Antwort (`ABRUF_MUSTER`, pruefe-v7.mjs); ab v8: Kennzeichnung `regel:abruf` im Kopf. Eine Parzelle zählt als «ohne Abruffehler», wenn kein Lauf einen hatte. Für v1 bis v6 nicht erfasst (n. b.). Grenze: Textmuster (v7) und Kennzeichnung (v8) sind verschiedene Messungen.
9. **Fläche gleich amtlich**: Anteil der Läufe mit Teil 1, deren Kopffläche (`ivhb:grundstuecksflaeche`) innerhalb 1 m² der amtlichen Fläche liegt. Läufe mit Abruffehler (Fläche null) zählen als nicht gleich; die Aufschlüsselung steht im JSON (`flaeche.ohneAbrufFehler`).
10. **Beständigkeit**: je Parzelle und Teil nur verwertbare Läufe (ohne Abruffehler; bei v1 bis v6 mit mindestens einer Regel), mindestens 2 nötig. *Wert*: Grössen mit Grundregel in mindestens einem verwertbaren Lauf; «gleich» = in allen vorhanden und mit gleichem Wert. *Fundstelle*: Grössen mit Grundregel in allen Läufen; streng = Zeichenkette (Leerzeichen normalisiert) gleich, normalisiert = gleiche Art./Abs./§-Tokens (Definition wie `fundTokens` in pruefe-v8.mjs, korrekturAuswerten). *Jaccard*: Sonderregeln als Menge (Klasse.Pfad|Vergleich|Wert), Mittel über Laufpaare ohne beide-leer-Paare. *Einstufung wechselnd*: Grösse ist nicht in allen Läufen gleich als grund/nurKeineRegel/nichts eingestuft; nur wo die keineRegel-Einstufung gespeichert ist (v8). Wo eine Version nur 1 Lauf je Parzelle hat, ist die Beständigkeit n. b. Beständigkeit ist nicht Richtigkeit. Für v5 gibt es keinen Wiederholungslauf (ref-freitext/ref-normal sind Referenzabfragen, keine Prompt-Version und nicht ausgewertet).

## Weitere Grenzen

- v7: Teil 1 wurde nur in r1 gefahren (r2: nur Teil 2); die Beständigkeit ist daher höchstens für Teil 2 und nur für Parzellen mit 2 verwertbaren Läufen berechenbar. Die v7-Einzel-JSON speichern Fundstellen, Sonderregeln und Einstufung nicht; diese Teile der Beständigkeit sind für v7 n. b.
- Die Zahlen von v7 stammen aus `pruefe-v7.mjs` (Abruf per Textmuster), die von v8 aus `pruefe-v8.mjs` (nach Korrektur der Abrufzählung); die Zählweise beider Skripte ist in den zusammenfassung.md beschrieben.
- Die Rohdaten-JSON sind Ergebnisse der Prüfskripte (Wandlung des JSON-LD, SHACL-Validator, Zuordnung zu Prüfgrössen); Fehler dieser Skripte sind hier nicht erkennbar. Kontrolle: Stichproben gegen die zusammenfassung.md je Version.
- Referenzwerte (A) und Abdeckung beruhen auf Atlas bzw. GIS-ZH-Zonenattributen; die Rechtsrichtigkeit gegenüber dem BZO-Wortlaut ist nicht geprüft.
