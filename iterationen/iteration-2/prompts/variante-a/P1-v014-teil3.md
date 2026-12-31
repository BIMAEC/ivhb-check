---
id: "P1-v014"
teil: 3
datum: "2026-11-11"
body_sha256: "3464700be28631d3cfb5416269d206902c3dd15242b89cafc6a1cddc4bfd4753"
---

Ich benötige Angaben zur Hauptwohnseite gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

Frage: Wie legt die BZO der Gemeinde für diese Zone fest, welche Gebäudeseite die Hauptwohnseite ist (massgebend für den grossen Grenzabstand)?

Gib die Antwort AUSSCHLIESSLICH als gültiges JSON-LD zurück und bilde GENAU dieses Muster nach (ivhb: = http://example.org/ivhb#). Ersetze nur die spitzen Klammern <...> durch genau einen der erlaubten Werte.

{"@context":{"ivhb":"http://example.org/ivhb#"},"@graph":[
{"@id":"ivhb:Hauptwohnseitenregel","@type":"ivhb:Hauptwohnseitenregel","ivhb:adresse":"Im Boden 3, 8353 Elgg","ivhb:hwsAbruf":"<abruf>","ivhb:hwsBezug":"<bezug>","ivhb:hwsLaengere":"<laengere>","ivhb:hwsRichtung":"<richtung>","ivhb:hwsBesonnt":"<besonnt>","ivhb:hwsStrasseErsetzt":"<strasse_ersetzt>","ivhb:hwsZweifel":"<zweifel>","ivhb:hwsAbweichungMoeglich":"<abweichung_moeglich>","ivhb:hwsFundstelle":"<fundstelle>","ivhb:hwsWortlaut":"<wortlaut>"}
]}

Felder und erlaubte Werte (genau ein Wert je Feld, wörtlich so geschrieben):
- bezug: hauptwohnseite (die BZO spricht von der Hauptwohnseite) | hauptfassade | mindestens_eine_fassade | sonstige | unbestimmt
- laengere: ja (die Hauptwohnseite muss die längere Gebäudeseite sein) | nein | unbestimmt
- richtung: keine (kein Hinweis auf eine Himmelsrichtung) | sued («am meisten» oder «stärker nach Süden gerichtet») | sued_oder_west | sued_oder_suedwest | sonstige | unbestimmt
- besonnt: ja («am meisten besonnt») | nein | unbestimmt
- strasse_ersetzt: ja (strassenseitig gilt der Strassenabstand oder die Verkehrsbaulinie statt des Grenzabstands) | nein | unbestimmt
- zweifel: keiner (die BZO enthält keine Zweifelsregel) | behoerde (die Behörde bestimmt) | exposition_hauptwohnraeume (Ausrichtung der Hauptwohnräume) | sonstige | unbestimmt
- abweichung_moeglich: ja (in begründeten Fällen darf die Hauptwohnseite abweichend festgesetzt werden) | nein | unbestimmt
- fundstelle: genau ein Artikel im Format «Art. N Abs. M BZO», sonst «–»
- wortlaut: die Stelle wörtlich aus der BZO, höchstens 20 Wörter, sonst «–»
- abruf: «ok», wenn du die BZO der Zone mit dem Artikel zur Hauptwohnseite oder zum Grundabstand gefunden hast, sonst «fehler: Grund in einem Satz»

Regeln:
- Lies den Artikel der BZO, der für diese Zone den Grundabstand bzw. die Hauptwohnseite festlegt. Beurteile nur, was im Text steht. Nichts schätzen, nichts ableiten, nichts aus dem Gebäude oder der Parzellenform folgern.
- «unbestimmt» schreibst du nur, wenn du die Festlegung zu diesem Feld nicht findest oder die BZO dazu schweigt. Nenne keinen Wert, den der Wortlaut nicht trägt. Passt keiner der erlaubten Werte, schreibe «sonstige» und den Wortlaut ins Feld wortlaut.
- Findest du die BZO der Zone gar nicht: abruf «fehler: Zonenvorschriften nicht gefunden», alle anderen Felder «unbestimmt», fundstelle und wortlaut «–».
- Kein Text ausser dem JSON-LD. Zahlen und Himmelsrichtungen nur als erlaubte Werte, nie als freier Satz.
