# MAP.1 vorher/nachher (<lokal>/daten/map1/vorher -> <lokal>/daten/map1/nachher2)

v1: Pakete gleich 30/30, Urteile gleich 1249/1249 | v2: Pakete gleich 30/30, Urteile gleich 1249/1249 | b: Pakete gleich 30/30, Urteile gleich 1254/1254



## Fakten V2 je Modell (sha256 der sortierten N-Triples-Zeilen, 12 Zeichen; Anzahl Tripel)

| Modell | Hash vorher | Hash nachher | Tripel vorher | Tripel nachher |
|---|---|---|---:|---:|
| EFH_M0_bassersdorf | 4cacfc74e9ec | ddf2adcad109 | 1002 | 1737 |
| EFH_M0_duernten | 01b94d97621f | ac0b2d5f303f | 1002 | 1737 |
| EFH_M0_elgg | 4cc6bef610ee | f21f0c0608fe | 1002 | 1737 |
| EFH_M0_embrach | ff42c098b59f | f15670968c18 | 1002 | 1737 |
| EFH_M0_neftenbach | 8ee3bc77f8a5 | 9b5d18eda071 | 1002 | 1737 |
| EFH_M0_richterswil | 18d684f752bd | ebe9807b1088 | 1002 | 1737 |
| EFH_M1_bassersdorf | 05d2777f3c16 | 9fc27f2017b1 | 1012 | 1754 |
| EFH_M1_duernten | d7b36ee60392 | 9a1b47250f86 | 1012 | 1754 |
| EFH_M1_elgg | f1801360722c | 13c4e8842eef | 1012 | 1754 |
| EFH_M1_embrach | 55bfab7133dc | 25dfb7a3f33e | 1012 | 1754 |
| EFH_M1_neftenbach | 9be7c32b2b6e | c212e0a03eee | 1012 | 1754 |
| EFH_M1_richterswil | 3d125c0011ba | f3d3edc4153e | 1012 | 1754 |
| EFH_M2_bassersdorf | 567735b63ba1 | a02e1b2437ae | 1088 | 1911 |
| EFH_M2_duernten | db9dbab969a1 | f6e72df3d19e | 1088 | 1911 |
| EFH_M2_elgg | 2f2f04f3e733 | 2f5c1db8cf78 | 1088 | 1911 |
| EFH_M2_embrach | 4777a472b261 | 45a4e10244ff | 1088 | 1911 |
| EFH_M2_neftenbach | 469562054854 | 94bcc269cc00 | 1088 | 1911 |
| EFH_M2_richterswil | a2d8cedd0a56 | 06dc638887ef | 1088 | 1911 |
| EFH_M3_bassersdorf | eafc8631e80e | 2c30688a6a12 | 1181 | 2023 |
| EFH_M3_duernten | 3c7b2df561a6 | 4d29a66358a7 | 1181 | 2023 |
| EFH_M3_elgg | bc97e1bb9c03 | bb96f8d6c29b | 1181 | 2023 |
| EFH_M3_embrach | 8cef6b85e567 | 8d9682a476a7 | 1181 | 2023 |
| EFH_M3_neftenbach | bb93b2d873fe | 39714db92189 | 1181 | 2023 |
| EFH_M3_richterswil | 9f58b1e0f949 | 9b766205ef42 | 1181 | 2023 |
| EFH_M4_bassersdorf | b14f267729f4 | 7053ac8edc6e | 1096 | 1905 |
| EFH_M4_duernten | 40853d949ebc | 450387c56a03 | 1096 | 1905 |
| EFH_M4_elgg | 7ebbacbec5e2 | 4ed07172e1fa | 1096 | 1905 |
| EFH_M4_embrach | c65eba3dc8d8 | a4bdea351f0f | 1096 | 1905 |
| EFH_M4_neftenbach | 83a328bdb538 | ecb8bd3a2949 | 1096 | 1905 |
| EFH_M4_richterswil | 5bb77a5860f6 | 9626bff79979 | 1096 | 1905 |

## Weitere Belege (30.11.2026)
- vergleich-30 --b gegen Python: vorher (main da7818e) und nachher (map1) dieselbe Zeile: V1 1213/1349 gleich, in Schranke 1214/1349, gekippt 0, fehlend 135, mehr 35, Hinweise 237/237; V2 1200/1349, in Schranke 1214/1349, gekippt 0; B 1254 Urteile, verletzt 88, Zustände 851, «gleich wie Stand 5/30» (auch auf main, der gespeicherte Stand b-30.json ist älter als D18/BL.1). M0 4.8/5.2 s (vorher 5.3/6.0 s).
- B(v051) r1–r3 mit den Zonendateien `<lokal>/daten/tsi/p1-v051-bl1/zonen/r{1,2,3}` neu gerechnet (`test/soll/b-v034.mjs`) und mit den Paketen vom 30.11. verglichen: Urteile 1269/1269, 1274/1274, 1269/1269 gleich; R3, Zustände, offen gleich; einziger Unterschied in 90/90 Paketen der Hinweis «Höhenbezug angenommen LN02 (IFC nennt keinen)» aus TS.H2 (855d058, schon auf main, nicht MAP.1). A ist ebenfalls gleich (v2 1249/1249), also bleibt A gegen B(v051) 0/0/0.
- Erster Lauf mit Pfaden `a/rdfs:subClassOf*`: Urteile gleich, aber M0 19 s (Comunica messen_regeln 16.3 s statt 3.6 s). Darum materialisiert «IFC zu Graph» die Oberklassen als rdf:type (e397a53); Tripel je Modell darum +735 bis +842.
- Tests 17/17, tsc 0 Fehler, bot-beo-pruefen: 64 Begriffe, 0 unbekannt (27 ifc43).
