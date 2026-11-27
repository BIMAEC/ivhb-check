"""DA.1: Anteil der Dachaufbauten je traufseitiger Seite (ivhba:dachaufbautenAnteilRezept).
Synthetischer Baukörper 12 x 10 m, Satteldach (First in x bei y = 5, Traufe 6 m, First 9 m): Süd eine Gaube 4 m breit (1/3),
Nord eine Gaube 6 m breit (1/2), dazu ein Kamin auf der Südseite (zählt nicht), Kniestock- und Giebelwände (zählen nicht),
das kleine Dach der Gaube (kein Hauptdach). Ohne Schrägdach kein Wert. Aufruf: python tools/dispatcher/test_da1.py"""
import pyoxigraph as ox
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, RDFS, XSD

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


def tin(d):
    return g3.CRS + "TIN Z (" + ", ".join("((" + ", ".join(f"{x} {y} {z}" for x, y, z in t + t[:1]) + "))" for t in d) + ")"


def kiste(x0, x1, y0, y1, z0, z1):
    p = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    d = []
    for i in range(4):
        (a, b), (c, e) = p[i], p[(i + 1) % 4]
        d += [((a, b, z0), (c, e, z0), (c, e, z1)), ((a, b, z0), (c, e, z1), (a, b, z1))]
    for z in (z0, z1):
        d += [((x0, y0, z), (x1, y0, z), (x1, y1, z)), ((x0, y0, z), (x1, y1, z), (x0, y1, z))]
    return tin(d)


def flaeche(pts):  # Viereck als zwei Dreiecke
    a, b, c, e = pts
    return tin([(a, b, c), (a, c, e)])


def wkt(s):
    return Literal(s, datatype=GEO.wktLiteral)


SEITEN = {"sued": ("LINESTRING (0 0, 12 0)", False, 6, 6), "ost": ("LINESTRING (12 0, 12 10)", True, 6, 9),
          "nord": ("LINESTRING (12 10, 0 10)", False, 6, 6), "west": ("LINESTRING (0 10, 0 0)", True, 6, 9)}
DACH = {"dach_sued": flaeche([(0, 0, 6), (12, 0, 6), (12, 5, 9), (0, 5, 9)]),
        "dach_nord": flaeche([(0, 5, 9), (12, 5, 9), (12, 10, 6), (0, 10, 6)]),
        "dach_gaube": kiste(2, 6, 2, 4.5, 8.8, 9.0)}  # 10 m² < 0.1 x 120 m²: kein Hauptdach


def waende(kamin_name):
    return {"kniestock_sued": ("Aussenwand", kiste(0, 12, 0, 0.3, 0, 6)), "kniestock_nord": ("Aussenwand", kiste(0, 12, 9.7, 10, 0, 6)),
            "giebel_west": ("Aussenwand", kiste(0, 0.3, 0, 10, 0, 9)), "giebel_ost": ("Aussenwand", kiste(11.7, 12, 0, 10, 0, 9)),
            "gaube_sued": ("Gaube Front", kiste(2, 6, 2, 2.2, 7.2, 8.8)), "gaube_sued_wange": ("Gaube Wange", kiste(2, 2.2, 2, 4.5, 7.2, 8.8)),
            "gaube_nord": ("Gaube Front", kiste(3, 9, 7.8, 8, 7.2, 8.8)),
            "kamin": (kamin_name, kiste(7, 7.5, 1, 1.5, 6.5, 10))}


