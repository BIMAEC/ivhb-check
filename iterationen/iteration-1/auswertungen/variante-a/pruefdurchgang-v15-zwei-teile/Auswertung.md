# Prüfdurchgang v15: Abfrage in zwei Teilen über die Atlas-API, vorher und nachher

Stand 29.10.2026. Die App schickt die Abfrage jetzt als zwei Prompts (Teil 1: Kernlimiten, Teil 2: weitere Limiten samt Gebäudeabstand, Grünflächenziffer, Grenzabstand Kleinbauten) gleichzeitig an die Atlas-**API** (nicht an den Chat wie v8–v14) und verbindet die Antworten. Gemessen wird mit den **12 Adressen aus v14** (`../pruefdurchgang-v14-nur-bzo/referenz-plan.json`), je **3 Läufe × 2 Teile = 72 Anfragen** je Stand. Die Prompts stammen aus dem App-Code (`buildTriplesPrompt(…, teil)`), die Parzellenangaben (EGRID, Koordinaten, Gemeinde, Zone laut Plan) wie die App sie erzeugt.

**Referenz:** die strukturierten Zonendaten des Kantons (GIS-ZH WFS), wie in v14. Der Plan ist selbst keine Wahrheit; «abweichend» hiesse «prüfen», nicht «Atlas falsch». Neu dazu: Grünflächenziffer (3 Zonen) und Gesamthöhe (1 Zone).

**Stände:**
- *vor der Änderung:* die zwei Prompts, wie sie am 28.10. committet wurden (`iteration-4-2026-10-28`).
- *nach der Änderung:* in jedem Teil nennt der Prompt genau die Grössen, die er fragt, und verbietet Gründe zu anderen Grössen; zusätzlich repariert die App eine Klammer zu viel oder zu wenig am Ende einer Antwort.

## Ergebnis

| Kennzahl | vor der Änderung | nach der Änderung |
|---|---|---|
| Anfragen / HTTP-Fehler | 72 / 0 | 72 / 0 |
| **Korrektheit Kern** (VG, AZ, BMZ, FH, DG, UG, AG gegen den Plan, Mehrheit der 3 Läufe) | **34 von 34 = 100 %** | **34 von 34 = 100 %** |
| Korrektheit Grünflächenziffer (neu, gegen den Plan) | 3 von 3 | 3 von 3 |
| alle Vergleichswerte inkl. Gesamthöhe und Grünfläche | 37 von 38 = 97.4 % | 37 von 38 = 97.4 % |
| «Wert oder Begründung» je gefragter Grösse (15 Grössen × 36 Läufe) | 99.1 % (5 Widersprüche) | 99.3 % (4 Widersprüche) |
| Fremde Einträge in `ohneGrenzwert` (Gründe zu Grössen des anderen Teils) | 11 von 360 = 3.1 % | 4 von 343 = 1.2 % |
| JSON von Teil 2 gültig, so wie der Bot es schrieb | 35 von 36 | 34 von 36 |
| JSON gültig nach der Reparatur der App (beide Teile) | 36 von 36 | 36 von 36 |
| Werte, die zwischen den 3 Läufen wackeln | 5 von 204 | 4 von 204 |

Die einzige Abweichung vom Plan ist kein Fehler des Bots: Für Aeugst am Albis (K2B) steht im Plan eine «Gebäudehöhe» von 7.5 m, der Bot nennt keine **Gesamthöhe**. Das ist die Begriffsregel aus v12: «Gebäudehöhe» im alten Sinn ist nicht die Gesamthöhe der IVHB.

## Was die Änderungen bewirkt haben

1. **Reparatur der Klammern (App):** Je Stand hatten einzelne Läufe in Teil 2 ein ungültiges JSON (1 bzw. 2 von 36). Im geprüften Fall war es eine Klammer zu viel (`…"}}]}`). Ohne Reparatur geht der ganze Teil 2 verloren (dort: Länge, Dach- und Untergeschosse von Aeugst). Mit der Reparatur sind alle 72 Antworten verwertbar. Am Prompt hat sich das **nicht** verbessert (roh 35 → 34 von 36); die Reparatur ist die Lösung.
2. **Eingegrenzte Gründe (Prompt):** Fremde Einträge gingen von 3.1 % auf 1.2 % zurück, Widersprüche («Wert und Begründung zugleich») bei den Vollgeschossen von 2 auf 0. Die Verbesserung ist klein: 11 → 4 Einträge und 5 → 4 Widersprüche liegen nahe an der Streuung zwischen Läufen. Die Richtung ist plausibel, bewiesen ist sie damit nicht.
3. **Korrektheit gegen den Plan:** unverändert 100 %. Mehr lässt sich mit diesen Adressen nicht zeigen; v14 lag mit dem Chat ebenfalls bei 100 %.

## Was nicht stabil ist

- **Grenzabstand Kleinbauten und Anbauten:** Bei 4 (vorher) bzw. 3 (nachher) der 12 Adressen nennt der Bot den Wert (3.5 bzw. 2.5 m) nur in einzelnen der drei Läufe. Ein Referenzwert fehlt, deshalb ist offen, welcher Lauf recht hat. Im Ausgangsstand nannten 17 von 36 Läufen einen Wert, nach der Änderung 10 von 36. Ob die Änderung das beeinflusst oder die Streuung, ist nicht entscheidbar.
- **Grünflächenziffer Bassersdorf (WG2 1.9):** im Ausgangsstand 0.3 / 0.3 / 0.1 (der dritte Lauf las einen anderen BZO-Artikel), nach der Änderung stabil 0.3. Das kann Zufall sein.
- **Kniestockhöhe** (WG2 1.9) wackelte nach der Änderung einmal (1.5 / nicht genannt).

## Beobachtung für die nächste Verbesserung

Mehrere Antworten nennen in Teil 2 eine **giebelseitige Fassadenhöhe** der BZO (z. B. «Fassadenhöhe Giebelseite max. 13.5 m (Ziff. 15 Abs. 1)» in zwei Läufen), obwohl nicht danach gefragt wird. Die App prüft die Giebelseite heute nur mit der Ersatzregel des PBG (§ 280 Abs. 1: Fassadenhöhe + 45°-Zuschlag, höchstens 7 m). Wenn die BZO ein eigenes Mass nennt, sollte dieses gelten. Das wäre eine neue gefragte Grösse in Teil 2.

## Grenzen dieses Durchgangs

- Zwölf Adressen, ein Kanton, eine API-Version (Staging). Die drei Läufe einer Adresse sind nicht unabhängig.
- Der Plan kennt Fassadenhöhe, Gesamthöhe, Grenzabstände, Kniestockhöhe, Gebäudelänge/-breite, Überbauungsziffer, Gebäudeabstand und Kleinbauten nicht als Referenz: dort misst dieser Durchgang nur Beständigkeit und Form, keine Richtigkeit.
- Die API begrenzt die Anfragen (HTTP 429 nach rund 16–18 Anfragen in kurzer Zeit). Das Skript wartet dann und fragt erneut; die App tut das nicht.

## Dateien

| Datei | Inhalt |
|---|---|
| `auswertung-vor-aenderung.md`, `auswertung-nach-aenderung.md` | die vollständigen Auswertungen je Stand |
| `basis-antworten-vor-aenderung/antworten/`, `neu-antworten-nach-aenderung/antworten/` | Eingabe-Länge und Antwort jedes Laufs (`a<Adresse>r<Lauf>t<Teil>.json`) |
| `skripte/lauf.mts`, `skripte/auswerten.mts` | Durchführung (über den lokalen Relay, der Schlüssel liegt serverseitig) und Auswertung |
