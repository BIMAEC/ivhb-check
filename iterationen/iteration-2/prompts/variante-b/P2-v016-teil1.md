---
id: "P2-v016"
teil: 1
datum: "2026-11-14"
body_sha256: "770bb85804ada2912dc79f1b13907c8a04a115909840c9e97760d9a0c6a7bb29"
---

Ich benötige die geltenden Bauvorschriften gemäss der Bau- und Zonenordnung (BZO) für folgende Adresse:

Im Boden 3, 8353 Elgg

Amtliche Vermessung: Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2700000.1 / N 1260000.2. Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.
Zone laut kantonaler Nutzungsplanung (GIS-ZH): Wohnzone 2 (W2) 100 %. Verwende die Werte dieser Zone aus der BZO.

AUFGABE (Teil 1 von 2; eine zweite Abfrage fragt die übrigen Grössen, lass sie hier weg): Lies die BZO der Gemeinde und liefere zu JEDER der 7 Grössen der Tabelle unten für die Zone dieser Parzelle ENTWEDER eine Regel, die du SELBST als eigene SHACL-Shape in JSON-LD formulierst, ODER einen Eintrag in regel:keineRegel mit Grund. Keine dieser Grössen bleibt ohne eines von beiden. Werte, Bedingungen und Ausnahmen stammen allein aus dem Text der Vorschriften (keine Vorlage mit Zahlen). Liegt die Parzelle in mehreren Zonen, wähle GENAU EINE (grösster Flächenanteil) und nimm alle Werte nur aus ihr. Lass keine Regel zu diesen 7 Grössen weg, auch keine Sonderregel (Zuschlag, Ausnahme). Zuerst das Grundmass der Zone, dann Sonderregeln; höchstens 25 Regeln. Gib keine Regel und keinen Eintrag zu anderen Grössen oder Themen aus.

