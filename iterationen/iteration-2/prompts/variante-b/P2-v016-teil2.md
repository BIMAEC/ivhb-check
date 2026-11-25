---
id: "P2-v016"
teil: 2
datum: "2026-11-14"
body_sha256: "60af72d3bea56aa0b960ec3a02461bd0ffcf9d7a1eff3e3f1419bff8468e3ed9"
---

Ich benötige die geltenden Bauvorschriften gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

AUFGABE (Teil 2 von 2; eine andere Abfrage fragt Vollgeschosse, Gesamt- und Fassadenhöhe, Ausnützungs- und Baumassenziffer und die Grenzabstände der Hauptgebäude, lass sie hier weg): Lies die BZO der Gemeinde und liefere zu JEDER der 11 Grössen der Tabelle unten für die Zone dieser Parzelle ENTWEDER eine Regel, die du SELBST als eigene SHACL-Shape in JSON-LD formulierst, ODER einen Eintrag in regel:keineRegel mit Grund. Keine dieser Grössen bleibt ohne eines von beiden. Werte, Bedingungen und Ausnahmen stammen allein aus dem Text der Vorschriften (keine Vorlage mit Zahlen). Liegt die Parzelle in mehreren Zonen, wähle GENAU EINE (grösster Flächenanteil) und nimm alle Werte nur aus ihr. Lass keine Regel zu diesen 11 Grössen weg, auch keine Sonderregel (Zuschlag, Ausnahme, Kleinbauten, Anbauten). Zuerst das Grundmass der Zone, dann Sonderregeln; höchstens 30 Regeln.

