# dispatcher (Prototyp, 21.11.2026)

Ontologiegesteuerte Anreicherung: Die Ontologie sagt je Mass, wie sein Wert entsteht (Stufe A: Merkmal aus dem IFC nach
Datenqualitätsregel; Stufe B: Geometrie aus dem Baukasten). Der Dispatcher führt nur das aus. Bericht:
`docs/bestandsaufnahme-d/pruefarchitektur-ontologiegesteuert.md`.

| Datei | Inhalt |
|---|---|
| `fakten.py` | IFC → Rohgraph (BOT/BEO, alle Pset/Qto als `ifcp:<Pset>.<Name>`, `urn:ifc:GUID`), ohne Baurecht |
| `baukasten.py` | zustandslose Geometrie: Grundrissprojektion, Oberseite/Z-Maximum, Schichtdicke oben, Terrainminimum, Raycasting mit Mindesthöhe |
| `dispatcher.py` | liest `docs/entwuerfe/ableitung-muster-2026-11-21.ttl` und die Zielbild-Ontologie, plant, prüft Datenqualität (Jena SHACL), leitet ab, schreibt `ist.ttl` und `protokoll.json`, prüft (Jena SHACL) |
| `jena/Lauf.java` | Jena 6.0.0: SHACL-Validierung und SPARQL/GeoSPARQL, nur Standard |
| `nachweis_m0.py` | Nachweis an M0 Bassersdorf (Stufe A und B, Soll 10.2184 m und 140.13 m²) |
| `abfragen/raeume-ueberlappen.rq` | GeoSPARQL-Abfrage (2D) auf dem Ist-Graphen |
| `daten/probe-grenzwerte.ttl` | zwei Probe-Grenzwerte, **kein Recht** |

```powershell
<lokal>/werkzeuge\ifc2graph-venv\Scripts\python.exe nachweis_m0.py
```

Läuft im Ordner `tools/dispatcher`. Braucht das venv `<lokal>/werkzeuge\ifc2graph-venv` (IfcOpenShell 0.8.4, Shapely, rdflib,
scipy) und Jena unter `<lokal>/werkzeuge` (JDK 21, `geosparql/lib2`, `jena-shacl-6.0.0.jar` im lokalen Maven-Ordner).
Liest die Ontologie aus `<lokal>/worktrees\schritt6\ontologie\zielbild` (Paket 4, nur lesen). Ausgabe nach `aus/`.

## Varianten und Gegenprobe (22.11.2026)
- `varianten.py`: V1 (Jena-DQ), V2 (pyshacl-DQ), V3 (SHACL-AF mit pyshacl) auf den 30 Modellen it2, mit Referenzen; `auswertung_varianten.py <datum>` wertet aus.
- `r0r3_pyshacl.py`: die Regeln R0–R3 aus `schritt6` am Spielfall mit rdflib, pyshacl und Jena (`jena/Lauf.java regeln`), gegen die 43 Erwartungen aus `spielfall.mjs`.
- Ergebnis und Bewertung: `docs/bestandsaufnahme-d/pruefarchitektur-ontologiegesteuert.md`, Abschnitt 8.
