"""WA.1: Abstand zur Waldabstandslinie (§ 262 Abs. 1 PBG). (1) Lader: Linien in Kraft aus der Umgebung,
der Wald (AV-Bodenbedeckung) liegt nahe der Linie links; Gemeinden ohne Linie geben [] (R1w). (2) Regel ivhba:waldabstandslinienAbstandRezept
an einem Baukörper 10 x 10 m: Linie 3 m vor der Westseite (Wald im Westen) positiv, Linie durch das Haus negativ (Eindringtiefe),
ohne Linie kein Wert. Aufruf: python tools/dispatcher/test_wa1.py"""
import json

import pyoxigraph as ox
import shapely
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD
from shapely.geometry import LineString, Point, Polygon

import geo3d as g3
import messwerte_sparql as m

SH = Namespace("http://www.w3.org/ns/shacl#")
G3N = Namespace(g3.GEO3D_IRI)
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
fehler = 0


def pruefe(name, ist, soll, tol=1e-6):
    global fehler
    ok = ist == soll if not isinstance(soll, float) else (ist is not None and abs(ist - soll) <= tol)
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{name}: {ist} (soll {soll})")


def links(L: LineString, p: Point) -> bool:  # am nächsten Segment
    c = list(L.coords)
    a, b = min(zip(c, c[1:]), key=lambda s: LineString(s).distance(p))
    return (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]) > 0


# (1) Lader
for gem, n in (("bassersdorf", 0), ("duernten", 1), ("elgg", 0), ("embrach", 0), ("neftenbach", 2), ("richterswil", 0)):
    lin = m.waldabstandslinien_aus_umgebung(f"EFH_M0_{gem}")
    pruefe(f"{gem}: Linien in Kraft", len(lin), n)
    if not lin:
        continue
    j = json.load(open(m.REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{gem}_umgebung.json", encoding="utf-8"))
    wald = shapely.unary_union([Polygon(pp[0]) for x in j["bodenbedeckung"] if "Wald" in x["art"] for pp in x["polygone"]])
    for i, w in enumerate(lin):
        L = shapely.from_wkt(g3._ohne_crs(w))
        pts = [Point(c) for g in getattr(wald, "geoms", [wald]) for c in g.exterior.coords if L.distance(Point(c)) < 60]
        pruefe(f"{gem} Linie {i}: Waldpunkte nahe der Linie alle links ({len(pts)})", all(links(L, p) for p in pts) and len(pts) > 0, True)


# (2) Regel
def lauf(linie=None):
    O = g3.ableitung_graph().parse(g3.RECHT_ZH)
    F = Graph()
    for t in O:
        F.add(t)
    k, s = URIRef("urn:baukoerper:1"), URIRef("urn:baukoerper:1:seite:west")
    F.add((k, RDF.type, G3N.Baukoerper)); F.add((k, G3N.umriss, Literal(g3.CRS + "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))", datatype=GEO.wktLiteral)))
    F.add((k, G3N.nr, Literal(1, datatype=XSD.integer)))
    F.add((k, G3N.seite, s)); F.add((s, GEO.asWKT, Literal(g3.CRS + "LINESTRING (0 10, 0 0)", datatype=GEO.wktLiteral)))
    if linie:
        n, gn = URIRef("urn:waldabstandslinie:0"), URIRef("urn:waldabstandslinie:0:g")
        F.add((n, RDF.type, g3.IVHBA.Waldabstandslinie)); F.add((n, GEO.hasGeometry, gn)); F.add((gn, GEO.asWKT, Literal(g3.CRS + linie, datatype=GEO.wktLiteral)))
    st = ox.Store()
    st.load(F.serialize(format="nt").encode("utf-8"), format=ox.RdfFormat.N_TRIPLES)
    cf, pf = g3._oxigraph_funktionen(), g3._praefixe(O)
    for r in O.objects(g3.IVHBA.waldabstandslinienAbstandRezept, g3.IVHBA.regel):
        for c in O.objects(r, SH.construct):
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(pf + str(c), custom_functions=cf)])
    v = [float(q.object.value) for q in st.quads_for_pattern(ox.NamedNode(str(s)), ox.NamedNode("http://example.org/ivhb#waldabstandslinienAbstand"), None)]
    return v[0] if v else None


pruefe("Linie 3 m westlich, Wald links (Westen): Abstand", lauf("LINESTRING (-3 -20, -3 30)"), 3.0)   # nach Norden: links = Westen
pruefe("Linie durch das Haus bei x = 2: Eindringtiefe", lauf("LINESTRING (2 -20, 2 30)"), -2.0)
pruefe("ohne Linie: kein Wert", lauf(), None)
print("ok" if not fehler else f"{fehler} Fehler")
