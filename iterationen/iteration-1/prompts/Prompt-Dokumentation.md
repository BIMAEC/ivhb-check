# Prompt-Dokumentation: alle Arten, ihr Aufbau, ihre Regeln

Stand 29.10.2026. Quelle der Wahrheit ist der Code (`ifc-lite/apps/viewer/src/lib/rdf/baurechtPrompts.ts`) und die Ontologie (`ontologie/ivhb-app.ttl`). Die Texte aller Arten, wie der Code sie heute erzeugt, liegen als Beispiel in `prompts-aktuell/` (Parzelle Elgg, Im Boden 3). Gemessen wurden sie in `pruefdurchgang-v16-zufall-drei-prompts/`.

## 1. Die Arten im Überblick

| Nr | Art | Funktion | Wo benutzt | Antwort | Länge¹ |
|---|---|---|---|---|---|
| 1 | **Teil 1** (Kernlimiten) | `buildTriplesPrompt(adresse, 'jsonld', parzelle, 1)` | **Startknopf** der Prüfung, über die Atlas-API | JSON-LD: 7 Shapes + `Eingabedaten` | 8 754 / 9 155 |
| 2 | **Teil 2** (weitere Limiten, Sondersachen) | `buildTriplesPrompt(…, 2)` | **Startknopf**, gleichzeitig mit Teil 1 | JSON-LD: 11 Shapes + `Eingabedaten` mit `sondersachen` | 9 157 / 9 558 |
| 3 | **Einzel-Prompt, JSON-LD** | `buildTriplesPrompt(…)` (Teil `'alle'`) | `BaurechtPromptDialog`: **nirgends mehr eingebunden**; zum Einfügen von Hand im Atlas-Chat | JSON-LD: 14 Shapes + `Eingabedaten` | 9 092 / 9 493 |
| 4 | **Einzel-Prompt, Turtle** | `buildTriplesPrompt(…, 'turtle')` | wie 3 | Turtle | 9 047 / 9 448 |
| 5 | **Klartext-Gegenprobe** | `buildKlartextPruefPrompt(adresse, parzelle)` | **nur Messung und Tests**, nicht in der App | Zeilen mit `|`, **kein Graph** | 5 707 / 6 086 |
| 6 | **Klassischer JSON-Prompt** | `buildBaurechtPrompt(adresse, parzelle)` | `BaurechtPromptDialog` (nicht eingebunden) | JSON-LD mit `baurecht:`-Feldern, 8 Felder | 1 885 / 2 286 |
| 7 | **API ohne Prompt** | `fetchAtlasSollGraph(adresse)` | im Code vorhanden, vom Startknopf **nicht genutzt** | fester Soll-Graph von Atlas zur Adresse | – |

¹ Zeichen, für die Parzelle Elgg mit einer Zone / für die längste realistische Parzellenangabe (drei Zonen). Grenzen: der Atlas-Chat nimmt rund 10 000 Zeichen je Nachricht, der Relay der App höchstens 12 000; **die Tests verlangen unter 9 800 auch mit drei Zonen** (Art 1–4 und 5).

Die Arten 1 und 2 sind die einzigen, die die App heute verwendet. Sie laufen über den Relay `/api/atlas-ivhb` (der API-Schlüssel liegt serverseitig), mit der **EGRID** der Parzelle und dem Prompt; die Adresse wird nur im Prompt genannt.

## 2. Gemeinsamer Aufbau der Graph-Prompts (Art 1–4)

Reihenfolge der Abschnitte:

