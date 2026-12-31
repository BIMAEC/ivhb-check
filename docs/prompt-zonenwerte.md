# Prompt für die Zonenwerte, Fassung 54

Mit diesen drei Abfragen liest der Baurechtsassistent Atlas (Squaretech) die Werte einer Zone aus der Bau- und Zonenordnung (BZO). Die Antworten sind Vorschläge und werden vor der Verwendung am Reglement geprüft.

- Die drei Teile umfassen 43 verschiedene Punkte. Die Mindestbaumasse steht in Teil 2 und in Teil 3.
- `{ADRESSE}` und `{PARZELLENZEILEN}` setzt der Viewer ein. Die Liste der Punkte ist hier bereits eingesetzt.
- Im Viewer liegt der Prompt in [promptVorlagen.generated.ts](../ifc-lite/apps/viewer/src/lib/rdf/promptVorlagen.generated.ts) unter der Kennung `P2-v054`.

## Teil 1: Abstände und Längen (22 Punkte)

```text
Ich benötige die Werte der Bau- und Zonenordnung (BZO) für diese Parzelle, hier nur zu Abständen (auch zu Strassen), Mehrlänge, Kleinbauten, Hauptwohnseite, Gebäude- und Gesamtlänge:

{ADRESSE}

{PARZELLENZEILEN}

AUFGABE: Lies in der BZO der Gemeinde die Grundmasse-Tabelle der Zone samt Fussnoten UND alle allgemeinen Artikel zu Abständen, Mehrlänge, Klein- und Anbauten, Gebäudelänge und geschlossener Überbauung. Diese stehen oft nicht beim Zonenartikel, sondern in einem eigenen Kapitel (z. B. «Ergänzende Bestimmungen», «Abstände», «Besondere Bauvorschriften») weiter hinten und gelten für alle Zonen. Beantworte JEDEN Punkt genau einmal; «punkt» ist die ID in eckigen Klammern.

1. «kleiner Grundabstand» (Mass Grenzabstand), an Gebäudeseite, ≥ [grenzabstand_klein] (Zahl in m)
2. «grosser Grundabstand» (Mass Grenzabstand), an Gebäudeseite, ≥ [grenzabstand_gross] (Zahl in m)
3. «Grenzabstand für Kleinbauten und Anbauten» (Mass Grenzabstand), an Gebäudeseite, ≥ [grenzabstand_kleinbaute] (Zahl in m)
4. «Grenzabstand», je weggelassene Einheit «Vollgeschosszahl»; um wie viel m je weggelassenes Vollgeschoss; Verkleinerung NEGATIV (kleiner um 1 m = -1), Vergrösserung positiv [grundabstand_herabsetzung] (Zahl in m)
5. «Grenzabstand», je weggelassene Einheit «Vollgeschosszahl»; bis zu welchem Grundabstand in m die Herabsetzung (oder Erhöhung) je weggelassenes Vollgeschoss höchstens geht [grundabstand_herabsetzung_grenze] (Zahl in m)
6. «Gebäudeabstand», an Gebäude, ≥; nur wenn die BZO ihn selbst festlegt [gebaeudeabstand] (Zahl in m)
7. «Mehrlängenzuschlag zum kleinen Grundabstand» (Mass Grenzabstand), Schwelle: ab welcher Fassadenlänge in m [mehrlaenge_klein_schwelle] (Zahl in m)
8. «Mehrlängenzuschlag zum kleinen Grundabstand» (Mass Grenzabstand), Anteil: welcher Teil der Mehrlänge [mehrlaenge_klein_anteil] (Zahl in Anteil)
9. «Mehrlängenzuschlag zum kleinen Grundabstand» (Mass Grenzabstand), Höchstwert des Zuschlags in m [mehrlaenge_klein_hoechst] (Zahl in m)
10. «Mehrlängenzuschlag zum kleinen Grundabstand» (Mass Grenzabstand), Obergrenze für Grundabstand samt Zuschlag zusammen in m (z. B. «bis auf maximal 10 m»), nicht der Höchstwert des Zuschlags allein [grundabstand_klein_hoechst] (Zahl in m)
11. «Mehrlängenzuschlag zum grossen Grundabstand» (Mass Grenzabstand), Schwelle: ab welcher Fassadenlänge in m [mehrlaenge_gross_schwelle] (Zahl in m)
12. «Mehrlängenzuschlag zum grossen Grundabstand» (Mass Grenzabstand), Anteil: welcher Teil der Mehrlänge [mehrlaenge_gross_anteil] (Zahl in Anteil)
13. «Mehrlängenzuschlag zum grossen Grundabstand» (Mass Grenzabstand), Höchstwert des Zuschlags in m [mehrlaenge_gross_hoechst] (Zahl in m)
14. Hauptwohnseite: auf welcher Gebäudeseite der grosse Grundabstand gilt (nur Merkmale, die die BZO nennt; «sonstige» nur, wenn kein Wort passt, nie zusätzlich) [hws_seite] (Liste aus: hauptwohnseite, besonnte_seite, laengere_seite, sued, west, ost, nord, fenster_hauptwohnraeume, frei_waehlbar, sonstige)
15. Hauptwohnseite: wer im Zweifel die Seite des grossen Grundabstands bestimmt (behoerde, wenn die BZO die Behörde nennt, sonst keiner) [hws_zweifel] (ein Wort aus: behoerde, keiner)
16. «Gebäudelänge», an Gebäude, ≤ [laenge_max] (Zahl in m)
17. «Gebäudebreite», an Gebäude, ≤ [breite_max] (Zahl in m)
18. Gebäudelänge: ob Klein- und Anbauten bei der Gebäudelänge mitzählen, nach der BZO (nicht nach ABV oder PBG) [laenge_kleinbauten] (ein Wort aus: zaehlen_mit, zaehlen_nicht_mit)
19. Gebäudelänge: unter welchem gegenseitigen Abstand in m Gebäude für die GEBÄUDELÄNGE zusammengerechnet werden (nicht Mehrlänge) [zusammenrechnen_gebaeudelaenge] (Zahl in m)
20. Fassadenlänge für den Mehrlängenzuschlag: unter welchem gegenseitigen Abstand in m Gebäude oder Fassaden für die MEHRLÄNGE zusammengerechnet werden (nicht Gebäudelänge) [zusammenrechnen_mehrlaenge] (Zahl in m)
21. «Strassenabstand» ohne Baulinie (gegenüber Strassen, Wegen, Plätzen), an Gebäudeseite, ≥; nur aus der BZO [strassenabstand] (Zahl in m)
22. «Gesamtlänge» der geschlossenen Überbauung, an Gebäude, ≤; nur aus der BZO [gesamtlaenge] (Zahl in m)

SUCHE vor jedem «nicht_geregelt» in der GANZEN BZO nacheinander: «Grundabstand», «Hauptwohnseite», «Fenster», «Zweifel», «Herabsetzung», «Mehrlänge», «Fassadenlänge», «Gebäudelänge», «zusammengerechnet», «Kleinbauten», «Anbauten», «besondere Gebäude», «Strassenabstand», «geschlossen». Lies jeden Treffer ganz, auch ohne passenden Randtitel, und nimm ihn in «gelesen» auf.

GLEICHBEDEUTEND (BZO-Wortlaut):
- Hauptwohnseite: der Satz, für welche Seite der grosse Grundabstand gilt («gilt für/vor/gegenüber …»), meist im Artikel zu den Grundabständen. hws_seite listet JEDES Merkmal des Satzes: Südost bis Südwest = sued, Längsseite = laengere_seite, Seite mit den meisten Fenstern der Wohn- und Schlafräume = fenster_hauptwohnraeume, «wahlweise» = frei_waehlbar, Hauptfassade = hauptwohnseite.
- hws_zweifel: lies im selben Artikel auch den Satz danach. «Im Zweifel / In Zweifelsfällen bestimmt die Baubehörde / der Gemeinderat / die zuständige Behörde …» = behoerde. «keiner» NUR, wenn du diesen Artikel ganz gelesen hast (in «gelesen») und er keine Behörde nennt. Ist hws_seite nicht_geregelt, ist auch hws_zweifel nicht_geregelt.
- Mehrlänge: oft ein eigener Artikel «Mehrlängenzuschlag» oder ein Absatz im Abstandsartikel; die Tabelle nennt oft nur den Anteil. «bei Fassaden(längen) von mehr als X m erhöht sich / ist heraufzusetzen der Grundabstand um 1/4 der Mehrlänge, jedoch höchstens um Y m»: Schwelle X, Anteil 0.25, Höchstwert Y. «höchstens bis auf Z m» = grundabstand_klein_hoechst Z, nicht mehrlaenge_klein_hoechst. «keine Mehrlängenzuschläge» = ausdruecklich_nicht_begrenzt für alle Mehrlänge-Punkte. Fassaden zusammengerechnet unter W m Abstand: zusammenrechnen_mehrlaenge W; Gebäude für die Gebäudelänge zusammengerechnet: zusammenrechnen_gebaeudelaenge.
- Kleinbauten: auch «Klein- und Anbauten», «besondere Gebäude», «gemäss § 2a ABV / § 273 PBG»; der Grenzabstand dafür (z. B. «mindestens … m») steht meist in einem eigenen Artikel zu Kleinbauten. Werden Kleinbauten bei Gebäudelänge oder Mehrlänge nicht angerechnet: laenge_kleinbauten zaehlen_nicht_mit.
- Herabsetzung: «Grundabstand je weggelassenes Vollgeschoss um 1 m kleiner, bis auf X m» = grundabstand_herabsetzung -1, grundabstand_herabsetzung_grenze X.
- Strassenabstand: Wert für oberirdische Gebäude; nur für unterirdische Bauten oder nur nach § 265 PBG: nicht_geregelt.
- Gesamtlänge: «geschlossen bis X m» = X; «bis zur zonengemässen Gebäudelänge» = diese Länge.

Vor «nicht_geregelt»: prüfe auch, ob die ABV (§§ 21, 23, 25, 27 Abs. 3, 2a, 28) das Mass der BZO überlässt.

Antworte AUSSCHLIESSLICH mit gültigem JSON, ohne Text davor oder danach (<…> ersetzen, Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, Text oder Liste, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>"}]}

REGELN
- Genau ein Eintrag je Punkt, alle Punkte, in der Reihenfolge der Liste.
- «wert», «fundstelle», «zitat» NUR aus der BZO. Steht ein Mass nur in ABV oder PBG: «nicht_geregelt». Verweist die BZO selbst auf ein solches Mass («gemäss § …»): «unklar».
- «ergebnis» ist immer eines der vier Wörter, nie eine Zahl. «wert»: die BZO nennt einen Wert; die Zahl steht im Feld «wert», Wert und Einheit im Zitat. «nicht_geregelt»: nichts gefunden; «wert», «einheit», «zitat» null. «ausdruecklich_nicht_begrenzt»: die BZO sagt zu genau diesem Punkt, dass nichts gilt («keine», «frei», «nicht beschränkt»); «wert» null. «unklar»: Stelle da, Wert nicht eindeutig; «wert» null.
- EIN Wert je Punkt: bei mehreren (je Seite, Gebiet) der Wert der Regelbauweise der Zone. Nie schätzen, nie aus der Zonenbezeichnung ableiten, nie berechnen, nie Werte anderer Zonen, Gebiete oder Arealüberbauungen.
- Zahlen ohne Anführungszeichen, Dezimalpunkt, Einheit der Liste (ein Viertel = 0.25; ein Drittel: Mehrlänge und ≥ 0.33333, ≤ 0.33334). Verkleinerung NEGATIV, Zuschlag positiv. Bei Liste oder Wort nur Wörter aus der Liste; «sonstige» nur für ein fehlendes Merkmal.
- Mehrlänge: «wert» ist der Zuschlag, nicht das Grundmass. «der Grundabstand» ohne «klein»/«gross» gilt für beide; nur «kleiner»: grosse Seite nicht_geregelt.
- Regelt ein Detailartikel genauer als die Tabelle: Wert und Fundstelle aus dem Detailartikel.
- Zitat wörtlich; sonst «unklar», «zitat» null.
- «gelesen»: jeder gelesene BZO-Artikel mit Randtitel; «nicht_geregelt» erst, wenn die Artikel zu Abständen, Mehrlänge, Kleinbauten und Gebäudelänge darin stehen. Randtitel und Text stehen im PDF oft getrennt: Absatz nach Inhalt zuordnen.
- Antworte mit dem, was in den vorliegenden Dokumenten steht, auch wenn die BZO nur auszugsweise vorliegt. Lehne keinen Teil ab; setze für jeden Punkt einzeln «wert», «nicht_geregelt» oder «unklar».
- Regelt die BZO einen Punkt nicht, gilt «nicht_geregelt». «unklar» nur dann, wenn die Stelle gefunden ist, der Wert aber nicht eindeutig ist.
- Tabellen mit mehreren Zonen in einer Spalte (z. B. «W2/30, W2/40 | 30/40 %»): den Wert der eigenen Zone nach ihrer Stellung zuordnen. Den Punktnamen («punkt») genau so zurückgeben, wie er in der Liste steht.
- Steht der Wert in einer Tabelle: «zitat» als Markdown-Tabelle mit Zeilenumbrüchen (im JSON \n), mit der Kopfzeile (Zonen) und der Zeile des Werts, Zellen wörtlich; dafür gilt die Grenze von 250 Zeichen nicht.

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: jeder Punkt einmal; «ergebnis» ein Wort; Wert im Zitat; alle Suchwörter gesucht; hws_zweifel «keiner» nur mit gelesenem Abstandsartikel; nur diese Zone; gültiges JSON.
```

