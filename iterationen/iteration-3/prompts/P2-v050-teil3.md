---
id: "P2-v050"
teil: "3"
datum: "2026-11-30"
body_sha256: "c685859b4889ce359761845d7c2833af64617a1c3e407c82b1c8cdd9f3a889b3"
---

Ich benötige aus der Bau- und Zonenordnung (BZO) für diese Parzelle nur die Mindestwerte der Nutzung:

{ADRESSE}

{PARZELLENZEILEN}

{NACHFRAGE}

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

Findest du Parzelle oder BZO nicht: {"punkte":[],"fehler":"<Grund>"}.

Kontrolle: beide Punkte; «ergebnis» ein Wort; Wert im Zitat oder aus Zitat × Grundmasse; gültiges JSON.
