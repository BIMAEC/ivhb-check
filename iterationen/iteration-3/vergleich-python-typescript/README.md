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

## Merge-Prüfung in einem Befehl (TS.I10)
```
node test/kette/vergleich-30.mjs [aus-Ordner] [--vorhanden]
```
- Rechnet V1 und V2 auf allen 30 Modellen gegen Python (python-referenz). Dafür startet es `lauf.mjs` zweimal gleichzeitig
  und wertet danach mit `fokus.py` aus. Dauer rund 4 bis 5 min.
- Ausgabe auf einer Zeile, je Weg:
  - Modelle;
  - Urteile gleich, gekippt, fehlend, mehr;
  - Hinweise;
  - Zeit von `pruefe` auf M0 Bassersdorf.
- Exit 1, sobald ein Urteil kippt oder ein Lauf scheitert. «fehlend» und «mehr» werden gezeigt, aber nicht gewertet: In V2 ist
  1/1 bekannt (Kleinbaute M4 bassersdorf, siehe TS.I8).
- `--vorhanden` vergleicht nur die Läufe, die schon im Ordner liegen. Vorgaben über env: REFERENZ, TSR, KONTEXTE, IFCS, PYTHON.
- Stand 7991c7e (`<lokal>/daten/tsi/i10-v30`, 259 s):
  - V1: 30/30 Modelle, Urteile gleich 1340/1361, gekippt 0, fehlend 0, mehr 0, Hinweise 237/237, M0 4848 ms.
  - V2: 30/30 Modelle, Urteile gleich 1335/1361, gekippt 0, fehlend 1, mehr 1, Hinweise 237/237, M0 5369 ms.
  - Ergebnis: OK.

### Variante B (TS.I15): Schalter `--b`
- `node test/kette/vergleich-30.mjs [aus] --b` rechnet dazu Variante B auf allen Modellen (`test/soll/b-30.mjs`).
  Quelle ist nur der Replay der gespeicherten Atlas-Antworten: `laeufe["B-G1"].sollGraph/istGraph` der Exporte in `experiments/runs/testmodelle-it2`, 0 Aufrufe.
- Verglichen wird je Modell mit dem Stand `test/soll/b-30.json` (Urteile als Multimenge, Zustände, Hash der Zonendatei). Exit 1 bei einem Unterschied.
- Die Tabelle des Stands steht in `test/soll/b-30.md`. Einen Vergleich mit Python gibt es nicht, weil es kein B aus demselben Lauf gibt.

## Stand TS.I11 (27.11.2026): Zeit im Browser aufgeteilt (Basis browser-ts e5125ef)
- Siehe `test/browser/LIESMICH.md`. Warm sind es 3,2 s, davon 2,7 s messe in Comunica: 1,0 s geo3d-Funktionen und 1,7 s
  Comunica selbst. Netze und materialisiere brauchen 0,15 s, Regeln und SHACL 0,2 s. Die Engine warm zu halten bringt nichts
  Messbares, sie zu bauen kostet etwa 20 ms. Die Ergebnisse sind byte-gleich.
- `vergleich-30` auf e5125ef (`<lokal>/daten/tsi/i11-v30`, 250 s):
  - V1: Urteile gleich 1340/1361, gekippt 0, fehlend 0, Hinweise 237/237, M0 5588 ms.
  - V2: Urteile gleich 1335/1361, gekippt 0, fehlend 1, mehr 1, Hinweise 237/237, M0 6269 ms.
  - Ergebnis: OK. Die Zeit von M0 liegt höher als in TS.I10 (4848 und 5369 ms), weil V1 und V2 gleichzeitig laufen und die
    Maschine belastet ist.

## Stand TS.I10 (27.11.2026): Bündel im Browser (Basis browser-ts 7991c7e)
Siehe `test/browser/LIESMICH.md`. M0 Bassersdorf V2 im Browser gibt 39 von 39 Urteilen zeichengleich mit der CLI.
pruefe kalt dauert 3,5 s, warm 3,1 s; die CLI braucht 5,3 s. Gefunden und behoben wurden dabei zwei traqula-Kopien im Bündel.

