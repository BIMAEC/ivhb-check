# Prüfdurchgang v16: zufällige Parzellen, zwei Graph-Prompts und ein Klartext-Prompt als Gegenprobe

Stand 29.10.2026, über die Atlas-**API**, fünf Läufe (keine Fehler, kein Rate-Limit). Alle Arten des Prompts: `../Prompt-Dokumentation.md`.

| Lauf | Prompts | Parzellen | Ordner |
|---|---|---|---|
| **1** | nur was die BZO selbst festlegt; Kanton und Bund bleiben weg | 15 (Seed 20261029) | `lauf-1-nur-bzo/` |
| **2** | **Rangfolge Gemeinde → Kanton → Bund**, mit Fundstelle, Ebene und Sondersachen | dieselben 15 | `lauf-2-rangfolge/` |
| **3** | wie 2, **optimiert**: Schutzregeln für den Fallback, Grundmass gegen Sonderregeln, gemeinsame Höchstzahl, Sondersachen vollständig | dieselben 15 | `lauf-3-optimiert/` |
| **4** | wie 3 plus Nennung der 25 m aus PBG § 279 | **14 neue** (Seed 20261030, andere Gemeinden) | `lauf-4-neue-stichprobe/` |
| **5** | **erweiterte Fassung**: giebelseitige Fassadenhöhe der BZO, keine widersprüchlichen Hinweise mehr, Fundstellen-Regel, Kontrollzeile, Sondersachen mit Ebene | dieselben 14 wie Lauf 4 | `lauf-5-erweitert/` |

Lauf 4 ist die ehrliche Zahl für die Fassung davor: Auf diesen Parzellen wurde nichts angepasst. Die Läufe 1–3 sind direkt vergleichbar, weil dieselben Parzellen. Lauf 5 misst die erweiterte Fassung auf den Parzellen von Lauf 4: Die Änderungen zielen teils auf Schwächen, die dort sichtbar wurden, die Zahlen sind deshalb weniger unabhängig.

## Vorgehen

1. **Stichproben.** Aus `zonen-harmonisierte-gemeinden/Parzellen-pro-Bauzone.csv` (Adresse auf der Parzelle, höchstens 5 000 m², zu mindestens 99 % in einer Zone, höchstens eine Parzelle je Gemeinde, nicht aus früheren Durchgängen), gezogen mit festem Zufall (`skripte/ziehen.mjs`): Wohnen, Wohn-/Gewerbe, Kern, Zentrum, Gewerbe/Industrie. Stichprobe 2 ohne die Gemeinden der ersten.
2. **Prompt 1 und 2:** die zwei Graph-Prompts der App. **Prompt 3** (`buildKlartextPruefPrompt`): derselbe Fragenkatalog in Klartext, **kein Graph**, mit Wert, Ebene, Artikel und Wortlaut je Grösse und 13 Sondersachen. Er dient nur als Gegenprobe.
3. **Auswertung:** `skripte/vergleich*.mts`. Alle Prozentangaben je Grösse, je Parzelle und je Ebene, alle Abweichungen und alle Sondersachen stehen in `lauf-*/Vergleich-und-Sondersachen.md` (mit BZO-Link je Parzelle).

## Wie viel diese Gegenprobe beweist

Prompt 3 ist **keine unabhängige Quelle**: derselbe Bot liest dieselben Dokumente. Gleichheit heisst «hängt nicht von der Formulierung ab», nicht «die BZO sagt das». Eine Abweichung ist ein verlässlicher Hinweis auf Unsicherheit. Fällt die Gegenprobe technisch aus (in Lauf 4 einmal: «Rechtssuche fehlgeschlagen», Geroldswil), ist der Wert **unbestätigt**, nicht bestätigt.

## Ergebnis in Prozent

