# Prüfdurchgang v14b: Prompt v14 plus Vorgehens-Absatz, über die Atlas-API, 12 Adressen × 3 Läufe + Freitext

Stand 30.10.2026. Alle Zahlen kommen aus `skripte/auswerten.py` (Rohdaten: `../abfragen/2026-10-30_01..48-*.md`, v14: `../pruefdurchgang-v14-nur-bzo/antworten/*.json`, Referenz: `../pruefdurchgang-v14-nur-bzo/referenz-plan.json`). Auch v14 wurde mit demselben Skript aus den Rohantworten neu gerechnet, nicht aus der bereits gerundeten v14-Auswertung übernommen.

## Kurzurteil nach der Entscheidungsregel

| Kriterium | v14 (Chat, 23.10.) | v14b (API, 30.10.) | Befund |
|---|---|---|---|
| 1 Referenz (Mehrheit der 3 Läufe) | 34 von 34 | 34 von 34 | gleich |
| 1 Referenz (jeder Lauf) | 102 von 102 | 102 von 102 | gleich |
| 1 Fläche gegen Kataster (±1 %) | 36 von 36 | 36 von 36 | gleich |
| 1 JSON gültig, roh / nach Klammerreparatur | 36 / 36 von 36 | 36 / 36 von 36 | gleich |
| 1 Wert oder Begründung je Grösse (10 Grössen × 36 Läufe) | 360 von 360 (192 genannt, 168 begründet, 0 stumm, 0 Widerspruch) | 360 von 360 (gleiche Aufteilung) | gleich |
| 1 Begründung in fester Form | 180 von 180 Einträgen | 187 von 187 Einträgen | gleich |
| 1 `xsd`-URI ohne «2001/» im `@context` | 0 von 36 | **3 von 36** (Aesch L1, Fehraltorf L3, Brütten L2) | v14b schlechter, nicht tragend (siehe unten) |
| 2 Werte, die zwischen Läufen wackeln (Adresse × Grösse) | 0 von 132 | 0 von 132 | gleich |
| 2 Adressen mit drei identischen Werte-Antworten | 12 von 12 | 12 von 12 | gleich |
| 2 Begründungstyp wackelt («nicht geregelt» gegen «anderer Begriff») | 3 von 56 | 5 von 56 | kein tragender Unterschied |
| 3 JSON-Mehrheit gegen Freitext (12 × 11 Zellen) | 132 von 132 (Niveau, **keine eigene Freitext-Messung**) | 132 von 132 | **keine Verbesserung belegbar** |

**Urteil:** v14b gilt nach deiner Regel **nicht als besser**. Kriterium 1 und 2 fallen nicht unter v14 (bis auf die `xsd`-Schlamperei, die ich nicht als Rückschritt des Prompts werte), aber Kriterium 3 verbessert sich nicht: beide Fassungen liegen auf 100 %, es gibt nichts zu verbessern, und für v14 fehlt eine Freitext-Messung am selben Tag und im selben Kanal. Die Mehrheitswerte von v14 und v14b sind in allen 132 Zellen **identisch**. Die Hypothese in `prompts/v14b/README.md` (das Muster verleite Atlas, Felder zu füllen statt nachzuschlagen) zeigt sich auf diesen 12 Adressen nicht. Empfehlung: bei v14 bleiben, v14b bringt hier keinen messbaren Gewinn und braucht 203 Zeichen mehr (Spielraum nur noch 29 Zeichen).

## Vergleichbarkeit v14 gegen v14b (bitte zuerst lesen)

| Punkt | v14 | v14b | Folge |
|---|---|---|---|
| Kanal | Atlas-**Chat**, neuer Chat je Lauf | Atlas-**API** (Relay), HTTP 200 in 36 von 36, Dauer 14–22 s | kanalübergreifend: Unterschiede könnten am Kanal liegen, nicht am Prompt |
| Datum | 23.10.2026 | 30.10.2026 | Atlas-Staging kann sich in der Woche verändert haben (nicht prüfbar) |
| Prompt | Text liegt nirgends als Datei, nach `baurechtPrompts.ts` (Commit `c5fa7c58`) rekonstruiert (Quelle: `prompts/v14b/README.md`) | v14 plus Vorgehens-Absatz, Kontrollpunkt (3), Platzhalter «Gesamthöhe»; 36 von 36 Protokolle enthalten den Prompt wörtlich gleich der Datei in `prompts/v14b/` (`skripte/pruefe_prompts.py`) | Prompt-Unterschied belegt nur für v14b; ob die Rekonstruktion dem damals gesendeten v14 entspricht, ist nicht bewiesen |
| Adressen, Läufe, Referenzplan | 12 × 3, `referenz-plan.json` | gleich | vergleichbar |
| Zählweise | v14-Auswertung: 366 «Lauf-Grössen» | hier 360 (10 Grössen × 36), für beide Durchgänge gleich gezählt | Anzahlen weichen von der alten v14-Tabelle ab, Verhältnisse nicht; «6 von 12 Adressen mit gleichen Begründungen» der alten Auswertung wird reproduziert |
| Freitext | keiner | 12 Antworten, je 1 pro Adresse, API, 30.10. | Kriterium 3 für v14 nur als **Niveau** gegen den Freitext von 30.10. (anderer Kanal, anderer Tag) |

