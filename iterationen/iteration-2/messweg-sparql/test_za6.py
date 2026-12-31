"""ZA.6: Abstand der Gebäudeseiten zur Verkehrsbaulinie, vorzeichen-
behaftet (negativ = Eindringtiefe zur Strasse hin). Test der Funktion geo3d:baulinienAbstand und der Regel ivhba:baulinienAbstandRezept
an einem Haus 10 x 10 m; Aufruf: python tools/dispatcher/test_za6.py"""
import geo3d as g3

fehler = 0


def pruefe(name, ist, soll):
    global fehler
    ok = ist is not None and abs(ist - soll) < 1e-6
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


HAUS = "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))"
NORD = "LINESTRING (0 10, 10 10)"
# Linie y = 12 nach Osten: links (Norden) liegt die Strasse
pruefe("Haus 2 m hinter der Linie", g3.f_baulinienAbstand(HAUS, "LINESTRING (-10 12, 20 12)"), 2.0)
pruefe("Haus 1.5 m über die Linie (y = 8.5)", g3.f_baulinienAbstand(HAUS, "LINESTRING (-10 8.5, 20 8.5)"), -1.5)
pruefe("Seite ganz auf der Strassenseite", g3.f_baulinienAbstand(NORD, "LINESTRING (-10 8.5, 20 8.5)"), -1.5)
pruefe("Seite hinter der Linie", g3.f_baulinienAbstand(NORD, "LINESTRING (-10 12, 20 12)"), 2.0)
pruefe("Linie umgedreht (Strasse im Süden): Haus ganz auf der Strassenseite", g3.f_baulinienAbstand(HAUS, "LINESTRING (20 12, -10 12)"), -12.0)


