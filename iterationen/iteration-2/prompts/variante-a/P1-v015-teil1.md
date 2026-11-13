---
id: "P1-v015"
teil: 1
datum: "2026-11-11"
body_sha256: "9795c705a657718e3c8708262555d1e4f32216a02e5308d9d7d1402f129f451b"
---

Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

Bitte ermittle folgende Informationen:
- Zone gemäss Zonenplan (genaue Bezeichnung der Gemeinde). Liegt die Parzelle in mehreren Bauzonen, wähle GENAU EINE Zone, die mit dem grössten Flächenanteil, und nimm ALLE Werte nur aus ihr (nie mischen). Feld zone: zuerst diese Zone, danach die übrigen mit Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»
- Zulässige Anzahl Vollgeschosse: Vollgeschosse sind alle Geschosse von Gebäuden ausser Unter-, Dach- und Attikageschosse (§ 275 PBG). In BZO-Dokumenten auch: «Vollgeschosszahl», «Geschosszahl», «Vollgeschosse max.». NICHT gemeint: eine aus Höhen oder Geschosshöhen abgeleitete Zahl; eine aus dem Zonenkürzel abgeleitete Zahl (z. B. 2 aus «W2» oder «WG2»); die Anzahl Dach- oder Attikageschosse.
- Ob Untergeschosse zur Vollgeschosszahl zählen. Standardwert ist false (§ 275 PBG: Untergeschosse sind keine Vollgeschosse); true nur, wenn die BZO sie ausdrücklich zu den Vollgeschossen zählt (Artikel im Feld rechtsgrundlage)
- Fläche der Parzelle gemäss amtlicher Vermessung/Kataster (in m²)
- Art der Ausnützungsbeschränkung, die für diese Parzelle (Zone) gilt: entweder die Ausnützungsziffer (Verhältnis der anrechenbaren Geschossfläche zur Grundstücksfläche, Dezimalzahl) ODER die Baumassenziffer (in m³/m², Verhältnis des Bauvolumens über dem massgebenden Terrain zur anrechenbaren Grundstücksfläche, § 258 PBG). Welche gilt, steht in der Grundmasse-Tabelle der Zone (die Baumassenziffer kann auch in Wohnzonen gelten, die Ausnützungsziffer in Gewerbezonen); nenne nur die geltende.
- Maximale Gesamthöhe (in m): Grösster Höhenunterschied zwischen dem höchsten Punkt der Dachkonstruktion und den lotrecht darunter liegenden Punkten auf dem massgebenden Terrain (IVHB Ziffer 5.1, § 281 PBG). In BZO-Dokumenten auch: «Gesamthöhe bis First», «Gesamthöhe (GH)», «grösste Höhe». NICHT gemeint: die Fassadenhöhe; ein Zuschlag für Attikageschosse, auch wenn die BZO sagt, dieses Mass gelte «zugleich als Gesamthöhe»; der ältere BZO-Begriff «Gebäudehöhe», ausser die BZO setzt ihn ausdrücklich mit der Gesamthöhe (bis First) gleich.
- Maximale Fassadenhöhe (in m): Grösster Höhenunterschied zwischen der Schnittlinie der Fassadenflucht mit der Oberkante der Dachkonstruktion und der dazugehörigen Fassadenlinie (IVHB Ziffer 5.2, § 278 PBG), traufseitig bzw. bei Flachdach. In BZO-Dokumenten auch: «Traufseitige Fassadenhöhe», «Fassadenhöhe traufseitig», «Fassadenhöhe (generelles Mass)». NICHT gemeint: die giebelseitige Fassadenhöhe; die Gesamthöhe (auch «bis First»); ein Zuschlag für Attikageschosse oder Absturzsicherungen; der ältere BZO-Begriff «Gebäudehöhe», ausser die BZO setzt ihn ausdrücklich mit der traufseitigen Fassadenhöhe gleich.
- Grosser und kleiner Grenzabstand (in BZO-Dokumenten meist «Grundabstand»; in m): Zonenartikel «Grundabstand»/«Grenzabstand», gross = Hauptwohnseite, klein = übrige Seiten. Masse stehen oft in der Zonentabelle (Zeile = Zone); Fussnoten gehören zum Wert. NICHT: Kleinbauten, Anbauten, Gebäudeabstand, Strassen-, Wald-, Gewässerabstand
- Hauptwohnseite (zum grossen Grenzabstand): hwsLaengere ja, wenn die BZO die längere Gebäudeseite verlangt; hwsRichtung wie von der BZO genannt (sued auch für «am meisten nach Süden»); hwsStrasseErsetzt ja, wenn strassenseitig Strassenabstand oder Verkehrsbaulinie gilt. Schweigt die BZO: nein bzw. keine.
- Die relevante Rechtsgrundlage (kurz: Artikel der BZO bzw. Paragraph des PBG)

