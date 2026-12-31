"""FR.1: Firstrichtung aus dem Dach, sonst die Längsachse; Winkel zu Grenze, Strasse und Himmelsrichtung.
Richtungen als Achse in Grad ab Norden im Uhrzeigersinn, [0, 180). Aufruf: python tools/dispatcher/test_fr1.py"""
import numpy as np

import geo3d as g3

fehler = 0


def pruefe(name, ist, soll, tol=1e-6):
    global fehler
    ok = (ist is None and soll is None) or (ist is not None and soll is not None and abs(ist - soll) <= tol)
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


def tin(*dreiecke):
    return g3.tin_wkt(np.array(dreiecke, dtype=float))


def fehlt(f, *a):
    try:
        return f(*a)
    except ValueError:
        return None


# Satteldach 10 x 8 m, First auf y = 4 in Richtung Ost-West (90°), Traufe 6 m, First 8 m: zwei Flächen nach Süd und Nord
S = [[0, 0, 6], [10, 0, 6], [10, 4, 8]], [[0, 0, 6], [10, 4, 8], [0, 4, 8]]
N = [[0, 4, 8], [10, 4, 8], [10, 8, 6]], [[0, 4, 8], [10, 8, 6], [0, 8, 6]]
pruefe("Satteldach First Ost-West", g3.f_firstRichtung(tin(*S, *N), 5, 75, 0.5), 90.0)
# derselbe Grundriss um 30° gedreht: First 120°
c, s = np.cos(np.radians(-30)), np.sin(np.radians(-30))
dreh = lambda d: [[x * c - y * s, x * s + y * c, z] for x, y, z in d]
pruefe("Satteldach gedreht 30°", g3.f_firstRichtung(tin(*[dreh(d) for d in (*S, *N)]), 5, 75, 0.5), 120.0, 1e-4)
# Walmdach quadratisch (vier gleiche Flächen): Fallrichtungen heben sich auf, kein Wert
W = [[0, 0, 0], [8, 0, 0], [4, 4, 3]], [[8, 0, 0], [8, 8, 0], [4, 4, 3]], [[8, 8, 0], [0, 8, 0], [4, 4, 3]], [[0, 8, 0], [0, 0, 0], [4, 4, 3]]
pruefe("Walmdach quadratisch: nicht eindeutig", fehlt(g3.f_firstRichtung, tin(*W), 5, 75, 0.5), None)
pruefe("Flachdach: keine geneigte Fläche", fehlt(g3.f_firstRichtung, tin([[0, 0, 6], [10, 0, 6], [10, 8, 6]]), 5, 75, 0.5), None)
# Längsachse: Haus 10 x 8 entlang x, und 8 x 12 entlang y
pruefe("Längsachse 10 x 8", g3.f_laengsRichtung("POLYGON ((0 0, 10 0, 10 8, 0 8, 0 0))"), 90.0)
pruefe("Längsachse 8 x 12", g3.f_laengsRichtung("POLYGON ((0 0, 8 0, 8 12, 0 12, 0 0))"), 0.0)
# Winkel zwischen Achsen
pruefe("Winkel 89 / 92", g3.f_winkel(89, 92), 3.0)
pruefe("Winkel 1 / 179", g3.f_winkel(1, 179), 2.0)
pruefe("Winkel 0 / 90", g3.f_winkel(0, 90), 90.0)
# Winkel zum nächsten Abschnitt: Parzelle mit schräger Südgrenze (Richtung 80°), Haus nahe am Süden
PARZ = "POLYGON ((0 0, 30 5.29, 30 40, 0 40, 0 0))"  # Südgrenze: atan2(30, 5.29) = 80.0°
HAUS = "POLYGON ((10 6, 20 6, 20 14, 10 14, 10 6))"
pruefe("Winkel First 90 zur Südgrenze 80", g3.f_winkelZurNaechsten(90, HAUS, PARZ), 10.0, 0.01)
pruefe("Winkel First 80 zur Südgrenze 80", g3.f_winkelZurNaechsten(80, HAUS, PARZ), 0.0, 0.01)
pruefe("Winkel zur nächsten Linie in einer Sammlung", g3.f_winkelZurNaechsten(0, HAUS, "GEOMETRYCOLLECTION (LINESTRING (0 -5, 30 -5), LINESTRING (25 0, 25 40))"), 0.0)
# Höhenlinie: Terrain steigt nach Norden (10 %), Höhenlinie Ost-West (90°); flach: kein Hang
T = lambda f: g3.CRS + "TIN Z (" + ", ".join(f"(({a} {b} {f(a, b)}, {c} {d} {f(c, d)}, {e} {g} {f(e, g)}, {a} {b} {f(a, b)}))"
                                       for (a, b), (c, d), (e, g) in [((-50, -50), (50, -50), (50, 50)), ((-50, -50), (50, 50), (-50, 50))]) + ")"
pruefe("Höhenlinie bei Hang nach Norden", g3.f_hoehenlinie(T(lambda x, y: 0.1 * y), HAUS, 3, 0.05), 90.0, 1e-6)
pruefe("Höhenlinie bei Hang nach Osten", g3.f_hoehenlinie(T(lambda x, y: 0.1 * x), HAUS, 3, 0.05), 0.0, 1e-6)
pruefe("flaches Terrain: kein Hang", fehlt(g3.f_hoehenlinie, T(lambda x, y: 0.01 * x), HAUS, 3, 0.05), None)
print("ok" if not fehler else f"{fehler} Fehler")