## Stand TS.I9 (27.11.2026): Baumassenziffer in V1 und Browser-Bündel (Basis browser-ts 52ec1d5)
- Baumassenziffer V1 (Lauf `<lokal>/daten/tsi/i7-v1`): 20 von 20 Urteilen haben ein anderes «ist», 0 sind gekippt. Sie liegen in
  15 Modellen (bassersdorf, duernten, embrach; M0 bis M4). |Δ| ist höchstens 6,6e-5 (M4 bassersdorf), meist 1e-6 bis 2e-5.
- Ursache ist das Volumen, nicht die Fläche und nicht die Rundung. Im Messgraphen weicht nur `huellvolumen` ab. Die Flächen und
  Ziffern-Nenner sind gleich, zum Beispiel M1 embrach 776,811 (py) gegen 776,825 m³ (ts). Daraus ergibt sich
  Δ = 0,014 / 965,5 = 1,5e-5, wie gemessen.
- Im Nachrechnen der Python-Aufrufe (TS.R, M1 embrach) sind `volumenUeber` (776,81096 gegen 776,82517) und `volumenTeil` (28 von 45)
  verschieden. Beide sind geo3d-Funktionen des Höhenrasters in `src/geo3d.ts`, also Ebene a von TS.M. Python rastert mit
  `baukasten._rastere`. Der Unterschied liegt darin, welche Zellen an den Dreieckskanten mitgezählt werden.
- Nicht behoben: Es ist eine Funktion von TS.M und kein kleiner Eingriff in der Kette. Zugeordnet an TS.M. Das Urteil ändert
  sich in keinem Fall (Schranke Ebene b für baumassenziffer 0,00042).
- Browser: siehe `test/browser/LIESMICH.md`.

## Stand TS.I8 (27.11.2026): die letzten Unterschiede zugeordnet (Basis browser-ts 1a29137)
Keiner der drei Fälle ist ein Fehler im Paket. Darum ist nichts geändert und kein neuer Lauf nötig. Der Vergleich zählt jetzt auch die Hinweise mit der Zuordnung der Baukörper (fokus.py).

1. **Kleinbaute in M4 bassersdorf, 14 m an Seite 2 (Python) statt Seite 4 (V2).**
   - Es geht nicht um eine Wahl bei Gleichstand, weder Reihenfolge noch Rundung. Entscheidend ist, ob das Ziel im Band vor der Seite liegt: `schnitt(eckband(Seite, Umriss, 500), Ziel)` (ivhba:gebaeudeAbstandRezept).
   - Die Ecke der Garage (Baukörper 2) liegt genau auf dem Rand des Kreissektors an der Ecke von Baukörper 3. Darum entsteht nur ein Splitter von etwa 4e-6 m².
   - In V1 trifft er Seite 2, in V2 Seite 4. Der Umriss aus den ifc-lite-Netzen liegt dort 1 µm (6. Stelle) daneben.
   - Python rechnet auf dem V2-Eingang genau gleich wie TS (Seite 4) und auf dem V1-Eingang wie TS in V1 (Seite 2). TS wählt also schon gleich wie Python; der Unterschied kommt vom Eingang.
   - Beheben liesse es sich nur mit einer Messregel, etwa einer Mindestfläche für den Schnitt (Stufe 2).
2. **fassadenHoehe in M1 embrach 1:seite:3 (V1: 5.989 statt 5.978).** Das ist derselbe Randfall wie in TS.I5, gespiegelt.
   - Die Oberkante von TS hat einen Punkt mehr: die Ecke am Anfang der Seite, Krone 431.7 m.
   - Die Krone-Probe 0.05 m innen liegt 8.7e-8 m (TS) bzw. 2.0e-7 m (Python) neben einer Dreieckskante der Wandkrone. Mit TS trifft sie, mit Python nicht.
   - Ausgelöst wird es durch den Umriss: TS `aussenRinge` gibt diese Ecke 2 µm anders als Python (N 1262945.3465800 statt 1262945.3465820).
   - Das ist eine Abweichung der Ebene a in geo3d (TS.M). Beim Nachrechnen aller 1075 Python-Aufrufe des Modells mit den TS-Funktionen sind `aussenRinge` (2 von 5) und `innenRinge` (1) um µm anders.
   - Nicht behoben, weil es ein Randfall ist.
