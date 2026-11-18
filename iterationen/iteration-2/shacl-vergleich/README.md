# tools/shacl-sparql: Pilot «SHACL-SPARQL» (Weg b), zwei Engines gegen die heutige Kern-SHACL-Prüfung

Nur Pilot, kein Eingriff in `core/` und `ontologie/`. Entscheid Projektteam: SHACL-SPARQL ergänzen, pySHACL als Referenz, shacl-engine als Kandidat für den Browser.
Weg (a) heute: der Code rechnet die geltende Grenze aus, Kern-SHACL vergleicht (`ivhb-pruefregeln.ttl`, `sh:lessThanOrEquals`). Weg (b): die Shape rechnet die Grenze selbst (`shapes/pilot-sparql.ttl`).

## Regeln im Pilot
1. **Fassadenhöhe mit Zuschlag:** Wenn `pilot:bruestungInFassadenflucht true`, dann Zonenwert + `pilot:bruestungZuschlag` (1.0 m, Atlas R3, Art. 26 Fussnote Bassersdorf), sonst Zonenwert. Toleranz 1 mm.
2. **Baumassenziffer:** Summe `ivhb:bauvolumenUeberTerrain` der Gebäude / `ivhb:katasterFlaeche` ≤ `ivhb:zonenBaumassenzifferMax`.
Urteil: `sh:Violation` = verletzt, `sh:Warning` (eigene Shape) = nicht prüfbar (Wert fehlt), nichts = erfüllt. `pilot:` ist Testvokabular (nicht in der Ontologie); `bruestungInFassadenflucht` steht heute **nicht** im Ist-Graph.

## Einrichtung (alles ausserhalb von Git und Projektablage)
- pySHACL: `<lokal>/werkzeuge\topologic-venv\Scripts\python.exe -m pip install pyshacl` (installiert: pyshacl 0.40.2, rdflib 7.6.0, owlrl 7.6.2, html5rdf 1.2.1, prettytable 3.18.0, wcwidth 0.9.4).
- shacl-engine: `<lokal>/werkzeuge\shacl-npm` (`npm install shacl-engine@1.1.3 rdf-ext@2 @rdfjs/parser-n3`) plus eine Datei `lade.mjs` dort: `export { Validator } from 'shacl-engine'; export * as sparql from 'shacl-engine/sparql.js'; export { default as rdf } from 'rdf-ext'; export { default as ParserN3 } from '@rdfjs/parser-n3';`. Umgebungsvariable `SHACL_NPM_DIR` ändert den Ort. Node 24.
- rdf-validate-shacl 0.6.5: aus dem Viewer (`core/ifc-lite/apps/viewer/node_modules`).

## Aufruf (im Repo-Hauptordner)
```bash
node tools/shacl-sparql/erzeuge-fixtures.mjs                                  # 18 Testgraphen aus erwartet.json
<lokal>/werkzeuge\topologic-venv\Scripts\python.exe tools/shacl-sparql/run_pyshacl.py
node tools/shacl-sparql/run_shaclengine.mjs
node tools/shacl-sparql/run_rdfvalidate.mjs
node tools/shacl-sparql/vergleich.mjs                                         # schreibt vergleich-ausgabe.md
# echte Graphen (30 Läufe Iteration 2): dasselbe mit SET=echt, vorher echte-graphen.mjs
node tools/shacl-sparql/echte-graphen.mjs
SET=echt node tools/shacl-sparql/run_shaclengine.mjs   # und run_pyshacl.py
SET=echt node tools/shacl-sparql/vergleich.mjs         # schreibt vergleich-ausgabe-echt.md
```
`erwartet.json` ist von Hand vor dem ersten Lauf festgehalten. Alle Zahlen stehen nur in `vergleich-ausgabe*.md` (Skript).

## Befunde zu den Engines (belegt durch die Läufe)
- **Nicht portabel:** Die Summe über die Gebäude als Unterabfrage. pySHACL verlangt `$this` in jeder Unterabfrage («All potentially pre-bound variables must be selected from a nested SELECT query»); shacl-engine bricht bei `GROUP BY $this` ab («Tried to bind variable ?this in a GROUP BY operator»). Darum zwei Dateien: `shapes/pilot-sparql.ttl` (für shacl-engine; Gruppierung über `?p`, danach `FILTER(?p = $this)`) und `shapes/pilot-sparql-pyshacl.ttl` (für pySHACL).
- **rdf-validate-shacl** (heute im Viewer) kann `sh:sparql` nicht: Fehler «Cannot find validator for constraint component SPARQLConstraintComponent».
- Die Kern-Shapes kennen kein «nicht prüfbar» und keine Toleranz (`sh:lessThanOrEquals`): siehe `vergleich-ausgabe.md`.
- Laufzeit: pySHACL misst nur `validate` mit vorgeladenen Shapes; shacl-engine baut den Validator je Aufruf (der erste Aufruf enthält das Aufwärmen). Nur Grössenordnung, keine Benchmark.
