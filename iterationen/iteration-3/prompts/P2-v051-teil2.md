---
id: "P2-v051"
teil: "2"
datum: "2026-11-30"
body_sha256: "837b6939cc2c26b9ab119c57d0e6a31181ecdb52b0acaa3a260eee2a6ee5a4ba"
---

Ich benötige die Werte der Bau- und Zonenordnung (BZO) für diese Parzelle, hier nur zu Höhen, Geschossen, Dach und Nutzungsziffern:

{ADRESSE}

{PARZELLENZEILEN}

AUFGABE: Lies in der BZO der Gemeinde den Zonenartikel und die Grundmasse-Tabelle der Zone samt Fussnoten UND alle allgemeinen Artikel zu Höhen, Dach- und Attikageschossen, Dachgestaltung (Dachaufbauten) und Mindestdichte. Diese stehen oft nicht beim Zonenartikel, sondern in einem eigenen Kapitel (z. B. «Ergänzende Bestimmungen», «Dachgestaltung», «Besondere Bauvorschriften») weiter hinten oder beim Artikel zur Zonenart und gelten für mehrere Zonen. Beantworte JEDEN Punkt genau einmal; «punkt» ist die ID in eckigen Klammern.

{NACHFRAGE}

SUCHE vor jedem «nicht_geregelt» in der GANZEN BZO nacheinander: «Fassadenhöhe», «Gesamthöhe», «giebelseitig», «Attika», «Brüstung», «Dachgeschoss», «Dachaufbauten», «Dachgestaltung», «Kniestock», «lichte Höhe», «Untergeschoss», «Ausnützung», «Baumasse», «Mindestdichte», «Mindestausnützung», «Überbauungsziffer», «Grünflächenziffer». Lies jeden Treffer ganz, auch ohne passenden Randtitel, und nimm ihn in «gelesen» auf.

GLEICHBEDEUTEND (BZO-Wortlaut):
- Dach-/Attikageschosse: «(anrechenbare) Dachgeschosse max. N» = dachgeschosse N, Attikageschosse einzeln = attikageschosse; nur EIN gemeinsamer Wert für beide («Dach- oder Attikageschoss») = dach_attika_geschosse, die zwei einzelnen nicht_geregelt.
- Dachaufbauten: «Dachaufbauten (und Dacheinschnitte) … (Gesamtbreite / Gesamtlänge) höchstens / maximal einem Drittel (1/3) der betreffenden Fassadenlänge» = 0.333; «die Hälfte» = 0.5. Steht meist im Artikel zur Dachgestaltung, auch wenn er nur für bestimmte Dächer oder Geschosse gilt.
- Dachaufbauten nur bei Attika: «ja» nur, wenn der Satz mit dem Anteil selbst mit «Bei Attikageschossen» oder gleich beginnt; «nein» bei Schrägdächern, Dachgeschossen oder ohne Einschränkung; Zitat und Fundstelle wie beim Anteil.
- Mindestdichte: «Mindestdichte», «Mindestausnützung», «es sind mindestens N % der zulässigen Baumasse zu realisieren» = baumasse_mindest N/100 × Baumassenziffer der Zone (Beispiel: 80 % von 1.5 = 1.2). Das ist die einzige erlaubte Rechnung.
- Giebelzuschlag: «giebelseitig erhöht sich die Fassadenhöhe um höchstens X m» = X; nennt die BZO giebelseitig nur eine eigene höchste Fassadenhöhe, diese Zahl.
- Attika- und Brüstungszuschlag: «wert» ist der Zuschlag zur Fassadenhöhe, nicht die Höhe selbst.

Vor «nicht_geregelt»: prüfe auch, ob die ABV (§§ 21, 23, 25, 27 Abs. 3, 2a, 28) das Mass der BZO überlässt.

Antworte AUSSCHLIESSLICH mit gültigem JSON, ohne Text davor oder danach (<…> ersetzen, Feldnamen bleiben):

{"gelesen":["<Artikel: Randtitel>"],"punkte":[{"punkt":"<ID>","ergebnis":"<wert, nicht_geregelt, ausdruecklich_nicht_begrenzt oder unklar>","wert":<Zahl, Text oder Liste, sonst null>,"einheit":"<Einheit laut Liste oder null>","fundstelle":"<Artikel, Absatz der BZO oder null>","zitat":"<WÖRTLICH aus der BZO, höchstens 250 Zeichen, oder null>"}]}

REGELN
- Genau ein Eintrag je Punkt, alle Punkte, in der Reihenfolge der Liste.
- «wert», «fundstelle», «zitat» NUR aus der BZO. Steht ein Mass nur in ABV oder PBG: «nicht_geregelt». Verweist die BZO selbst auf ein solches Mass («gemäss § …»): «unklar».
- «ergebnis» ist immer eines der vier Wörter, nie eine Zahl. «wert»: die BZO nennt einen Wert; die Zahl steht im Feld «wert», Wert und Einheit im Zitat. «nicht_geregelt»: nichts gefunden; «wert», «einheit», «zitat» null. «ausdruecklich_nicht_begrenzt»: die BZO sagt zu genau diesem Punkt, dass nichts gilt («frei», «nicht beschränkt»); «wert» null. «unklar»: Stelle da, Wert nicht eindeutig; «wert» null.
- EIN Wert je Punkt: bei mehreren (je Dachform, Gebiet) der Wert der Regelbauweise der Zone. Nie schätzen, nie aus der Zonenbezeichnung ableiten, nie berechnen (ausser Mindestdichte), nie Werte anderer Zonen, Gebiete oder Arealüberbauungen.
- Zahlen ohne Anführungszeichen, Dezimalpunkt, Einheit der Liste (30 % = 0.3; ein Drittel = 0.333).
- Regelt ein Detailartikel genauer als die Tabelle: Wert und Fundstelle aus dem Detailartikel.
- Zitat wörtlich; sonst «unklar», «zitat» null.
- «gelesen»: jeder gelesene BZO-Artikel mit Randtitel; «nicht_geregelt» erst, wenn die Artikel zu Höhen, Geschossen, Dachgestaltung und Ziffern darin stehen. Randtitel und Text stehen im PDF oft getrennt: Absatz nach Inhalt zuordnen.

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: jeder Punkt einmal; «ergebnis» ein Wort; Wert im Zitat; alle Suchwörter gesucht; nur diese Zone; gültiges JSON.
