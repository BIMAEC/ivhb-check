"""QR.4 (QR.1 M5, Rest): Sollwert-Tests für Module ohne Test: dispatcher, linien_terrain, varianten, r0r3_pyshacl.
Jeder Sollwert ist von Hand gerechnet (Kommentar daneben). Keine Wirkung auf Messwerte, Urteile oder den Spielfall.
Aufruf (im Ordner tools/dispatcher): python test_qr4_soll.py
"""
import json
import math
import tempfile
from decimal import Decimal
from pathlib import Path

import numpy as np
from rdflib import Graph, Literal, Namespace, URIRef, BNode

import dispatcher as d
import linien_terrain as lt
import varianten as v
import r0r3_pyshacl as r

n = 0


def ok(bed, text):
    global n
    assert bed, text
    n += 1


# ---- dispatcher.ist_wert: Rundung nach ivhba:aufloesung, kaufmännisch (ROUND_HALF_UP), Datentyp xsd:decimal
ok(d.ist_wert(2.345, 0.01).value == Decimal("2.35"), "2.345 auf 0.01 → 2.35")
ok(d.ist_wert(2.344, 0.01).value == Decimal("2.34"), "2.344 auf 0.01 → 2.34")
ok(d.ist_wert(-0.125, 0.01).value == Decimal("-0.13"), "−0.125 auf 0.01 → −0.13 (halb weg von 0)")
ok(d.ist_wert(7.25, 0.1).value == Decimal("7.3"), "7.25 auf 0.1 → 7.3")
ok(d.ist_wert(1.5, None).value == Decimal("1.5"), "ohne Auflösung unverändert")
ok(str(d.ist_wert(1.0, 0.01).datatype).endswith("#decimal"), "Datentyp xsd:decimal")

# ---- dispatcher.binde: $this → ?this, VALUES am Ende
ok(d.binde("SELECT ?x WHERE { $this ivhb:a ?x }", "urn:f") == "SELECT ?x WHERE { ?this ivhb:a ?x }\nVALUES ?this { <urn:f> }", "binde")

# ---- dispatcher.prefixe: nur benannte Präfixe
g = Graph(bind_namespaces="none")
g.bind("ivhb", "http://example.org/ivhb#")
ok(d.prefixe(g) == "PREFIX ivhb: <http://example.org/ivhb#>\n", "prefixe")

# ---- dispatcher.zahl: Literal, Messparameter mit ivhb:wert, Vorgabe, Fehler ohne Wert
IVHB = Namespace("http://example.org/ivhb#")
O = Graph()
mp, leer = URIRef("urn:mp"), URIRef("urn:leer")
O.add((mp, IVHB.wert, Literal(Decimal("0.4"))))
ok(d.zahl(O, Literal(3)) == 3.0, "Literal 3 → 3.0")
ok(d.zahl(O, mp) == 0.4, "Messparameter → 0.4")
ok(d.zahl(O, None, 2.5) == 2.5, "ohne Wert die Vorgabe")
try:
    d.zahl(O, leer)
    ok(False, "Messparameter ohne Wert muss scheitern")
except ValueError:
    ok(True, "")

# ---- dispatcher.gis_aus_lauf: Proben ohne Doppel (auf 1 cm), erste Parzellenfläche und erstes hoeheMin
lauf = {"laeufe": {"A-G1": {"x": {"proben": [{"e": 1.001, "n": 2.0, "h": 400}, {"e": 1.004, "n": 2.0, "h": 401}, {"e": 3, "n": 4, "h": 402}],
                                  "terrain": {"hoeheMin": 399.5}, "parzellenFlaecheM2": 812.5},
                            "y": {"parzellenFlaecheM2": 1.0, "terrain": {"hoeheMin": 1.0}}}}}
with tempfile.TemporaryDirectory() as t:
    p = Path(t) / "lauf.json"
    p.write_text(json.dumps(lauf), encoding="utf-8")
    punkte, flaeche, hmin = d.gis_aus_lauf(str(p))
ok(punkte == [[1.001, 2.0, 400.0], [3.0, 4.0, 402.0]], f"Proben: 1.001 und 1.004 sind auf 1 cm gleich: {punkte}")
ok(flaeche == 812.5 and hmin == 399.5, "erste Fläche 812.5, erstes hoeheMin 399.5")

# ---- linien_terrain.verdichte: alle 0.5 m, Ecken bleiben
a = lt.verdichte([(0, 0), (1, 0), (1, 0.3)])
ok(a.tolist() == [[0, 0], [0.5, 0], [1, 0], [1, 0.3]], f"verdichte: {a.tolist()}")