Nicht übertragbar aus v17: dort 18 Grössen, Klartext-Prompt mit Tabellenzeilen, Wiederholung 1/2. Hier gilt die Zählweise von v17 in den Kategorien (gleich / beide ohne Wert / abweichend / nur JSON / nur Freitext; Übereinstimmung = gleich + beide ohne Wert), aber auf 11 Grössen des Musters.

## Kriterium 1: Korrektheit und Form

- **Referenz** (34 Vergleichswerte wie in v14: Vollgeschosse, Ausnützung/Baumasse, Fassadenhöhe, Dach-, Attika-, Untergeschosse): v14b nennt alle 34 gleich wie der Plan, in jedem einzelnen der 102 Läufe-Werte. Abweichungen: keine; nicht genannt: keine.
- **Werte ohne Referenz** (Plan kennt sie nicht): 7, in v14 und v14b dieselben (Fassadenhöhe in Aesch 6, Dänikon 7.5, Bassersdorf 8.1, Buchs 11.4, Dürnten 13.7, Kleinandelfingen 11.5; anrechenbares Untergeschoss Bäretswil 1).
- **Fläche:** 36 von 36 Läufe innerhalb 1 % des Katasters; Kleinandelfingen nennt 3441, der Plan 3440 (ein m²).
- **JSON:** 36 von 36 roh gültig, 0 repariert, 0 ungültig. Keine Shapes mit 0 oder null, nie beide Ziffern-Shapes (Kontrollpunkt 1).
- **`xsd`-URI:** in 3 von 36 v14b-Läufen steht `http://www.w3.org/XMLSchema#` statt `.../2001/XMLSchema#` (Aesch L1, Brütten L2, Fehraltorf L3; drei verschiedene Adressen). In v14: 0 von 36. Das beschädigt keinen Wert und keine Shape; ob die App den `@context` prüft, habe ich nicht geprüft. Der gleiche Abschreibfehler steht auch in den API-Antworten von v17 (3 von 48 JSON-Antworten, `../pruefdurchgang-v17-final-neue-parzellen/antworten/`). Das spricht eher für Kanal/Zufall als für den neuen Absatz, beweist es aber nicht.
- **Wert oder Begründung:** je Lauf 10 Grössen (Vollgeschosse, Ausnützung oder Baumasse als eine Grösse, Fassadenhöhe, Gesamthöhe, Dach-, Attika-, Untergeschosse, Kniestock, grosser und kleiner Grenzabstand). Beide Durchgänge: 192 genannt, 168 nur begründet, 0 stumm weggelassen, 0 genannt und zugleich als nicht geregelt begründet. Alle 187 `ohneGrenzwert`-Einträge von v14b haben eine der drei festen Formen.

## Kriterium 2: Beständigkeit (3 Läufe je Adresse)

- Werte (genannt oder nicht, und die Zahl): **0 Wackler** in beiden Durchgängen, 12 von 12 Adressen mit drei identischen Werte-Antworten. Mehrheitswert = Einzelwert (3 von 3) in allen 132 Zellen.
- Begründeter Grössen-Satz je Adresse gleich: 12 von 12 (beide). Wortlaut der Begründung gleich in allen drei Läufen: 6 von 12 (beide).
- Begründungstyp je (Adresse, Grösse) uneinheitlich: v14 3 von 56 (Fehraltorf Gesamthöhe, Aeugst Fassadenhöhe, Hochfelden Ausnützung/Baumasse), v14b 5 von 56 (Aesch, Fehraltorf, Dällikon, Dürnten je Gesamthöhe; Hochfelden Ausnützung/Baumasse). Bei 12 Adressen ohne Aussagekraft; der Zuwachs liegt nur bei der Gesamthöhe (siehe unten).
- Zonenbezeichnung (Text ohne «100 %»): in 3 (v14) bzw. 5 (v14b) von 12 Adressen in allen Läufen wörtlich gleich; der Zonencode stimmt in 36 von 36 Läufen beider Durchgänge. **Dällikon** schwankt in beiden Durchgängen (v14: «Z/70 Zentrumszone» / «Zentrumszone Z»; v14b: «Zentrumszone (Z)» / «Zentrumszone Z/70»), also kein neuer Effekt. Rechtsgrundlage-Text ist in keiner Adresse in allen drei Läufen wörtlich gleich (0 von 12, beide); der BZO-Hauptartikel der Freitext-Antwort steht in 36 von 36 Läufen beider Durchgänge drin.