3. **Hinweise in V2, 228 von 237.**
   - Alle 9 betreffen die vertauschten Baukörper 2 und 3 aus TS.I4, in M4 elgg (4) und M4 richterswil (5). Es sind die Hinweise «Grenzabstand unterschritten …» mit dem Fokus der Seite.
   - Mit der Zuordnung über die Dachelemente sind es **237 von 237**, in V1 wie in V2.

| alle (nach Zuordnung) | V1 | V2 |
|---|---|---|
| Urteile zeichengleich, von 1361 | 1340 | 1335 |
| gekippt / fehlt / mehr | 0 / 0 / 0 | 0 / 1 / 1 |
| Hinweise zeichengleich, von 237 | 237 | 237 |

Prüfskripte im Scratchpad: `i8.ts` (Band und Schnitt je Seite), `replay.ts` (jeder Python-Aufruf der Aufnahme mit der TS-Funktion), `ecke.ts` (Eckprobe gegen Dach und Krone).

## Stand TS.I7 (27.11.2026): vorbelege, alle Funktionen aus TS (browser-ts b9f558a mit TS.M4/M5, TS.MG2), 30 von 30 Modellen
- `materialisiere` meldet je Element mit Netz das asWKT-Literal und die Geometrie dazu (`vorbelegen`, `tinGeom`).
  - Damit belegt `messeModell` in V2 die geo3d-Instanz vor: `vorbelege(F, text, { t: 'Tin', T, M: null })`. Die Instanz gibt es einmal je Prüfung, und `leereZwischenspeicher(F)` leert sie am Ende.
  - Mit `PRUEF_VORBELEGEN_PRUEFEN=1` (`pruefen = true`) liefen alle 30 Modelle durch, ohne Wurf. Die Pakete sind zeichengleich mit dem Lauf ohne Prüfung.
- Neue Exporte in index.ts: `vorbelege`, `beobachteAblage`, `gleicheGeom`, `rundGleich`, `tinGeom`.
- Die Urteile je Modell stehen in `ergebnis/fokus-30-i7-v{1,2}.json`. Gezählt ist nach der Zuordnung der Baukörper (TS.I4), gleich heisst zeichengleich.

| | V1 | V2 |
|---|---|---|
| Urteile zeichengleich, von 1361 | 1340 (vorher 1331) | 1335 (vorher 1326; ohne Zuordnung 1241) |
| gekippt | 0 (vorher 4) | 0 (vorher 4) |
| fehlt / mehr | 0 / 0 (vorher 5 / 0) | 1 / 1 (vorher 6 / 1) |
| R3, Hinweise, Zustände | 14/14, 237/237, 861/861 | 14/14, 228/237, 861/861 |
| Messwerte gleich wie messwerte/ | 3993 von 4057 | 3782 von 4057 |

- Die 5 Kleinbaute-Urteile in M4 elgg, embrach und neftenbach sind jetzt da und gleich. Der waldabstandslinienAbstand in M0 bis M3 neftenbach stimmt jetzt: 1.243 wie Python.
- Was in V1 noch anders ist, ändert kein Urteil:
  - baumassenziffer in 20 Fällen, um etwa 1e-6 (M0 bassersdorf 1.2427347 statt 1.2427333);
  - fassadenHoehe in 1 Fall (M1 embrach 1:seite:3, 5.989 statt 5.978).
- In V2 kommen 4 weitere Fälle der fassadenHoehe dazu, darunter der Randfall aus TS.I5. Dazu kommt 1 Kleinbaute in M4 bassersdorf: Python misst an Seite 2, TS an Seite 4, beide gleich weit entfernt (14 m).

Zeit `pruefe` M0, Median über 6 Modelle, je Modell ein Prozess (`ergebnis/lauf-30-i7-v{1,2}.json`):

