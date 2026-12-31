---
id: "P2-v048"
teil: "1"
datum: "2026-11-30"
body_sha256: "89fb69172f8b52b3acef8cea6e95c077338fe3c8c80a81ed8e4fee334d4b12f4"
---

Ich benötige die Werte der Bau- und Zonenordnung (BZO) für diese Parzelle, hier nur zu Abständen, Mehrlänge, Kleinbauten, Hauptwohnseite und Gebäudelänge:

{ADRESSE}

{PARZELLENZEILEN}

AUFGABE: Lies in der BZO der Gemeinde die Grundmasse-Tabelle der Zone samt Fussnoten UND alle allgemeinen Artikel zu Abständen, Mehrlänge, Klein- und Anbauten und Gebäudelänge. Diese stehen oft nicht beim Zonenartikel, sondern in einem eigenen Kapitel (z. B. «Ergänzende Bestimmungen», «Abstände», «Besondere Bauvorschriften») weiter hinten und gelten für alle Zonen. Beantworte JEDEN Punkt genau einmal; «punkt» ist die ID in eckigen Klammern.

{NACHFRAGE}

SUCHE vor jedem «nicht_geregelt» in der GANZEN BZO nacheinander: «Grundabstand», «Hauptwohnseite», «Fenster», «Zweifel», «Herabsetzung», «Mehrlänge», «Fassadenlänge», «Gebäudelänge», «zusammengerechnet», «Kleinbauten», «Anbauten», «besondere Gebäude». Lies jeden Treffer ganz, auch ohne passenden Randtitel, und nimm ihn in «gelesen» auf.

GLEICHBEDEUTEND (BZO-Wortlaut):
- Hauptwohnseite: der Satz, für welche Seite der grosse Grundabstand gilt («gilt für/vor/gegenüber …»), meist im Artikel zu den Grundabständen. hws_seite listet JEDES Merkmal des Satzes: Südost bis Südwest = sued, Längsseite = laengere_seite, Seite mit den meisten Fenstern der Wohn- und Schlafräume = fenster_hauptwohnraeume, «wahlweise» = frei_waehlbar, Hauptfassade = hauptwohnseite.
- hws_zweifel: lies im selben Artikel auch den Satz danach. «Im Zweifel / In Zweifelsfällen bestimmt die Baubehörde / der Gemeinderat / die zuständige Behörde …» = behoerde. «keiner» NUR, wenn du diesen Artikel ganz gelesen hast (in «gelesen») und er keine Behörde nennt. Ist hws_seite nicht_geregelt, ist auch hws_zweifel nicht_geregelt.
- Mehrlänge: oft ein eigener Artikel «Mehrlängenzuschlag» oder ein Absatz im Abstandsartikel; die Tabelle nennt oft nur den Anteil. «bei Fassaden(längen) von mehr als X m erhöht sich / ist heraufzusetzen der Grundabstand um 1/4 der Mehrlänge, jedoch höchstens um Y m»: Schwelle X, Anteil 0.25, Höchstwert Y. «höchstens bis auf Z m» = grundabstand_klein_hoechst Z, nicht mehrlaenge_klein_hoechst. «keine Mehrlängenzuschläge» = ausdruecklich_nicht_begrenzt für alle Mehrlänge-Punkte. Fassaden zusammengerechnet unter W m Abstand: zusammenrechnen_mehrlaenge W; Gebäude für die Gebäudelänge zusammengerechnet: zusammenrechnen_gebaeudelaenge.
- Kleinbauten: auch «Klein- und Anbauten», «besondere Gebäude», «gemäss § 2a ABV / § 273 PBG»; der Grenzabstand dafür (z. B. «mindestens … m») steht meist in einem eigenen Artikel zu Kleinbauten. Werden Kleinbauten bei Gebäudelänge oder Mehrlänge nicht angerechnet: laenge_kleinbauten zaehlen_nicht_mit.
- Herabsetzung: «Grundabstand je weggelassenes Vollgeschoss um 1 m kleiner, bis auf X m» = grundabstand_herabsetzung -1, grundabstand_herabsetzung_grenze X.

Vor «nicht_geregelt»: prüfe auch, ob die ABV (§§ 21, 23, 25, 27 Abs. 3, 2a, 28) das Mass der BZO überlässt.

Antworte AUSSCHLIESSLICH mit gültigem JSON, ohne Text davor oder danach (<…> ersetzen, Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, Text oder Liste, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>"}]}

REGELN
- Genau ein Eintrag je Punkt, alle Punkte, in der Reihenfolge der Liste.
- «wert», «fundstelle», «zitat» NUR aus der BZO. Steht ein Mass nur in ABV oder PBG: «nicht_geregelt». Verweist die BZO selbst auf ein solches Mass («gemäss § …»): «unklar».
- «ergebnis» ist immer eines der vier Wörter, nie eine Zahl. «wert»: die BZO nennt einen Wert; die Zahl steht im Feld «wert», Wert und Einheit im Zitat. «nicht_geregelt»: nichts gefunden; «wert», «einheit», «zitat» null. «ausdruecklich_nicht_begrenzt»: die BZO sagt zu genau diesem Punkt, dass nichts gilt («keine», «frei», «nicht beschränkt»); «wert» null. «unklar»: Stelle da, Wert nicht eindeutig; «wert» null.
- EIN Wert je Punkt: bei mehreren (je Seite, Gebiet) der Wert der Regelbauweise der Zone. Nie schätzen, nie aus der Zonenbezeichnung ableiten, nie berechnen, nie Werte anderer Zonen, Gebiete oder Arealüberbauungen.
- Zahlen ohne Anführungszeichen, Dezimalpunkt, Einheit der Liste (ein Viertel = 0.25, ein Drittel = 0.333). Verkleinerung NEGATIV, Zuschlag positiv. Bei Liste oder Wort nur Wörter aus der Liste; «sonstige» nur für ein fehlendes Merkmal.
- Mehrlänge: «wert» ist der Zuschlag, nicht das Grundmass. «der Grundabstand» ohne «klein»/«gross» gilt für beide; nur «kleiner»: grosse Seite nicht_geregelt.
- Regelt ein Detailartikel genauer als die Tabelle: Wert und Fundstelle aus dem Detailartikel.
- Zitat wörtlich; sonst «unklar», «zitat» null.
- «gelesen»: jeder gelesene BZO-Artikel mit Randtitel; «nicht_geregelt» erst, wenn die Artikel zu Abständen, Mehrlänge, Kleinbauten und Gebäudelänge darin stehen. Randtitel und Text stehen im PDF oft getrennt: Absatz nach Inhalt zuordnen.

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: jeder Punkt einmal; «ergebnis» ein Wort; Wert im Zitat; alle Suchwörter gesucht; hws_zweifel «keiner» nur mit gelesenem Abstandsartikel; nur diese Zone; gültiges JSON.
