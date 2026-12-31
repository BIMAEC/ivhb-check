# Prüfdurchgang v17: endgültige Fassung auf 12 frischen Parzellen, jede zweimal gefragt

Stand 29.10.2026, über die Atlas-**API**, die Prompts der App wie in `../Prompt-Dokumentation.md` (Teil 1, Teil 2 und die Klartext-Gegenprobe). 72 Anfragen, keine Fehler, kein Rate-Limit.

## Stichprobe

12 Parzellen in **9 Gemeinden**, die in **keinem früheren Lauf** (v8–v16) vorkamen (Seed 20261031, `stichprobe.json`): 5 Wohnen, 3 Wohn-/Gewerbe, 3 Kern, 1 Gewerbe. Weil nach dem Ausschluss aller früheren Gemeinden nur 8 Parzellen blieben, sind **bis zu zwei Parzellen je Gemeinde** zugelassen (andere Zone): Rheinau (W2/35, WG2/35), Embrach (W2A2, WG3), Schlatt (W2, K ll), Grüningen (W1/25, G/5). Zwei Parzellen derselben Gemeinde teilen dieselbe BZO und sind nicht unabhängig.

Jede Parzelle wurde **zweimal** mit denselben Prompts gefragt (Wiederholung 1 und 2). Die Zahlen unten stehen deshalb als «1 / 2».

**Referenz:** die Zonenattribute des Kantons, nur für Vollgeschosse, Ausnützung, Überbauungsziffer, Fassadenhöhe traufseitig, Dach-, Attika- und Untergeschosse und nur, wo der Kanton einen Wert führt (hier 30 Vergleichswerte je Wiederholung). Prompt 3 (Klartext) ist **keine unabhängige Quelle**: derselbe Bot, dieselben Dokumente.

## Ergebnis in Prozent

| Kennzahl | Wiederholung 1 | Wiederholung 2 |
|---|---|---|
| Parzellen mit allen drei Antworten | 12/12 = 100 % | 12/12 = 100 % |
| Klartext-Zeilen lesbar | 240/240 = 100 % | 240/240 = 100 % |
| Graph-Antworten nicht lesbar (nach Reparatur) | 0 | 0 |
| **Graph gegen Klartext, Übereinstimmung** | 202/216 = **93.5 %** | 205/216 = **94.9 %** |
| davon abweichend | 1 = 0.5 % | 1 = 0.5 % |
| Wo beide einen Wert nennen: gleich | 93/94 = 98.9 % | 98/99 = 99.0 % |
| nur im Graph / nur im Klartext genannt | 5 / 8 | 5 / 5 |
| **Graph gegen den Kanton** | 30/30 = **100 %** | 30/30 = **100 %** |
| **Klartext gegen den Kanton** | 30/30 = **100 %** | 30/30 = **100 %** |
| Wert aus **Kanton** im Graph / im Klartext | 7.1 % / 7.8 % | 9.6 % / 10.2 % |
| Wert aus **Bund** | 0 % | 0 % |
| Sondersachen mit Regel (Klartext) | 94/156 = 60.3 % | 101/156 = 64.7 % |
| Sondersachen im Graph, die der Klartext auch findet | 58/71 = **81.7 %** | 65/78 = **83.3 %** |

**Beständigkeit** (dieselbe Parzelle, zwei Läufe, `Beständigkeit.md`):

| Was | gleich in beiden Läufen |
|---|---|
| Werte im Graph (Shapes, die ein Lauf nennt) | 97 von 106 = **91.5 %** |
| Werte im Klartext (Zahlen und Ja/Nein, «kein Wert» gleichgesetzt) | 105 von 128 = **82.0 %** |
| Themen der Sondersachen im Graph | 76 von 116 = **65.5 %** |

Beide Wiederholungen liegen nahe beieinander. Die Übereinstimmung ist etwas höher als auf den früheren Stichproben (90.5 % bis 92.9 %), und es gibt weiterhin **keine falsche Zahl gegen den Kanton**. Bei 12 Parzellen bedeutet ein Wert rund 1 bis 2 Prozentpunkte.

## Prozentangaben je Grösse (Wiederholung 1 / 2)

| Grösse | Graph nennt Wert | Übereinstimmung Graph/Klartext | Kanton getroffen (Graph und Klartext) |
|---|---|---|---|
| Vollgeschosse | 66.7 % | 100 % | 8/8 = 100 % |
| Gesamthöhe | 16.7 % | 100 % | – |
| Fassadenhöhe traufseitig | 100 % | 100 % | 5/5 = 100 % |
| Fassadenhöhe giebelseitig | 25.0 % | 100 % | – |
| Ausnützungsziffer | 41.7 % | 100 % | 4/4 = 100 % |
| Baumassenziffer | 33.3 % | 100 % | – |
| Überbauungsziffer | 0 % | 100 % | – |
| Grünflächenziffer | 33.3 % | 100 % | – |
| Gebäudeabstand | 8.3 % | 83.3 % / 91.7 % | – |
| Grosser Grenzabstand | 100 % | 91.7 % | – |
| Kleiner Grenzabstand | 100 % | 100 % | – |
| Grenzabstand Kleinbauten und Anbauten | 58.3 % | **66.7 % / 75.0 %** | – |
| Gebäudelänge | 91.7 % | 100 % | – |
| Gebäudebreite | 8.3 % | 100 % | – |
| Kniestockhöhe | 33.3 % / 75.0 % | **58.3 % / 66.7 %** | – |
| Dachgeschosse | 66.7 % | 100 % | 8/8 = 100 % |
| Attikageschosse | 16.7 % | 91.7 % | 2/2 = 100 % |
| Anrechenbare Untergeschosse | 25.0 % | 91.7 % | 3/3 = 100 % |

