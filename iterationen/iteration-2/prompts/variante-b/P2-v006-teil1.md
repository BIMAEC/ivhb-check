---
id: "P2-v006"
teil: 1
datum: "2026-11-04"
body_sha256: "423267ee6ed121287581510adc5cc02a950f5dd99e0ac643b34df8efb12ea767"
---

Ich benötige die geltenden Bauvorschriften gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.
Der Kanton führt diese Gemeinde mit in Kraft gesetzter harmonisierter BZO (IVHB). Lies die Werte aus ihrer aktuellen BZO; nenne Übergangsbestimmungen nur, wenn die BZO sie ausdrücklich enthält.

AUFGABE (Teil 1 von 2, KERN; eine zweite Abfrage fragt die übrigen Grössen, lass sie hier weg): Lies die BZO der Gemeinde und liefere zu JEDER der 9 Grössen der Tabelle unten für die Zone dieser Parzelle GENAU EINE Zeile: ENTWEDER eine Regel art «grund», die du SELBST als eigene SHACL-Shape in JSON-LD formulierst, ODER einen Eintrag in regel:keineRegel mit Grund (ausser bei abruf «fehler»). Werte stammen allein aus dem Wortlaut der Vorschriften. Liegt die Parzelle in mehreren Zonen, wähle GENAU EINE (grösster Flächenanteil) und nimm alle Werte nur aus ihr.
REIHENFOLGE UND IDS: Grundregeln in Tabellenreihenfolge; die Grösse Nr. N trägt die Id R<N> (R1 bis R9; ohne Grundregel bleibt die Id frei). Sonderregeln (art «sonder») gibt es nicht. Höchstens 25 Regeln; nichts zu anderen Grössen.