1. **Einleitung** und das Ziel: die Adresse (oder, ohne Adresse, die Parzelle: Nummer, Gemeinde, EGRID).
2. **Parzellenangabe** aus der App (`parcelLine`): Amtliche Vermessung (Parzelle Nr., EGRID, Koordinaten LV95), bei Ortsteilen die politische Gemeinde, und die **Zone laut GIS-ZH mit Flächenanteil** («Verwende die Werte dieser Zone aus der BZO»). So haben Teil 1 und Teil 2 dieselbe Zone, obwohl sie unabhängig laufen.
3. **«Bitte ermittle folgende Informationen»:** Aufzählung der Grössen. Texte aus der Ontologie (Bezeichnung, Definition, Synonyme, «NICHT gemeint»).
4. **Formatanweisung** («Gib die Antwort AUSSCHLIESSLICH als gültiges JSON-LD/Turtle zurück») und die **«Wichtig»-Regeln** (Abschnitt 3).
5. **Muster:** ein vollständiges Beispiel der ersten Shapes, die übrigen als Tabelle «Shape | Klasse | Pfad | Vergleich | Zahl», dann der Knoten `ivhb:Eingabedaten`.
6. **Rückfall:** Adresse nicht auffindbar → alle Shapes weg, Zone «Adresse nicht gefunden».
7. **Kontrolle vor der Ausgabe:** nummerierte Liste (höchstens ein Shape für Ausnützung/Baumasse, kein Shape mit 0 oder null, **Kanton und Bund geprüft**, gültige Syntax mit der richtigen Zahl schliessender Klammern).
8. **Schluss:** kein weiterer Text.

**Teil 1 und Teil 2** teilen dieselbe Struktur. Sie unterscheiden sich in den Grössen (Abschnitt 4), in einer kürzeren Zonenregel (Teil 2), im Wegfall der Ausnützungsregeln und der Felder `grundstuecksflaeche`/`untergeschossAngerechnet` (Teil 2) und im zusätzlichen Feld `sondersachen` (nur Teil 2). Der **Einzel-Prompt** enthält alle Grössen bis auf die vier neueren (Gebäudeabstand, Grünflächenziffer, Kleinbauten-Abstand, giebelseitige Fassadenhöhe) und in kürzerer Fassung die Rangfolge, weil er sonst über das Limit des Chats käme.

## 3. Die Regeln der Graph-Prompts

| Regel | Inhalt | Warum |
|---|---|---|
| **Rangfolge** | Für jede Grösse: 1. BZO der Gemeinde, 2. wo sie nichts vorschreibt das kantonale Recht (PBG, ABV), 3. das Bundesrecht. Immer mit **Fundstelle** (Artikel oder Paragraph, nie «Geodaten», «GIS», «Zonenparameter»), sonst weglassen. | Auftrag vom 29.10.2026: Gemeinde, dann Kanton, dann Bund. |
| **Ebene melden** | Ein Wert aus Kanton oder Bund steht als normales Shape **und** in `ivhb:ebene` als «Grösse: Kanton (§ …)». Werte der Gemeinde brauchen keinen Eintrag. | Die App zeigt die Herkunft des Grenzwerts. |
| **Schutz des Fallbacks** | KEIN Fallback bei «anderer Begriff» der BZO, bei Obergrenzen vor Sonderregeln (die 25 m aus PBG § 279 Abs. 1 sind eine Obergrenze vor den Hochhausregeln, keine Fassadenhöhe der Zone), bei Brandschutz- und anderen Fachabständen, bei Werten einer anderen Grösse (Kleinbauten statt Gebäudeabstand). Fallback nur für ein Mass, das in jeder Zone gilt (z. B. Kniestockhöhe 1.5 m, § 275 Abs. 2 PBG). | Messung v16: der Fallback setzte sonst zu grosszügige oder fremde Werte (5 von 18 Werten). |
| **Weglassen mit Grund** | Fehlt ein Wert, wird das Shape weggelassen und in `ohneGrenzwert` ein Eintrag «Grösse: Grund» geschrieben, in drei Formen: «nicht geregelt (Art. …)», «anderer Begriff: <Begriff> <Wert> (Art. …)», «nicht gefunden» (nur ohne einschlägigen Artikel). In `ohneGrenzwert` stehen nur Grössen des eigenen Teils. | v9–v13: Weglassen ohne Grund war nicht unterscheidbar von «nicht gefunden»; v15: fremde Einträge. |
| **Nichts erfinden** | Keine Zahl, keine 0, keine Richtwerte; nie aus anderen Grössen ableiten oder halbieren. | seit den frühen Fassungen; «halbieren» seit v16 (ein Kleinbauten-Wert von 1.75 m sah wie die Hälfte von 3.5 m aus; er war dann belegt, die Regel bleibt als Vorsicht). |
| **Grundmass** | Fassadenhöhe und Ziffern sind das Grundmass der Regelbauweise ohne Zuschläge und Boni. Sonderbauvorschriften, Ortsteile mit eigenem Mass und Gestaltungspläne ändern es nicht und gehören in `sondersachen` (Teil 2). | v16: Oetwil (AZ 0.7 aus Sonderbauvorschrift statt 0.5), Elgg (Ortsteil). |
| **Ausnützung oder Baumasse** | Genau eines der zwei Shapes (Teil 1 und Einzel-Prompt). | In einer Zone gilt nur eine der beiden. |
| **Sondersachen** (Teil 2) | Je Sonderregel ein Eintrag «Thema: Regel mit Zahlen und Bedingung (Ebene, Artikel)». Themen: Attikazuschlag, Giebelseite und Dachform, Mehrlängenzuschlag, Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften, Hanglage, Kleinbauten und Anbauten, Wintergärten, technische Dachaufbauten, Baulinien, Wald- und Gewässerabstand. «An die Grenze bauen» als Eintrag, nie als Shape mit 0. Gemeinsame Höchstzahl für Dach- und Attikageschosse als Eintrag, die zwei Shapes weg. | v16: Oberglatt («Dach- oder Attikageschosse 1») wurde zu «je 1». |
| **Zahlen** | Dezimalzahl für Ziffern (0.5 für 50 %), ohne Einheit, Dezimalpunkt. | Die App liest Zahlen, keinen Text. |
| **Klammern** | `ivhb:Eingabedaten` endet mit genau einer Klammer, dann `]}`. | v10: 8 von 36 Antworten hatten ungültiges JSON. Die App repariert den Rest (`repariereJson`). |

