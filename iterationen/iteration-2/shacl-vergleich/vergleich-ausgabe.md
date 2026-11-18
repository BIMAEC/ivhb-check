# Vergleich SHACL-SPARQL-Pilot (erzeugt von vergleich.mjs)

Engines: pySHACL 0.40.2, shacl-engine 1.1.3, rdf-validate-shacl 0.6.5. Fälle: 18 (Fassadenhöhe 11, Baumasse 7).

## Weg (b): SHACL-SPARQL gegen das Soll von Hand (erwartet.json)

| Engine | stimmt mit Soll | Engine-Fehler | Laufzeit je Fall, Median ms (Spanne) |
|---|---|---|---|
| pySHACL | 18 von 18 | 0 | 48.15 (41.2–68.38) |
| shacl-engine | 18 von 18 | 0 | 91.12 (78.57–752.13) |
| rdf-validate-shacl | 0 von 18 | 18 | null (-–-) |

## Kern-Shapes (heutiger Weg a: geltende Grenze vorgerechnet, sh:lessThanOrEquals)

| Engine | gleiches Urteil wie rdf-validate-shacl | Laufzeit Median ms |
|---|---|---|
| pySHACL | 18 von 18 | 2.09 |
| shacl-engine | 18 von 18 | 1.19 |
| rdf-validate-shacl | 18 von 18 | 8.11 |

Kern (rdf-validate-shacl) gegen Soll von Hand: 12 von 18.

## Je Fall

| Fall | Soll | pySHACL SPARQL | shacl-engine SPARQL | rdf-validate-shacl SPARQL | pySHACL Kern | shacl-engine Kern | rdf-validate-shacl Kern | Beschreibung |
|---|---|---|---|---|---|---|---|---|
| F01 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | klar erfuellt |
| F02 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | klar verletzt |
| F03 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | genau auf der Grenze |
| F04 | erfuellt | erfuellt | erfuellt | **fehler** | **verletzt** | **verletzt** | **verletzt** | innerhalb Toleranz 1 mm |
| F05 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | knapp ueber Toleranz |
| F06 | nicht_pruefbar | nicht_pruefbar | nicht_pruefbar | **fehler** | **erfuellt** | **erfuellt** | **erfuellt** | Wert fehlt |
| F07 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | mit Bruestung in der Flucht, innerhalb Grenze+1 |
| F08 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | mit Bruestung, ueber Grenze+1 |
| F09 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | mit Bruestung, genau auf Grenze+1 |
| F10 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | Bruestung zurueckversetzt (false), 8.2 ohne Zuschlag |
| F11 | nicht_pruefbar | nicht_pruefbar | nicht_pruefbar | **fehler** | **erfuellt** | **erfuellt** | **erfuellt** | Zonenwert fehlt |
| B01 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | klar erfuellt (540 m3 / 600 m2 = 0.9) |
| B02 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | klar verletzt (1000 / 600 = 1.667) |
| B03 | erfuellt | erfuellt | erfuellt | **fehler** | erfuellt | erfuellt | erfuellt | genau auf der Grenze (900 / 600 = 1.5) |
| B04 | nicht_pruefbar | nicht_pruefbar | nicht_pruefbar | **fehler** | **erfuellt** | **erfuellt** | **erfuellt** | Volumen fehlt |
| B05 | nicht_pruefbar | nicht_pruefbar | nicht_pruefbar | **fehler** | **erfuellt** | **erfuellt** | **erfuellt** | Parzellenflaeche fehlt |
| B06 | verletzt | verletzt | verletzt | **fehler** | verletzt | verletzt | verletzt | zwei Gebaeude, Summe 1000 verletzt (je 500 allein erfuellt) |
| B07 | nicht_pruefbar | nicht_pruefbar | nicht_pruefbar | **fehler** | **erfuellt** | **erfuellt** | **erfuellt** | Parzellenflaeche 0 |

Fett = weicht vom Soll ab.
