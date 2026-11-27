"""ZA.4 (§ 6 Abs. 2, § 6c Abs. 1 ABV): Erker bis 2 m zählen nicht zur Fassadenflucht, tiefere ganz (vorläufig Projektteam 24.11.,
ZA.4/ZA.4a). Geometrie-Test der Funktionen geo3d:ohneVorspruenge und geo3d:maxAbstand; Aufruf: python tools/dispatcher/test_za4.py"""
import shapely
import geo3d as g3

HAUS = [(0, 0), (10, 0), (10, 10), (0, 10)]


def mit_erker(tiefe: float) -> str:  # Erker 3 m breit an der Westseite (x = 0), y 3..6
    return "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 6, %s 6, %s 3, 0 3, 0 0))" % (-tiefe, -tiefe)


def umriss(tiefe: float) -> shapely.Geometry:
    return shapely.from_wkt(g3._ohne_crs(g3.f_ohneVorspruenge(mit_erker(tiefe), 2.0)))


grenze = shapely.LineString([(-5, -20), (-5, 30)])  # Parzellengrenze 5 m westlich der Hauptfassade
fehler = 0
for tiefe, flaeche, abstand in ((1.5, 100.0, 5.0), (2.0, 100.0, 5.0), (2.5, 107.5, 2.5)):
    u = umriss(tiefe)
    ok = abs(u.area - flaeche) < 1e-6 and abs(u.distance(grenze) - abstand) < 1e-6
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"Erker {tiefe} m: Fläche {u.area:.2f} (soll {flaeche}), Grenzabstand {u.distance(grenze):.2f} (soll {abstand})")
# Rücksprung (nach innen) bleibt
r = shapely.from_wkt(g3._ohne_crs(g3.f_ohneVorspruenge("POLYGON ((0 0, 10 0, 10 10, 0 10, 0 6, 1 6, 1 3, 0 3, 0 0))", 2.0)))
ok = abs(r.area - 97.0) < 1e-6
fehler += not ok
print("ok    " if ok else "FEHLER", f"Rücksprung 1 m bleibt: Fläche {r.area:.2f} (soll 97)")
# Tiefe eines Balkons 2.5 m vor der Fassade
t = g3.f_maxAbstand("POLYGON ((-2.5 3, 0 3, 0 6, -2.5 6, -2.5 3))", "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))")
ok = abs(t - 2.5) < 1e-9
fehler += not ok
print("ok    " if ok else "FEHLER", f"maxAbstand Balkon {t:.2f} (soll 2.5)")
# ZA.4b: Balkone 1.5 m tief, je 4 m breit, an einer 12 m langen Seite
seite = "LINESTRING (0 0, 0 12)"
def balkone(*y):
    return "MULTIPOLYGON (" + ", ".join("((-1.5 %s, 0 %s, 0 %s, -1.5 %s, -1.5 %s))" % (a, a, a + 4, a + 4, a) for a in y) + ")"
