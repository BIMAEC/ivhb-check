"""Z6: unbedeutend rückspringende Gebäudeteile (bis 1.5 m tief, bis ein Fünftel
des Fassadenabschnitts) bleiben in der Fassadenflucht. Test der Funktion geo3d:ohneRuecksprunge an einem Haus 10 x 10 m mit einer Nische
in der Südseite und der Parameter des Rezepts (ivhb.ttl 9.M8, Werte in recht-zh.ttl); Aufruf: python tools/dispatcher/test_z6.py"""
import shapely
from rdflib import Graph
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll):
    global fehler
    ok = ist is not None and abs(ist - soll) < 1e-6
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


def flaeche(wkt):
    return shapely.from_wkt(wkt.split("> ", 1)[-1]).area


def nische(tiefe, breite, x0=4):
    return f"POLYGON ((0 0, {x0} 0, {x0} {tiefe}, {x0 + breite} {tiefe}, {x0 + breite} 0, 10 0, 10 10, 0 10, 0 0))"


pruefe("Nische 1.0 x 1.5 m (15 % der Seite): geschlossen", flaeche(g3.f_ohneRuecksprunge(nische(1.0, 1.5), 1.5, 0.2)), 100.0)
pruefe("Nische 1.5 x 2.0 m (genau Tiefe und Fünftel): geschlossen", flaeche(g3.f_ohneRuecksprunge(nische(1.5, 2.0), 1.5, 0.2)), 100.0)
pruefe("Nische 1.0 x 3.0 m (30 %): bleibt", flaeche(g3.f_ohneRuecksprunge(nische(1.0, 3.0), 1.5, 0.2)), 97.0)
pruefe("Nische 2.0 x 1.5 m (zu tief): bleibt", flaeche(g3.f_ohneRuecksprunge(nische(2.0, 1.5), 1.5, 0.2)), 97.0)
ERKER = "POLYGON ((0 0, 4 0, 4 -1, 5.5 -1, 5.5 0, 10 0, 10 10, 0 10, 0 0))"
pruefe("Erker (nach aussen): bleibt", flaeche(g3.f_ohneRuecksprunge(ERKER, 1.5, 0.2)), 101.5)
pruefe("Erker ohne Vorsprünge, dann Rücksprünge (Reihenfolge der Regel)",
       flaeche(g3.f_ohneRuecksprunge(g3.f_ohneVorspruenge(ERKER, 2.0, 0.5), 1.5, 0.2)), 100.0)

U = g3.CRS + "POLYGON ((0 0, 5 0.00001, 10 0, 10 10, 0 10, 0 0))"
pruefe("ohne Nische: Eingang unverändert (Messwerte byte-gleich)", float(g3.f_ohneRuecksprunge(U, 1.5, 0.2) == U), 1.0)

O = g3.ableitung_graph().parse(g3.RECHT_ZH)
r = list(O.query("""PREFIX ivhb: <http://example.org/ivhb#> PREFIX ivhba: <http://example.org/ivhb-ableitung#>
SELECT ?t ?a WHERE { ivhb:Fassadenflucht ivhba:bestimmtDurch ?rz . ?rz ivhba:ruecksprungTiefe/ivhb:wert ?t ; ivhba:ruecksprungAnteil/ivhb:wert ?a }"""))
pruefe("Rezept: Tiefe aus recht-zh.ttl", float(r[0][0]) if r else None, 1.5)
pruefe("Rezept: Anteil aus recht-zh.ttl", float(r[0][1]) if r else None, 0.2)
print("ok" if not fehler else f"{fehler} Fehler")