## Kriterium 3: JSON-Mehrheit gegen Freitext

Freitext-Antworten sind von Hand codiert (`freitext_codierung.json`; «BZO» = was Atlas der Gemeinde-BZO zuschreibt, «Kanton» = nur PBG). Ein Freitext-Lauf je Adresse, also keine Aussage über dessen eigene Beständigkeit; derselbe Bot, keine unabhängige Quelle.

| Befund (12 Adressen × 11 Grössen = 132 Zellen) | v14b | v14 (Niveau) |
|---|---|---|
| gleich | 64 | 64 |
| beide ohne Wert | 68 | 68 |
| abweichend | 0 | 0 |
| nur JSON | 0 | 0 |
| nur Freitext (BZO-Wert, JSON lässt weg: «Suchlücke») | 0 | 0 |
| **Übereinstimmung** | **132 von 132** | 132 von 132 |
| Zone (Code), Mehrheit | 12 von 12 | 12 von 12 |
| Rechtsgrundlage (BZO-Hauptartikel), Mehrheit | 12 von 12 | 12 von 12 |
| Fläche gleich wie Freitext (Läufe) | 36 von 36 | 36 von 36 |

Auch auf Lauf-Ebene (396 Zellen je Durchgang): 192 gleich, 204 beide ohne Wert, 0 sonst.

**Kantonswerte, die nur der Freitext nennt (getrennt gezählt, kein Widerspruch):** Kniestockhöhe 1.5 m (§ 275 Abs. 2 PBG) in 11 von 12 Freitext-Antworten (nicht Bäretswil). Das JSON nennt die Kniestockhöhe in 0 von 36 Läufen (v14 ebenfalls 0), begründet sie in allen 36 Läufen als «nicht geregelt (Art. …)». Das ist die gewollte Folge der BZO-Nur-Regel von v14. Nicht im Muster abbildbar und deshalb nicht in den Zellen: Kleinbauten-Abstand 3.5 m (Aesch, Dürnten), Giebel-Fassadenhöhen, Arealzuschläge. Aesch: Freitext nennt Überbauungsziffer 22 %, das JSON begründet Ausnützung und Baumasse dreimal mit «anderer Begriff: Überbauungsziffer 22 %», also deckungsgleich.

**Ist Kriterium 3 als «Verbesserung» belegbar? Nein.** (a) Beide Durchgänge liegen bei 132 von 132, Verbesserung ist rechnerisch unmöglich (Deckeneffekt). (b) Für v14 gibt es keinen Freitext derselben Zeit und desselben Kanals; die 100 % von v14 beziehen sich auf den Freitext von 30.10. (API), v14 lief am 23.10. im Chat. (c) Die 12 Adressen sind die, auf die v14 getrimmt wurde (siehe README v14b, Risiko Überanpassung); ein Gleichstand sagt nichts über andere Adressen. Belegbar ist nur das **Niveau**: JSON-Mehrheit und Freitext stimmen auf diesen 12 Adressen überein, mit v14 wie mit v14b.

## Gesamthöhe und Platzhalter («Zahl Gebäudehöhe» → «Zahl Gesamthöhe»)

- Gesamthöhe genannt: v14 9 von 36 Läufen, v14b 9 von 36, dieselben drei Adressen und Werte: Dänikon 11.5, Brütten 13.5, Kleinandelfingen 14.5 (alle 3 Läufe; je gleich Freitext). Gesamthöhe gleich Fassadenhöhe: 0 Läufe in beiden Durchgängen. Der geänderte Platzhalter hat den **Wert nicht verändert** und keine Verwechslung mit der Fassadenhöhe erzeugt (bei v14 gab es sie auch nicht).
- Begründete Gesamthöhe: 27 von 36 Läufen in beiden Durchgängen. «anderer Begriff» statt «nicht geregelt»: v14 11 von 27, v14b 12 von 27. Unterschied im Wortlaut: Dürnten in v14b L1 und L2 «Gesamthöhe: anderer Begriff: Fassadenhöhe 13.7 m» (v14: dreimal «nicht geregelt»), Aesch L3 «giebelseitige Fassadenhöhe 10.5», Buchs L2 «Fassadenhöhe giebelseitig 18.0 m». Das ist die einzige erkennbare Wirkung: v14b nennt gelegentlich ein anderes Höhenmass als «anderer Begriff», ohne die Gesamthöhe zu füllen. Der Plan führt für Aeugst eine Gesamthöhe von 7.5 m (BZO: «Gebäudehöhe 7.50 m»); beide Durchgänge lassen die Gesamthöhe dort weg und begründen sie in 3 von 3 Läufen als «anderer Begriff: Gebäudehöhe 7.50 m», entsprechend dem Freitext (kein BZO-Wert «Gesamthöhe»).