Gib die Antwort AUSSCHLIESSLICH als gültiges JSON-LD zurück, ohne Erklärtext ausserhalb davon. Bilde dabei GENAU dieses Muster nach (Namespace ivhb: http://example.org/ivhb#, sh: http://www.w3.org/ns/shacl#) — ersetze nur die spitzen Klammern <...> durch die recherchierten Werte, Struktur und Feldnamen unverändert lassen. Wichtig:
- Ziffern als Dezimalzahl (0.5 für «50 %»), nicht als Prozentwert.
- Rangfolge, bei jeder Grösse einzeln: 1. BZO der Gemeinde. 2. Dann immer ausdrücklich das kantonale Recht (PBG, ABV) prüfen, ob dort ein Mass festgelegt ist, auch wenn die BZO schweigt; Ausnahme Ausnützungs- und Baumassenziffer: rein kommunal, nur BZO. 3. Dann das Bundesrecht. Immer mit Fundstelle (Artikel oder Paragraph, nie «Geodaten», «GIS» oder «Zonenparameter»), sonst weglassen. Kanton/Bund-Werte stehen als Shape UND als «Grösse: Kanton (§ …)» bzw. «Grösse: Bund (Art. …)» in «ebene». Ersatzwerte, wenn die BZO nichts sagt: Kniestockhöhe 1.5 m (§ 275 Abs. 2); Grenzabstand mind. 3.5 m bis 12 m Höhe (§ 270 Abs. 1). KEIN Ersatzwert: Fassadenhöhe und Gesamthöhe (die 25 m aus § 279 Abs. 1 PBG sind die Hochhausgrenze; die Höhe bestimmt die Gemeinde, § 279 Abs. 2); Zuschläge (giebelseitig, Attika; § 280 PBG); Zahl der Dach-, Attika- und Untergeschosse (§ 276 Abs. 2 gilt nur für Vollgeschosse). Altes Recht (Übergang bis 29.2.2028): die für die Gemeinde geltende Fassung mit Ebene und §. KEIN Fallback, wenn die BZO die Grösse anders benennt, bei Brandschutz- und anderen Fachabständen, bei Werten für andere Grössen (z. B. Kleinbauten statt Gebäudeabstand). «nicht geregelt» und «nicht gefunden» erst, wenn BZO, Kanton und Bund nichts vorschreiben.
- Für jede Grösse (Vollgeschosszahl, Gesamthöhe, Fassadenhöhe, Ausnützungs- bzw. Baumassenziffer, grosser und kleiner Grenzabstand), für die du keinen Wert in genau dieser Form nennst, LASS das Shape-Objekt komplett WEG UND schreibe in «ohneGrenzwert» genau einen Eintrag «Grösse: Grund», mit ; getrennt. Schreibe die Grösse in «ohneGrenzwert» GENAU so: Vollgeschosszahl, Gesamthöhe, Fassadenhöhe, Ausnützungs-/Baumassenziffer, Grenzabstand gross, Grenzabstand klein. Der Grund GENAU in dieser Form: «nicht geregelt (Art. N)» (N = Zonenartikel mit den Grundmassen, ohne Absatz, derselbe N für ALLE Verzichte der Antwort; auch wenn der Artikel nur ein Mass einer anderen Grösse nennt, z. B. die jeweils andere Ziffer Ausnützung/Baumasse); Grund-, Grenz- oder Kleinbautenabstand ist nie der Gebäudeabstand. «nicht gefunden» nie. Kein Kantonswert für Gebäudeabstand und Kleinbautenabstand. Fundstelle je Wert genau eine: «Art. N Abs. M» bzw. «§ N Abs. M PBG». Suche in der Grundmasse-Tabelle der Zone und den Artikeln zu Geschossen, Dach, Attika und Höhen. Zu keiner anderen Grösse schreibst du etwas in «ohneGrenzwert» (die übrigen Grössen fragt eine andere Abfrage).
- Fassadenhöhe und Ziffern sind das Grundmass der Regelbauweise ohne Zuschläge und Boni (z. B. für Attikageschosse oder Arealüberbauungen); Sonderbauvorschriften, Ortsteile mit eigenem Mass und Gestaltungspläne (z. B. höhere Ausnützung ab einer Mindestfläche) ändern das Grundmass nicht.
- Für die Ausnützungsbeschränkung nimm GENAU EINES der beiden Shapes `AusnuetzungszifferShape` oder `BaumassenzifferShape` (in m³/m², z. B. 3.0); das andere lässt du komplett weg, auch wenn du dafür einen Wert kennst.
- Das letzte Objekt (`ivhb:Eingabedaten`) ist KEINE Shape, sondern trägt Zusatzwerte — Struktur beibehalten.
- Zahlen ohne Einheit und Anführungszeichen (11.4, nicht "11.4 m"), Dezimalpunkt.

{"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","xsd":"http://www.w3.org/2001/XMLSchema#"},"@graph":[
{"@id":"ivhb:VollgeschosszahlShape","@type":"sh:NodeShape","sh:targetClass":"ivhb:Gebaeude","sh:property":{"sh:path":"ivhb:vollgeschossZahl","sh:maxInclusive":<Zahl Vollgeschosse>}},
{"@id":"ivhb:HauptwohnseiteShape","@type":"sh:NodeShape","sh:targetClass":"ivhb:Hauptwohnseite","sh:property":{"sh:path":"ivhb:grenzAbstand","sh:minInclusive":<Zahl grosser Grenzabstand in m>}},
Weitere Shapes im GLEICHEN Aufbau, je als eigenes Objekt (Shape | Klasse | Pfad | Vergleich | Zahl):
GesamtHoeheShape | ivhb:Gebaeude | ivhb:gesamtHoehe | maxInclusive | <Zahl Gebäudehöhe in m>
FassadenHoeheShape | ivhb:Gebaeude | ivhb:fassadenHoehe | maxInclusive | <Zahl Fassadenhöhe traufseitig in m>
AusnuetzungszifferShape | ivhb:Grundstueck | ivhb:Ausnuetzungsziffer | maxInclusive | <Zahl Ausnützungsziffer>
BaumassenzifferShape | ivhb:Grundstueck | ivhb:baumassenziffer | maxInclusive | <Zahl Baumassenziffer in m³/m²>
AndereGebaeudeseiteShape | ivhb:AndereGebaeudeseite | ivhb:grenzAbstand | minInclusive | <Zahl kleiner Grenzabstand in m>
{"@id":"ivhb:Eingabedaten","@type":"ivhb:Eingabedaten",
"ivhb:adresse":"Im Boden 3, 8353 Elgg",
"ivhb:ohneGrenzwert":"<je weggelassene Grösse ein Kurzgrund, mit ; getrennt>",
"ivhb:ebene":"<je Wert aus Kanton/Bund: Grösse: Kanton (§ …); mit ; getrennt>",
"ivhb:grundstuecksflaeche":<Zahl Grundstücksfläche in m²>,
"ivhb:untergeschossAngerechnet":<true/false>,
"ivhb:hwsLaengere":"<ja|nein>",
"ivhb:hwsRichtung":"<keine|sued|sued_oder_west|sued_oder_suedwest|sonstige>",
"ivhb:hwsStrasseErsetzt":"<ja|nein>",
"ivhb:zone":"<Zonenbezeichnung>",
"ivhb:rechtsgrundlage":"<Artikel BZO / § PBG>"
}
]}

Findest du die Adresse nicht, versuche Schreibvarianten. Nur wenn die Parzelle wirklich nicht auffindbar ist: alle Shapes weg, grundstuecksflaeche null, zone "Adresse nicht gefunden".

Kontrolle vor der Ausgabe: (1) höchstens eines der beiden Shapes Ausnützungs-/Baumassenziffer, (2) kein Shape mit dem Wert 0 oder null, (3) für jede weggelassene Grösse hast du BZO, Kanton und Bund geprüft (ausser Ausnützungs-/Baumassenziffer), (4) gültige Syntax: jede Klammer genau einmal geschlossen, die Antwort endet mit genau einer Klammer «}» für Eingabedaten und dann «]}».

Gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).