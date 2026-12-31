"""H3: Attika fassadenbündig je Seite über geo3d:buendigLaenge (Länge der Seite höchstens
Toleranz vom Rand des Geschossumrisses). Haus 10 x 10 m, Attika 10 x 6 m (bündig im Westen und Osten über 6 m, im Süden und Norden 2 m
zurück) und eine Attika 0.5 m rundum zurück wie M1; Aufruf: python tools/dispatcher/test_h3.py"""
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll):
    global fehler
    ok = abs(ist - soll) < 1e-6
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist:.4f} (soll {soll})")


A = g3.CRS + "POLYGON ((0 2, 10 2, 10 8, 0 8, 0 2))"
pruefe("Westseite bündig auf 6 m (plus Toleranz an beiden Enden)", g3.f_buendigLaenge("LINESTRING (0 10, 0 0)", A, 0.1), 6.2)
pruefe("Südseite 2 m zurück: nicht bündig", g3.f_buendigLaenge("LINESTRING (0 0, 10 0)", A, 0.1), 0.0)
M1 = g3.CRS + "MULTIPOLYGON (((0.5 0.5, 9.5 0.5, 9.5 9.5, 0.5 9.5, 0.5 0.5)))"
pruefe("M1: 0.5 m rundum zurück, nicht bündig", g3.f_buendigLaenge("LINESTRING (0 10, 0 0)", M1, 0.1), 0.0)
print("ok" if not fehler else f"{fehler} Fehler")
