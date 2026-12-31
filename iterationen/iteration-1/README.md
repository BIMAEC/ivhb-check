# Iteration 1: Atlas als Quelle der Grenzwerte

Anhang D.2 der Masterarbeit. [Zur Übersicht](../README.md)

**Frage:** Kann Atlas die Grenzwerte einer Parzelle so liefern, dass daraus ein Soll-Graph entsteht, und wie zuverlässig geschieht das?

| Schritt (Tabelle 19) | Dateien |
|---|---|
| 1 Erster Prototyp | [`prototyp/`](prototyp): Prüfung der lichten Höhe in Python mit zwei Demomodellen |
| 2 Viewer und Ontologie | [`ontologie/`](ontologie): erste Ontologie der IVHB, Stand 4. November 2026 |
| 3 und 6 Grenzabstand und Messung | [`viewer-module/`](viewer-module): eigene Module im Viewer für Messung, Geodaten, Graph und Atlas |
| 4 und 5 Atlas und Prompts | [`prompts/variante-a/`](prompts/variante-a): letzter Stand, [`prompts/variante-b/`](prompts/variante-b): Fassungen 1 bis 10 |
| 7 Geodaten | [`geodaten/`](geodaten): 63 harmonisierte Gemeinden und 654 Bauzonen im Kanton Zürich |

Die Module laufen nur innerhalb des Viewers ifc-lite. Schritt 8 (Coaching) ist nicht enthalten. Schritt 9 (Neuaufbau) betrifft die Versionsverwaltung selbst.

## Evaluation
| Gegenstand (D.2.4) | Auswertung |
|---|---|
| Chat und Schnittstelle, zehn Adressen je zehnmal | [Vergleich](auswertungen/variante-a/Vergleich-Chat-vs-API.md) |
| Begründungsformen, Fassung 12 | [Auswertung](auswertungen/variante-a/pruefdurchgang-v12-begruendungsformen/Auswertung.md) |
| Neue Parzellen, Fassung 17 | [Auswertung](auswertungen/variante-a/pruefdurchgang-v17-final-neue-parzellen/Auswertung.md) |
| Beständigkeit nach Gemeinden, Fassung 18 | [Auswertung](auswertungen/variante-a/pruefdurchgang-v18-rangfolge-pbg/Auswertung.md) |
| Variante B | [Gesamtwertung](auswertungen/variante-b/gesamtscore.md) |
| Eignung der Parzellen | [Parzellen pro Bauzone](geodaten/Parzellen-pro-Bauzone.md) |
