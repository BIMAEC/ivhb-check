---
id: "P2-v036"
teil: "1"
datum: "2026-11-23"
body_sha256: "3edf6cc555a381080f2f1da3c3ee9be1106f55c2ab00d0168823620b435f218b"
---

Ich benötige für folgende Parzelle die Werte der Bau- und Zonenordnung (BZO) zu diesen Punkten:

{ADRESSE}

{PARZELLENZEILEN}

AUFGABE: Lies die BZO der Gemeinde für die Zone dieser Parzelle (Zonenartikel, Grundmasse-Tabelle samt Fussnoten, alle Detailartikel) und beantworte JEDEN Punkt genau einmal. «punkt» in der Antwort ist die ID in eckigen Klammern (zum Beispiel grenzabstand_klein), nie die Nummer. Jeder Punkt nennt den Begriff, wo gemessen wird, und ob die BZO ein Mindestmass (≥) oder Höchstmass (≤) setzt; suche auch nach Kürzeln und gleichbedeutenden Begriffen der BZO.

{NACHFRAGE}

NACHFRAGE ÜBER DIE ABV, bevor du einen Punkt «nicht_geregelt» nennst:
1. Welche Bestimmung der ABV (Kanton Zürich) regelt den Punkt? Etwa § 21 und § 23 (Mehrlängenzuschlag), § 25 (Kleinbauten), § 27 Abs. 3 (Zusammenrechnen), § 2a und § 28.
2. Verweist sie auf die BZO, suche den Begriff in der GANZEN BZO (Mehrlänge, Fassadenlänge, «Fassaden von mehr als … m Länge», zusammengerechnet, «Abstand … unterschreitet», Gebäudelänge, Kleinbauten, besondere Gebäude, Hauptwohnräume, Grenzabstand), auch im Text ohne passenden Randtitel, und lies jeden Artikel dazu ganz.
3. Erst wenn auch dort nichts steht: «nicht_geregelt».

Gib die Antwort AUSSCHLIESSLICH als gültiges JSON zurück, ohne Text davor oder danach (jede spitze Klammer <…> ersetzt du; die Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID in [ ], z. B. grenzabstand_klein>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, Text oder Liste, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>","abv":<null oder {"fundstelle":"<§, Absatz der ABV>","zitat":"<ABV wörtlich, max. 150 Zeichen>","verweist_auf_bzo":<true oder false>}>}]}

REGELN
- Genau ein Eintrag je Punkt, alle Punkte, in der Reihenfolge der Liste. Keine weiteren Punkte oder Felder.
- «wert», «fundstelle» und «zitat» NUR aus der BZO. Steht ein Mass nur in ABV, PBG oder Wegleitungen: «nicht_geregelt» (Fundstelle: BZO-Artikel, in dem du nachgesehen hast), die ABV-Stelle in «abv». Verweist die BZO selbst auf ein solches Mass («gemäss § …»): «unklar».
- «abv»: die ABV-Stelle aus der Nachfrage, wörtlich; «verweist_auf_bzo» true, wenn sie das Mass der BZO überlässt; sonst null.
- «wert»: die BZO nennt einen Wert; «wert» und «einheit» stehen im Zitat. «nicht_geregelt»: BZO samt Nachfrage durchsucht, nichts gefunden; «wert», «einheit», «zitat» null. «ausdruecklich_nicht_begrenzt»: die BZO sagt selbst, dass nichts gilt («frei», «nicht beschränkt»), mit Fundstelle und Zitat; «wert» null. «unklar»: Stelle da, Wert nicht eindeutig lesbar; Fundstelle und Zitat, «wert» null.
- GENAU EIN Wert je Punkt: bei mehreren Werten (je Dachform, Seite, Gebäudeart, Gebiet) der Wert der Regelbauweise der Zone (Grundmass). Nie schätzen, nie aus der Zonenbezeichnung ableiten, nie berechnen, nie Werte anderer Zonen oder Gebiete (Arealüberbauung, Terrassenhäuser, Gestaltungsplan).
- Zahlen ohne Anführungszeichen, Dezimalpunkt, in der Einheit der Liste (30 % = 0.3; ein Viertel = 0.25). Macht die BZO etwas kleiner («um 1.0 m kleiner», «herabgesetzt»), ist die Zahl NEGATIV; Zuschlag oder «erhöht sich» positiv. Bei Liste oder Wort nur Wörter aus der Liste; «sonstige» nur, wenn die BZO ein fehlendes Merkmal nennt, nie zusätzlich; passt keines und ist die Stelle unklar: «unklar».
- Zuschläge (Giebel, Attika, Brüstung, Mehrlänge): «wert» ist der Zuschlag selbst, nicht das Grundmass; nennt die BZO keinen: «nicht_geregelt».
- Mehrlängenzuschlag: «der Grundabstand» ohne «klein»/«gross» gilt für beide Grundabstände (ABV §§ 21–23); nur «kleiner»: grosse Seite «nicht_geregelt».
- Steht ein Punkt in der Tabelle und ist in einem Detailartikel genauer geregelt (Schwelle, Höchstwert, Ausnahme): Wert und Fundstelle aus dem Detailartikel.
- Zitat wörtlich. Findest du den Wortlaut nicht: «unklar», «zitat» null.
- «gelesen»: jeder gelesene BZO-Artikel mit Randtitel; «nicht_geregelt» erst, wenn die Artikel zu Abständen, Kleinbauten und Gebäudelänge darin stehen. Randtitel und Text stehen im PDF oft getrennt: ein Absatz gehört nach seinem Inhalt zum Artikel.

Findest du die Parzelle oder die BZO nicht, antworte {"punkte":[],"fehler":"<Grund>"}.

Kontrolle vor der Ausgabe: (1) jeder Punkt genau einmal, (2) bei «wert» steht der Wert im Zitat aus der BZO, (3) vor jedem «nicht_geregelt» die Nachfrage gemacht, (4) kein Wert aus ABV oder PBG im Feld «wert», (5) nur Werte dieser Zone, ein Wert je Punkt, Vorzeichen nach dem Wortlaut, (6) gültiges JSON.