def regel(linie: str) -> dict:
    import pyoxigraph as ox
    from rdflib import URIRef
    O = g3.ableitung_graph()
    r = next(O.objects(g3.IVHBA.baulinienAbstandRezept, g3.IVHBA.regel))
    q = g3._praefixe(O) + str(next(O.objects(r, URIRef("http://www.w3.org/ns/shacl#construct"))))
    s = ox.Store()
    n = ox.NamedNode
    G, W, IA, IV = g3.GEO3D_IRI, "http://www.opengis.net/ont/geosparql#", str(g3.IVHBA), "http://example.org/ivhb#"
    wkt = lambda w: ox.Literal(g3.CRS + w, datatype=n(W + "wktLiteral"))
    k = n("urn:k1")
    s.add(ox.Quad(k, n("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), n(G + "Baukoerper")))
    s.add(ox.Quad(k, n(G + "umriss"), wkt(HAUS)))
    for name, w in (("S", "LINESTRING (10 0, 0 0)"), ("O", "LINESTRING (10 10, 10 0)"), ("N", "LINESTRING (0 10, 10 10)"), ("W", "LINESTRING (0 0, 0 10)")):
        s.add(ox.Quad(k, n(G + "seite"), n("urn:s" + name)))
        s.add(ox.Quad(n("urn:s" + name), n(W + "asWKT"), wkt(w)))
    s.add(ox.Quad(n("urn:l"), n("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), n(IA + "Verkehrsbaulinie")))
    s.add(ox.Quad(n("urn:l"), n(W + "hasGeometry"), n("urn:lg")))
    s.add(ox.Quad(n("urn:lg"), n(W + "asWKT"), wkt(linie)))
    s.add(ox.Quad(n(IV + "baulinienAbstand"), n(IA + "aufloesung"), ox.Literal("0.001", datatype=n("http://www.w3.org/2001/XMLSchema#decimal"))))
    return {x.subject.value[-1]: float(x.object.value) for x in s.query(q, custom_functions=g3._oxigraph_funktionen())}


# Gegenseite: Baulinie jenseits der Strasse (y = 25, Strasse im Süden, y 15..25); das Haus liegt «links», schneidet sie aber nicht
pruefe("Mit Umriss, Haus hinter der Baulinie der Gegenseite", g3.f_baulinienAbstand(NORD, "LINESTRING (20 25, -10 25)", HAUS), 15.0)
pruefe("Mit Umriss, Haus schneidet die Linie", g3.f_baulinienAbstand(NORD, "LINESTRING (-10 8.5, 20 8.5)", HAUS), -1.5)
z = regel("LINESTRING (20 25, -10 25)")
pruefe("Regel, Baulinie der Gegenseite: Nord", z.get("N"), 15.0)
z = regel("LINESTRING (-10 12, 20 12)")
pruefe("Regel, Linie 2 m vor der Nordseite: Nord", z.get("N"), 2.0)
pruefe("Regel, Linie 2 m vor der Nordseite: Süd", z.get("S"), 12.0)
z = regel("LINESTRING (-10 8.5, 20 8.5)")
pruefe("Regel, Linie 1.5 m im Haus: Nord", z.get("N"), -1.5)
pruefe("Regel, Linie 1.5 m im Haus: Ost (schneidet)", z.get("O"), -1.5)
pruefe("Regel, Linie 1.5 m im Haus: Süd", z.get("S"), 8.5)
# ZA.6 Teil 2 (§ 265 Abs. 1, § 267 PBG): Strassenabstand je Seite zum angrenzenden Strassengebiet, nur ohne Verkehrsbaulinie.
# Parzelle 0..20 x -5..14, Strasse ab y = 14 (grenzt an): Nordseite 4.0; Strasse ab y = 15 (1 m weg, > 0.5): kein Wert; mit Linie: kein Wert.
def regel_strasse(strasse: str, linie: bool) -> dict:
    import pyoxigraph as ox
    from rdflib import URIRef
    O = g3.ableitung_graph()
    r = next(O.objects(g3.IVHBA.strassenAbstandRezept, g3.IVHBA.regel))
    q = g3._praefixe(O) + str(next(O.objects(r, URIRef("http://www.w3.org/ns/shacl#construct"))))
    s = ox.Store(); n = ox.NamedNode
    G, W, IA, IV = g3.GEO3D_IRI, "http://www.opengis.net/ont/geosparql#", str(g3.IVHBA), "http://example.org/ivhb#"
    T = n("http://www.w3.org/1999/02/22-rdf-syntax-ns#type")
    wkt = lambda w: ox.Literal(g3.CRS + w, datatype=n(W + "wktLiteral"))
    dez = lambda x: ox.Literal(x, datatype=n("http://www.w3.org/2001/XMLSchema#decimal"))
    k = n("urn:k1")
    s.add(ox.Quad(k, T, n(G + "Baukoerper")))
    for name, w in (("S", "LINESTRING (10 0, 0 0)"), ("N", "LINESTRING (0 10, 10 10)")):
        s.add(ox.Quad(k, n(G + "seite"), n("urn:s" + name))); s.add(ox.Quad(n("urn:s" + name), n(W + "asWKT"), wkt(w)))
    for x, typ, w in (("urn:p", "AVParzelle", "POLYGON ((-5 -5, 20 -5, 20 14, -5 14, -5 -5))"), ("urn:g", "Strassengebiet", strasse)) + ((("urn:l", "Verkehrsbaulinie", "LINESTRING (-10 12, 20 12)"),) if linie else ()):
        s.add(ox.Quad(n(x), T, n(IA + typ))); s.add(ox.Quad(n(x), n(W + "hasGeometry"), n(x + "g"))); s.add(ox.Quad(n(x + "g"), n(W + "asWKT"), wkt(w)))
    s.add(ox.Quad(n(IA + "MP_Strassengebiet_Angrenzend"), n(IV + "wert"), dez("0.5")))
    s.add(ox.Quad(n(IV + "strassenAbstand"), n(IA + "aufloesung"), dez("0.001")))
    return {x.subject.value[-1]: float(x.object.value) for x in s.query(q, custom_functions=g3._oxigraph_funktionen())}


z = regel_strasse("POLYGON ((-5 14, 20 14, 20 22, -5 22, -5 14))", False)
pruefe("Strassenabstand, Strasse grenzt an: Nord", z.get("N"), 4.0)
pruefe("Strassenabstand, Strasse grenzt an: Süd", z.get("S"), 14.0)
z = regel_strasse("POLYGON ((-5 15, 20 15, 20 22, -5 22, -5 15))", False)
ok = z == {}; fehler += not ok; print("ok    " if ok else "FEHLER", f"Strassenabstand, Strasse 1 m von der Parzelle: kein Wert ({z})")
z = regel_strasse("POLYGON ((-5 14, 20 14, 20 22, -5 22, -5 14))", True)
ok = z == {}; fehler += not ok; print("ok    " if ok else "FEHLER", f"Strassenabstand mit Verkehrsbaulinie: kein Wert ({z})")

print("ok" if not fehler else f"{fehler} Fehler")
