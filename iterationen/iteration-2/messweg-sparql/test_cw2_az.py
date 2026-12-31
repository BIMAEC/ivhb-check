"""CW.2: die Vorhangfassade begrenzt die AZ-Fläche wie eine Aussenwand.

Die AZ-Fläche eines Geschosses (ivhba:azGeschossflaeche_Regel) ist höchstens die Fläche innerhalb der Aussenwände
(ivhba:flaecheInnerhalbAussenwaende): Fassadenflucht der Gruppe ivhba:Aussenwaende ohne die Grundrissprojektion ihrer Elemente.
Der Test führt die Auswahl (ivhba:elemente) und die Regel ivhba:flaecheInnerhalbAussenwaendeRezept aus der Ontologie aus, auf einem
Geschoss 10 x 8 m: drei Mauerwände 0.3 m und eine Vorhangfassade 0.15 m (alle IsExternal true). Handrechnung:
innen (10 - 0.3 - 0.15) x (8 - 0.6) = 9.55 x 7.4 = 70.67 m². Ohne die Vorhangfassade ist der Ring offen: keine Fläche innerhalb.
Aufruf (im Ordner tools/dispatcher): python -m pytest -q test_cw2_az.py
"""
import tempfile
from pathlib import Path

import numpy as np
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF

import geo3d as g3

BOT = Namespace("https://w3id.org/bot#")
BEO = Namespace("https://pi.pauwel.be/voc/buildingelement#")
BSDDP = Namespace("https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/")
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
IVHBA = Namespace("http://example.org/ivhb-ableitung#")


def quader(x0, y0, x1, y1, z0=0.0, z1=3.0) -> str:
    V = np.array([[x, y, z] for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], dtype=float)
    F = [[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
         [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
    return g3.tin_wkt(V[np.array(F)])


def deckel(vf_klasse) -> float | None:
    """Fläche innerhalb der Aussenwände des Geschosses; vf_klasse: Klasse des vierten Elements (Vorhangfassade oder Platte)."""
    import pyoxigraph as ox
    F = Graph()
    b, st = URIRef("urn:ifc:G"), URIRef("urn:ifc:EG")
    F.add((b, RDF.type, BOT.Building)); F.add((b, BOT.hasStorey, st)); F.add((st, RDF.type, BOT.Storey))
    teile = {"S": (BEO.Wall, (0, 0, 10, 0.3)), "N": (BEO.Wall, (0, 7.7, 10, 8)), "W": (BEO.Wall, (0, 0.3, 0.3, 7.7)),
             "VF": (vf_klasse, (9.85, 0.3, 10, 7.7))}
    for gid, (k, q) in teile.items():
        e = URIRef(f"urn:ifc:{gid}")
        F.add((e, RDF.type, k)); F.add((e, BSDDP.IsExternal, Literal(True))); F.add((st, BOT.containsElement, e))
        gk = URIRef(f"urn:geom:{gid}")
        F.add((e, GEO.hasGeometry, gk)); F.add((gk, GEO.asWKT, Literal(quader(*q), datatype=GEO.wktLiteral)))
    O = g3.ableitung_graph()
    g3.rezept_elemente(F, O)  # schreibt ivhba:inGruppe nach der Auswahl der Ontologie
    with tempfile.TemporaryDirectory() as d:
        nt = Path(d) / "spiel.nt"
        (F + O).serialize(nt, format="nt", encoding="utf-8")
        s = ox.Store(); s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    SH = Namespace("http://www.w3.org/ns/shacl#")
    q = str(O.value(O.value(IVHBA.flaecheInnerhalbAussenwaendeRezept, IVHBA.regel), SH.construct))
    werte = [float(t.object.value) for t in s.query(g3._praefixe(O) + q, custom_functions=g3._oxigraph_funktionen())]
    return werte[0] if werte else None


def test_cw2_vorhangfassade_schliesst_die_flaeche():
    a = deckel(BEO.CurtainWall)
    assert a is not None and abs(a - 9.55 * 7.4) < 0.01, a


def test_cw2_ohne_vorhangfassade_offen():
    # Gegenprobe: dasselbe Element als Platte (nicht in der Gruppe Aussenwände): drei Wände, kein geschlossener Ring, Fläche 0
    a = deckel(BEO.Slab)
    assert a is None or a < 0.01, a


if __name__ == "__main__":
    test_cw2_vorhangfassade_schliesst_die_flaeche()
    test_cw2_ohne_vorhangfassade_offen()
    print("ok")
