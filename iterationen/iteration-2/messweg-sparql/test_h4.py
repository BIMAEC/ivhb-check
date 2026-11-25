"""H4: Abgrabung = gestaltetes unter massgebendem Terrain an der Fassade (geo3d:abgrabung).
Haus 10 x 10 m, massgebendes Terrain flach auf 10.0; gestaltetes Terrain nur östlich (x 10 bis 14) auf 8.5, also 1.5 m tiefer.
Aufruf: python tools/dispatcher/test_h4.py"""
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll, tol=1e-6):
    global fehler
    ok = abs(ist - soll) < tol
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist:.4f} (soll {soll})")


def flaeche(x0, y0, x1, y1, z):
    return (f"TIN Z ((({x0} {y0} {z}, {x1} {y0} {z}, {x1} {y1} {z}, {x0} {y0} {z})), "
            f"(({x0} {y0} {z}, {x1} {y1} {z}, {x0} {y1} {z}, {x0} {y0} {z})))")


HAUS = "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))"
MASSG = flaeche(-50, -50, 50, 50, 10.0)
pruefe("Abgrabung östlich 1.5 m", g3.f_abgrabung(HAUS, 3, 0.5, MASSG, flaeche(10, -5, 14, 15, 8.5)), 1.5)
pruefe("Aufschüttung zählt nicht", g3.f_abgrabung(HAUS, 3, 0.5, MASSG, flaeche(10, -5, 14, 15, 11.0)), 0.0)
gc = "GEOMETRYCOLLECTION Z (" + flaeche(10, -5, 14, 15, 9.0) + ", " + flaeche(-4, -5, 0, 15, 8.0) + ")"
pruefe("zwei Flächen, die tiefere zählt", g3.f_abgrabung(HAUS, 3, 0.5, MASSG, gc), 2.0)
try:
    g3.f_abgrabung(HAUS, 3, 0.5, MASSG, flaeche(30, 30, 40, 40, 8.0))
    fehler += 1; print("FEHLER kein gestaltetes Terrain an der Fassade: Wert statt keinem")
except ValueError:
    print("ok     kein gestaltetes Terrain an der Fassade: kein Wert")
print("ok" if not fehler else f"{fehler} Fehler")
