"""ZA.6d: Verkehrsbaulinien aus GIS-ZH (D.8) sind so gerichtet, dass die wirksame Seite (die Strasse)
links liegt, wie geo3d:baulinienAbstand es annimmt. Prüft an den 6 Umgebungsdateien: an jeder Linie, die näher als 30 m an der
Testparzelle liegt, liegt die nächste bestehende Strassenachse (AV, status real) dort links. Dazu: die Linien des Viewer-Laufs sind eine Teilmenge, gleich gerichtet.
Aufruf (im Ordner tools/dispatcher): python test_za6d.py
"""
import json

import shapely
import shapely.ops
from shapely.geometry import LineString, MultiLineString, Polygon

import geo3d as g3
import messwerte_sparql as m

GEMEINDEN = ["bassersdorf", "duernten", "elgg", "embrach", "neftenbach", "richterswil"]


def links(L: LineString, p) -> bool:
    c = list(L.coords)
    _, a, b = min(((LineString([a, b]).distance(p), a, b) for a, b in zip(c, c[1:])), key=lambda x: x[0])
    return (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]) > 0


fehler = geprueft = 0
for gem in GEMEINDEN:
    d = json.load(open(m.REPO / "experiments/runs/testmodelle-it2" / f"PARZELLE_{gem}_umgebung.json", encoding="utf-8"))
    achsen = MultiLineString([l for a in d["strassenachsen"] if a.get("status") == "real" for l in a["linien"]])  # projektierte nicht
    par = shapely.union_all([Polygon(r[0], r[1:]) for r in d["parzelle"]["polygone"]])
    neu = m.verkehrsbaulinien_aus_umgebung(f"EFH_M0_{gem}")
    alt = m.verkehrsbaulinien_aus_lauf(f"EFH_M0_{gem}")
    if not set(alt) <= set(neu):
        fehler += 1; print("FEHLER", gem, "Lauf-Linien nicht gleich in D.8")
    for w in neu:
        L = shapely.force_2d(g3._g(w))
        if L.distance(par) > 30:
            continue
        q = shapely.ops.nearest_points(L, par)[0]
        a = shapely.ops.nearest_points(achsen, q)[0]
        geprueft += 1
        if not links(L, a):
            fehler += 1; print("FEHLER", gem, f"Achse rechts der Linie (Länge {L.length:.1f} m)")
print(f"{geprueft} Linien geprüft;", "ok" if not fehler and geprueft else f"{fehler} Fehler")