| Kennzahl | 1 nur BZO | 2 Rangfolge | 3 optimiert | 4 neue Stichprobe |
|---|---|---|---|---|
| Parzellen | 15 | 15 | 15 | 14 |
| Parzellen mit allen drei Antworten | 100 % | 100 % | 100 % | 100 % |
| Klartext-Zeilen lesbar | 100 % | 100 % | 100 % | 100 % |
| **Graph gegen Klartext, Übereinstimmung** | 237/255 = **92.9 %** | 231/255 = **90.6 %** | 237/255 = **92.9 %** | 217/238 = **91.2 %** |
| davon abweichend | 0 | 3 (1.2 %) | **0** | **0** |
| Wo beide einen Wert nennen: gleich | 100/100 = 100 % | 104/107 = 97.2 % | 101/101 = **100 %** | 95/95 = **100 %** |
| **Graph gegen den Kanton** | 45/48 = 93.8 % | 44/48 = 91.7 % | 44/48 = 91.7 % | 32/32 = **100 %** |
| **Klartext gegen den Kanton** | 45/48 = 93.8 % | 45/48 = 93.8 % | 45/48 = 93.8 % | 32/32 = **100 %** |
| Wert aus **Kanton** im Graph | – | 3 = 2.8 % | 8 = 7.4 % | 5 = 4.7 % |
| Wert aus **Kanton** im Klartext | – | 18 = 13.4 % | 11 = 8.7 % | 8 = 7.3 % |
| Wert aus **Bund** | – | 0 % | 0 % | 0 % |
| Gleiche Ebene, wo beide denselben Wert nennen | – | 99.0 % | 96.0 % | **100 %** |
| **Fallback-Fehlgriffe** (Wert von Kanton/Bund, der kein Zonenmass ist) | – | **5 von 18** | **2 von 18** | **1 von 12** |
| Sondersachen mit Regel (Klartext), von allen Themen | 63.9 % | 68.9 % | 60.0 % | 59.3 % |
| Sondersachen, die der Klartext findet und auch der Graph nennt | – | 51.5 % | 68.1 % | **69.9 %** |

Die Themenliste der Sondersachen ist ab Lauf 3 um ein Thema länger (13 statt 12): die Anteile «mit Regel» sind deshalb nur ungefähr vergleichbar. Die Anteile je Grösse und je Parzelle stehen in den Vergleichsdateien. Je Parzelle liegt die Übereinstimmung in Lauf 4 zwischen 70.6 % (Geroldswil: Gegenprobe ausgefallen) und 100 %.

## Was die Optimierung gebracht hat

| Problem aus Lauf 2 | Lauf 3 / 4 |
|---|---|
| Fallback griff bei Brandschutz (Weiningen), bei Kleinbauten statt Gebäudeabstand (Illnau), bei «anderer Begriff» (Obfelden), bei der Obergrenze 25 m (Hedingen, Ellikon) | von 5 auf 2 von 18, in Lauf 4 auf der neuen Stichprobe 1 von 12 (Pfäffikon: Kleinbauten-Abstand 3.5 m als Gebäudeabstand) |
| Graph nimmt Sonderbauvorschrift als Grundwert (Oetwil AZ 0.7), Ortsteil-Sonderregel (Elgg 50 %) | 0 abweichende Zahlen in Lauf 3 und 4 |
| Dach- und Attikageschosse gemeinsam wurden zu «je 1» (Oberglatt) | Der Graph lässt beide Shapes weg und nennt die gemeinsame Zahl in den Sondersachen. Folge: Oberglatt zählt gegen den Kanton als «nicht genannt» (Dachgeschosse 1), richtig im Sinn der Regel |
| Graph nannte nur 51.5 % der Sondersachen des Klartexts (Hanglage, Wintergärten 0 %) | 68.1 % bzw. 69.9 %; Hanglage jetzt 66.7 % / 80 %, **Wintergärten weiterhin 0 %** |
| Graph nutzt den Fallback kaum | 2.8 % → 7.4 % / 4.7 % der Werte aus dem Kanton |

Bei 14–15 Parzellen und einem Lauf je Prompt sind Unterschiede von ein bis zwei Werten Streuung. Die Verbesserungen sind als Richtung zu lesen, nicht als gemessener Effekt.

