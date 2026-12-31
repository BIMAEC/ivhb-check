"""VD.2: Vordach als vorspringender Gebäudeteil
(§ 6c Abs. 1 ABV; Leitfaden ZH 2017 S. 17). Synthetischer Baukörper 10 x 10 m, Westseite 10 m lang (Hälfte 5 m). Vor der Westseite ein
Vordach (beo:Slab-ROOF, nicht geo3d:dach des Baukörpers): Tiefe 1.5 / 2.5 m, Breite 4 / 6 m. Dazu dieselbe Platte als Dach des
Baukörpers (Dachvorsprung: Tiefe ja, Breite nein) und ohne Vordach (kein Wert). Aufruf: python tools/dispatcher/test_vd2.py"""
import pyoxigraph as ox
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD

import geo3d as g3

SH = Namespace("http://www.w3.org/ns/shacl#")
G3N = Namespace(g3.GEO3D_IRI)
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
BEO = Namespace("https://pi.pauwel.be/voc/buildingelement#")
UMRISS = "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))"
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


def lauf(tiefe=None, breite=4.0, als_dach=False) -> dict:
    O = g3.ableitung_graph().parse(g3.RECHT_ZH)
    F = Graph()
    for t in O:
        F.add(t)
    k, s = URIRef("urn:baukoerper:1"), URIRef("urn:baukoerper:1:seite:west")
    F.add((k, RDF.type, G3N.Baukoerper)); F.add((k, G3N.umriss, wkt(g3.CRS + UMRISS))); F.add((k, G3N.nr, Literal(1, datatype=XSD.integer)))
    F.add((k, G3N.seite, s)); F.add((s, GEO.asWKT, wkt(g3.CRS + "LINESTRING (0 10, 0 0)")))
    F.add((URIRef("urn:fassadenflucht"), G3N.aussen, wkt(g3.CRS + "GEOMETRYCOLLECTION (" + UMRISS + ")")))
    if tiefe is not None:
        e, g = URIRef("urn:ifc:vordach"), URIRef("urn:ifc:vordach:g")
        F.add((e, RDF.type, BEO["Slab-ROOF"])); F.add((e, GEO.hasGeometry, g))
        F.add((g, GEO.asWKT, wkt(kiste(-tiefe, 0, 3, 3 + breite, 2.8, 2.95))))
        if als_dach:
            F.add((k, G3N.dach, e))
    st = ox.Store()
    st.load(F.serialize(format="nt").encode("utf-8"), format=ox.RdfFormat.N_TRIPLES)
    cf, pf = g3._oxigraph_funktionen(), g3._praefixe(O)
    for r in O.objects(g3.IVHBA.vorsprungRezept, g3.IVHBA.regel):
        for c in O.objects(r, SH.construct):
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(pf + str(c), custom_functions=cf)])
    sn = ox.NamedNode(str(s))
    w = lambda p: [q.object.value for q in st.quads_for_pattern(sn, ox.NamedNode(p), None)]
    v, b = w(str(g3.IVHBA.vorsprung)), w(str(g3.IVHBA.vorsprungBreite))
    return {"tiefe": float(v[0]) if v else None, "breite": float(b[0]) if b else None, "teil": len(w(g3.GEO3D_IRI + "vorsprungTeil"))}


r = lauf(1.5, 4.0)
pruefe("Vordach 1.5 x 4: Tiefe", r["tiefe"], 1.5); pruefe("Vordach 1.5 x 4: Breite", r["breite"], 4.0)
pruefe("Vordach 1.5 x 4: zählt nicht (≤ 2 m, ≤ 5 m)", r["teil"], 0)
r = lauf(2.5, 4.0)
pruefe("Vordach 2.5 x 4: Tiefe", r["tiefe"], 2.5); pruefe("Vordach 2.5 x 4: zählt ganz (> 2 m)", r["teil"], 1)
r = lauf(1.5, 6.0)
pruefe("Vordach 1.5 x 6: Breite", r["breite"], 6.0); pruefe("Vordach 1.5 x 6: zählt ganz (> Hälfte 5 m)", r["teil"], 1)
r = lauf(1.5, 6.0, als_dach=True)
pruefe("Dach des Baukörpers 1.5 x 6: Tiefe (Dachvorsprung)", r["tiefe"], 1.5)
pruefe("Dach des Baukörpers 1.5 x 6: Breite zählt nicht", r["breite"], 0.0)
pruefe("Dach des Baukörpers 1.5 x 6: zählt nicht", r["teil"], 0)
r = lauf()
pruefe("ohne Vordach: kein Wert", r["tiefe"], None)
print("ok" if not fehler else f"{fehler} Fehler")
