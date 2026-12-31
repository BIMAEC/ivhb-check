"""BR.1 (AB.7, vorläufig Projektteam 25.11.; § 278 Abs. 2 PBG): Rohfakten der Absturzsicherung (ivhba:absturzsicherungRezept) und die
Fassadenhöhe je Seite bis zur Oberkante einer Brüstung bzw. eines Geländers weniger als 1 m hinter der Fassadenflucht
(ivhba:fassadenHoeheSeiteRezept). Synthetischer Baukörper 10 x 10 m, Flachdach, Oberkante 6 m über flachem Terrain (0 m):
Süd Brüstung (PARAPET) bündig bis 7.0 m, Nord Geländer 0.9 m zurück bis 7.1 m, Ost Geländer 1.1 m zurück bis 7.5 m (zählt nicht),
West Geländer bündig bis 7.2 m. Mit Schrägdach zählt keine. Aufruf: python tools/dispatcher/test_br1.py"""
import pyoxigraph as ox
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD

import geo3d as g3

SH = Namespace("http://www.w3.org/ns/shacl#")
IV = Namespace("http://example.org/ivhb#")
G3N = Namespace(g3.GEO3D_IRI)
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
fehler = 0


def pruefe(name, ist, soll, tol=1e-6):
    global fehler
    ok = (ist is None and soll is None) or (ist is not None and soll is not None and abs(ist - soll) <= tol)
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


def kiste(x0, x1, y0, y1, z0, z1):
    p = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    d = []
    for i in range(4):
        (a, b), (c, e) = p[i], p[(i + 1) % 4]
        d += [((a, b, z0), (c, e, z0), (c, e, z1)), ((a, b, z0), (c, e, z1), (a, b, z1))]
    for z in (z0, z1):
        d += [((x0, y0, z), (x1, y0, z), (x1, y1, z)), ((x0, y0, z), (x1, y1, z), (x0, y1, z))]
    return g3.CRS + "TIN Z (" + ", ".join("((" + ", ".join(f"{x} {y} {z}" for x, y, z in t + t[:1]) + "))" for t in d) + ")"


def wkt(s):
    return Literal(s, datatype=GEO.wktLiteral)


SEITEN = {"sued": "LINESTRING (0 0, 10 0)", "ost": "LINESTRING (10 0, 10 10)", "nord": "LINESTRING (10 10, 0 10)", "west": "LINESTRING (0 10, 0 0)"}
ELEMENTE = {"parapet_sued": kiste(2, 8, 0, 0.2, 6, 7.0), "gelaender_nord": kiste(2, 8, 9.0, 9.1, 6, 7.1),
            "gelaender_ost": kiste(8.8, 8.9, 2, 8, 6, 7.5), "gelaender_west": kiste(-0.05, 0.0, 2, 8, 6, 7.2),
            "treppe_innen": kiste(3, 6, 0.3, 0.35, 0, 1.0),
            "nachbar_neben": kiste(3, 6, -0.5, -0.45, 6, 7.0)}  # auf Dachhöhe, aber 0.45 m neben dem Umriss: zählt nicht  # Geländer im Innern, 0.3 m hinter Süd, unter dem Dach: zählt nicht