| Teil | V1 | V2 | V2 vorher (Schritt 3) |
|---|---|---|---|
| Prozess (wand), alle 30 | 8.7 s | 6.7 s | 9.5 s |
| `pruefe` | 5.30 s | 4.62 s | 6.31 s |
| parsen, Fakten | 0.11, 0.04 | 0.10, 0.03 | 0.11, 0.04 |
| Auswahl, Netze, materialisiere | | 0.05, 0.26, 0.04 | 0.06, 0.30, 0.04 |
| messe gesamt | 4.36 | 3.59 | 4.98 |
| davon Rezept-Regeln (Comunica) | 3.29 | 2.85 | 4.05 |
| davon Abfragen | 1.00 | 0.73 | 1.03 |
| Regeln und SHACL (oxigraph) | 0.57 | 0.39 | 0.47 |

## Stand TS.I5 (27.11.2026): fassadenHoehe 0.157 m in V2 und Schranken der Ebene b
**Ursache der Abweichung** in M1 bassersdorf, 1:seite:1: Python 5.579, V2 5.422.
- Ein Eckpunkt der Oberkante liegt genau auf einer Dreieckskante der Wandkrone. In V1 zählt er, in V2 nicht.
- Was ausgeschlossen ist:
  - Elemente: Dach und Kronenwände sind in V1 und V2 dieselben, 1 Dach und 16 Wände; keines fehlt, keines ist dazugekommen.
  - Terrain: es ist in beiden Läufen dasselbe aus dem Kontext.
  - Im übrigen Messgraphen des Modells weicht nur ein Winkel um 0.001° ab.
- So kommt es dazu (Werte mitgeschrieben über einen Preload auf `N3.Store.addQuad`):
  - `geo3d:oberkante` der Seite (ivhba:giebelseiteRezept) hat in V1 19 Punkte, in V2 18. Es fehlt der erste Punkt, die Ecke am Anfang der Seite.
  - Dort trifft der Dach-Strahl nicht. Der Wert kommt von der Krone, also `lotrechtJePunkt` an der Probe 0.05 m innen (ivhba:MP_Krone_Innen).
  - Diese Probe liegt im Grundriss 1.1e-7 m (V1) bzw. 4.8e-9 m (V2) neben einer Dreieckskante der Wand 0Ux0KKrN13Tx1PZyMmHDOP (Krone 493.2 m).
  - In V1 fällt sie ins Dreieck: Höhe 493.2 an der Ecke. In V2 fällt sie knapp daneben: Punkt leer, `ohneLeer` wirft ihn weg.
  - An der Ecke steht das Terrain am tiefsten. `maxUeberLinie` wird darum ohne diesen Punkt um 0.157 m kleiner.
- Es ist also ein Randfall der Abtastung: Die Probe trifft eine Kante, und die Aufteilung der Dreiecke entscheidet.
  - Mit der Lage der Ecken (unter 0.024 mm) hat das nichts zu tun.
  - Im Messen ist nichts geändert. Eine Toleranz am Dreiecksrand wäre eine neue Messregel (Stufe 2).
- Prüfskripte im Scratchpad: `spion.mjs` (Preload) und `i5.ts`.

**Schranken der Ebene b** (`python -I -X utf8 test/kette/schranken.py <ref> <v1-lauf> <v2-lauf> <fokus-v1.json> <fokus-v2.json> [aus.json]`,
Ergebnis `ergebnis/schranken-30-v2.json`).
- Schranke = 2 × die grösste Abweichung |Ist V2 − Ist Python| je Grösse, über die 1361 Urteile, nach der Zuordnung der Baukörper.
- Ohne die Urteile, bei denen schon V1 abweicht (Ebene a: waldabstand 4, fassadenHoehe 1).
- fassadenHoehe 0.314 m (allein durch den Randfall oben; die nächsten Abweichungen sind 0.060 und 0.047 m).
- baumassenziffer 0.00042 (M4 embrach, 0.87907 statt 0.87885).
- Alle anderen Grössen 0: Die Ist-Werte der Urteile sind auf 1 mm gerundet und in V2 gleich.

