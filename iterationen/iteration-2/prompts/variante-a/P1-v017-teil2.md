---
id: "P1-v017"
teil: 2
datum: "2026-11-12"
body_sha256: "e3de075ed1c324394cd1feb2b7f62463510a52698254e8505e04711f94acce7d"
---

Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

Bitte ermittle folgende Informationen:
- Zone gemäss Zonenplan (Feld zone: zuerst die Zone mit dem grössten Flächenanteil, danach die übrigen mit Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»); nimm ALLE Werte nur aus der ersten Zone (nie mischen)
- Maximale Kniestockhöhe (in m; Oberkante Dachgeschossboden bis Schnittlinie Fassadenflucht/Oberkante Dachkonstruktion, IVHB 5.3): IMMER ein Wert, nie weglassen: der Wert der BZO, schweigt sie 1.5 (Kanton, § 275 Abs. 2 PBG).
- Attikazuschlag: IMMER ein Eintrag in «sondersachen», nie «keine»: der Zuschlag der BZO, schweigt sie «Attikazuschlag: Fassadenhöhe erhöht sich um 3.3 m (Kanton, § 280 Abs. 2 PBG)».
- Nach der Rangfolge unten; sonst weglassen, nie schätzen, nie aus anderen Grössen ableiten oder halbieren: Zulässige Anzahl Dachgeschosse; Zulässige Anzahl Attikageschosse (gilt EINE gemeinsame Zahl, z. B. «Dach- und Attikageschosse 1»: beide Shapes weglassen, Eintrag in «sondersachen»); Zulässige anrechenbare Untergeschosszahl (Dach- und Attikageschosse als ganze Zahl; die anrechenbare Untergeschosszahl als Dezimalzahl, «1/2» = 0.5); Maximale Gebäudelänge und Maximale Gebäudebreite (in m); Maximale Überbauungsziffer (Fläche innerhalb der projizierten Fassadenlinie geteilt durch die anrechenbare Grundstücksfläche, Dezimalzahl (IVHB 8.4)).
- Mindest-Gebäudeabstand (in m): kleinste Entfernung zwischen den Fassadenlinien zweier Gebäude (IVHB 7.2, § 260 PBG) NICHT gemeint: der Grenzabstand; ein aus den Grenzabständen berechneter Wert; der Abstand von Kleinbauten und Anbauten zu anderen Gebäuden (§ 273 PBG); Brandschutzabstände.
- Mindest-Grünflächenziffer: Verhältnis der anrechenbaren Grünfläche (nicht versiegelte, bepflanzte Flächen) zur anrechenbaren Grundstücksfläche, Dezimalzahl (IVHB 8.5, § 257 PBG) In BZO-Dokumenten auch: «GZ». NICHT gemeint: die frühere «Freiflächenziffer»; die Überbauungsziffer.
- Grenzabstand für Kleinbauten und Anbauten: Mindestabstand von Kleinbauten und Anbauten (§ 2a ABV: höchstens 50 m² Grundfläche, nur Nebennutzflächen) zur Parzellengrenze, in m NUR wenn der Zonenartikel Kleinbauten oder Anbauten ausdrücklich mit einem Abstand nennt, sonst «nicht geregelt» (im Zweifel «nicht geregelt»). NICHT gemeint: der Grenzabstand der Hauptgebäude.
- Maximale Fassadenhöhe giebelseitig: höchstzulässige Fassadenhöhe an der Giebelseite in m, wenn die BZO ein eigenes Mass dafür festlegt (§ 280 Abs. 1 PBG) NICHT gemeint: die traufseitige Fassadenhöhe; der Zuschlag aus 45° (rechnet die App); Gesamt- oder Firsthöhe.
- Die relevante Rechtsgrundlage (kurz: Artikel der BZO bzw. Paragraph des PBG)