def lauf(schraegdach: bool) -> dict:
    O = g3.ableitung_graph().parse(g3.RECHT_ZH)
    F = Graph()
    for t in O:
        F.add(t)
    k = URIRef("urn:baukoerper:1")
    F.add((k, RDF.type, G3N.Baukoerper))
    F.add((k, G3N.umriss, wkt(g3.CRS + "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))")))
    F.add((k, G3N.zone, wkt(g3.CRS + "POLYGON ((-0.5 -0.5, 10.5 -0.5, 10.5 10.5, -0.5 10.5, -0.5 -0.5))")))
    if schraegdach:
        F.add((k, IV.schraegdach, Literal(True)))
    for n, w in SEITEN.items():
        s = URIRef(f"urn:baukoerper:1:seite:{n}")
        F.add((k, G3N.seite, s)); F.add((s, GEO.asWKT, wkt(g3.CRS + w))); F.add((s, G3N.laenge, Literal(10.0, datatype=XSD.double)))
        F.add((s, IV.giebelseite, Literal(False)))
        a, b = w.split("(")[1].rstrip(")").split(", ")
        F.add((s, G3N.oberkante, wkt(g3.CRS + f"MULTIPOINT Z (({a} 6), ({b} 6))")))
    ter, tg = URIRef("urn:terrain"), URIRef("urn:terrain:g")
    F.add((ter, RDF.type, g3.IVHBA.Terrainquelle)); F.add((ter, GEO.hasGeometry, tg))
    F.add((tg, GEO.asWKT, wkt(g3.CRS + "TIN Z (((-50 -50 0, 50 -50 0, 50 50 0, -50 -50 0)), ((-50 -50 0, 50 50 0, -50 50 0, -50 -50 0)))")))
    gr = URIRef("urn:gruppe:Absturzsicherungen:b")
    F.add((gr, g3.IVHBA.gruppe, g3.IVHBA.Absturzsicherungen))
    for n, w in ELEMENTE.items():
        e, g = URIRef(f"urn:ifc:{n}"), URIRef(f"urn:ifc:{n}:g")
        F.add((e, g3.IVHBA.inGruppe, gr)); F.add((e, GEO.hasGeometry, g)); F.add((g, GEO.asWKT, wkt(w)))
    st = ox.Store()
    st.load(F.serialize(format="nt").encode("utf-8"), format=ox.RdfFormat.N_TRIPLES)
    cf = g3._oxigraph_funktionen()
    pf = g3._praefixe(O)
    for m in (g3.IVHBA.absturzsicherungRezept, g3.IVHBA.fassadenHoeheSeiteRezept):
        for r in O.objects(m, g3.IVHBA.regel):
            for c in O.objects(r, SH.construct):
                st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(pf + str(c), custom_functions=cf)])
    out = {}
    for x in st.query(pf + """SELECT ?e ?s ?r ?h WHERE { ?e ivhb:absturzsicherungAn ?s ; ivhb:rueckversatz ?r ; ivhb:oberkanteUeberFassadenlinie ?h }"""):
        out[("roh", x["e"].value.rsplit(":", 1)[1])] = (x["s"].value.rsplit(":", 1)[1], float(x["r"].value), float(x["h"].value))
    for x in st.query(pf + """SELECT ?s ?h WHERE { ?s ivhb:fassadenHoehe ?h }"""):
        out[("fh", x["s"].value.rsplit(":", 1)[1])] = float(x["h"].value)
    return out


f = lauf(False)
for e, (seite, rv, ok) in {"parapet_sued": ("sued", 0.0, 7.0), "gelaender_nord": ("nord", 0.9, 7.1),
                           "gelaender_ost": ("ost", 1.1, 7.5), "gelaender_west": ("west", 0.0, 7.2)}.items():
    ist = f.get(("roh", e))
    print("ok    " if ist and ist[0] == seite else "FEHLER", f"{e}: an Seite {ist and ist[0]} (soll {seite})"); fehler += not (ist and ist[0] == seite)
    pruefe(f"{e}: Rückversatz", ist and ist[1], rv, 1e-6)
    pruefe(f"{e}: Oberkante über Fassadenlinie", ist and ist[2], ok, 1e-6)
pruefe("Geländer neben dem Umriss: keine Seite", None if ("roh", "nachbar_neben") not in f else 1.0, None)
pruefe("Treppengeländer im Innern: keine Seite", None if ("roh", "treppe_innen") not in f else 1.0, None)
for seite, soll in {"sued": 7.0, "nord": 7.1, "ost": 6.0, "west": 7.2}.items():
    pruefe(f"Flachdach: Fassadenhöhe {seite}", f.get(("fh", seite)), soll)
f = lauf(True)
for seite in ("sued", "nord", "ost", "west"):
    pruefe(f"Schrägdach: Fassadenhöhe {seite} ohne Brüstung", f.get(("fh", seite)), 6.0)
print("ok" if not fehler else f"{fehler} Fehler")
