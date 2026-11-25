"""A8b: grenzt der Rand vor einer Seite an die Strasse (geo3d:anStrasse)? Parzelle 30 x 30 m,
Haus 10 bis 20; Strassengebiet südlich der Parzelle. Aufruf: python tools/dispatcher/test_a8b.py"""
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll):
    global fehler
    ok = ist == soll
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


HAUS = "POLYGON ((10 10, 20 10, 20 20, 10 20, 10 10))"
PARZ = "POLYGON ((0 0, 30 0, 30 30, 0 30, 0 0))"
STR = "GEOMETRYCOLLECTION (POLYGON ((-10 -8, 40 -8, 40 0, -10 0, -10 -8)))"
LEER = "GEOMETRYCOLLECTION ()"
SUED, OST = "LINESTRING (20 10, 10 10)", "LINESTRING (20 20, 20 10)"
a = (500, 0.5, 1.0)
pruefe("Südseite gegen das Strassengebiet", g3.f_anStrasse(SUED, HAUS, PARZ, *a, STR, LEER), True)
pruefe("Ostseite gegen den Nachbarn", g3.f_anStrasse(OST, HAUS, PARZ, *a, STR, LEER), False)
pruefe("Südseite, nur Verkehrsbaulinie auf y 5", g3.f_anStrasse(SUED, HAUS, PARZ, *a, LEER, "GEOMETRYCOLLECTION (LINESTRING (-5 5, 35 5))"), True)
pruefe("Ostseite, Verkehrsbaulinie auf y 5 quert den Streifen nicht", g3.f_anStrasse(OST, HAUS, PARZ, *a, LEER, "GEOMETRYCOLLECTION (LINESTRING (-5 5, 35 5))"), False)
pruefe("ohne Strasse und Linie", g3.f_anStrasse(SUED, HAUS, PARZ, *a, LEER, LEER), False)
print("ok" if not fehler else f"{fehler} Fehler")
