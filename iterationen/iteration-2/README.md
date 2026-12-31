# Iteration 2: Varianten und Graphformen

Anhang D.3 der Masterarbeit. [Zur Übersicht](../README.md)

**Frage:** Welche Art, Atlas an der Regelbildung zu beteiligen, liefert Urteile, die stimmen und sich wiederholen, und welche Form des Ist-Graphen braucht die Prüfung?

| Schritt (Tabelle 22) | Dateien |
|---|---|
| 1 Prompts | [`prompts/variante-a/`](prompts/variante-a) und [`prompts/variante-b/`](prompts/variante-b) |
| 2 Variante C | [`prompts/variante-c/`](prompts/variante-c), Messweise in [`ontologie/vor-umbau/`](ontologie/vor-umbau) |
| 3 Graphformen | [`graphformen/`](graphformen): Einrichtung von IFCtoLBD (G2) und IFCtoRDF (G3) |
| 4 Hauptwohnseite | Teil 3 der Prompts ab Fassung 14 in [`prompts/variante-a/`](prompts/variante-a) und [`prompts/variante-b/`](prompts/variante-b) |
| 6 Vierte Variante (D) | [`prompts/variante-d/`](prompts/variante-d) |
| 7 Ontologie | [`ontologie/vor-umbau/`](ontologie/vor-umbau) und [`ontologie/nach-umbau/`](ontologie/nach-umbau), dazu der [Vergleich der SHACL-Engines](shacl-vergleich) |
| 8 Messweg | [`messdienst-python/`](messdienst-python): unabhängige Messung mit IfcOpenShell, [`messweg-sparql/`](messweg-sparql): Messung mit SPARQL-Abfragen |

Die Nummer im Dateinamen eines Prompts ist die Fassung, zum Beispiel `P2-v023` für Fassung 23. Die Varianten B und D teilen sich die Reihe `P2`. Die Schritte 5 (Testmodelle) und 9 (Coaching) sind nicht enthalten.

Die 30 Läufe mit den Testmodellen M0 bis M4 (Tabelle 25) sind wegen ihrer Grösse nicht enthalten. Ihre Ergebnisse stehen in Anhang D.3.4.
