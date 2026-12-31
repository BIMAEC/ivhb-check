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


def test_beruehrende_wandzuege():
    # zwei L-förmige Wandzüge 10 x 8 m (0.3 m), die sich nur an zwei Ecken berühren (wie M3 Dürnten UG): ohne Berührung
    # zwei kleine Teile ohne Ring, mit Berührung 0.01 m ein Ring 80 m²; ein geschlossener Anbau daneben bleibt eigener Ring
    l1 = [quader(0, 0, 5, 0.3, gid="a"), quader(0, 0.3, 0.3, 4, gid="b")]
    # Stösse bei x = 5 und y = 4 um 0.001 m versetzt (Lücke unter der Berührung), sonst wäre es schon ein Polygon
    l2 = [quader(5.001, 0, 10, 0.3, gid="c"), quader(9.7, 0.3, 10, 8, gid="d"), quader(0, 7.7, 9.7, 8, gid="e"), quader(0, 4.001, 0.3, 7.7, gid="f")]
    ohne = bk.op_fassadenflucht(l1 + l2, 0.0, 0.05, 50.0)
    assert ohne["aussen"] == [], [a.area for a in ohne["aussen"]]
    mit = bk.op_fassadenflucht(l1 + l2, 0.0, 0.05, 50.0, 0.01)
    assert len(mit["aussen"]) == 1 and abs(mit["aussen"][0].area - 80.0) < 0.05, [a.area for a in mit["aussen"]]
    anbau = [quader(10, 0, 14, 0.3, gid="g1"), quader(13.7, 0.3, 14, 4, gid="g2"), quader(10, 3.7, 13.7, 4, gid="g3")]
    haus = [quader(0, 0, 10, 0.3), quader(9.7, 0, 10, 8), quader(0, 7.7, 10, 8), quader(0, 0, 0.3, 8)]
    r = bk.op_fassadenflucht(haus + anbau, 0.0, 0.05, 5.0, 0.01)
    assert sorted(round(a.area, 2) for a in r["aussen"]) == sorted(round(a.area, 2) for a in bk.op_fassadenflucht(haus + anbau, 0.0, 0.05, 5.0)["aussen"])


def test_hoehenraster_bauvolumen():
    # Handrechnung (U.4 #11, U.4l): Quader 10 x 8 x 6 m auf ebenem Boden 0 = 480 m³. Zelle 0.1 m, 101 x 81 Zellen wie im Viewer;
    # die Höhe zählt an den Zellmitten, die letzte Spalte und Zeile (Mitte ausserhalb) bleiben leer
    boden = lambda e, n: np.zeros_like(np.asarray(e, dtype=float))
    T = quader(0, 0, 10, 8, 0, 6).T
    r = bk.op_hoehenraster(T, boden, 0.1, 1.0, 1024)
    h = r.oben - r.boden
    assert r.form == (81, 101) and abs(h[h > 0].sum() * r.zelle ** 2 - 480.0) < 1e-6, h[h > 0].sum() * r.zelle ** 2
    # Haus aus vier Wänden (0.3 m) mit Dach, dazu ein Vordach 3 x 2 m auf 3 m ohne Wand: zwei Teile ohne Abschluss
    waende = [quader(0, 0, 10, 0.3, 0, 6), quader(9.7, 0, 10, 8, 0, 6), quader(0, 7.7, 10, 8, 0, 6), quader(0, 0, 0.3, 8, 0, 6)]
    dach = quader(0, 0, 10, 8, 6, 6.2)
    vordach = quader(10, 2, 13, 4, 2.8, 3)
    alle = np.concatenate([n.T for n in waende + [dach, vordach]])
    r = bk.op_hoehenraster(alle, boden, 0.1, 1.0, 1024)
    m = bk.op_rastermaske(np.concatenate([n.T for n in waende]), r, boden)
    nr, n, kanten, an = bk.op_ueberdeckte_teile(r, m)
    anteile = sorted(an[1:] / kanten[1:])
    assert n == 2 and anteile[-1] == 1.0 and anteile[0] < 0.5, (n, anteile)