def lauf(schraegdach=True, kamin_name="Kamin 1") -> dict:
    O = g3.ableitung_graph().parse(g3.RECHT_ZH)
    F = Graph()
    for t in O:
        F.add(t)
    k = URIRef("urn:baukoerper:1")
    F.add((k, RDF.type, G3N.Baukoerper))
    F.add((k, G3N.umriss, wkt(g3.CRS + "POLYGON ((0 0, 12 0, 12 10, 0 10, 0 0))")))
    F.add((k, IV.schraegdach, Literal(schraegdach)))
    for n, (w, gs, z0, z1) in SEITEN.items():
        s = URIRef(f"urn:baukoerper:1:seite:{n}")
        F.add((k, G3N.seite, s)); F.add((s, GEO.asWKT, wkt(g3.CRS + w))); F.add((s, G3N.laenge, Literal(12.0 if n in ("sued", "nord") else 10.0, datatype=XSD.double)))
        F.add((s, IV.giebelseite, Literal(gs)))
        a, b = w.split("(")[1].rstrip(")").split(", ")
        F.add((s, G3N.oberkante, wkt(g3.CRS + f"MULTIPOINT Z (({a} {z0}), ({b} {z1}))")))
    for n, w in DACH.items():
        e, g = URIRef(f"urn:ifc:{n}"), URIRef(f"urn:ifc:{n}:g")
        F.add((k, G3N.dach, e)); F.add((e, GEO.hasGeometry, g)); F.add((g, GEO.asWKT, wkt(w)))
    gr = URIRef("urn:gruppe:Aussenwaende:b")
    F.add((gr, g3.IVHBA.gruppe, g3.IVHBA.Aussenwaende))
    for n, (name, w) in waende(kamin_name).items():
        e, g = URIRef(f"urn:ifc:{n}"), URIRef(f"urn:ifc:{n}:g")
        F.add((e, g3.IVHBA.inGruppe, gr)); F.add((e, RDFS.label, Literal(name))); F.add((e, GEO.hasGeometry, g)); F.add((g, GEO.asWKT, wkt(w)))
    st = ox.Store()
    st.load(F.serialize(format="nt").encode("utf-8"), format=ox.RdfFormat.N_TRIPLES)
    cf = g3._oxigraph_funktionen()
    pf = g3._praefixe(O)
    for r in O.objects(g3.IVHBA.dachaufbautenAnteilRezept, g3.IVHBA.regel):
        for c in O.objects(r, SH.construct):
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(pf + str(c), custom_functions=cf)])
    aus = {}
    for n in SEITEN:
        s = ox.NamedNode(f"urn:baukoerper:1:seite:{n}")
        for p, kurz in ((ox.NamedNode(str(IV.dachaufbautenAnteil)), "a"), (ox.NamedNode(str(g3.IVHBA.dachaufbautenBreite)), "b")):
            v = [float(q.object.value) for q in st.quads_for_pattern(s, p, None)]
            aus[(n, kurz)] = v[0] if len(v) == 1 else (None if not v else v)
    return aus


r = lauf()
pruefe("Süd: Gaube 4 m (Kamin, Kniestock, Wange zählen nicht)", r[("sued", "b")], 4.0)
pruefe("Süd: Anteil 4/12", r[("sued", "a")], 0.333)
pruefe("Nord: Gaube 6 m", r[("nord", "b")], 6.0)
pruefe("Nord: Anteil 1/2", r[("nord", "a")], 0.5)
pruefe("Ost (Giebelseite): kein Wert", r[("ost", "a")], None)
pruefe("West (Giebelseite): kein Wert", r[("west", "a")], None)
r = lauf(kamin_name="Wand")
pruefe("Süd: ohne Namen Kamin zählt das Element (4 + 0.5 m)", r[("sued", "b")], 4.5)
r = lauf(schraegdach=False)
pruefe("Flachdach: kein Wert Süd", r[("sued", "a")], None)
pruefe("Flachdach: kein Wert Nord", r[("nord", "a")], None)
# Bausteine
pruefe("hauptdach ohne Gaubendach (2 von 3 Teilen)", float(len(g3.lies_tins(g3.f_hauptdach(
    "GEOMETRYCOLLECTION Z (" + ", ".join(g3._ohne_crs(w) for w in DACH.values()) + ")", g3.CRS + "POLYGON ((0 0, 12 0, 12 10, 0 10, 0 0))", 0.1)))), 2.0)
pruefe("ueberDach: Kniestockwand nicht", float(g3.f_ueberDach(waende("K")["kniestock_sued"][1], DACH["dach_sued"], 6.3, 0.3)), 0.0)
pruefe("ueberDach: Gaubenfront ja", float(g3.f_ueberDach(waende("K")["gaube_sued"][1], DACH["dach_sued"], 6.3, 0.3)), 1.0)
print("ok" if not fehler else f"{fehler} Fehler")