VOKABULAR (Ontologie; ivhb: = http://example.org/ivhb#). Nutze NUR diese exakten Namen. Die 9 Grössen als Klasse.Eigenschaft | Vergleich | Einheit | Bezeichnung (Klasse = sh:targetClass, Eigenschaft = sh:path, max/min = sh:maxInclusive/minInclusive):
Hauptwohnseite.grenzAbstand | min | m | grosser Grenzabstand (IVHB 7.1)
AndereGebaeudeseite.grenzAbstand | min | m | kleiner Grenzabstand (IVHB 7.1)
Gebaeude.gesamtHoehe | max | m | Gesamthöhe: höchster Punkt der Dachkonstruktion, «bis First» (IVHB 5.1)
Gebaeude.fassadenHoehe | max | m | Fassadenhöhe traufseitig bzw. Flachdach (IVHB 5.2)
Grundstueck.Ausnuetzungsziffer | max | Zahl | Ausnützungsziffer
Grundstueck.baumassenziffer | max | m³/m² | Baumassenziffer
Gebaeude.gebaeudeLaenge | max | m | Gebäudelänge (IVHB 4.1)
Gebaeude.gebaeudeBreite | max | m | Gebäudebreite (IVHB 4.2)
Geschoss.lichteHoehe | min | m | lichte Raumhöhe (IVHB 5.4)
Nur für Auswahl oder Bedingung: ivhb:Dachgeschoss, Attikageschoss, Kleinbaute, Anbaute.

SUCHE (Stelle; NICHT gemeint). Masse stehen oft in der Zonentabelle (Zeile = Zone); Fussnoten gehören zum Wert.
- grenzAbstand: Zonenartikel «Grundabstand»/«Grenzabstand», gross = Hauptwohnseite, klein = übrige Seiten; schweigt die BZO, § 270 PBG. NICHT: Kleinbauten, Anbauten, Gebäudeabstand, Strassen-, Wald-, Gewässerabstand.
- gesamtHoehe: Zonenartikel «Gesamthöhe». NICHT: Fassadenhöhe, Attikazuschlag, der «zugleich als Gesamthöhe» gilt, «Gebäudehöhe»/«Firsthöhe» (anderer Begriff).
- fassadenHoehe: Zonenartikel «Fassadenhöhe», traufseitig. NICHT: Giebelseite (andere Abfrage), Gesamt- oder Gebäudehöhe, Kniestock.
- Ausnuetzungsziffer, baumassenziffer: Zonenartikel mit dem Wort; nur BZO. NICHT: Überbauungs-, Freiflächenziffer.
- gebaeudeLaenge, gebaeudeBreite: Zonenartikel «Gebäudelänge»/«Gebäudebreite»/«Gesamtlänge».
- lichteHoehe: Mindesthöhe der Räume in m (BZO «lichte Höhe»/«Raumhöhe»); sonst keineRegel «nicht geregelt (Art. N BZO)», kein Kantonswert. NICHT: Geschosshöhe (Boden bis Boden), Kniestock-, Fassadenhöhe. Sonderwert nur für Dachgeschosse: art «sonder» (auswahl ivhb:Dachgeschoss).

AUFBAU JEDER REGEL (RASE und OTCVU), ein Objekt je Zeile, ersetze nur die <…>:
{"@id":"regel:R<Nr>","@type":"sh:NodeShape","sh:targetClass":"<O Objekt: ivhb:-Klasse>","sh:property":{"sh:path":"<T Ziel: ivhb:-Eigenschaft>","<C Vergleich: sh:maxInclusive oder sh:minInclusive>":<V Wert als Zahl>},"regel:einheit":"<U: m, m², m³/m² oder Zahl>","regel:art":"<grund oder sonder>","regel:ebene":"<Gemeinde, Kanton oder Bund>","regel:fundstelle":"<Fundstelle: «Art. N Abs. M BZO» (ohne Absatz «Art. N BZO»), kantonal «§ N Abs. M PBG» bzw. «§ N Abs. M ABV»; mehrere mit « ; » getrennt, aufsteigend; kein «gem.», keine Umstellung>","regel:wortlaut":"<höchstens 20 Wörter, wörtlich>","regel:anwendbarkeit":[<A: Einträge>],"regel:auswahl":[<S: Einträge>],"regel:ausnahme":[<E: Einträge>],"regel:ausserhalbVokabular":["<Begriff: ein Satz Beschreibung>"]},
Die Zone (Kopf) gilt für jede Regel; wiederhole sie NICHT. anwendbarkeit und auswahl: immer []; ausnahme: [] oder genau ein Eintrag für den weiteren Wert desselben Zonenartikels. Eintrag in anwendbarkeit, auswahl und ausnahme: {"regel:text":"<Bedingung kurz nach der BZO>","regel:begriff":"<ivhb:-Name oder ausserhalb>"}; bei eigenem Wert zusätzlich "regel:siehe":"regel:R<Nr>". Keine: []. Begriff nicht im Vokabular: "regel:begriff":"ausserhalb" und Beschreibung in ausserhalbVokabular (sonst []). Erfinde NIE einen ivhb:-Namen; Grösse nicht im Vokabular: keineRegel (anderer Begriff).
Als LETZTES Objekt der Kopf (keine Shape):
{"@id":"regel:Kopf","@type":"ivhb:Eingabedaten","regel:abruf":"<ok oder fehler: Grund in einem Satz>","ivhb:adresse":"<oben genannte Adresse>","ivhb:zone":"<gewählte Zone der BZO, danach die übrigen mit Anteil in %>","ivhb:untergeschossAngerechnet":<true, wenn die BZO Untergeschosse ausdrücklich zu den Vollgeschossen zählt, sonst false>,"ivhb:grundstuecksflaeche":<Zahl in m² der Parzelle>,"regel:keineRegel":["<ivhb:-Eigenschaft (Bezeichnung): Grund>"],"regel:textregeln":["<Thema: Zahl und Bedingung (Ebene, Artikel)>"]}
grundstuecksflaeche: Fläche DIESER Parzelle in m² gemäss amtlicher Vermessung, Dezimalpunkt; nie ableiten oder schätzen, nie 0; nicht gefunden: null.
keineRegel: für JEDE der 9 Grössen ohne Regel art «grund» ein Eintrag «ivhb:<Eigenschaft> (<Bezeichnung der Tabelle>): Grund», beim Grenzabstand je Klasse einer. Grund GENAU in einer dieser Formen: «nicht geregelt (Art. N BZO)» (N = Zonenartikel mit den Grundmassen, ohne Absatz; auch wenn der Artikel nur ein Mass einer anderen Grösse nennt, z. B. Überbauungs- statt Ausnützungsziffer) oder «anderer Begriff: <BZO-Begriff> <Wert> (Art. N BZO)» NUR, wenn die BZO dieselbe Grösse anders benennt (z. B. Gebäudehöhe für Fassadenhöhe); Grund-, Grenz- oder Kleinbautenabstand ist nie der Gebäudeabstand. «nicht gefunden» nie, ausser bei abruf «fehler». Sind ALLE Grössen «nicht geregelt», hast du die Zonenartikel nicht gelesen: lies sie (auch Tabellen, Fussnoten) oder abruf «fehler: Zonenvorschriften nicht gefunden».
textregeln: nur Zuschläge, Boni und Relativangaben zu diesen 9 Grössen (Attika-, Mehrlängenzuschlag, Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften, Hanglage), höchstens 6 Einträge, geordnet nach Artikelnummer, je Eintrag höchstens 25 Wörter mit Ebene und Fundstelle; keine zu Giebelseite, Kleinbauten, Geschossen, Ziffern der anderen Abfrage.

REGELN
- WERT NUR WÖRTLICH: Eine Shape braucht die Zahl für DIESE Grösse wörtlich in der Vorschrift. Als Eintrag in textregeln, nie als Shape: Zuschläge und Relativangaben («um 1 m höher», «+ 3.3 m», «erhöht sich um 0.2», «ein Zehntel»), berechnete Werte (nie addieren, subtrahieren, runden), Werte anderer Grössen oder Gebäudeseiten. Keine Zahl doppelt.
- Rangfolge je Grösse: 1. BZO. 2. Dann immer das kantonale Recht (PBG, ABV) prüfen, auch wenn die BZO schweigt (regel:ebene «Kanton»); nicht bei Ausnützungs- und Baumassenziffer. 3. Dann Bundesrecht. Jede Zahl braucht GENAU EINE Fundstelle «Art. N Abs. M BZO» bzw. «§ N Abs. M PBG», nie «Geodaten»/«GIS»; sonst keine Regel. KEIN Kantonswert, wenn die BZO die Grösse selbst regelt oder einen anderen Begriff verwendet, und nie für Fassaden- und Gesamthöhe.
- Nichts erfinden: keine 0, keine Richtwerte, nie aus dem Zonenkürzel ableiten, nie berechnen. Ausnützungs- ODER Baumassenziffer, nie beide als Grundmass; die andere steht in keineRegel.
- EINDEUTIG UND GLEICH BEI JEDEM LAUF: je Grösse (beim Grenzabstand je Klasse) EINE Regel art «grund»: der Wert der Regelbauweise im Zonenartikel selbst, ohne Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften und andere Gebäudearten. Nennt ein Wortlaut zwei Werte («2.6/2.8»), ist der Wert ohne Bedingung bzw. der niedrigere die Grundregel, der andere eine Sonderregel mit Bedingung (nie verwerfen). Jeder weitere Wert, den derselbe Zonenartikel nennt, steht NUR als Eintrag in ausnahme der Grundregel (Text mit Zahl und Bedingung); art «sonder» gibt es nicht. Nur Werte je nach Bedingung und kein allgemeiner: keine Grundregel, keineRegel «nicht geregelt (Art. N BZO)».
- Zahlen ohne Einheit und Anführungszeichen, Dezimalpunkt (0.5 für «50 %»).

abruf: «ok», wenn du die Parzelle (EGRID, Nummer, Koordinaten oder Adresse; versuche Schreibvarianten) UND die BZO mit mindestens einem Artikel gefunden hast, der Zonenname oder -kürzel nennt. Sonst «fehler: <Grund>» (z. B. «fehler: Zonenvorschriften nicht gefunden»), KEINE Regel, keineRegel [] und textregeln [], zone «Adresse nicht gefunden» bzw. die gefundene Zone, grundstuecksflaeche null. Ohne BZO keine Kantonswerte.

Kontrolle: (1) jede Regel eine Zeile, Ende «}» (Kopf) und «]}»; (2) Ebene und Fundstelle im Format; (3) je Grösse und Klasse genau eine Zeile (Grundregel mit Id nach Tabellenposition ODER keineRegel), Sonderregeln ab R21; (4) kein Zuschlag, berechneter Wert oder Wert einer anderen Grösse als Shape; (5) abruf «ok» oder «fehler: Grund».

Beginne die Antwort mit {"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","regel":"http://example.org/regel#","xsd":"http://www.w3.org/2001/XMLSchema#","sh:path":{"@type":"@id"},"sh:targetClass":{"@type":"@id"},"regel:siehe":{"@type":"@id"}},"@graph":[ und gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).