VOKABULAR (Ontologie; ivhb: = http://example.org/ivhb#). Nutze NUR diese exakten Namen. Die 7 Grössen als Klasse.Eigenschaft | Vergleich | Einheit | Bezeichnung (Klasse = sh:targetClass, Eigenschaft = sh:path, max/min = sh:maxInclusive/minInclusive):
Gebaeude.vollgeschossZahl | max | Zahl | Vollgeschosse
Gebaeude.gesamtHoehe | max | m | Gesamthöhe: höchster Punkt der Dachkonstruktion, «bis First» (IVHB 5.1)
Gebaeude.fassadenHoehe | max | m | Fassadenhöhe traufseitig bzw. Flachdach (IVHB 5.2)
Grundstueck.Ausnuetzungsziffer | max | Zahl | Ausnützungsziffer
Grundstueck.baumassenziffer | max | m³/m² | Baumassenziffer
Hauptwohnseite.grenzAbstand | min | m | grosser Grenzabstand
AndereGebaeudeseite.grenzAbstand | min | m | kleiner Grenzabstand
Nur zur Auswahl oder Bedingung: Klassen ivhb:Vollgeschoss, Untergeschoss, Dachgeschoss, Attikageschoss, Kleinbaute, Anbaute, UnterirdischeBaute, Unterniveaubaute; Eigenschaften ivhb:aufFlachdachAufgesetzt, rueckversetzt, geneigteDachflaecheImGeschoss.
Gilt: Ausnützungs- ODER Baumassenziffer, nie beide als Grundmass; die nicht geltende steht in keineRegel. NICHT gleichsetzen: «Gebäudehöhe» (älterer BZO-Begriff) mit Gesamt- oder Fassadenhöhe, ausser die BZO setzt sie ausdrücklich gleich.

AUFBAU JEDER REGEL (RASE und OTCVU), ein Objekt je Zeile, ersetze nur die <…>:
{"@id":"regel:R<Nr>","@type":"sh:NodeShape","sh:targetClass":"<O Objekt: ivhb:-Klasse>","sh:property":{"sh:path":"<T Ziel: ivhb:-Eigenschaft>","<C Vergleich: sh:maxInclusive oder sh:minInclusive>":<V Wert als Zahl>},"regel:einheit":"<U: m, m², m³/m² oder Zahl>","regel:art":"<grund oder sonder>","regel:ebene":"<Gemeinde, Kanton oder Bund>","regel:fundstelle":"<Art. … BZO bzw. § … PBG>","ivhb:messwahl":"<M: nur bei Grenzabstands-Regeln und nur wenn die BZO die Messweise beschreibt, eine ID der Liste unten; sonst das Feld weglassen>","regel:wortlaut":"<höchstens 20 Wörter, wörtlich>","regel:anwendbarkeit":[<A: Einträge>],"regel:auswahl":[<S: Einträge>],"regel:ausnahme":[<E: Einträge>],"regel:ausserhalbVokabular":["<Begriff: ein Satz Beschreibung>"]},
Die Zone der Parzelle steht im Kopf (ivhb:zone) und gilt für jede Regel; wiederhole sie NICHT. anwendbarkeit nennt nur Bedingungen, die die BZO über die Zone hinaus stellt (Teilgebiet, Lage, Verfahren); nennt die BZO keine, schreibe []. Erfinde keine Bedingung. Eintrag in anwendbarkeit, auswahl (welche Objekte: Gebäudeart, Dachform, Geschossart) und ausnahme (wann die Regel nicht oder anders gilt): {"regel:text":"<Bedingung kurz nach der BZO>","regel:begriff":"<ivhb:-Name oder ausserhalb>"}; bei Einträgen mit eigenem Wert (eigene Regel) zusätzlich "regel:siehe":"regel:R<Nr>". Gibt es keine, schreibe []. Steht ein Begriff der BZO nicht im Vokabular, setze "regel:begriff":"ausserhalb" und beschreibe ihn in ausserhalbVokabular (sonst []).
Ist die Grösse selbst nicht im Vokabular (z. B. «Gebäudehöhe» als älterer Begriff, Firsthöhe): keine Shape, sondern keineRegel (anderer Begriff). Erfinde NIE einen ivhb:-Namen. «ausserhalb» gilt nur für Begriffe von Bedingungen, Auswahl und Ausnahme.
Als LETZTES Objekt der Kopf (keine Shape):
{"@id":"regel:Kopf","@type":"ivhb:Eingabedaten","ivhb:adresse":"<oben genannte Adresse>","ivhb:zone":"<gewählte Zone der BZO, danach die übrigen mit Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»>","ivhb:untergeschossAngerechnet":<true nur wenn die BZO Untergeschosse ausdrücklich zu den Vollgeschossen zählt, sonst false>,"ivhb:grundstuecksflaeche":<Zahl in m² der Parzelle>,"regel:keineRegel":["<ivhb:-Eigenschaft (Bezeichnung): Grund>"]}
grundstuecksflaeche: die Fläche DIESER Parzelle in m² gemäss amtlicher Vermessung bzw. Auszug (Kataster), Dezimalpunkt, ohne Einheit. Nie aus Zone, Nachbarparzellen oder Kennzahlen ableiten, nicht schätzen, nie 0; findest du sie nicht, schreibe null.
keineRegel: für JEDE der 7 Grössen ohne Regel art «grund» genau ein Eintrag «ivhb:<Eigenschaft> (<Bezeichnung der Tabelle>): Grund», beim Grenzabstand je Klasse einer. Grund: «nicht geregelt (Art. …)» wenn der einschlägige Artikel die Grösse nicht begrenzt (Artikel auch dann nennen); «anderer Begriff: <BZO-Begriff> <Wert> (Art. …)» wenn die BZO ein anderes Mass nennt, das du nicht sicher gleichsetzt; «nicht gefunden» NUR ohne einschlägigen Artikel in BZO, PBG und ABV.

REGELN
- Rangfolge je Grösse einzeln: 1. BZO der Gemeinde. 2. Dann immer das kantonale Recht (PBG, ABV) ausdrücklich prüfen, auch wenn die BZO schweigt (regel:ebene «Kanton», Fundstelle mit §); nicht bei Ausnützungs- und Baumassenziffer (nur BZO). 3. Dann das Bundesrecht. Jede Zahl braucht eine genannte Fundstelle (Artikel oder Paragraph, nie «Geodaten», «GIS», «Zonenparameter»), sonst keine Regel. KEIN Kantonswert, wenn die BZO die Grösse selbst regelt oder einen anderen Begriff verwendet (dann keineRegel), und nie für Fassaden- und Gesamthöhe (eine Obergrenze vor den Hochhausregeln ist kein Mass der Zone) und Zuschläge; keine Werte einer anderen Grösse oder Fachabstände (Brandschutz) übertragen. Altes Recht (Übergang bis 29.2.2028): die für die Gemeinde geltende Fassung mit Ebene und §.
- Nichts erfinden: keine 0, keine Richtwerte, nie aus dem Zonenkürzel ableiten (W2 heisst nicht 2 Vollgeschosse), nie aus anderen Grössen berechnen oder halbieren.
- EINDEUTIG: je Grösse (beim Grenzabstand je Klasse) höchstens EINE Regel art «grund»: der Wert der Regelbauweise der gewählten Zone ohne Zuschläge, Boni und Ausnahmen. Jeder weitere Wert derselben Grösse (Zonenteil, Ortsteil, Gebiet, Dachform, Gebäudeart, Zuschlag, Arealüberbauung, Gestaltungsplan, Sonderbauvorschriften, Hanglage) ist eine eigene Regel art «sonder» mit Bedingung in anwendbarkeit oder auswahl; die Grundregel nennt sie unter ausnahme. Nennt die BZO für die Zone mehrere Werte nur je nach Bedingung und keinen allgemeinen, gibt es keine Grundregel: keineRegel, alle Werte art «sonder».
- ivhb:messwahl (nur bei Regeln zum Grenzabstand): die Messweise, die die BZO für den Abstand beschreibt. Erlaubt ist NUR eine ID aus: ivhb:Grenzabstand_Pufferband_Messwahl. Beschreibt die BZO keine solche Messweise, lass das Feld weg; nie eine andere ID erfinden.
- Zahlen ohne Einheit und Anführungszeichen, Dezimalpunkt (0.5 für «50 %»).

Findest du die Adresse nicht, versuche Schreibvarianten. Nur wenn die Parzelle wirklich nicht auffindbar ist: alle Regeln weg, im Kopf zone «Adresse nicht gefunden» und grundstuecksflaeche null.

Kontrolle vor der Ausgabe: (1) jede Regel genau eine Zeile, jede Klammer einmal geschlossen, die Antwort endet mit «}» für den Kopf und dann «]}»; (2) jeder ivhb:-Name steht oben; (3) jede Regel hat Ebene und Fundstelle, keine den Wert 0 oder null; (4) höchstens eine der Ziffern Ausnützung/Baumasse als Grundmass; (5) je Grösse und Klasse höchstens eine Regel art «grund»; (6) jede der 7 Grössen hat eine Regel art «grund» oder einen Eintrag in keineRegel; (7) grundstuecksflaeche ist eine Zahl aus der Vermessung oder null.

Beginne die Antwort mit {"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","regel":"http://example.org/regel#","xsd":"http://www.w3.org/2001/XMLSchema#","sh:path":{"@type":"@id"},"sh:targetClass":{"@type":"@id"},"regel:siehe":{"@type":"@id"}},"@graph":[ und gib ausser dem JSON-LD keinen weiteren Text aus (keine Erklärung, kein Kommentar).
