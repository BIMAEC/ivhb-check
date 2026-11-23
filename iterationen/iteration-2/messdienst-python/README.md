# messdienst-ios

Zweiter, unabhängiger Messweg mit IfcOpenShell (Python, OCCT) neben der TS-Messung im Viewer. Hintergrund und Ergebnisse: `docs/bestandsaufnahme-d/messdienst-ifcopenshell.md`.

```powershell
<lokal>/werkzeuge\ifc2graph-venv\Scripts\python.exe -m messdienst <ifc> --terrain <terrain.json> --out <dir> [--parzelle <wkt.txt>] [--kern cgal]
<lokal>/werkzeuge\ifc2graph-venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
```

Beide Befehle laufen im Ordner `tools/messdienst-ios`.

**Terrain:** Das Terrain kommt vom Aufrufer; der Dienst greift nicht aufs Netz zu.
- Konstant: `{"konstant": 487.10, "quelle": "..."}`
- Punkte: `{"punkte": [[e, n, h], ...], "quelle": "swissALTI3D 2 m"}`. Innerhalb der Punkte wird linear interpoliert, ausserhalb gilt der nächste Punkt.

**Messgrössen je Baukörper:**
- **Fassadenflucht:** äusserer Ring der Aussenwände (`IsExternal`).
- **Fassadenhöhe:** Oberkante der Dachkonstruktion ohne Eindeckung lotrecht über der Fassadenflucht, alle 0.5 m abgetastet, minus das Terrain am selben Punkt. Es zählt das Maximum der traufseitigen Seiten; die Giebelseiten werden nur ausgewiesen.
- **Gesamthöhe:** höchster Punkt der Dachkonstruktion (ohne Eindeckung) minus der tiefste Terrainpunkt unter der Firstlinie bzw. der ganzen Flachdachfläche. Das Terrain muss dafür den ganzen Grundriss abdecken.
- **Kniestock:** höchster Dachschnitt traufseitig minus Oberkante der Geschossplatte darunter.
- **Lichte Höhe je Raum** (`lichte_hoehe.py`): je IfcSpace OK Fertigboden bis UK Decke, Träger oder Balken, Minimum über ein Raster von 0.25 m; dazu Maximum und die IFC-Werte `Height` und `FinishCeilingHeight`. Tabelle: `python tabelle_lichte_hoehe.py [--doc]`.
- **Grenzabstand 2D:** je Seite, wenn `--parzelle` gegeben ist.

**Ausgabe:**
- `<modell>.messung.json`
- `<modell>.messung.ttl` mit `ivhb:fassadenHoehe`, `ivhb:gesamtHoehe`, `ivhb:kniestockHoehe`, `ivhb:grenzAbstand` und je Raum (`bot:Space`) `ivhb:lichteHoehe`, Messknoten `ms:Messung` (Wert, Einheit, Ort als WKT, Terrain) und `prov:wasGeneratedBy` mit Kern, Versionen, Skript-Hash und IFC-Hash.

Abhängigkeiten: `requirements.txt`. Das venv liegt ausserhalb des Repos.

## Terrainproben aus einem Viewerlauf
`messdienst/laufterrain.py` liest `proben` und `gesamtHoeheAm` aus einem Lauf (Viewer ab Fork-Commit `209ff458`) und gibt das Terrain als `{"punkte": [[e, n, h], ...]}`. `python vergleich_terrainproben.py [modell]` vergleicht TS und Messdienst auf diesen Proben.