Die Ontologie-Hinweise «nur nennen, wenn die BZO selbst …» stehen **nicht mehr** in den Prompts (seit der Rangfolge widersprächen sie ihr); `bullet()` entfernt sie beim Bau. Sie bleiben in der Ontologie (`ivhb:weglassenWenn`).

## 4. Die Antwort: Shapes und Felder

### Shapes

| Shape | Klasse | Pfad | Vergleich | Prompt | Prüfung in der App |
|---|---|---|---|---|---|
| `VollgeschosszahlShape` | `Gebaeude` | `vollgeschossZahl` | max | 1, Einzel | SHACL |
| `GesamtHoeheShape` | `Gebaeude` | `gesamtHoehe` | max | 1, Einzel | SHACL |
| `FassadenHoeheShape` | `Gebaeude` | `fassadenHoehe` | max | 1, Einzel | SHACL; Basis der Ersatzregel für die Giebelseite |
| `AusnuetzungszifferShape` | `Grundstueck` | `Ausnuetzungsziffer` | max | 1, Einzel | SHACL |
| `BaumassenzifferShape` | `Grundstueck` | `baumassenziffer` | max | 1, Einzel | SHACL |
| `HauptwohnseiteShape` | `Hauptwohnseite` | `grenzAbstand` | min | 1, Einzel | SHACL je Nachbarparzelle |
| `AndereGebaeudeseiteShape` | `AndereGebaeudeseite` | `grenzAbstand` | min | 1, Einzel | SHACL je Nachbarparzelle |
| `KniestockHoeheShape` | `Dachgeschoss` | `kniestockHoehe` | max | 2, Einzel | SHACL je Dachgeschoss |
| `GebaeudeLaengeShape` | `Gebaeude` | `gebaeudeLaenge` | max | 2, Einzel | SHACL |
| `GebaeudeBreiteShape` | `Gebaeude` | `gebaeudeBreite` | max | 2, Einzel | SHACL |
| `DachgeschosszahlShape` | `Gebaeude` | `dachgeschossZahl` | max | 2, Einzel | SHACL |
| `AttikageschosszahlShape` | `Gebaeude` | `attikageschossZahl` | max | 2, Einzel | SHACL |
| `UntergeschosszahlShape` | `Gebaeude` | `untergeschossZahl` | max | 2, Einzel | SHACL (anrechenbare Untergeschosse) |
| `UeberbauungszifferShape` | `Grundstueck` | `ueberbauungsziffer` | max | 2, Einzel | SHACL |
| `GebaeudeabstandShape` | `Gebaeude` | `gebaeudeAbstand` | min | 2 | SHACL (Nachbargebäude der amtlichen Vermessung) |
| `GruenflaechenzifferShape` | `Grundstueck` | `gruenflaechenziffer` | min | 2 | SHACL (Bodenbedeckung der amtlichen Vermessung) |
| `KleinbauteGrenzabstandShape` | `Gebaeude` | `kleinbautenGrenzabstand` | min | 2 | nur TS: Kandidaten nach § 2a ABV, Abstand zur Grenze |
| `GiebelFassadenHoeheShape` | `Gebaeude` | `giebelFassadenHoehe` | max | 2 | nur TS: ersetzt die Ersatzregel des PBG (§ 280 Abs. 1) |

