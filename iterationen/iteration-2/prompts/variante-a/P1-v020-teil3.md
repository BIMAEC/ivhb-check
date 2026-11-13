---
id: "P1-v020"
teil: 3
datum: "2026-11-13"
body_sha256: "7cff9d2fe997d9c631f043ef064f718dbc3b12e273961ec8b4eb0ff9604371cb"
---

Ich benötige Angaben zur Hauptwohnseite gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

Frage: Wie legt die BZO der Gemeinde für diese Zone fest, welche Gebäudeseite die Hauptwohnseite ist (massgebend für den grossen Grenzabstand)?

Gib die Antwort AUSSCHLIESSLICH als gültiges JSON-LD zurück und bilde GENAU dieses Muster nach (ivhb: = http://example.org/ivhb#). Ersetze nur die spitzen Klammern <...> durch genau einen der erlaubten Werte.

{"@context":{"ivhb":"http://example.org/ivhb#"},"@graph":[
{"@id":"ivhb:Hauptwohnseitenregel","@type":"ivhb:Hauptwohnseitenregel","ivhb:adresse":"Im Boden 3, 8353 Elgg","ivhb:hwsLaengere":"<laengere>","ivhb:hwsRichtung":"<richtung>","ivhb:hwsStrasseErsetzt":"<strasse_ersetzt>","ivhb:hwsFundstelle":"<fundstelle>"}
]}

Felder und erlaubte Werte (genau ein Wert je Feld, wörtlich so geschrieben):
- laengere: ja (die Hauptwohnseite muss die längere Gebäudeseite sein) | nein
- richtung: keine (die BZO legt eine Hauptwohnseite fest, nennt aber keine Himmelsrichtung, z. B. «Seite mit den Fenstern der Hauptwohnräume») | keine_regel (die BZO legt gar keine Hauptwohnseite fest) | sued (die BZO nennt ausdrücklich Süden, z. B. «stärker nach Süden gerichtet») | besonnt (die BZO nennt die am meisten besonnte Seite, ohne Himmelsrichtung) | sued_oder_west | sued_oder_suedwest | sonstige
- strasse_ersetzt: ja (strassenseitig gilt der Strassenabstand oder die Verkehrsbaulinie statt des Grenzabstands) | nein
- fundstelle: genau ein Artikel im Format «Art. N Abs. M BZO», in dem du die Festlegung gelesen hast, sonst «–»

Regeln:
- Lies den Artikel der BZO, der für diese Zone den Grundabstand bzw. die Hauptwohnseite festlegt. Beurteile nur, was im Text steht. Nichts schätzen, nichts ableiten, nichts aus dem Gebäude oder der Parzellenform folgern.
- Schweigt die BZO zu einem Feld oder findest du die Festlegung nicht: «nein» bzw. bei richtung «keine_regel». «keine» nur, wenn die Hauptwohnseite festgelegt ist, aber ohne Himmelsrichtung. Passt keiner der erlaubten Werte bei richtung: «sonstige».
- Kein Text ausser dem JSON-LD.