def test_gruenflaeche():
    # U.4 #12: Parzelle 30 x 20 m, Baukörper 10 x 8 m (5..15, 5..13), Bodenflächen (erfunden): untere Hälfte «Gartenanlage humusiert», obere Hälfte
    # «Hausumschwung befestigt Gartenanlage» (Ausschluss gewinnt). Grün = 300 - Überlappung mit dem Baukörper (10 x 5) = 250 m²;
    # unbebaut = 600 - 80 = 520 m². Läuft die Regeln der Ontologie in Oxigraph mit den geo3d-Funktionen.
    import pyoxigraph as ox
    from rdflib import URIRef
    st = ox.Store()
    st.load(path=str(g.ABLEITUNG), format=ox.RdfFormat.TURTLE)
    A, GEO = "http://example.org/ivhb-ableitung#", "http://www.opengis.net/ont/geosparql#"
    T, W = ox.NamedNode("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), ox.NamedNode("http://www.opengis.net/ont/geosparql#wktLiteral")
    def flaeche(iri, klasse, wkt, text=None):
        n, gn = ox.NamedNode(iri), ox.NamedNode(iri + ":g")
        st.add(ox.Quad(n, T, ox.NamedNode(A + klasse))); st.add(ox.Quad(n, ox.NamedNode(GEO + "hasGeometry"), gn))
        st.add(ox.Quad(gn, ox.NamedNode(GEO + "asWKT"), ox.Literal(g.CRS + wkt, datatype=W)))
        if text:
            st.add(ox.Quad(n, ox.NamedNode(A + "bodenArt"), ox.Literal(text)))
    flaeche("urn:parzelle:eigene", "AVParzelle", "POLYGON ((0 0, 30 0, 30 20, 0 20, 0 0))")
    flaeche("urn:bodenflaeche:0", "Bodenflaeche", "MULTIPOLYGON (((0 0, 30 0, 30 10, 0 10, 0 0)))", "Gartenanlage humusiert")
    flaeche("urn:bodenflaeche:1", "Bodenflaeche", "MULTIPOLYGON (((0 10, 30 10, 30 20, 0 20, 0 10)))", "Hausumschwung befestigt Gartenanlage")
    k = ox.NamedNode("urn:baukoerper:1")
    st.add(ox.Quad(k, T, ox.NamedNode(g.GEO3D_IRI + "Baukoerper")))
    st.add(ox.Quad(k, ox.NamedNode(g.GEO3D_IRI + "umriss"), ox.Literal(g.CRS + "POLYGON ((5 5, 15 5, 15 13, 5 13, 5 5))", datatype=W)))
    cf = g._oxigraph_funktionen()
    for c in g.onto_regeln(masse=["gruenflaechenziffer"]):
        if "anrechenbareGruenflaeche ?a" in c or "unbebauteParzellenflaeche ?a" in c:
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(c, custom_functions=cf)])
    w = lambda p: [float(q.object.value) for q in st.quads_for_pattern(ox.NamedNode("urn:parzelle:eigene"), ox.NamedNode(p), None)]
    assert w("http://example.org/ivhb#anrechenbareGruenflaeche") == [250.0], w("http://example.org/ivhb#anrechenbareGruenflaeche")
    assert w(A + "unbebauteParzellenflaeche") == [520.0]


def test_eckband():
    # U.4f: Haus 10 x 8 m, Südseite y = 0. Die Parzellengrenze läuft vor der Südseite in 6 m und kommt an der Ecke (10, 0) bis auf 3 m
    # heran (Punkt 13, 0). Lotrecht (Streifen): 6.0; mit Ecken (Pufferband): 3.0. An der einspringenden Ecke eines L entsteht kein Sektor.
    u, s = g.CRS + "POLYGON ((0 0, 10 0, 10 8, 0 8, 0 0))", g.CRS + "LINESTRING (0 0, 10 0)"
    p = g.CRS + "POLYGON ((-5 -6, 11 -6, 13 -1, 13 12, -5 12, -5 -6))"
    ab = lambda f: round(g.f_distance(s, g.f_schnitt(f(s, u, 50.0), g.f_boundary(p)), g.UOM_METRE), 3)
    assert ab(g.f_streifen) == 6.0 and ab(g.f_eckband) == 3.0, (ab(g.f_streifen), ab(g.f_eckband))
    L = g.CRS + "POLYGON ((0 0, 10 0, 10 4, 4 4, 4 8, 0 8, 0 0))"  # Seite (10 4, 4 4): Ecke (4 4) springt ein
    a = g._g(g.f_eckband(g.CRS + "LINESTRING (10 4, 4 4)", L, 50.0)).area
    assert abs(a - (6 * 50 + 3.14159 * 2500 / 4)) < 10, a  # Streifen und ein Viertelkreis an (10 4), keiner an (4 4)


