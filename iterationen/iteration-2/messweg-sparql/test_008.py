"""Tests zu Vorlage 008 (Fassadenflucht als Baukasten-Operation, Fassadenlinie geo3d:aufTerrain), ohne Modell.
Aufruf: python test_008.py   (gibt «ok» aus oder bricht mit AssertionError ab)
"""
import numpy as np

import baukasten as bk
import geo3d as g


def quader(x0, y0, x1, y1, z0=0.0, z1=3.0, gid="w"):
    """Quader als Dreiecksnetz (12 Dreiecke)."""
    V = np.array([[x, y, z] for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], dtype=float)
    F = np.array([[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
                  [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]])
    return bk.Netz(gid, "IfcWall", V, F)


def test_fassadenflucht():
    # vier Wände 0.3 m dick um ein Haus 10 x 8 m, eine Wand 2 cm zu lang (Kerbe/Spitze am Stoss), dazu ein innerer Ring 4 x 4 m
    w = [quader(0, 0, 10.02, 0.3, gid="s"), quader(9.7, 0, 10, 8, gid="o"), quader(0, 7.7, 10, 8, gid="n"), quader(0, 0, 0.3, 8, gid="w"),
         quader(3, 2, 7, 2.2, gid="i1"), quader(3, 5.8, 7, 6, gid="i2"), quader(3, 2, 3.2, 6, gid="i3"), quader(6.8, 2, 7, 6, gid="i4")]
    r = bk.op_fassadenflucht(w, 0.05, 0.05, 5.0)
    assert r["ok"] and len(r["aussen"]) == 1 and len(r["innen"]) == 1, r
    u = r["aussen"][0]
    # 10 x 8 = 80; die 2 cm Spitze wird beim Vereinfachen (0.05 m) über die ganze Ostseite verschliffen: + 0.02 * 8 / 2 = 0.08
    # (gleiches Verhalten wie im Messdienst, Verfahren unverändert übernommen)
    assert abs(u.area - 80.08) < 1e-6, u.area
    assert abs(r["innen"][0].area - 16.0) < 1e-6
    assert len(bk.seiten(u)) in (4, 6), len(bk.seiten(u))
    # Mindestfläche: ein kleiner Ring fällt weg
    assert bk.op_fassadenflucht([quader(0, 0, 1, 1)], 0.05, 0.05, 5.0)["aussen"] == []


def test_auf_terrain():
    # Terrain: Ebene z = 500 + 0.1 e + 0.05 n über einem Raster (Delaunay), Seite schräg darüber
    P = [(e, n, 500 + 0.1 * e + 0.05 * n) for e in range(0, 21, 2) for n in range(0, 21, 2)]
    tw = g.terrain_tin(P)
    seite = g.CRS + "LINESTRING (1.3 2.7, 17.9 15.1)"
    fl = g.f_aufTerrain(seite, tw, 0.5)
    L = g.lies_punkte(fl)
    assert np.allclose(L[:, 2], 500 + 0.1 * L[:, 0] + 0.05 * L[:, 1], atol=1e-9)   # auf der Ebene
    assert np.allclose(L[0, :2], [1.3, 2.7]) and np.allclose(L[-1, :2], [17.9, 15.1])
    # Knicke: eine Ebene hat keine, aber die Kanten des TIN geben Eckpunkte; Eckpunkte sind entlang der Seite geordnet
    s = np.hypot(L[:, 0] - 1.3, L[:, 1] - 2.7)
    assert np.all(np.diff(s) > 0)
    # Fassadenhöhe über der Linie = über dem TIN lotrecht darunter (alte Funktion maxUeber)
    pts = g.CRS + "MULTIPOINT Z (" + ", ".join(f"({e} {n} {510 + e * 0.01})" for e, n, _ in L[::3]) + ")"
    assert abs(g.f_maxUeberLinie(pts, fl) - g.f_maxUeber(pts, tw)) < 1e-9


def test_auf_terrain_knick():
    # Terrain mit Knick (Dach-Form): z = 500 + |e - 10|; die Linie muss am Knick e = 10 einen Eckpunkt haben
    P = [(e, n, 500 + abs(e - 10)) for e in range(0, 21, 2) for n in (0, 10)]
    tw = g.terrain_tin(P)
    fl = g.f_aufTerrain(g.CRS + "LINESTRING (1 5, 19 5)", tw, 50.0)   # grosser Probeabstand: nur Kanten und Enden
    L = g.lies_punkte(fl)
    assert any(abs(e - 10) < 1e-9 for e in L[:, 0]), L[:, 0]
    assert np.allclose(L[:, 2], 500 + np.abs(L[:, 0] - 10), atol=1e-9)


def test_ring_fester_start():
    # 008.R: Ergebnis unabhängig von der Reihenfolge der Netze; Ring beginnt beim kleinsten e (Gleichstand: kleinstes n)
    w = [quader(0, 0, 10.02, 0.3, gid="s"), quader(9.7, 0, 10, 8, gid="o"), quader(0, 7.7, 10, 8, gid="n"), quader(0, 0, 0.3, 8, gid="w")]
    a = bk.op_fassadenflucht(w, 0.05, 0.05, 5.0)["aussen"][0]
    b = bk.op_fassadenflucht(w[::-1], 0.05, 0.05, 5.0)["aussen"][0]
    assert list(a.exterior.coords) == list(b.exterior.coords)
    k = list(bk.ring_ab_festem_punkt(a).exterior.coords)
    assert k[0] == min(k[:-1]) and k[0] == k[-1]
    from shapely.geometry import Polygon
    r = bk.ring_ab_festem_punkt(Polygon([(2, 1), (3, 0), (2, 0), (0, 1)]))
    assert list(r.exterior.coords)[0] == (0.0, 1.0)


if __name__ == "__main__":
    test_ring_fester_start()
    test_fassadenflucht()
    test_auf_terrain()
    test_auf_terrain_knick()
    print("ok")