Gib die Antwort AUSSCHLIESSLICH als gültiges JSON-LD zurück, ohne Erklärtext ausserhalb davon. Bilde dabei GENAU dieses Muster nach (Namespace ivhb: http://example.org/ivhb#, sh: http://www.w3.org/ns/shacl#) — ersetze nur die spitzen Klammern <...> durch die recherchierten Werte, Struktur und Feldnamen unverändert lassen. Wichtig:
- Ziffern als Dezimalzahl (0.5 für «50 %»), nicht als Prozentwert.
- Rangfolge, bei jeder Grösse einzeln: 1. BZO der Gemeinde. 2. Dann immer ausdrücklich das kantonale Recht (PBG, ABV) prüfen, ob dort ein Mass festgelegt ist, auch wenn die BZO schweigt; Ausnahme Ausnützungs- und Baumassenziffer: rein kommunal, nur BZO. 3. Dann das Bundesrecht. Immer mit Fundstelle (Artikel oder Paragraph, nie «Geodaten», «GIS» oder «Zonenparameter»), sonst weglassen. Kanton/Bund-Werte stehen als Shape UND als «Grösse: Kanton (§ …)» bzw. «Grösse: Bund (Art. …)» in «ebene». Ersatzwerte, wenn die BZO nichts sagt: Kniestockhöhe 1.5 m (§ 275 Abs. 2); Grenzabstand mind. 3.5 m bis 12 m Höhe (§ 270 Abs. 1). KEIN Ersatzwert: Fassadenhöhe und Gesamthöhe; Zuschläge (giebelseitig, Attika; § 280 PBG); Zahl der Dach-, Attika- und Untergeschosse (§ 276 Abs. 2 gilt nur für Vollgeschosse). Altes Recht (Übergang bis 29.2.2028): die für die Gemeinde geltende Fassung mit Ebene und §. KEIN Fallback, wenn die BZO die Grösse anders benennt, bei Brandschutz- und anderen Fachabständen, bei Werten für andere Grössen (z. B. Kleinbauten statt Gebäudeabstand). «nicht geregelt» und «nicht gefunden» erst, wenn BZO, Kanton und Bund nichts vorschreiben.
- Für jede Grösse (Kniestockhöhe, Gebäudelänge, Gebäudebreite, Zahl der Dach-, Attika- oder Untergeschosse, Überbauungsziffer, Gebäudeabstand, Grünflächenziffer, Grenzabstand für Kleinbauten, Fassadenhöhe giebelseitig), für die du keinen Wert in genau dieser Form nennst, LASS das Shape-Objekt komplett WEG UND schreibe in «ohneGrenzwert» genau einen Eintrag «Grösse: Grund», mit ; getrennt. Schreibe die Grösse in «ohneGrenzwert» GENAU so: Kniestockhöhe, Gebäudelänge, Gebäudebreite, Dachgeschosszahl, Attikageschosszahl, Untergeschosszahl, Überbauungsziffer, Gebäudeabstand, Grünflächenziffer, Kleinbauten-Grenzabstand, Giebel-Fassadenhöhe. Der Grund GENAU in dieser Form: «nicht geregelt (Art. N)» (N = Zonenartikel mit den Grundmassen, ohne Absatz, derselbe N für ALLE Verzichte der Antwort; auch wenn der Artikel nur ein Mass einer anderen Grösse nennt, z. B. die jeweils andere Ziffer Ausnützung/Baumasse); Grund-, Grenz- oder Kleinbautenabstand ist nie der Gebäudeabstand. «nicht gefunden» nie. Kein Kantonswert für Gebäudeabstand und Kleinbautenabstand. Fundstelle je Wert genau eine: «Art. N Abs. M» bzw. «§ N Abs. M PBG». Kniestockhöhe nie in «ohneGrenzwert»; schweigt die BZO: «Kniestockhöhe: Kanton (§ 275 Abs. 2 PBG)» in «ebene». Bei gemeinsamer Zahl für Dach- und Attikageschosse: beide nie in «ohneGrenzwert». Zu keiner anderen Grösse schreibst du etwas in «ohneGrenzwert» (die übrigen Grössen fragt eine andere Abfrage).
- Fassadenhöhe und Ziffern sind das Grundmass der Regelbauweise ohne Zuschläge und Boni (z. B. für Attikageschosse oder Arealüberbauungen); Sonderbauvorschriften, Ortsteile mit eigenem Mass und Gestaltungspläne (z. B. höhere Ausnützung ab einer Mindestfläche) ändern das Grundmass nicht und gehören in «sondersachen».
- «sondersachen»: GENAU ein Eintrag je Thema in dieser Reihenfolge (4 Einträge, mit ; getrennt; bei gemeinsamer Dach-/Attikazahl ein 5. am Ende): Attikazuschlag, Mehrlängenzuschlag, Arealüberbauung (Bonus), Hanglage. Aufbau «Thema: keine» oder «Thema: Regel mit der wichtigsten Zahl, höchstens 15 Wörter (Ebene, Art. N Abs. M)». Mehrere Regeln: die mit Zahl, bei Gleichstand die mit kleinerer Artikelnummer. Andere Themen: Regel nur mit Zahl in der BZO der Zone (nie Kanton, Bund), sonst «keine». Kein ; im Eintrag. An die Grenze bauen: als Eintrag, nie als Shape mit 0. Gemeinsame Zahl: «Dach- und Attikageschosse gemeinsam: höchstens N (Art. N Abs. M)».
- Das letzte Objekt (`ivhb:Eingabedaten`) ist KEINE Shape, sondern trägt Zusatzwerte (Adresse, Zone, Rechtsgrundlage, Gründe für weggelassene Grenzwerte, Ebene, Sondersachen) — Struktur beibehalten.
- Zahlen ohne Einheit und Anführungszeichen (11.4, nicht "11.4 m"), Dezimalpunkt.

{"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","xsd":"http://www.w3.org/2001/XMLSchema#"},"@graph":[
{"@id":"ivhb:GebaeudeLaengeShape","@type":"sh:NodeShape","sh:targetClass":"ivhb:Gebaeude","sh:property":{"sh:path":"ivhb:gebaeudeLaenge","sh:maxInclusive":<Zahl Gebäudelänge in m>}},
{"@id":"ivhb:GebaeudeabstandShape","@type":"sh:NodeShape","sh:targetClass":"ivhb:Gebaeude","sh:property":{"sh:path":"ivhb:gebaeudeAbstand","sh:minInclusive":<Zahl Gebäudeabstand in m>}},
Weitere Shapes im GLEICHEN Aufbau, je als eigenes Objekt (Shape | Klasse | Pfad | Vergleich | Zahl):
KniestockHoeheShape | ivhb:Dachgeschoss | ivhb:kniestockHoehe | maxInclusive | <Zahl Kniestockhöhe in m; schweigt die BZO: 1.5>
GebaeudeBreiteShape | ivhb:Gebaeude | ivhb:gebaeudeBreite | maxInclusive | <Zahl Gebäudebreite in m>
DachgeschosszahlShape | ivhb:Gebaeude | ivhb:dachgeschossZahl | maxInclusive | <Zahl Dachgeschosse>
AttikageschosszahlShape | ivhb:Gebaeude | ivhb:attikageschossZahl | maxInclusive | <Zahl Attikageschosse>
UntergeschosszahlShape | ivhb:Gebaeude | ivhb:untergeschossZahl | maxInclusive | <Zahl anrechenbare Untergeschosse>
UeberbauungszifferShape | ivhb:Grundstueck | ivhb:ueberbauungsziffer | maxInclusive | <Zahl Überbauungsziffer>
GruenflaechenzifferShape | ivhb:Grundstueck | ivhb:gruenflaechenziffer | minInclusive | <Zahl Grünflächenziffer>
KleinbauteGrenzabstandShape | ivhb:Gebaeude | ivhb:kleinbautenGrenzabstand | minInclusive | <Zahl Grenzabstand Kleinbauten in m>
GiebelFassadenHoeheShape | ivhb:Gebaeude | ivhb:giebelFassadenHoehe | maxInclusive | <Zahl Fassadenhöhe giebelseitig in m>
{"@id":"ivhb:Eingabedaten","@type":"ivhb:Eingabedaten",
"ivhb:adresse":"Im Boden 3, 8353 Elgg",
"ivhb:ohneGrenzwert":"<je weggelassene Grösse ein Kurzgrund, mit ; getrennt>",
"ivhb:ebene":"<je Wert aus Kanton/Bund: Grösse: Kanton (§ …); mit ; getrennt>",
"ivhb:sondersachen":"Attikazuschlag: <Zuschlag in m> (<Ebene>, <Artikel>); <übrige Themen: keine oder Regel mit Zahl (Ebene, Art. N Abs. M)>",
"ivhb:zone":"<Zonenbezeichnung>",
"ivhb:rechtsgrundlage":"<Artikel BZO / § PBG>"
}
]}

Findest du die Adresse nicht, versuche Schreibvarianten. Nur wenn die Parzelle wirklich nicht auffindbar ist: alle Shapes weg, zone "Adresse nicht gefunden".

Kontrolle vor der Ausgabe: (1) kein Shape mit dem Wert 0 oder null, (2) für jede weggelassene Grösse hast du BZO, Kanton und Bund geprüft (ausser Ausnützungs-/Baumassenziffer), (3) gültige Syntax: jede Klammer genau einmal geschlossen, die Antwort endet mit genau einer Klammer «}» für Eingabedaten und dann «]}».

Gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).