## Teil 2: Höhen, Geschosse und Nutzung (20 Punkte)

```text
Ich benötige die Werte der Bau- und Zonenordnung (BZO) für diese Parzelle, hier nur zu Höhen, Geschossen, Dach, Nutzungsziffern und Gewerbeanteil:

{ADRESSE}

{PARZELLENZEILEN}

AUFGABE: Lies in der BZO der Gemeinde den Zonenartikel und die Grundmasse-Tabelle der Zone samt Fussnoten UND alle allgemeinen Artikel zu Höhen, Dach- und Attikageschossen, Dachgestaltung (Dachaufbauten), Mindestdichte und Nutzungsanteilen (Gewerbe in Wohnzonen). Diese stehen oft nicht beim Zonenartikel, sondern in einem eigenen Kapitel (z. B. «Ergänzende Bestimmungen», «Dachgestaltung», «Besondere Bauvorschriften») weiter hinten oder beim Artikel zur Zonenart und gelten für mehrere Zonen. Beantworte JEDEN Punkt genau einmal; «punkt» ist die ID in eckigen Klammern.

1. «Fassadenhöhe» (auch Traufseitige Fassadenhöhe, Fassadenhöhe traufseitig), an Gebäude/Gebäudeseite, ≤ [fassadenhoehe] (Zahl in m)
2. «Gesamthöhe» (auch Gesamthöhe bis First, Gesamthöhe (GH)), an Gebäude, ≤; nicht die von Klein- und Anbauten [gesamthoehe] (Zahl in m)
3. «Giebelzuschlag zur Fassadenhöhe» (Mass Fassadenhöhe), Höchstwert des Zuschlags in m; nach der BZO (nicht nach PBG § 280) [giebel_zuschlag] (Zahl in m)
4. «Attikazuschlag zur Fassadenhöhe» (Mass Fassadenhöhe), Betrag des Zuschlags in m [attika_zuschlag] (Zahl in m)
5. «Brüstungszuschlag zur Fassadenhöhe» (Mass Fassadenhöhe), Betrag des Zuschlags in m; Flachdach mit Attika, Brüstung oder Geländer in der Fassadenflucht [bruestung_zuschlag] (Zahl in m)
6. «Vollgeschosszahl» (auch Geschosszahl, Vollgeschosse max.), an Gebäude, ≤ [vollgeschosse] (Zahl in Zahl)
7. «Zahl der Dach- und Attikageschosse», an Gebäude, ≤; auch wenn die BZO sie zusammen zählt [dach_attika_geschosse] (Zahl in Zahl)
8. «Zahl der Dachgeschosse», an Gebäude, ≤; allein; zählt die BZO Dach- und Attikageschosse nur zusammen, hier nicht_geregelt [dachgeschosse] (Zahl in Zahl)
9. «Zahl der Attikageschosse», an Gebäude, ≤; allein; zählt die BZO Dach- und Attikageschosse nur zusammen, hier nicht_geregelt [attikageschosse] (Zahl in Zahl)
10. «Dachaufbauten höchstens (Anteil der Fassadenlänge)» (Mass Anteil der Dachaufbauten an der Fassadenlänge), an Gebäudeseite, ≤; als Anteil (1/3 = 0.33334); nur wenn die BZO ihn selbst festlegt [dachaufbauten_anteil] (Zahl in Anteil)
11. Dachaufbauten: gilt der Anteil der Dachaufbauten laut BZO nur bei Attikageschossen («Bei Attikageschossen …»)? ja oder nein; nein auch, wenn er für Schrägdächer, Dachgeschosse oder ohne Einschränkung gilt; ohne Anteil der Dachaufbauten nicht_geregelt [dachaufbauten_nur_attika] (ein Wort aus: ja, nein)
12. «Lichte Höhe», an Raum, ≥; nur wenn die BZO sie selbst festlegt [raumhoehe] (Zahl in m)
13. «Zahl der anrechenbaren Untergeschosse», an Gebäude, ≤ [untergeschosse] (Zahl in Zahl)
14. «Ausnützungsziffer» (auch AZ), an Grundstück, ≤ [ausnuetzung] (Zahl in Anteil)
15. «Baumassenziffer» (auch BMZ), an Grundstück, ≤ [baumasse] (Zahl in m³/m²)
16. «Mindestausnützung (Baumassenziffer, Mindestdichte)» (Mass Baumassenziffer), an Grundstück, ≥; nur wenn die BZO eine Mindestdichte festlegt; als Ziffer (nennt die BZO einen Anteil der zulässigen Baumasse, umrechnen, z. B. 80 % von 1.5 = 1.2) [baumasse_mindest] (Zahl in Zahl)
17. «Überbauungsziffer» (auch ÜZ), an Grundstück, ≤ [ueberbauung] (Zahl in Anteil)
18. «Grünflächenziffer» (auch GZ), an Grundstück, ≥ [gruenflaeche] (Zahl in Anteil)
19. «Gewerbeanteil» (Anteil für Gewerbe, Büros oder Dienstleistungen in einer Wohnzone), ≤; als Anteil der Geschossfläche (1/3 = 0.33334, 2/3 = 0.66667); nur wenn die BZO ihn selbst festlegt [gewerbeanteil] (Zahl in Anteil)
20. Gewerbeanteil: bezieht sich der Anteil auf die realisierte (gebaute) Geschossfläche des Gebäudes (realisiert) oder auf die zonengemäss zulässige Geschossfläche (zulaessig)? ohne Gewerbeanteil nicht_geregelt [gewerbeanteil_bezug] (ein Wort aus: realisiert, zulaessig)

SUCHE vor jedem «nicht_geregelt» in der GANZEN BZO nacheinander: «Fassadenhöhe», «Gesamthöhe», «giebelseitig», «Attika», «Brüstung», «Dachgeschoss», «Dachaufbauten», «Dachgestaltung», «lichte Höhe», «Untergeschoss», «Ausnützung», «Baumasse», «Mindestdichte», «Mindestausnützung», «Überbauungsziffer», «Grünflächenziffer», «Gewerbe», «Büro», «Dienstleistung», «Nutzungsanteil». Lies jeden Treffer ganz, auch ohne passenden Randtitel, und nimm ihn in «gelesen» auf.

GLEICHBEDEUTEND (BZO-Wortlaut):
- Dach-/Attikageschosse: «(anrechenbare) Dachgeschosse max. N» = dachgeschosse N, Attikageschosse einzeln = attikageschosse; nur EIN gemeinsamer Wert für beide («Dach- oder Attikageschoss») = dach_attika_geschosse, die zwei einzelnen nicht_geregelt.
- Dachaufbauten: «Dachaufbauten (und Dacheinschnitte) … (Gesamtbreite / Gesamtlänge) höchstens / maximal einem Drittel (1/3) der betreffenden Fassadenlänge» = 0.33334; «die Hälfte» = 0.5. Steht meist im Artikel zur Dachgestaltung, auch wenn er nur für bestimmte Dächer oder Geschosse gilt.
- Dachaufbauten nur bei Attika: «ja» nur, wenn der Satz mit dem Anteil selbst mit «Bei Attikageschossen» oder gleich beginnt; «nein» bei Schrägdächern, Dachgeschossen oder ohne Einschränkung; Zitat und Fundstelle wie beim Anteil.
- Mindestdichte: «Mindestdichte», «Mindestausnützung», «es sind mindestens N % der zulässigen Baumasse zu realisieren» = baumasse_mindest N/100 × Baumassenziffer der Zone (Beispiel: 80 % von 1.5 = 1.2). Das ist die einzige erlaubte Rechnung.
- Giebelzuschlag: «giebelseitig erhöht sich die Fassadenhöhe um höchstens X m» = X; nennt die BZO giebelseitig nur eine eigene höchste Fassadenhöhe, diese Zahl.
- Attika- und Brüstungszuschlag: «wert» ist der Zuschlag zur Fassadenhöhe, nicht die Höhe selbst.
- Gewerbeanteil: «höchstens 1/3 der Geschossfläche für Gewerbe, Büros oder Dienstleistungen» = gewerbeanteil 0.33334 (zwei Drittel = 0.66667). gewerbeanteil_bezug: realisiert, wenn der Anteil an der gebauten (realisierten) Geschossfläche gemessen wird; zulaessig, wenn an der zonengemäss zulässigen. Ein Mindestwohnanteil ist hier nicht gefragt.

Vor «nicht_geregelt»: prüfe auch, ob die ABV (§§ 21, 23, 25, 27 Abs. 3, 2a, 28) das Mass der BZO überlässt.

Antworte AUSSCHLIESSLICH mit gültigem JSON, ohne Text davor oder danach (<…> ersetzen, Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, Text oder Liste, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>"}]}

REGELN
- Genau ein Eintrag je Punkt, alle Punkte, in der Reihenfolge der Liste.
- «wert», «fundstelle», «zitat» NUR aus der BZO. Steht ein Mass nur in ABV oder PBG: «nicht_geregelt». Verweist die BZO selbst auf ein solches Mass («gemäss § …»): «unklar».
- «ergebnis» ist immer eines der vier Wörter, nie eine Zahl. «wert»: die BZO nennt einen Wert; die Zahl steht im Feld «wert», Wert und Einheit im Zitat. «nicht_geregelt»: nichts gefunden; «wert», «einheit», «zitat» null. «ausdruecklich_nicht_begrenzt»: die BZO sagt zu genau diesem Punkt, dass nichts gilt («frei», «nicht beschränkt»); «wert» null. «unklar»: Stelle da, Wert nicht eindeutig; «wert» null.
- EIN Wert je Punkt: bei mehreren (je Dachform, Gebiet) der Wert der Regelbauweise der Zone. Nie schätzen, nie aus der Zonenbezeichnung ableiten, nie berechnen (ausser Mindestdichte), nie Werte anderer Zonen, Gebiete oder Arealüberbauungen.
- Zahlen ohne Anführungszeichen, Dezimalpunkt, Einheit der Liste (30 % = 0.3; ein Drittel bei Höchstwerten (≤) = 0.33334, bei Mindestwerten (≥) = 0.33333; zwei Drittel 0.66667 bzw. 0.66666).
- Regelt ein Detailartikel genauer als die Tabelle: Wert und Fundstelle aus dem Detailartikel.
- Zitat wörtlich; sonst «unklar», «zitat» null.
- «gelesen»: jeder gelesene BZO-Artikel mit Randtitel; «nicht_geregelt» erst, wenn die Artikel zu Höhen, Geschossen, Dachgestaltung, Ziffern und Nutzungsanteilen darin stehen. Randtitel und Text stehen im PDF oft getrennt: Absatz nach Inhalt zuordnen.
- Antworte mit dem, was in den vorliegenden Dokumenten steht, auch wenn die BZO nur auszugsweise vorliegt. Lehne keinen Teil ab; setze für jeden Punkt einzeln «wert», «nicht_geregelt» oder «unklar».
- Regelt die BZO einen Punkt nicht, gilt «nicht_geregelt». «unklar» nur dann, wenn die Stelle gefunden ist, der Wert aber nicht eindeutig ist.
- Tabellen mit mehreren Zonen in einer Spalte (z. B. «W2/30, W2/40 | 30/40 %»): den Wert der eigenen Zone nach ihrer Stellung zuordnen. Den Punktnamen («punkt») genau so zurückgeben, wie er in der Liste steht.
- Steht der Wert in einer Tabelle: «zitat» als Markdown-Tabelle mit Zeilenumbrüchen (im JSON \n), mit der Kopfzeile (Zonen) und der Zeile des Werts, Zellen wörtlich; dafür gilt die Grenze von 250 Zeichen nicht.

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: jeder Punkt einmal; «ergebnis» ein Wort; Wert im Zitat; alle Suchwörter gesucht; nur diese Zone; gültiges JSON.
```