### Felder von `ivhb:Eingabedaten`

| Feld | Prompt | Bedeutung | Gelesen von | Wirkung |
|---|---|---|---|---|
| `adresse`, `zone`, `rechtsgrundlage` | alle | Anzeige | `extractAuxiliaryInputData` | Kopf des Panels; Zone wird mit dem Nutzungsplan abgeglichen |
| `grundstuecksflaeche`, `untergeschossAngerechnet` | 1, Einzel | Fläche aus dem Kataster; ob Untergeschosse zählen | dito | Nenner von Ausnützung/Baumasse; Geschosszählung |
| `ohneGrenzwert` | alle | Grund je weggelassener Grösse | `parseOhneGrenzwert` | Prüfumfang («nicht geregelt», «anderer Begriff», «nicht gefunden») |
| `ebene` | alle | Herkunft eines Werts aus Kanton oder Bund | `parseEbenen` | Spalte «Grenzwert aus» im Klartext |
| `sondersachen` | 2 | Sonderregeln der Zone | `parseSondersachen` | Abschnitt «Sondersachen der Zone» im Klartext |

Die zwei Antworten von Teil 1 und 2 verbindet `verbindeAntworten`: Shapes nach `@id` (die erste gewinnt), `Eingabedaten` Feld für Feld (der erste nicht leere Wert; `ohneGrenzwert`, `rechtsgrundlage`, `ebene`, `sondersachen` werden angefügt). Fällt Teil 2 aus, läuft die Prüfung mit Teil 1 weiter; fällt Teil 1 aus, bricht die Abfrage ab.

## 5. Der Klartext-Prompt (Art 5)

Ein reiner Fragenkatalog, **keine Shapes**. Er dient nur als Gegenprobe der Teile 1 und 2 und wird nicht von der App gelesen.

- **Rangfolge** für Grössen und Sonderregeln, Pflicht zur **Ebene** und **Fundstelle** (nie «Geodaten»), dieselben Schutzregeln wie oben.
- **Teil 1, 20 Grössen**, eine Zeile je Grösse: `<Nr>. <Grösse> | <Wert mit Einheit> | <Ebene> | <Artikel und Absatz> | <Wortlaut, höchstens 20 Wörter>`. Statt des Werts «nicht geregelt», «anderer Begriff: <Begriff> <Wert>» oder «nicht gefunden». Eine gemeinsame Höchstzahl für Dach- und Attikageschosse steht bei beiden als «anderer Begriff: gemeinsam <Zahl>».
  Die Grössen: Zone, Vollgeschosse, Untergeschosse zählen (ja/nein), Gesamthöhe, Fassadenhöhe traufseitig, Fassadenhöhe giebelseitig, Ausnützungsziffer, Baumassenziffer, Überbauungsziffer, Grünflächenziffer, Gebäudeabstand, grosser und kleiner Grenzabstand, Grenzabstand Kleinbauten und Anbauten, Gebäudelänge, Gebäudebreite, Kniestockhöhe, Dachgeschosse, Attikageschosse, anrechenbare Untergeschosse.
