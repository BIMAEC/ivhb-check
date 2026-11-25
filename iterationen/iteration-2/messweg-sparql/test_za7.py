"""ZA.7: Dachneigung als Mittel der geneigten Dachflächen (geo3d:dachNeigung), dazu Schrägdach über den
Anteil geneigter Fläche (geo3d:geneigtAnteil). Satteldach 35° auf 10 x 10 m, mit und ohne flachen Teil; Aufruf: python tools/dispatcher/test_za7.py"""
import math
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll, tol=1e-6):
    global fehler
    ok = abs(ist - soll) < tol
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist:.4f} (soll {soll})")


def tin(*dreiecke):
    return "TIN Z (" + ", ".join("((" + ", ".join(f"{x} {y} {z}" for x, y, z in d + d[:1]) + "))" for d in dreiecke) + ")"


h = 5 * math.tan(math.radians(35))
SATTEL = [((0, 0, 0), (10, 0, 0), (10, 5, h)), ((0, 0, 0), (10, 5, h), (0, 5, h)),
          ((0, 10, 0), (0, 5, h), (10, 5, h)), ((0, 10, 0), (10, 5, h), (10, 10, 0))]
FLACH = [((10, 0, 0), (20, 0, 0), (20, 10, 0)), ((10, 0, 0), (20, 10, 0), (10, 10, 0))]
gc = "GEOMETRYCOLLECTION Z (" + tin(*SATTEL) + ")"
pruefe("Satteldach 35°: Neigung", g3.f_dachNeigung(gc, 10, 80), 35.0)
pruefe("Satteldach 35°: Anteil geneigt", g3.f_geneigtAnteil(gc, 10, 80), 1.0)
gc2 = "GEOMETRYCOLLECTION Z (" + tin(*SATTEL) + ", " + tin(*FLACH) + ")"
pruefe("mit flachem Anbau: Neigung nur der geneigten Flächen", g3.f_dachNeigung(gc2, 10, 80), 35.0)
a = 100 / math.cos(math.radians(35))
pruefe("mit flachem Anbau: Anteil geneigt", g3.f_geneigtAnteil(gc2, 10, 80), a / (a + 100))
try:
    g3.f_dachNeigung("GEOMETRYCOLLECTION Z (" + tin(*FLACH) + ")", 10, 80)
    fehler += 1; print("FEHLER Flachdach: Wert statt keinem")
except ValueError:
    print("ok     Flachdach: keine Neigung (kein Wert)")
print("ok" if not fehler else f"{fehler} Fehler")