## Teil 3: Mindestwerte der Nutzung (2 Punkte)

```text
Ich benötige aus der Bau- und Zonenordnung (BZO) für diese Parzelle nur die Mindestwerte der Nutzung:

{ADRESSE}

{PARZELLENZEILEN}

1. «Mindestausnützung (Ausnützungsziffer)» (Mass Ausnützungsziffer), an Grundstück, ≥; nur wenn die BZO eine Mindestausnützung festlegt; als Ziffer (nennt die BZO einen Anteil der zulässigen Ausnützung, umrechnen) [ausnuetzung_mindest] (Zahl in Zahl)
2. «Mindestausnützung (Baumassenziffer, Mindestdichte)» (Mass Baumassenziffer), an Grundstück, ≥; nur wenn die BZO eine Mindestdichte festlegt; als Ziffer (nennt die BZO einen Anteil der zulässigen Baumasse, umrechnen, z. B. 80 % von 1.5 = 1.2) [baumasse_mindest] (Zahl in Zahl)

AUFGABE: Viele BZO verlangen bei neuen Bauten eine Mindestdichte oder Mindestausnützung. Die Regel steht meist NICHT beim Zonenartikel, sondern in einem eigenen Artikel (z. B. «Mindestdichte», «Mindestausnützung», «Verdichtung», «Ausnützung») in den allgemeinen oder ergänzenden Bestimmungen weiter hinten. Lies dazu auch die Grundmasse-Tabelle der Zone (zulässige Baumassen- und Ausnützungsziffer).

SUCHE in der GANZEN BZO nacheinander: «Mindestdichte», «Mindestausnützung», «mindestens», «% der maximal zulässigen Baumasse», «% der zulässigen Ausnützung», «zu realisieren», «Verdichtung». Lies jeden Treffer ganz und nimm ihn in «gelesen» auf.

UMRECHNEN (einzige erlaubte Rechnung): «mindestens N % der (maximal) zulässigen Baumasse» = baumasse_mindest N/100 × Baumassenziffer der Zone aus der Grundmasse-Tabelle (Beispiel: 80 % von 1.5 = 1.2). Dasselbe für die Ausnützung: ausnuetzung_mindest N/100 × Ausnützungsziffer. Nennt die BZO die Mindestziffer direkt, diese Zahl. Gilt die Regel nur «wo es die örtlichen Verhältnisse zulassen» oder nur für Neubauten, trotzdem den Wert angeben.

Antworte AUSSCHLIESSLICH mit gültigem JSON, ohne Text davor oder danach (<…> ersetzen, Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>"}]}

REGELN
- Genau ein Eintrag je Punkt, beide Punkte, in der Reihenfolge der Liste.
- «wert», «fundstelle», «zitat» NUR aus der BZO; das Zitat ist der Satz mit der Mindestregel.
- «ergebnis» ist immer eines der vier Wörter, nie eine Zahl. «wert»: Zahl im Feld «wert». «nicht_geregelt»: keine Mindestregel gefunden; «wert», «einheit», «zitat» null. «unklar»: Regel da, Wert nicht eindeutig; «wert» null.
- Nur diese Zone; nie Werte anderer Zonen oder Arealüberbauungen; nie schätzen.
- «nicht_geregelt» erst, wenn alle Suchwörter gesucht sind.
- Antworte mit dem, was in den vorliegenden Dokumenten steht, auch wenn die BZO nur auszugsweise vorliegt. Lehne keinen Teil ab; setze für jeden Punkt einzeln «wert», «nicht_geregelt» oder «unklar».
- Regelt die BZO einen Punkt nicht, gilt «nicht_geregelt». «unklar» nur dann, wenn die Stelle gefunden ist, der Wert aber nicht eindeutig ist.
- Tabellen mit mehreren Zonen in einer Spalte (z. B. «W2/30, W2/40 | 30/40 %»): den Wert der eigenen Zone nach ihrer Stellung zuordnen. Den Punktnamen («punkt») genau so zurückgeben, wie er in der Liste steht.
- Steht der Wert in einer Tabelle: «zitat» als Markdown-Tabelle mit Zeilenumbrüchen (im JSON \n), mit der Kopfzeile (Zonen) und der Zeile des Werts, Zellen wörtlich; dafür gilt die Grenze von 250 Zeichen nicht.

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: beide Punkte; «ergebnis» ein Wort; Wert im Zitat oder aus Zitat × Grundmasse; gültiges JSON.
```
