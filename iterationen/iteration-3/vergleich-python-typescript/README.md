# TS.K: CLI-Hülle und Kette gegen Python

## Ablauf
1. Kontext je Modell aus den Python-Eingaben (ohne Netz), im Ordner `tools/dispatcher` eines Checkouts von python-referenz,
   pruefarchitektur-venv, `PRUEF_HAUPT` = derselbe Checkout:
   `python <repo>/pakete/baurecht/test/kette/kontext_py.py <lokal>/daten\bt1\korpus <aus>/kontext`
2. Kette, je Modell ein Prozess (wie ein Klick): `REFERENZ=<python-referenz-Checkout> node test/kette/lauf.mjs <ifc-Ordner> <aus>/kontext <aus>/lauf`
   Das ruft `node cli/pruefe.mjs <ifc> --kontext <json> --aus <paket.json> --fakten <nt> --ontologie <REF>/ontologie/zielbild
   --messwerte <REF>/experiments/runs/messwerte/<m>.ttl` auf. Werkzeuge (n3, Comunica, shacl-engine) und Ontologie lädt
   `cli/umgebung.mjs`, dieselbe Hülle wie im MCP.
3. Vergleich: `python -I -X utf8 test/kette/vergleich.py <python-referenz-Checkout> <fakten.py-nt> <aus>/kontext <aus>/lauf > vergleich.json`
   (die Datei `fakten.py-nt` entsteht mit `test/fakten/referenz_py.py`)

## Kontext (Format wie `Kontext` in `src/index.ts`, Projektteam 26.11.)
- `terrain`: das TIN, das `geo3d.terrain_alti05` im Python-Lauf geschrieben hat, aus dem BT.1-Korpus; die CLI macht daraus `terrain(umrisse)`.
- `geodienste`: `parzelle`, `avGebaeude`, `verkehrsbaulinien`, `waldabstandslinien`, `waldgrenzen`, `gewaesserabstandslinien`,
  `strassengebiet`, `bodenflaechen`, je eine Liste `{wkt, merkmale{label, bodenArt, quelle, strassenname}}`.
- `ohneWaldabstandslinie`, `ohneGewaesserabstandslinie`, `katasterFlaeche`, `gruenflaeche`, `zonen` (Zonendatei der Gemeinde), `modell`.

## Stand TS.I (26.11.2026): Regelmotor oxigraph, 30 von 30 Modellen, Kette mit dem Python-Messgraphen
- Motor: `cli/umgebung.mjs` lädt als Vorgabe oxigraph 0.5.13 (`<lokal>/werkzeuge/oxigraph-npm`, Projektteam 26.11.: «Ja, oxigraph laden»)
  für R0–R1; `PRUEF_MOTOR=comunica` schaltet auf Comunica zurück. SHACL bleibt shacl-engine. Das Paket trägt `kopf.regelmotor`.
- Aufruf wie oben, mit dem Kontext im aktuellen Format (`<lokal>/daten/tsk/kontext2`, mit katasterFlaeche, gruenflaeche, Flags)
  und `REFERENZ=<lokal>/worktrees/ts-fakten-pyref` (python-referenz f2675e1). Der ältere Ordner `tsk/kontext` hat das alte Format:
  damit fehlt die Grundstücksfläche, und je Modell kommt ein R3 «Baumassenziffer: Istwert fehlt» statt der Urteile.
- oxigraph: Urteile 1361 von 1361 **zeichengleich** (verletzt 115 = 115), R3 14/14, Hinweise 237/237, Zustände 861/861.
  Die 32 Baumassenziffern stimmen jetzt auch in den Stellen (Zahlen wie Oxigraph). Fakten wie TS.K.
- Comunica (Rückfall): 1361 wertgleich, 1329 zeichengleich (die 32 Baumassenziffern wie bisher), R3, Hinweise, Zustände gleich.
- Zeiten, Median über 30 Modelle (`ergebnis/lauf-30-oxigraph.json`, `lauf-30-comunica.json`), je Modell ein Prozess:

  | Teil | oxigraph | Comunica | TS.K (Comunica) |
  |---|---|---|---|
  | Prozess (wand) | 2,1 s (max 2,8) | 7,4 s (max 10,8) | 6,5 s |
  | Werkzeuge laden | 1,0 s | 2,2 s | 2,1 s |
  | `pruefe` | 0,67 s (max 0,83) | 4,3 s | 3,8 s |
  | davon Regeln und SHACL | 0,46 s | 4,0 s | 3,6 s |
  | `pruefe` M0 (6 Modelle) | 0,60 s (max 0,65) | 3,8 s | |

  Übrige Teile von `pruefe` (oxigraph): parsen 88 ms, Fakten 32 ms, Messgraph lesen 14 ms, Ontologie 47 ms, Prüfeingang 3 ms, Paket lesen 11 ms.
- Vergleich: `ergebnis/vergleich-30-oxigraph.json`.

## Stand TS.K (26.11.2026), 30 von 30 Modellen, Kette mit dem Python-Messgraphen
- Fakten: 30 912 von 31 854 Tripeln gleich, 0 anders. Es fehlen nur Panel (756) und `.U.` (186).
- Kontext gegen die Messwerte-Datei von Python: gleich, wo prüfbar (Parzelle, Bodenflächen stehen dort nicht).
- Urteile (Fakten → Messgraph von Python → Prüfeingang → Regeln R0–R1 → SHACL R2/R3 → Paket): 1361 von 1361 wertgleich,
  1329 zeichengleich; verletzt 115 = 115. R3 14 von 14, Hinweise 237 von 237, Zustände 861 von 861 zeichengleich.
  Die 32 nicht zeichengleichen sind alle die Baumassenziffer (Quotient: Python 18 Dezimalstellen, TS 17 Stellen), gleiches Urteil.
- Kette mit dem TS-Messgraphen: noch nicht möglich (Messen fehlt: materialisieren der Geometrie und der Teil von
  `messwerte_sparql.schreibe_modell` nach den Rezepten). Das Paket führt «messen» unter `offen`, `kopf.messgraph` = python.
- Zeiten, Median über 30 Modelle (`ergebnis/lauf-30.json`): Prozess 6,5 s (höchstens 9,4 s). Bibliotheken ifc-lite und n3 0,4 s,
  Comunica und SHACL 2,1 s; `pruefe` 3,8 s, davon parsen 81 ms, Fakten 36 ms, Messgraph lesen 19 ms, Ontologie 51 ms,
  Prüfeingang 4 ms, Regeln und SHACL 3,6 s, Paket lesen 4 ms.
