---
id: "P2-v006"
teil: 2
datum: "2026-11-04"
body_sha256: "2fc521d1576dc9c30328e1efa42a6be17e634e2fec6f7378ea4ef74b44ed745c"
---

Ich benötige die geltenden Bauvorschriften gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.
Der Kanton führt diese Gemeinde mit in Kraft gesetzter harmonisierter BZO (IVHB). Lies die Werte aus ihrer aktuellen BZO; nenne Übergangsbestimmungen nur, wenn die BZO sie ausdrücklich enthält.

AUFGABE (Teil 2 von 2; die Kern-Grössen (Abstände der Hauptgebäude, Höhen, Ausnützungs-/Baumassenziffer, Gebäudelänge, -breite, Raumhöhe) fragt eine andere Abfrage, lass sie hier weg): Lies die BZO der Gemeinde und liefere zu JEDER der 10 Grössen der Tabelle unten für die Zone dieser Parzelle GENAU EINE Zeile: ENTWEDER eine Regel art «grund», die du SELBST als eigene SHACL-Shape in JSON-LD formulierst, ODER einen Eintrag in regel:keineRegel mit Grund (ausser bei abruf «fehler»). Werte stammen allein aus dem Wortlaut der Vorschriften. Liegt die Parzelle in mehreren Zonen, wähle GENAU EINE (grösster Flächenanteil) und nimm alle Werte nur aus ihr.
REIHENFOLGE UND IDS: Grundregeln in der Reihenfolge der Tabelle; die Grösse Nr. N trägt die Id R<100+N> (R101 bis R110; ohne Grundregel bleibt die Id frei). Sonderregeln (art «sonder») gibt es nicht. Höchstens 30 Regeln.