# ---- linien_terrain.auf_terrain: Ebene z = 400 + 0.1 e + 0.2 n auf dem 0.5-m-Raster; baryzentrisch ist auf einer Ebene exakt
ee, nn = np.meshgrid(np.arange(0.25, 10, 0.5), np.arange(0.25, 10, 0.5))
P = np.column_stack([ee.ravel(), nn.ravel(), 400 + 0.1 * ee.ravel() + 0.2 * nn.ravel()])
xy = np.array([[3.1, 4.7], [5.0, 5.0], [50.0, 50.0]])
z = lt.auf_terrain(xy, P)
ok(abs(z[0] - (400 + 0.31 + 0.94)) < 1e-9 and abs(z[1] - 401.5) < 1e-9, f"auf_terrain Ebene: {z}")
ok(math.isnan(z[2]), "ausserhalb des Rasters NaN")

# ---- linien_terrain.Raster.bilinear: dieselbe Ebene, Zellmitten x.25/x.75
R = lt.Raster(P)
ok(abs(R.bilinear(3.1, 4.7) - 401.25) < 1e-9, "bilinear auf der Ebene exakt")
ok(math.isnan(R.bilinear(-5, -5)), "ohne Nachbarn NaN")

# ---- linien_terrain.gitter: jeder 4. Punkt (2 m), Ursprung in der Zellmitte
G = lt.gitter(P, 0, 0, 4, 2)
ok(G["e0"] == 0.25 and G["n0"] == 0.25 and G["schritt"] == 2.0, f"gitter Ursprung {G['e0']}, {G['n0']}")
ok(len(G["zeilen"]) == 2 and len(G["zeilen"][0]) == 3 and G["zeilen"][0][0] == round(400 + 0.025 + 0.05, 2), f"gitter {G['zeilen']}")

# ---- linien_terrain.linien: Grenzen aller Ringe, Abstandslinien nur in Kraft
u = {"liegenschaften": [{"nummer": "12", "eigene": True, "polygone": [[[[0, 0], [1, 0], [1, 1]]]]}, {"nummer": "13", "polygone": [[[[2, 2], [3, 3]]]]}],
     "abstandslinien": {"ebenen": {
         "wald": {"art": "waldabstandslinie", "status": "inKraft", "linien": [{"eigenschaften": {"objid": "W1"}, "linien": [[[0, 5], [9, 5]]]}]},
         "alt": {"art": "baulinie", "status": "aufgehoben", "linien": [{"eigenschaften": {"objid": "B1"}, "linien": [[[0, 0], [1, 1]]]}]}}}}
L = lt.linien(u)
ok([(x["art"], x["id"]) for x in L] == [("grenzeEigene", "12:0:0"), ("grenze", "13:0:0"), ("waldabstandslinie", "W1:0")], f"linien {L}")
ok(L[2]["quelle"] == "wald" and L[2]["pkt"] == [(0, 5), (9, 5)], "Quelle und Punkte der Abstandslinie")

# ---- varianten.lauf_zu: jüngster Terrainproben-Lauf, sonst der jüngste
with tempfile.TemporaryDirectory() as t:
    v.LAEUFE = Path(t)
    for f in ["M_2026-11-01.json", "M_2026-11-02_terrainproben.json", "M_2026-11-03.json", "N_2026-11-01.json", "N_2026-11-05.json"]:
        (Path(t) / f).write_text("{}", encoding="utf-8")
    ok(v.lauf_zu("M").name == "M_2026-11-02_terrainproben.json", "M: Terrainproben vor jüngerem Lauf")
    ok(v.lauf_zu("N").name == "N_2026-11-05.json", "N: ohne Terrainproben der jüngste")
    ok(v.lauf_zu("X") is None, "X: kein Lauf")

# ---- r0r3_pyshacl.erwartungen: liest die Liste aus spielfall.mjs (Stichproben)
e, r3 = r.erwartungen()
ok(("WA1", "waldAbstand", 30.0, True) in e and ("PB1", "baumassenziffer", 1.5, True) in e, "erwartungen: WA1, PB1")
ok(any(x.startswith("AG3: Abgrabung") for x in r3), "erwartungen: R3 AG3")
# ---- r0r3_pyshacl.regeln: nach sh:order aufsteigend, jeder Wert einmal (QR.2)
rs = r.regeln(r.lade())
ordn = [o for o, _, _ in rs]
ok(ordn == sorted(ordn) and len(set(ordn)) == len(ordn), "regeln: sh:order aufsteigend und eindeutig")
ok(rs[0][1].startswith("R0a ") and len(rs) >= 52, f"regeln: zuerst R0a, {len(rs)} Regeln")

print(f"QR.4 Sollwerte: {n} von {n} ok")