## Die vier Beobachtungen aus dem Auftrag

| Beobachtung | Befund |
|---|---|
| Hochfelden in allen Läufen ohne Shapes | bestätigt (3 von 3), **aber identisch in v14** (3 von 3) und im Freitext (BZO Art. 14 QE: keine Grundmasse, nur Volumenregel +10 %); kein v14b-Effekt, sondern die Zone |
| `xsd`-URI ohne «2001/» in Brütten L2 und Fehraltorf L3 | bestätigt, **dazu Aesch L1** (3 Läufe, nicht 2); in v14 0, in v17-API 3 von 48 |
| Buchs: Attika-Shape nur in L1 | **nicht bestätigt**: Attikageschosse max. 1 steht in allen drei Läufen; kein Wert wackelt |
| Dällikon: Zonenname schwankt | bestätigt, in v14 genauso; der Zonencode ist stabil |

## Werte je Adresse (Mehrheit v14b = Mehrheit v14)

Siehe `tabellen.md` (aus dem Skript, mit Markierung von uneinigen Läufen: keine). Maschinenlesbar: `tabelle_zellen.csv` (Adresse × Grösse × Lauf × Referenz × Freitext × Befund, beide Durchgänge), `tabelle_laeufe.csv` (je Lauf), `kennzahlen.json` (alle Zahlen dieser Auswertung).

## Grenzen

- 12 Adressen × 3 Läufe: Anteile mit Nenner lesen; «0 Wackler» heisst bei diesen Adressen und dieser Fassung, nicht allgemein. Die drei Läufe einer Adresse sind nicht unabhängig.
- Deckeneffekt in Kriterium 1 bis 3: die Messung kann Gleichstand zeigen, aber kaum Unterschiede auffinden. Ein Test, der v14b von v14 trennen könnte, bräuchte frische Adressen mit Mehrzonen-, Kern- und Gewerbeparzellen (Teil A im README von v14b), v14 und v14b im selben Kanal am selben Tag und je 2 Freitext-Läufe.
- Referenz hat keine Werte für Grenzabstände, Kniestock und (ausser Aeugst) Gesamthöhe; dort nur Beständigkeit und Freitext-Vergleich, beide ohne unabhängige Wahrheit.
- Freitext-Codierung von Hand; Fehler möglich (Bäretswil Untergeschoss «1, wenn auf ein Vollgeschoss verzichtet wird» als 1 codiert; Kleinandelfingen «einheitlicher Grundabstand 4 m» als grosser und kleiner 4 m codiert). Rechtsfragen zur Referenz habe ich nicht geprüft.
- Rechtsgrundlage-Vergleich prüft nur, ob der BZO-Hauptartikel der Freitext-Antwort im JSON-Feld vorkommt (Regex), nicht die inhaltliche Richtigkeit.
- `Auswertungen.xlsx` nicht angefasst und nicht neu berechnet.

## Dateien

| Datei | Inhalt |
|---|---|
| `Auswertung.md` | dieses Dokument |
| `skripte/auswerten.py` | alle Kennzahlen, schreibt `kennzahlen.json`, `tabelle_*.csv`, `tabellen.md` |
| `skripte/lesen.py` | Lesen/Parsen der Rohdaten (v14 JSON, v14b/Freitext Markdown), einfache Klammerreparatur |
| `skripte/pruefe_prompts.py` | Prompt im Protokoll gleich Datei in `prompts/v14b/`? Status, Kanal, Hash |
| `freitext_codierung.json` | von Hand codierte Freitext-Werte (BZO / Kanton) |
| `tabelle_laeufe.csv`, `tabelle_zellen.csv`, `kennzahlen.json`, `tabellen.md` | Ergebnistabellen |

Aufruf zum Nachrechnen (aus beliebigem Ordner): `py -I -B "<Pfad>/pruefdurchgang-v14b-vorgehen-absatz/skripte/auswerten.py"` und `py -I -B ".../skripte/pruefe_prompts.py"`. Der erste überschreibt nur die vier Ergebnisdateien in diesem Ordner.