- **Teil 2, 13 Sondersachen (A–M):** `<Buchstabe>. <Thema> | <Regel mit Zahlen oder «keine»> | <Ebene> | <Artikel und Absatz>`. Die Themen: Attikageschoss, Dachform, Mehrlängenzuschlag, Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften und Gebiete mit eigenem Mass, Hanglage, Kleinbauten, Wintergärten, technische Dachaufbauten, Baulinien/Wald-/Gewässerabstand, Nutzungsbeschränkungen, Ausnahmen und Befreiungen.
- **Auswertung:** `skripte/vergleich4.mts` liest die Zeilen und vergleicht sie mit dem Graph (gleich, gleich mit anderem Begriff, beide ohne Wert, abweichend, nur Graph, nur Klartext).
- **Grenze:** derselbe Bot, dieselben Dokumente: die Gegenprobe zeigt Konsistenz, keine Wahrheit. Fällt sie technisch aus («Rechtssuche fehlgeschlagen»), ist der Wert unbestätigt.

## 6. Klassischer JSON-Prompt (Art 6) und API ohne Prompt (Art 7)

- **Klassisch:** 8 Fragen (Zone, Vollgeschosse, Attika/Dachgeschoss, Untergeschosse, Fläche, Ausnützung oder Baumasse, Gesamthöhe, Rechtsgrundlage), Antwort im Format `baurecht:`-JSON-LD (`zulaessigeVollgeschosse`, `zulaessigeAusnuetzungsziffer`, `maximaleGebaeudehoehe` …). Hat **kein** Feld für Grenzabstände, Ziffern, Rangfolge oder Sondersachen. Der Dialog, der ihn anbot, ist nicht mehr eingebunden, und die Antwort liest **nichts mehr ein**: Die Funktion `parseBaurechtJsonLd` (`useBaurechtCheck.ts`) existiert noch, wird aber von keiner Oberfläche aufgerufen. Die Art ist damit Altbestand.
- **API ohne Prompt:** Die Atlas-API liefert zu einer Adresse einen festen Soll-Graph (Vollgeschosse, Ausnützung, Höhen, Grenzabstände, `Eingabedaten`). Der Startknopf ruft sie nicht mehr auf.

## 7. Verlauf

| Stand | Änderung | Messung |
|---|---|---|
| Frühe Fassungen (`prompts/01–14`) | Adresse plus Aufzählung der Grössen | erste 10 Adressen, 100 Läufe |
| v8 (Okt 2026) | kompakter Prompt (9.4 k), Kniestock, Dach-/Attika-/Untergeschosse | 12 harmonisierte Adressen × 3 |
| v9 | Feld `ohneGrenzwert` | |
| v10 | mehrzeiliger `Eingabedaten`-Knoten, Klammerregel | ungültiges JSON 8 → 1 von 36 |
| v11 | PBG-Regel, «Grundmass ohne Zuschläge» | 0 von 36 ungültig |
| v12 | drei Begründungsformen, Begriffsabgrenzung | 8 von 12 Adressen beständig |
| v13 | «nicht gefunden» nur ohne Artikel | 96.4 % |
| v14 | nur was die BZO selbst festlegt | 360 von 360 «Wert oder Begründung», 12 von 12 beständig |
| v15 (29.10.) | **zwei Teile** über die API, gleichzeitig; JSON-Reparatur; Gebäudeabstand, Grünflächenziffer, Kleinbauten | Kern 34/34 = 100 %, fremde Einträge 3.1 → 1.2 % |
| v16 (29.10.), Läufe 1–2 | **Rangfolge Gemeinde → Kanton → Bund**, `ebene`, `sondersachen`, **Klartext-Gegenprobe** | 15 zufällige Parzellen |
| v16, Lauf 3–4 | Schutzregeln des Fallbacks, Grundmass gegen Sonderregeln, gemeinsame Höchstzahl | Fallback-Fehlgriffe 5 → 2 → 1; 0 abweichende Zahlen; neue Stichprobe 14 Parzellen |
| v16, Lauf 5 | **giebelseitige Fassadenhöhe der BZO**, Hinweise «nur nennen, wenn …» entfernt, Fundstellen-Regel, Kontrollzeile, Sondersachen mit Ebene | Übereinstimmung 92.1 %, Sondersachen im Graph 78.9 % |
| v17 (29.10.), 2 Wiederholungen | keine Änderung am Prompt, endgültige Fassung auf 12 frischen Parzellen (9 Gemeinden) | Übereinstimmung Graph/Klartext 93.5 % / 94.9 %, gegen den Kanton 30/30 = 100 % (beide), Beständigkeit Graph 91.5 %, Klartext 82.0 %, Sondersachen im Graph 81.7 % / 83.3 % (`pruefdurchgang-v17-final-neue-parzellen/`) |