def test_fenster():
    # U.4 Fenster: Haus 10 x 8 m, Südwand (y 0..0.3) mit Fenster 1.2 x 1.5 m bei x 1..2.2, Westwand (x 0..0.3) als zweite Wand an der
    # Ecke; Räume: Wohnen (0.3..5, 0.3..4) und Zimmer (5..9.7, 0.3..4). Seiten: Süd (y = 0) und West (x = 0). Erwartet: Fläche 1.8,
    # Seite Süd (die Westseite liegt 1 m vom Fenster), Raum Wohnen (das Zimmer liegt 2.8 m weg). Regeln der Ontologie in Oxigraph.
    import pyoxigraph as ox
    st = ox.Store()
    st.load(path=str(g.ABLEITUNG), format=ox.RdfFormat.TURTLE)
    GEO, BOT, BEO = "http://www.opengis.net/ont/geosparql#", "https://w3id.org/bot#", "https://pi.pauwel.be/voc/buildingelement#"
    IFCP, IV = "https://w3id.org/ivhb/ifcp/", "http://example.org/ivhb#"
    T, W = ox.NamedNode("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), ox.NamedNode(GEO + "wktLiteral")
    nn = ox.NamedNode
    def element(iri, klasse, netz):
        n, gn = nn(iri), nn(iri + ":g")
        st.add(ox.Quad(n, T, nn(klasse))); st.add(ox.Quad(n, nn(GEO + "hasGeometry"), gn))
        st.add(ox.Quad(gn, nn(GEO + "asWKT"), ox.Literal(g.tin_wkt(netz.T), datatype=W)))
        st.add(ox.Quad(nn("urn:geschoss"), nn(BOT + ("hasSpace" if klasse == BOT + "Space" else "containsElement")), n))
    st.add(ox.Quad(nn("urn:geschoss"), T, nn(BOT + "Storey")))
    element("urn:wand:sued", BEO + "Wall", quader(0, 0, 10, 0.3))
    element("urn:wand:west", BEO + "Wall", quader(0, 0, 0.3, 8))
    element("urn:fenster", BEO + "Window", quader(1, 0.05, 2.2, 0.25, 1.0, 2.5))
    element("urn:raum:wohnen", BOT + "Space", quader(0.3, 0.3, 5, 4))
    element("urn:raum:zimmer", BOT + "Space", quader(5, 0.3, 9.7, 4))
    st.add(ox.Quad(nn("urn:wand:sued"), nn(BOT + "hostsElement"), nn("urn:fenster")))
    for a, v in (("OverallWidth", 1.2), ("OverallHeight", 1.5)):
        st.add(ox.Quad(nn("urn:fenster"), nn(IFCP + a), ox.Literal(str(v), datatype=nn("http://www.w3.org/2001/XMLSchema#double"))))
    k = nn("urn:baukoerper:1")
    st.add(ox.Quad(k, T, nn(g.GEO3D_IRI + "Baukoerper")))
    for s, l in (("sued", "LINESTRING (0 0, 10 0)"), ("west", "LINESTRING (0 0, 0 8)")):
        st.add(ox.Quad(k, nn(g.GEO3D_IRI + "seite"), nn("urn:seite:" + s)))
        st.add(ox.Quad(nn("urn:seite:" + s), nn(GEO + "asWKT"), ox.Literal(g.CRS + l, datatype=W)))
    cf = g._oxigraph_funktionen()
    for c in g.onto_regeln(masse=["Hauptwohnseite"]):
        if "fensterflaeche ?a" in c or "anSeite ?s" in c or "fensterBegrenztRaum ?r" in c:
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(c, custom_functions=cf)])
    o = lambda p: sorted(q.object.value for q in st.quads_for_pattern(nn("urn:fenster"), nn(p), None))
    assert [float(x) for x in o(IV + "fensterflaeche")] == [1.8], o(IV + "fensterflaeche")
    assert o(IV + "anSeite") == ["urn:seite:sued"], o(IV + "anSeite")
    assert o("http://example.org/ivhb-ableitung#fensterBegrenztRaum") == ["urn:raum:wohnen"]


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
    test_beruehrende_wandzuege()
    test_hoehenraster_bauvolumen()
    test_gruenflaeche()
    test_fenster()
    test_eckband()
    test_auf_terrain()
    test_auf_terrain_knick()
    print("ok")