| Grenzfall-Hinweise (|Ist − Grenze| < Schranke), von 1356 Urteilen in V2 | Anzahl |
|---|---|
| Schranke je Grösse (neu) | **6**, alle fassadenHoehe |
| Schranke je Art (m 0.314, Ziffer 0.00042) | 476 (davon lichteHoehe 450) |
| Schranken aus dem ZA.TS-Entwurf (0.1 m, 0.1 m², 1 m³, 0.001) | 5 (fassadenHoehe 3, gebaeudeAbstandGebaeude 2) |

- Die 6 Fälle: fassadenHoehe in M0, M2 und M3 bassersdorf (1:seite:4, 7.481 bei 7.5), M1 richterswil (1:seite:2 und 1:seite:3, 7.248 und 7.26) und M4 bassersdorf (1:seite:4, 7.73, verletzt).
- Mit dem Ist von Python sind es dieselben Zahlen.
- Eine Schranke je Art trägt den Randfall der Fassadenhöhe auf alle Längen. Darum sind es dort so viele.

## Stand TS.I4 (27.11.2026): Fokus und gekippte Urteile in V2
`python -I -X utf8 test/kette/fokus.py <python-referenz> <lauf-aus> [aus.json]`, Ergebnis `ergebnis/fokus-30-v{1,2}.json`.

**Woher die Nummer kommt.** Die Baukörper aus der Dachprojektion (`ivhba:dachprojektionRezept`) bekommen
`nr = Teile der Fassadenflucht + geo3d:teilNr(geo3d:nachFlaeche(geo3d:vereinigeSchneidende(…)), Dach)`. `nachFlaeche` ordnet
die Teile nach Fläche, gerundet auf 1e-6 m², dann nach kleinstem E und N. TS rechnet hier genau wie Python
(`geo3d.f_nachFlaeche`, B.U3). Die Nummer hängt also weder an der Reihenfolge der Netze noch an der der Teile, sondern an der Fläche.
- In M4 sind die beiden Nebenbauten (Garage, Carport) je 18 m² gross. Ihre Flächen unterscheiden sich nur durch Rechenrauschen:
  - elgg V1: 18.0000037 und 18.0000005 m²;
  - elgg V2: beide 18.0000037 m², dann entscheidet E;
  - richterswil und duernten: V1 und V2 je um 2 bis 3e-6 m² vertauscht.
- Die Rundung auf 1 mm² ist feiner als dieses Rauschen. Darum vertauschen sich in duernten, elgg und richterswil die Nummern 2 und 3.
  - Mit ihnen vertauschen sich alle Seiten.
  - Die vermeintlich gekippten Abstände sind dieselben Werte am anderen Baukörper.
  - Auch Pythons Nummern sind damit vom Rauschen bestimmt, nicht stabil.
- Prüfskript: Scratchpad `nebenbau.ts` (Dachelemente 1lLPVb2d12hg4P5VdmPn8X und …9V, V1 aus `ein.nt`, V2 aus ifc-lite).

**Vorschlag ohne Stufe-2-Entscheid.** Die Nummerierung im Paket bleibt, wie sie ist, also wie Python. Der Vergleich ordnet die
Baukörper über ihre Dachelemente zu (`ms:dachElement` an den Messungen, gleiche Menge = gleicher Baukörper) und übernimmt im Fokus
die Nummer von Python.
- Eine andere Ordnung, etwa eine gröbere Rundung oder Nummern nach Lage, würde auch Pythons Nummern ändern, in elgg zum Beispiel.
  Das gehört zu «stabile Namen» (Stufe 2, offen).

| | V1 | V2 roh | V2 zugeordnet |
|---|---|---|---|
| Fokus gleich, von 1361 | 1356 | 1339 | 1355 |
| gekippt | 4 | 18 | 4 |
| gekippt nahe an der Grenze (ZA.TS-Schranke / 2 × grösste Abweichung des Laufs) | 0 / 0 | | 0 / 0 |

- Die übrigen 6 Fokus-Unterschiede sind alle `gebaeudeAbstandKleinbaute` mit Ist 14 m.
  - Die 5 Fälle aus V1 fehlen in TS (TS.MG).
  - Dazu kommt ein Fall in M4 bassersdorf: Python misst an Seite 2, TS an Seite 4. Beide Seiten liegen gleich weit (14 m) von der anderen Kleinbaute.