## 8. Bekannte Schwächen

- **Wintergärten** nennt der Graph in den Sondersachen nie (0 von 5 bis 0 von 8 Parzellen in allen vier Läufen mit Sondersachen), der Klartext bei einem Drittel bis zur Hälfte der Parzellen.
- **Kniestockhöhe 1.5 m** und **Kleinbauten-Abstand** werden von Graph und Klartext je bei einem Teil der Parzellen genannt, und nicht bei denselben (Übereinstimmung rund 43 %). Die App kennt die Kniestockhöhe selbst.
- **Der Bot fällt aus:** einzelne Parzellen liefern in allen Prompts «nicht gefunden» oder «Rechtssuche fehlgeschlagen». Die App darf «keine Antwort» nicht als Bestätigung lesen.
- **Quelle «kantonale Geodaten»:** der Bot nennt sie hin und wieder als Fundstelle. Die Regel verbietet es; die Wirkung ist nicht vollständig.
- **API-Limit:** rund 16–18 Anfragen in kurzer Zeit, dann HTTP 429. Die App fragt nur zweimal je Prüfung und wartet bei 429 nicht.
- **Grenzen der Messung:** 29 Parzellen in 29 Gemeinden, ein Lauf je Prompt; Referenz des Kantons nur für 7 Grössen.

## 9. Pflege

| Was ändern | Wo | Danach |
|---|---|---|
| Bezeichnung, Definition, Synonyme, «NICHT gemeint» einer Grösse | `ontologie/ivhb-app.ttl` (`ivhb:Abfragebegriff`) | `pnpm generate:ivhb` (erzeugt `ivhbTerms.generated.ts`); der Test `ivhbKonformitaet` meldet veraltete Dateien |
| Neues Feld in `Eingabedaten` | Ontologie (`owl:DatatypeProperty`, Domain `ivhb:Eingabedaten`), Prompt-Beispiel, `shaclSerialize.ts`, `atlasZweiteilig.ts` (Zusammenführen) | die Tests prüfen, dass jeder `ivhb:`-Name im Prompt in der Ontologie steht |
| Texte, Rangfolge, Regeln | `baurechtPrompts.ts` (`RANGFOLGE`, `RANGFOLGE_KURZ`, `BULLETS_TEIL`, `GROESSEN_TEIL`, `KLARTEXT_SONDERSACHEN`) | `atlasZweiteilig.test.ts` (Inhalte, Länge mit drei Zonen), `baurechtPrompts.test.ts` (Einzel-Prompt) |
| Neue Grösse | Ontologie (Abfragebegriff), `EXAMPLE_SHAPES`, `GROESSEN_TEIL`, `BULLETS_TEIL`; in der App Prüfgrösse oder TS-Prüfung | Länge prüfen: Teil 2 hat nur noch wenige hundert Zeichen Spielraum |
| Messen | `pruefdurchgang-v16-zufall-drei-prompts/skripte/` (`ziehen.mjs`, `lauf2.mts`, `vergleich4.mts`) | Der Relay muss laufen (`pnpm dev`), der Schlüssel steht in `.env.local`; höchstens 2 Anfragen gleichzeitig |

Das Längenlimit ist die härteste Randbedingung: **jede neue Zeile in Teil 1 oder Teil 2 muss an anderer Stelle gekürzt werden**. Bei Teil 2 (9 558 Zeichen mit drei Zonen) bleiben rund 240 Zeichen bis zum Test-Limit von 9 800.
