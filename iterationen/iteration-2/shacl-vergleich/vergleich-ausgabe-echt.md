# Vergleich SHACL-SPARQL-Pilot auf echten Ist-Graphen (erzeugt von vergleich.mjs)

Engines: pySHACL 0.40.2, shacl-engine 1.1.3. Fälle: 60 (Fassadenhöhe 30, Baumasse 30).

## Weg (b) gegen das Urteil des Viewers heute (Weg a), je Lauf und Regel

| Engine | stimmt mit Viewer heute | Engine-Fehler | Laufzeit je Fall, Median ms (Spanne) |
|---|---|---|---|
| pySHACL | 60 von 60 | 0 | 142.03 (106.27–195.64) |
| shacl-engine | 60 von 60 | 0 | 248.97 (185.4–1053.51) |

## Abweichungen (0 von 60)

| Fall | Viewer heute | pySHACL SPARQL | shacl-engine SPARQL | Beschreibung |
|---|---|---|---|---|

Fett = weicht vom Soll ab.