## Was weiterhin nicht stimmt

- **Kniestockhöhe 1.5 m (§ 275 Abs. 2 PBG):** wird von Graph und Klartext je nur bei einem Teil der Parzellen genannt, und nicht bei denselben (Lauf 4: Graph 5, Klartext 6 von 14, Übereinstimmung 35.7 %). Die App kennt die Norm selbst, es geht nichts verloren.
- **Kleinbauten-Grenzabstand:** nur 6 von 14 genannt, Übereinstimmung 71.4 %. Die Werte schwanken je Gemeinde stark (0, 1.5, 1.75, 3.5 m).
- **Gegenprobe fällt aus:** Geroldswil: «Rechtssuche fehlgeschlagen», alle Klartext-Werte «nicht gefunden». Der Graph nennt dort Grenzabstände 10 / 5, Kleinbauten 1.75, Länge 50, Breite 40: **unbestätigt**.
- **Quelle «kantonale Geodaten»:** In Hüttikon nennt der Klartext Vollgeschosse 1 mit der Fundstelle «kantonale Geodaten», in Oetwil Untergeschosse 0 aus «strukturierte GIS-Daten». Das ist keine Rechtsgrundlage.
- **Wintergärten** erscheinen im Graph nie in den Sondersachen (0 %).

## Korrekturen an früheren Aussagen

- **Rafz, Kleinbauten-Grenzabstand 1.75 m:** Ich hatte nach Lauf 1 vermutet, der Wert sei abgeleitet (Hälfte von 3.5). In Lauf 3 belegt der Klartext ihn mit BZO 10.2 Abs. 1: «Für Kleinbauten und Anbauten beträgt der Grundabstand mindestens 1.75 m». Die Vermutung war für Rafz falsch. Für Oberengstringen bleibt der Wert aus Lauf 1 ohne Fundstelle.
- **Hedingen:** Der Fallback-Fehlgriff (25 m) ist in Lauf 3 und 4 dort weg, in Ellikon (Klartext, Lauf 3) und Oetwil (Graph, Lauf 3) blieb er, bis der Prompt § 279 ausdrücklich nennt (Lauf 4: nicht mehr aufgetreten, aber auch andere Parzellen).

## Lauf 5: erweiterte und verbesserte Fassung, gegen Lauf 4 (dieselben 14 Parzellen)

Änderungen gegenüber Lauf 4 (Ordner `lauf-5-erweitert/`):
- **Neue Grösse** in Teil 2: die giebelseitige Fassadenhöhe, wenn die BZO ein eigenes Mass dafür nennt. Die App nutzt es anstelle der Ersatzregel des PBG.
- **Widerspruch beseitigt:** Die Hinweise «nur nennen, wenn die BZO selbst …» stehen nicht mehr bei jedem Begriff, sondern einmal in der Rangfolge («eine Grösse nennst du nur, wenn eine der drei Ebenen ein Mass dafür festlegt»).
- **Fundstelle** ist ein Artikel oder Paragraph, nie «Geodaten», «GIS» oder «Zonenparameter».
- **Kontrollzeile:** «für jede weggelassene Grösse hast du Kanton und Bund geprüft».
- **Sondersachen** mit Ebene je Eintrag und auch mit Regeln des Kantons.
- **Gebäudeabstand:** ausdrücklich nicht der Abstand für Kleinbauten (§ 273 PBG) und kein Brandschutzabstand.
- Gleiche Zählung für beide Läufe (inklusive giebelseitiger Fassadenhöhe, 18 vergleichbare Grössen).