Je Parzelle liegt die Übereinstimmung zwischen 83.3 % (Grüningen W1/25 und Schlatt K ll, jeweils eine Wiederholung) und 100 % (Oberweningen, Rheinau, Herrliberg u. a.); alle Zeilen stehen in den Vergleichsdateien.

## Was auffällt

1. **Die eine abweichende Zahl ist eine Bedingung der BZO.** Grüningen (G/5), grosser Grenzabstand: Graph 10 m, Klartext 5 m, in beiden Wiederholungen. Die BZO (Art. 37 Abs. 1) sagt: «Grundabstände gegenüber Wohnzone min. 10.0 m; innerhalb Zone G min. 5.0 m». Beides stimmt, je nach Nachbarzone. Der Graph nennt den grösseren Wert. Eine Sondersache, die über den Grenzwert entscheidet.
2. **Fallback-Fehlgriffe im engeren Sinn (falsche Grenze): keiner.** Der Zähler markiert 3 und 6 Werte. Alle sind entweder die Kniestockhöhe 1.5 m (die richtige kantonale Norm, im Klartext in der Form «anderer Begriff» geschrieben) oder der Zuschlag von 7 m für die Giebelseite (§ 280 Abs. 1 PBG), den die App selbst rechnet und der nicht in den Graph kommt. Die 25 m aus § 279, Brandschutzabstände und fremde Grössen traten nicht auf.
3. **Die Beständigkeit hängt am Kanton-Fallback.** Von 9 wackelnden Graph-Werten sind 5 die Kniestockhöhe 1.5 m («genannt» oder «weggelassen») und 2 der Kleinbauten-Abstand 3.5 m. Die Nennung der Kniestockhöhe schwankt bei **gleichem Prompt** von 33 % auf 75 % der Parzellen. Der Bot ist unentschieden, ob er die kantonale Norm nennt, wenn die BZO schweigt. Das erklärt auch die tiefe Übereinstimmung bei Kniestock und Kleinbauten-Abstand.
4. **Der Graph deckt die Sondersachen gut ab** (81.7 % / 83.3 % der Themen, die der Klartext findet), deutlich besser als in v16 Lauf 2 (51.5 %). Beständig sind die Themen nicht: nur 65.5 % der Themen stehen in beiden Läufen.

## Empfehlung

Die zwei kantonalen Normen, die in jeder Zone gleich gelten (Kniestockhöhe 1.5 m nach § 275 Abs. 2 PBG, Kleinbauten-Abstand), sollte die App **selbst** anwenden und nicht dem Bot überlassen. Die Kniestockhöhe tut sie schon (Kantonsnorm in der Ontologie). Beim Kleinbauten-Abstand wäre das ein neuer Eintrag, mit der Schwierigkeit, dass die Gemeinden ihn unterschiedlich regeln (0, 1.5, 1.75, 3.5 m). Der Prompt könnte die Frage nach der Kniestockhöhe dann weglassen und Platz gewinnen (Teil 2 hat nur noch rund 240 Zeichen Spielraum).

## Grenzen

- 12 Parzellen in 9 Gemeinden, 2 Wiederholungen: Aussagen sind Tendenzen.
- Referenz nur für 30 Werte je Wiederholung; für Grenzabstände, Gesamthöhe, Länge/Breite, Gebäudeabstand, Grünfläche und Kleinbauten gibt es keine Referenz ausser der Gegenprobe.
- Die Gegenprobe ist derselbe Bot: Übereinstimmung heisst Konsistenz, nicht Richtigkeit.
- Nur Kanton Zürich, nur die API-Version Staging vom 29.10.2026.

## Zum Nachlesen in der BZO

1. **Grüningen, Art. 37 Abs. 1:** Grundabstand Zone G gegenüber Wohnzone 10 m, sonst 5 m: Welcher gilt für die Parzelle, die an der Wohnzone liegt?
2. **Embrach (WG3):** Gesamthöhe 10.5 m und Gebäudeabstand 7 m erscheinen in nur einer der zwei Wiederholungen.
3. **Schlatt (K ll):** Gebäudeabstand 10 m nur in einer Wiederholung.
4. **Rheinau, Embrach, Schlatt:** Kleinbauten-Abstand 3.5 m: BZO oder PBG?

## Dateien

| Datei | Inhalt |
|---|---|
| `Vergleich-Wiederholung-1.md`, `Vergleich-Wiederholung-2.md` | alle Prozentangaben je Grösse, Parzelle und Ebene, Abweichungen, Sondersachen, alle Werte je Parzelle mit Ebene, Fundstelle und BZO-Link |
| `Beständigkeit.md` | Vergleich der zwei Wiederholungen je Parzelle, alle Wackler |
| `stichprobe.json` | die 12 Parzellen mit Referenzwerten des Kantons |
| `antworten/` | Antwort jedes Laufs (`a<Parzelle>r<Wiederholung>t<Prompt>.json`) |
| `skripte/` | `ziehen.mjs` (mit `MAX_PRO_GEMEINDE`), `lauf2.mts`, `vergleich5.mts` (`WDH=1|2`), `stabilitaet.mts` |