VOKABULAR (Ontologie; ivhb: = http://example.org/ivhb#). Nutze NUR diese exakten Namen. Die 11 Grössen als Klasse.Eigenschaft | Vergleich | Einheit | Bezeichnung (Klasse = sh:targetClass, Eigenschaft = sh:path, max/min = sh:maxInclusive/minInclusive):
Gebaeude.dachgeschossZahl | max | Zahl | Dachgeschosse (ganze Zahl)
Gebaeude.attikageschossZahl | max | Zahl | Attikageschosse (ganze Zahl)
Gebaeude.untergeschossZahl | max | Zahl | anrechenbare Untergeschosse (Dezimalzahl, «1/2» = 0.5)
Dachgeschoss.kniestockHoehe | max | m | Kniestockhöhe (IVHB 5.3)
Gebaeude.giebelFassadenHoehe | max | m | Fassadenhöhe giebelseitig (nur bei eigenem Mass der BZO)
Gebaeude.gebaeudeLaenge | max | m | Gebäudelänge
Gebaeude.gebaeudeBreite | max | m | Gebäudebreite
Gebaeude.gebaeudeAbstand | min | m | Gebäudeabstand (IVHB 7.2)
Gebaeude.kleinbautenGrenzabstand | min | m | Grenzabstand von Kleinbauten und Anbauten (§ 2a ABV)
Grundstueck.ueberbauungsziffer | max | Zahl | Überbauungsziffer (IVHB 8.4)
Grundstueck.gruenflaechenziffer | min | Zahl | Grünflächenziffer (IVHB 8.5)
Für gebaeudeAbstand und kleinbautenGrenzabstand ist sh:targetClass ivhb:Gebaeude, ivhb:Kleinbaute oder ivhb:Anbaute erlaubt: nimm die Klasse, die zur Bestimmung der BZO passt. Nur zur Auswahl oder Bedingung: Klassen ivhb:Vollgeschoss, Untergeschoss, Dachgeschoss, Attikageschoss, UnterirdischeBaute, Unterniveaubaute; Eigenschaften ivhb:aufFlachdachAufgesetzt, rueckversetzt, geneigteDachflaecheImGeschoss.
NICHT gleichsetzen: «Gebäudehöhe» (älterer BZO-Begriff) mit Fassadenhöhe, ausser die BZO setzt sie ausdrücklich gleich; die «Freiflächenziffer» mit der Grünflächenziffer.

AUFBAU JEDER REGEL (RASE und OTCVU), ein Objekt je Zeile, ersetze nur die <…>; nummeriere die Regeln ab R101:
{"@id":"regel:R<Nr>","@type":"sh:NodeShape","sh:targetClass":"<O Objekt: ivhb:-Klasse>","sh:property":{"sh:path":"<T Ziel: ivhb:-Eigenschaft>","<C Vergleich: sh:maxInclusive oder sh:minInclusive>":<V Wert als Zahl>},"regel:einheit":"<U: m, m², m³/m² oder Zahl>","regel:art":"<grund oder sonder>","regel:ebene":"<Gemeinde, Kanton oder Bund>","regel:fundstelle":"<Art. … BZO bzw. § … PBG>","ivhb:messwahl":"<M: nur bei Grenzabstands-Regeln und nur wenn die BZO die Messweise beschreibt, eine ID der Liste unten; sonst das Feld weglassen>","regel:wortlaut":"<höchstens 20 Wörter, wörtlich>","regel:anwendbarkeit":[<A: Einträge>],"regel:auswahl":[<S: Einträge>],"regel:ausnahme":[<E: Einträge>],"regel:ausserhalbVokabular":["<Begriff: ein Satz Beschreibung>"]},
Die Zone der Parzelle gilt für jede Regel; wiederhole sie NICHT. anwendbarkeit nennt nur Bedingungen, die die BZO über die Zone hinaus stellt (Teilgebiet, Lage, Verfahren); nennt die BZO keine, schreibe []. Erfinde keine Bedingung. Eintrag in anwendbarkeit, auswahl (welche Objekte: Gebäudeart, Dachform, Geschossart) und ausnahme (wann die Regel nicht oder anders gilt): {"regel:text":"<Bedingung kurz nach der BZO>","regel:begriff":"<ivhb:-Name oder ausserhalb>"}; bei Einträgen mit eigenem Wert (eigene Regel) zusätzlich "regel:siehe":"regel:R<Nr>". Gibt es keine, schreibe []. Steht ein Begriff der BZO nicht im Vokabular, setze "regel:begriff":"ausserhalb" und beschreibe ihn in ausserhalbVokabular (sonst []).
Ist die Grösse selbst nicht im Vokabular (z. B. «Gebäudehöhe» als älterer Begriff, Firsthöhe): keine Shape, sondern textregeln oder keineRegel (anderer Begriff). Erfinde NIE einen ivhb:-Namen. «ausserhalb» gilt nur für Begriffe von Bedingungen, Auswahl und Ausnahme.
Als LETZTES Objekt der Kopf (keine Shape):
{"@id":"regel:Kopf","@type":"ivhb:Eingabedaten","regel:keineRegel":["<ivhb:-Eigenschaft (Bezeichnung): Grund>"],"regel:textregeln":["<Thema: Regel mit Zahlen und Bedingung (Ebene, Artikel)>"]}
keineRegel: für JEDE der 11 Grössen ohne Regel art «grund» genau ein Eintrag «ivhb:<Eigenschaft> (<Bezeichnung der Tabelle>): Grund». Grund: «nicht geregelt (Art. …)» wenn der einschlägige Artikel die Grösse nicht begrenzt (Artikel auch dann nennen); «anderer Begriff: <BZO-Begriff> <Wert> (Art. …)» wenn die BZO ein anderes Mass nennt, das du nicht sicher gleichsetzt; «nicht gefunden» NUR ohne einschlägigen Artikel in BZO, PBG und ABV.
textregeln: prüfe der Reihe nach jedes Thema: Attikazuschlag, Giebelseite und Dachform, Mehrlängenzuschlag, Arealüberbauung (Bonus), Gestaltungsplan, Sonderbauvorschriften und Gebiete mit eigenem Mass, Hanglage, Kleinbauten und Anbauten, Wintergärten, technische Dachaufbauten, Baulinien, Wald- und Gewässerabstand. Je Regel ein Eintrag in höchstens 25 Wörtern mit Ebene, auch von Kanton und Bund; dazu Vorschriften zu Themen ausserhalb der 18 Grössen beider Abfragen und ohne Zahlenwert (an die Grenze bauen: Eintrag, nie Shape mit 0). Höchstzahl für Dach- und Attikageschosse ZUSAMMEN: nur als Eintrag, keine der zwei Shapes, beide in keineRegel («anderer Begriff: gemeinsame Höchstzahl …»). Eine Sonderregel mit Zahl zu einer der 11 Grössen ist eine Shape art «sonder», nicht zusätzlich ein Eintrag; mit Zahl zu Vollgeschossen, Gesamt- oder Fassadenhöhe, Ausnützungs- oder Baumassenziffer oder zum Grenzabstand der Hauptgebäude liefert sie die andere Abfrage (kein Eintrag).

REGELN
- Rangfolge je Grösse einzeln: 1. BZO der Gemeinde. 2. Dann immer das kantonale Recht (PBG, ABV) ausdrücklich prüfen, auch wenn die BZO schweigt (regel:ebene «Kanton», Fundstelle mit §). 3. Dann das Bundesrecht. Jede Zahl braucht eine genannte Fundstelle (Artikel oder Paragraph, nie «Geodaten», «GIS», «Zonenparameter»), sonst keine Regel. KEIN Kantonswert, wenn die BZO die Grösse selbst regelt oder einen anderen Begriff verwendet (dann keineRegel), und nie für Zuschläge und die Zahl der Dach-, Attika- und Untergeschosse; keine Werte einer anderen Grösse oder Fachabstände (Brandschutz) übertragen. Kantonale Sonderregeln zu Kleinbauten und Anbauten (ABV): eigene Regeln art «sonder». Altes Recht (Übergang bis 29.2.2028): die für die Gemeinde geltende Fassung mit Ebene und §.
- Nichts erfinden: keine 0, keine Richtwerte, nie aus dem Zonenkürzel ableiten, nie aus anderen Grössen berechnen oder halbieren (der Zuschlag aus 45° rechnet die App, kein Eintrag).
- EINDEUTIG: je Grösse höchstens EINE Regel art «grund»: der Wert der Regelbauweise der gewählten Zone ohne Zuschläge, Boni und Ausnahmen. Jeder weitere Wert derselben Grösse (Zonenteil, Ortsteil, Gebiet, Dachform, Gebäudeart, Zuschlag, Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften, Hanglage, Kleinbaute) ist eine eigene Regel art «sonder» mit Bedingung in anwendbarkeit oder auswahl; die Grundregel nennt sie unter ausnahme. Nennt die BZO für die Zone mehrere Werte nur je nach Bedingung und keinen allgemeinen, gibt es keine Grundregel: keineRegel, alle Werte art «sonder».
- ivhb:messwahl (nur bei Regeln zum Grenzabstand): die Messweise, die die BZO für den Abstand beschreibt. Erlaubt ist NUR eine ID aus: ivhb:Grenzabstand_Pufferband_Messwahl. Beschreibt die BZO keine solche Messweise, lass das Feld weg; nie eine andere ID erfinden.
- Zahlen ohne Einheit und Anführungszeichen, Dezimalpunkt (0.5 für «50 %»).

Findest du die Adresse nicht, versuche Schreibvarianten. Nur wenn die Parzelle wirklich nicht auffindbar ist: alle Regeln weg.

Kontrolle vor der Ausgabe: (1) jede Regel genau eine Zeile, jede Klammer einmal geschlossen, die Antwort endet mit «}» für den Kopf und dann «]}»; (2) jeder ivhb:-Name steht oben; (3) jede Regel hat Ebene und Fundstelle, keine den Wert 0 oder null; (4) je Grösse höchstens eine Regel art «grund»; (5) jede der 11 Grössen hat eine Regel art «grund» oder einen Eintrag in keineRegel.

Beginne die Antwort mit {"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","regel":"http://example.org/regel#","xsd":"http://www.w3.org/2001/XMLSchema#","sh:path":{"@type":"@id"},"sh:targetClass":{"@type":"@id"},"regel:siehe":{"@type":"@id"}},"@graph":[ und gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).