- Die 4 verbleibenden gekippten Urteile sind die aus V1: waldabstandslinienAbstand in M0–M3 neftenbach, Seite 2.
  - Python 1.243, TS −3.404, Grenze 0.
  - Das ist weit weg von der Grenze, also ein Fehler in messe/geo3d (TS.MG, TS.M), kein Grenzfall.
- Grösste Abweichung in V2 bei gleichem Urteil: fassadenHoehe 0.157 m (M1 bassersdorf 1:seite:1, 5.579 statt 5.422; in V1 gleich),
  dann 0.060 und 0.047 m. Das liegt über der ZA.TS-Schranke für Höhen von 0.1 m (aus TS.3: 6 cm).

## Stand TS.I Schritt 3 (27.11.2026): ganze Kette in TS, 30 von 30 Modellen
Kette in `pruefeStore`: Fakten → Geometrie (src/geometrie) → Kontext als RDF (src/kontext) → `messe()` (src/messen, TS.MG,
Comunica mit den Angleichungen) → Prüfeingang → Regeln (oxigraph) → SHACL. Eingeschaltet mit `kontext.messen` (CLI: ohne `--messwerte`).
- V1: `KETTE_MESSEN=v1 TSR=<lokal>/daten/tsr`: Pythons Eingang (ein.nt) statt Fakten + Geometrie + Kontext aus TS.
- V2: `KETTE_MESSEN=v2`: alles in TS, Netze von @ifc-lite/geometry.
- Messgraph gegen messwerte/: `node test/kette/messvergleich.ts <python-referenz> <lauf-aus> [aus.json]`.

| | V1 (Python-Eingang) | V2 (alles TS) |
|---|---|---|
| Urteile zeichengleich | 1331 von 1361 (TS 1356) | 1234 von 1361 (TS 1356) |
| Urteil gekippt | 4 (waldabstandslinienAbstand) | 18 (baulinienAbstand 10, grenzAbstand 4, waldabstandslinienAbstand 4) |
| R3, Hinweise, Zustände | 14/14, 237/237, 861/861 | 14/14, 228/237, 861/861 |
| Messwerte (ms:messung) gleich | 3987 von 4057 | 3779 von 4057 |
| Tripel des Messgraphen gleich | 17 750 von 18 747 | 16 936 von 18 747 |
| Prozess je Modell (Median) | 9,3 s | 9,5 s (höchstens 10,7) |
| `pruefe` M0 (6 Modelle, Median) | 5,4 s | 6,3 s |
| davon messe (Rezept-Regeln Comunica / Abfragen) | 5,8 s (4,4 / 1,3) | 5,6 s (4,5 / 1,1) |
| davon Netze, Auswahl, materialisiere | | 0,28 s, 0,06 s, 0,04 s |
| Regeln und SHACL (oxigraph) | 0,55 s | 0,44 s |

- Abweichungen in V1, also bei Pythons Geometrie und Kontext, mit den TS-Funktionen von geo3d:
  - baumassenziffer 15: `huellvolumen`, `teilVolumen`.
  - waldabstandslinienAbstand 4: z. B. M0 Neftenbach Seite 2, ist 1,243 statt −3,404.
  - fassadenHoehe 1.
  - gebaeudeAbstandKleinbaute: 5 fehlen.
  - In den Messwerten zusätzlich `ugAusragungMittel`.
  - Liegt bei messe und den geo3d-Funktionen (TS.MG, TS.M), nicht an der Verdrahtung.
- V2 kommt zusätzlich durch die ifc-lite-Netze dazu: Abstände (baulinien, grenz, gebaeude) und fassadenHoehe.
  - Je 3 Urteile mit anderem Fokus (Nummer des Baukörpers oder der Seite).
  - Zu klären mit Ebene b: Die Netze selbst liegen unter 0,024 mm (test/geometrie/LIESMICH.md).
- Zeiten: `ergebnis/lauf-30-v1.json`, `ergebnis/lauf-30-v2.json`.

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