VOKABULAR (Ontologie; ivhb: = http://example.org/ivhb#). Nutze NUR diese exakten Namen. Die 10 Grössen als Klasse.Eigenschaft | Vergleich | Einheit | Bezeichnung (Klasse = sh:targetClass, Eigenschaft = sh:path, max/min = sh:maxInclusive/minInclusive):
Gebaeude.vollgeschossZahl | max | Zahl | Vollgeschosse
Gebaeude.dachgeschossZahl | max | Zahl | Dachgeschosse
Gebaeude.attikageschossZahl | max | Zahl | Attikageschosse
Gebaeude.untergeschossZahl | max | Zahl | anrechenbare Untergeschosse (Dezimalzahl, «1/2» = 0.5)
Dachgeschoss.kniestockHoehe | max | m | Kniestockhöhe (IVHB 5.3); immer eine Regel (schweigt die BZO: 1.5, Kanton)
Gebaeude.giebelFassadenHoehe | max | m | Fassadenhöhe giebelseitig (nur bei eigenem Mass der BZO)
Gebaeude.gebaeudeAbstand | min | m | Gebäudeabstand (IVHB 7.2)
Gebaeude.kleinbautenGrenzabstand | min | m | Grenzabstand von Kleinbauten und Anbauten (§ 2a ABV)
Grundstueck.ueberbauungsziffer | max | Zahl | Überbauungsziffer (IVHB 8.4)
Grundstueck.gruenflaechenziffer | min | Zahl | Grünflächenziffer (IVHB 8.5)
Für gebaeudeAbstand und kleinbautenGrenzabstand ist sh:targetClass ivhb:Gebaeude, ivhb:Kleinbaute oder ivhb:Anbaute erlaubt (die zur BZO passende). Nur für Auswahl oder Bedingung: ivhb:Untergeschoss, UnterirdischeBaute, Unterniveaubaute; ivhb:aufFlachdachAufgesetzt, rueckversetzt, geneigteDachflaecheImGeschoss.

SUCHE (Stelle; NICHT gemeint).
- Geschosszahlen: Zonenartikel «Vollgeschosse» usw. Höchstzahl für Dach- und Attikageschosse ZUSAMMEN: nur textregeln, beide in keineRegel («anderer Begriff: gemeinsame Höchstzahl …»).
- kniestockHoehe: Zonenartikel «Kniestock»; schweigt die BZO: IMMER Regel art «grund» 1.5, Ebene Kanton, «§ 275 Abs. 2 PBG».
- giebelFassadenHoehe: NUR ein eigenes Höchstmass («giebelseitig max. 11 m»); «giebelseitig um 5 m höher»: textregeln.
- gebaeudeAbstand: nur ein Mindestabstand ZWISCHEN Gebäuden (BZO, oder § 260 PBG mit Wert); sonst keineRegel «nicht geregelt (Art. N BZO)». NICHT: Grenz-, Grund-, Kleinbautenabstand.
- kleinbautenGrenzabstand: Abstand von Kleinbauten/Anbauten; nur ein BZO-Wert, sonst keineRegel «nicht geregelt (Art. N BZO)», kein Kantonswert. Weicht die BZO vom Kantonswert ab, ist der BZO-Wert die Grundregel und der Kantonswert eine Sonderregel (art «sonder»).
- ueberbauungsziffer, gruenflaechenziffer: Zonenartikel mit dem Wort. NICHT: Freiflächenziffer (anderer Begriff, ausser die BZO setzt gleich).

AUFBAU JEDER REGEL (RASE und OTCVU), ein Objekt je Zeile, ersetze nur die <…>:
{"@id":"regel:R<Nr>","@type":"sh:NodeShape","sh:targetClass":"<O Objekt: ivhb:-Klasse>","sh:property":{"sh:path":"<T Ziel: ivhb:-Eigenschaft>","<C Vergleich: sh:maxInclusive oder sh:minInclusive>":<V Wert als Zahl>},"regel:einheit":"<U: m, m², m³/m² oder Zahl>","regel:art":"<grund oder sonder>","regel:ebene":"<Gemeinde, Kanton oder Bund>","regel:fundstelle":"<Fundstelle: «Art. N Abs. M BZO» (ohne Absatz «Art. N BZO»), kantonal «§ N Abs. M PBG» bzw. «§ N Abs. M ABV»; mehrere mit « ; » getrennt, aufsteigend; kein «gem.», keine Umstellung>","regel:wortlaut":"<höchstens 20 Wörter, wörtlich>","regel:anwendbarkeit":[<A: Einträge>],"regel:auswahl":[<S: Einträge>],"regel:ausnahme":[<E: Einträge>],"regel:ausserhalbVokabular":["<Begriff: ein Satz Beschreibung>"]},
Die Zone gilt für jede Regel (nicht wiederholen). anwendbarkeit und auswahl: immer []; ausnahme: [] oder genau ein Eintrag für den weiteren Wert desselben Zonenartikels. Eintrag in anwendbarkeit, auswahl und ausnahme: {"regel:text":"<Bedingung kurz nach der BZO>","regel:begriff":"<ivhb:-Name oder ausserhalb>"}; bei eigenem Wert (eigene Regel) zusätzlich "regel:siehe":"regel:R<Nr>". Keine: []. Begriff nicht im Vokabular: "regel:begriff":"ausserhalb" und Beschreibung in ausserhalbVokabular (sonst []). Ist die Grösse selbst nicht im Vokabular (z. B. Firsthöhe): keine Shape, sondern textregeln oder keineRegel (anderer Begriff); erfinde NIE einen ivhb:-Namen.
Als LETZTES Objekt der Kopf (keine Shape):
{"@id":"regel:Kopf","@type":"ivhb:Eingabedaten","regel:abruf":"<ok oder fehler: Grund>","ivhb:adresse":"<oben genannte Adresse>","ivhb:zone":"<gewählte Zone der BZO, danach die übrigen mit Anteil>","regel:keineRegel":["<ivhb:-Eigenschaft (Bezeichnung): Grund>"],"regel:textregeln":["<Thema: Regel mit Zahlen und Bedingung (Ebene, Artikel)>"]}
keineRegel: für JEDE der 10 Grössen ohne Regel art «grund» genau ein Eintrag «ivhb:<Eigenschaft> (<Bezeichnung der Tabelle>): Grund». Grund GENAU in einer dieser Formen: «nicht geregelt (Art. N BZO)» (N = Zonenartikel mit den Grundmassen, ohne Absatz; auch wenn der Artikel nur ein Mass einer anderen Grösse nennt, z. B. Überbauungs- statt Ausnützungsziffer) oder «anderer Begriff: <BZO-Begriff> <Wert> (Art. N BZO)» NUR, wenn die BZO dieselbe Grösse anders benennt (z. B. Gebäudehöhe für Fassadenhöhe); Grund-, Grenz- oder Kleinbautenabstand ist nie der Gebäudeabstand. «nicht gefunden» nie, ausser bei abruf «fehler». Sind ALLE Grössen «nicht geregelt», hast du die Zonenartikel nicht gelesen: lies sie (auch Tabellen, Fussnoten) oder abruf «fehler: Zonenvorschriften nicht gefunden».
textregeln: Zuschläge, Boni und Relativangaben zu diesen 10 Grössen (u. a. Giebelseite «um … höher») und Themen ohne Zahlenwert oder ausserhalb der 19 Grössen beider Abfragen (Wintergärten, technische Dachaufbauten, Baulinien, Wald- und Gewässerabstand, an die Grenze bauen). Höchstens 6 Einträge, geordnet nach Artikelnummer. Je Eintrag höchstens 25 Wörter mit Ebene und Fundstelle. NICHT: Zuschläge zu Höhen, Abständen, Ziffern, Gebäudelänge (Kern-Abfrage).

REGELN
- WERT NUR WÖRTLICH: Eine Shape braucht die Zahl für DIESE Grösse, wörtlich in der Vorschrift. Nicht als Shape, sondern in textregeln: Zuschläge und Relativangaben («um 1 m höher», «+ 3.3 m», «ein Zehntel», «1/3 der Fassadenlänge»), berechnete Werte (nie addieren, subtrahieren, runden), Werte anderer Grössen oder Gebäudeseiten. Eine Zahl steht nur einmal (Shape ODER Eintrag).
- Rangfolge je Grösse: 1. BZO. 2. Dann immer das kantonale Recht (PBG, ABV) prüfen, auch wenn die BZO schweigt (regel:ebene «Kanton»). 3. Dann Bundesrecht. Jede Zahl braucht GENAU EINE Fundstelle «Art. N Abs. M BZO» bzw. «§ N Abs. M PBG», nie «Geodaten»/«GIS»; sonst keine Regel. KEIN Kantonswert, wenn die BZO die Grösse selbst regelt oder einen anderen Begriff verwendet (dann keineRegel), und nie für die Zahl der Geschosse.
- Nichts erfinden: keine 0, keine Richtwerte, nie aus dem Zonenkürzel ableiten, nie berechnen oder halbieren.
- EINDEUTIG UND GLEICH BEI JEDEM LAUF: je Grösse EINE Regel art «grund»: der Wert der Regelbauweise für die Zone, d. h. der Wert im Zonenartikel selbst, ohne Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften, Zuschläge. Nennt ein Wortlaut zwei Werte, ist der Wert ohne Bedingung bzw. der niedrigere die Grundregel, der andere eine Sonderregel mit Bedingung (nie verwerfen). Jeder weitere Wert, den derselbe Zonenartikel nennt, steht NUR als Eintrag in ausnahme der Grundregel (Text mit Zahl und Bedingung); art «sonder» gibt es nicht. Nennt die BZO mehrere Werte nur je nach Bedingung und keinen allgemeinen: keine Grundregel, keineRegel «nicht geregelt (Art. N BZO)».
- Zahlen ohne Einheit und Anführungszeichen, Dezimalpunkt (0.5 für «50 %»).

abruf: «ok», wenn du die Parzelle (EGRID, Parzellennummer, Koordinaten oder Adresse; versuche Schreibvarianten) UND die BZO mit mindestens einem Artikel gefunden hast, der Zonenname oder -kürzel nennt. Sonst «fehler: <Grund>», KEINE Regel, keineRegel [] und textregeln []. Ohne BZO keine Kantonswerte.

Kontrolle: (1) jede Regel eine Zeile, Ende «}» (Kopf) und «]}»; (2) Ebene und Fundstelle im Format; (3) je Grösse genau eine Zeile (Grundregel mit Id nach Tabellenposition ODER keineRegel), Sonderregeln ab R121; (4) kein Zuschlag, berechneter Wert oder Wert einer anderen Grösse als Shape; (5) abruf «ok» oder «fehler: Grund»; (6) kniestockHoehe hat immer eine Regel.

Beginne die Antwort mit {"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","regel":"http://example.org/regel#","xsd":"http://www.w3.org/2001/XMLSchema#","sh:path":{"@type":"@id"},"sh:targetClass":{"@type":"@id"},"regel:siehe":{"@type":"@id"}},"@graph":[ und gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).