for name, teile, soll, verletzt in (("übereinander 4+4", balkone(2, 2), 4.0, False), ("versetzt 4+4", balkone(1, 7), 8.0, True)):
    b_ = g3.f_projektionsLaenge(teile, seite)
    ok = abs(b_ - soll) < 1e-9 and (b_ > 0.5 * 12) == verletzt
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: Projektion {b_:.2f} m (soll {soll}), {'> 6 m: zählt ganz zum Gebäude' if b_ > 6 else 'bis 6 m: vorspringend'}")
# Erker 1.5 m tief an der 10 m langen Westseite: 4 m breit bleibt aus der Fassadenflucht, 6 m breit gehört zum Gebäude
for breit, flaeche in ((4, 100.0), (6, 109.0)):
    u = shapely.from_wkt(g3._ohne_crs(g3.f_ohneVorspruenge("POLYGON ((0 0, 10 0, 10 10, 0 10, 0 %s, -1.5 %s, -1.5 2, 0 2, 0 0))" % (2 + breit, 2 + breit), 2.0, 0.5)))
    ok = abs(u.area - flaeche) < 1e-6
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"Erker {breit} m breit an 10 m: Fläche {u.area:.2f} (soll {flaeche})")
# ZA.4c: Erker 3 m und Balkon 4 m an derselben 12 m langen Seite,
# nebeneinander: zusammen 7 m > 6 m, beide zählen ganz; je allein wären sie unter der Hälfte
erker = "POLYGON ((-1.5 1, 0 1, 0 4, -1.5 4, -1.5 1))"
balkon = "POLYGON ((-1.5 6, 0 6, 0 10, -1.5 10, -1.5 6))"
zusammen = "GEOMETRYCOLLECTION (MULTIPOLYGON (((-1.5 6, 0 6, 0 10, -1.5 10, -1.5 6))), %s)" % erker
for name, teile, soll in (("Erker allein", erker, 3.0), ("Balkon allein", balkon, 4.0), ("Erker + Balkon", zusammen, 7.0)):
    b_ = g3.f_projektionsLaenge(teile, seite)
    ok = abs(b_ - soll) < 1e-9
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: Projektion {b_:.2f} m (soll {soll}), {'> 6 m: zählt ganz zum Gebäude' if b_ > 6 else 'bis 6 m: vorspringend'}")
# ZA.4d: eine Seite nur mit Erker (ohne Platte und Dachteil davor) misst die Regel ivhba:vorsprungRezept auch.
# Haus 10 x 10, Erker 1.5 m tief und 3 m breit an der Westseite: Tiefe 1.5, Breite 3.0, bis 5 m: kein Teil zählt zum Gebäude.
def regel_erker() -> list[tuple]:
    import pyoxigraph as ox
    from rdflib import URIRef
    O = g3.ableitung_graph()
    SH = "http://www.w3.org/ns/shacl#"
    r = next(O.objects(g3.IVHBA.vorsprungRezept, g3.IVHBA.regel))
    q = g3._praefixe(O) + str(next(O.objects(r, URIRef(SH + "construct"))))
    s = ox.Store()
    G, W = g3.GEO3D_IRI, "http://www.opengis.net/ont/geosparql#"
    IV, IA = "http://example.org/ivhb#", str(g3.IVHBA)
    wkt = lambda w: ox.Literal(g3.CRS + w, datatype=ox.NamedNode(W + "wktLiteral"))
    n = ox.NamedNode
    aussen = "GEOMETRYCOLLECTION (%s)" % mit_erker(1.5)
    u = g3.f_ohneVorspruenge(mit_erker(1.5), 2.0, 0.5)
    k, sw = n("urn:k1"), n("urn:k1-w")
    for x in ((k, n("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), n(G + "Baukoerper")), (k, n(G + "umriss"), wkt(g3._ohne_crs(u))),
              (k, n(G + "nr"), ox.Literal("1", datatype=n("http://www.w3.org/2001/XMLSchema#integer"))), (k, n(G + "seite"), sw),
              (sw, n(W + "asWKT"), wkt("LINESTRING (0 10, 0 0)")), (n("urn:fassadenflucht"), n(G + "aussen"), wkt(aussen)),
              (n(IA + "vorsprung"), n(IA + "aufloesung"), ox.Literal("0.001", datatype=n("http://www.w3.org/2001/XMLSchema#decimal")))):
        s.add(ox.Quad(*x))
    for mp in ("MP_Grenzabstand_Streifentiefe", "MP_Vorsprung_Tiefe", "MP_Vorsprung_Anteil"):
        w = next(O.objects(URIRef(IA + mp), URIRef(IV + "wert")))
        s.add(ox.Quad(n(IA + mp), n(IV + "wert"), ox.Literal(str(w), datatype=n(str(w.datatype)))))
    return [(x.predicate.value.split("#")[-1], x.object.value) for x in s.query(q, custom_functions=g3._oxigraph_funktionen())]
z = dict(regel_erker())
ok = abs(float(z.get("vorsprung", -1)) - 1.5) < 1e-9 and abs(float(z.get("vorsprungBreite", -1)) - 3.0) < 1e-9 and "vorsprungTeil" not in z
fehler += not ok
print("ok    " if ok else "FEHLER", f"Regel, Seite nur mit Erker: {z} (soll vorsprung 1.5, vorsprungBreite 3.0, kein vorsprungTeil)")
print("ok" if not fehler else f"{fehler} Fehler")
