"""CW.3: eine innere Glastrennwand zählt bei der AZ wie jede andere Innenwand, das Material ist egal.

Führt die Regeln der Ontologie aus (istAussenwandRezept, wandGrundflaecheRezept, wandBegrenztRaumRezept, azGeschossflaeche_Regel), auf
einem Geschoss mit einem anrechenbaren Raum 20 m² und einer Trennwand 4 x 0.1 m, die den Raum begrenzt (bot:adjacentElement).
Handrechnung: 20 + 0.4 = 20.4 m². Fälle: Vorhangfassade innen (beo:CurtainWall, IsExternal false) und Wand aus Glas (beo:Wall,
Material Glas) zählen; Vorhangfassade aussen (IsExternal true) zählt nicht (Aussenwand, CW.2).
Aufruf (im Ordner tools/dispatcher): python test_cw3_az.py
"""
import tempfile
from pathlib import Path

import numpy as np
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD

import geo3d as g3

BOT = Namespace("https://w3id.org/bot#")
BEO = Namespace("https://pi.pauwel.be/voc/buildingelement#")
BSDDP = Namespace("https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/")
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
IVHB = Namespace("http://example.org/ivhb#")
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
SH = Namespace("http://www.w3.org/ns/shacl#")


def quader(x0, y0, x1, y1, z0=0.0, z1=3.0) -> str:
    V = np.array([[x, y, z] for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], dtype=float)
    F = [[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
         [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
    return g3.tin_wkt(V[np.array(F)])


def az(klasse, aussen: bool, material: str | None = None) -> float | None:
    import pyoxigraph as ox
    F = Graph()
    st, r, w = URIRef("urn:ifc:EG"), URIRef("urn:ifc:R"), URIRef("urn:ifc:T")
    F.add((st, RDF.type, BOT.Storey)); F.add((st, BOT.hasSpace, r)); F.add((st, BOT.containsElement, w))
    F.add((r, RDF.type, BOT.Space)); F.add((r, IVHBA.azAnrechenbar, Literal(True))); F.add((r, IVHBA.raumflaeche, Literal(20.0, datatype=XSD.double)))
    F.add((r, BOT.adjacentElement, w))
    F.add((w, RDF.type, klasse)); F.add((w, BSDDP.IsExternal, Literal(aussen)))
    if material:
        F.add((w, URIRef("https://example.org/ifc#material"), Literal(material)))
    F.add((w, GEO.hasGeometry, URIRef("urn:geom:T"))); F.add((URIRef("urn:geom:T"), GEO.asWKT, Literal(quader(5, 0, 5.1, 4), datatype=GEO.wktLiteral)))
    O = g3.ableitung_graph()
    with tempfile.TemporaryDirectory() as d:
        nt = Path(d) / "spiel.nt"
        (F + O).serialize(nt, format="nt", encoding="utf-8")
        s = ox.Store(); s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    cf, pf = g3._oxigraph_funktionen(), g3._praefixe(O)

    def regel(knoten):
        q = str(O.value(knoten, SH.construct))
        s.extend([ox.Quad(t.subject, t.predicate, t.object) for t in s.query(pf + q, custom_functions=cf)])
    for m in ("istAussenwandRezept", "wandGrundflaecheRezept", "wandBegrenztRaumRezept"):
        regel(O.value(IVHBA[m], IVHBA.regel))
    regel(IVHBA.azGeschossflaeche_Regel)
    werte = [float(x["s"].value) for x in s.query(pf + "SELECT ?s WHERE { <urn:ifc:EG> ivhb:azGeschossflaeche ?s }")]
    return werte[0] if werte else None


def test_cw3_glastrennwand_zaehlt():
    a = az(BEO.CurtainWall, False)
    assert a is not None and abs(a - 20.4) < 1e-6, a


def test_cw3_wand_aus_glas_zaehlt():
    a = az(BEO.Wall, False, "Glas")
    assert a is not None and abs(a - 20.4) < 1e-6, a


def test_cw3_vorhangfassade_aussen_zaehlt_nicht():
    a = az(BEO.CurtainWall, True)
    assert a is not None and abs(a - 20.0) < 1e-6, a


if __name__ == "__main__":
    test_cw3_glastrennwand_zaehlt()
    test_cw3_wand_aus_glas_zaehlt()
    test_cw3_vorhangfassade_aussen_zaehlt_nicht()
    print("ok")