| Kennzahl | Lauf 4 | Lauf 5 |
|---|---|---|
| Graph gegen Klartext, Übereinstimmung | 228/252 = 90.5 % | 232/252 = **92.1 %** |
| abweichende Zahlen | 0 | **0** |
| nur im Graph / nur im Klartext genannt | 12 / 12 | **6** / 14 |
| Graph gegen den Kanton | 32/32 = 100 % | 30/32 = 93.8 % |
| Klartext gegen den Kanton | 32/32 = 100 % | 29/32 = 90.6 % |
| Wert aus Kanton im Graph / im Klartext | 4.7 % / 7.7 % | 5.6 % / 9.7 % |
| Sondersachen im Graph, die der Klartext auch findet | 58/83 = 69.9 % | 71/90 = **78.9 %** |
| Sondersachen-Einträge im Graph | 104 | **155** |
| Fallback-Fehlgriffe | 2 von 13 | 1 von 15 |
| Giebelseite: Wert der BZO genannt, Graph = Klartext | – (nicht gefragt) | 3 von 14, alle gleich (14.5, 13.1, 14.5 m) |

- **Gegen den Kanton ist Lauf 5 schlechter, aber nicht wegen einer falschen Zahl.** Es gibt 0 abweichende, aber 2 bzw. 3 «nicht genannte» Werte: Stammheim (KW) lieferte in **allen drei** Prompts «nicht gefunden» für Vollgeschosse und Dachgeschosse, was in Lauf 4 gefunden wurde, und in Oberembrach fehlt eine Fassadenhöhe im Klartext. Ein Ausfall derselben Parzelle in allen Prompts deutet auf einen Ausfall des Bots hin und nicht auf die Prompt-Änderung. Ausschliessen kann ich das nicht.
- **Der verbleibende Fallback-Fehlgriff** ist harmlos: Der Klartext nennt in Otelfingen «7 m (anderer Begriff), PBG § 280 Abs. 1», also den Zuschlag, den die App selbst rechnet. In Pfäffikon (Kleinbauten-Abstand als Gebäudeabstand) trat der Fehlgriff nicht mehr auf.
- **Nicht gelöst:** Wintergärten nennt der Graph weiterhin nie (0 von 6). Kleinbauten-Grenzabstand und Kniestockhöhe stimmen zwischen den beiden Formen schlecht überein (je 42.9 %): Der Klartext nennt sie öfter (10 bzw. 9 von 14) als der Graph (8 bzw. 5).

## Zum Nachlesen in der BZO

1. **Hedingen, Art. 31:** Gesamthöhe 18 m; gilt daneben eine Fassadenhöhe nach PBG § 279 (25 m)?
2. **Oetwil am See, Art. 53–55:** Sonderbauvorschriften W3 ab 1000 m² (AZ 0.7, Fassadenhöhe 13.8 m): gelten sie für diese Parzelle (1 727 m²)?
3. **Elgg, Art. 39:** Ausnützung 50 % im Ortsteil Dickbuch, sonst 40 %?
4. **Oberrieden, Art. 9 Abs. 1:** Gebäudeabstand 4 m oder 7 m?
5. **Oberglatt, Art. 23 Abs. 1:** Dach- und Attikageschosse gemeinsam «1»; Giebelseite +6 m?
6. **Geroldswil, Z 3.6** (Lauf 4): Grenzabstände 10 / 5, Länge 50, Breite 40, Kleinbauten 1.75: ohne Gegenprobe.
7. **Pfäffikon, IG I** (Lauf 4): Gebäudeabstand, 3.5 m für Kleinbauten (PBG § 273)?

## Dateien

| Datei | Inhalt |
|---|---|
| `lauf-*/Vergleich-und-Sondersachen.md` | alle Prozentangaben je Grösse, Parzelle und Ebene, alle Abweichungen, Sondersachen (Klartext und Graph), Fallback-Fehlgriffe, alle Werte je Parzelle mit Ebene, Fundstelle und BZO-Link |
| `stichprobe.json`, `lauf-4-neue-stichprobe/stichprobe.json` | die Parzellen mit Referenzwerten des Kantons |
| `lauf-*/antworten/` | Antwort jedes Laufs (`a<Parzelle>r1t<Prompt>.json`) |
| `skripte/` | `ziehen.mjs` (Zufall und Referenz), `lauf2.mts` (Durchführung über den lokalen Relay), `vergleich.mts`, `vergleich2.mts`, `vergleich3.mts` (Auswertung) |
