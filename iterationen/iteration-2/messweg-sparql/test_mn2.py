"""M.N2 Carport: Regel ivhba:nebenbauKandidatRezept (ivhb.ttl) in Oxigraph mit den geo3d-Funktionen.
Haus 10 x 8 m (Fassadenflucht). Kandidat ist ein Dachelement ausserhalb der Flucht, dessen Projektion die Flucht plus
ivhba:MP_Nebenbau_Haus_Abstand (0.1 m) nicht berührt, oder das eine Anbauwand (geo3d:nebenbauWand) trägt.
Aufruf: pytest tools/dispatcher/test_mn2.py"""
import numpy as np
import pyoxigraph as ox
import geo3d as g

A, I, GEO = "http://example.org/ivhb-ableitung#", "http://example.org/ivhb#", "http://www.opengis.net/ont/geosparql#"
W = ox.NamedNode(GEO + "wktLiteral")


def quader(x0, y0, x1, y1, z0, z1):
    V = np.array([[x, y, z] for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], dtype=float)
    F = np.array([[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
                  [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]])
    return g.tin_wkt(V[F])


def kandidaten():
    st = ox.Store()
    st.load(path=str(g.ABLEITUNG), format=ox.RdfFormat.TURTLE)
    n = ox.NamedNode
    st.add(ox.Quad(n("urn:fassadenflucht"), n(g.GEO3D_IRI + "aussen"),
                   ox.Literal(g.CRS + "MULTIPOLYGON (((0 0, 10 0, 10 8, 0 8, 0 0)))", datatype=W)))
    gd = n("urn:gruppe:dach")
    st.add(ox.Quad(gd, n(A + "gruppe"), n(I + "Dachkonstruktion")))

    def element(iri, wkt, gruppe=gd):
        e = n(iri)
        st.add(ox.Quad(e, n(A + "inGruppe"), gruppe)); st.add(ox.Quad(e, n(GEO + "hasGeometry"), n(iri + ":g")))
        st.add(ox.Quad(n(iri + ":g"), n(GEO + "asWKT"), ox.Literal(wkt, datatype=W)))
    element("urn:dach:haus", quader(0, 0, 10, 8, 6.0, 6.2))
    element("urn:dach:carport", quader(12, 0, 17, 5, 2.8, 3.0))    # 2 m neben dem Haus, ohne Stützen
    element("urn:dach:vordach", quader(10, 2, 12, 4, 2.8, 3.0))    # stösst an die Flucht
    element("urn:dach:anbau", quader(0, -4, 4, 0, 2.8, 3.0))       # stösst an die Flucht, trägt eine Anbauwand
    element("urn:wand:anbau", quader(0, -4, 0.2, 0, 0.0, 2.8), n("urn:gruppe:waende"))
    st.add(ox.Quad(n("urn:wand:anbau"), n(g.GEO3D_IRI + "nebenbauWand"), ox.Literal(True)))
    regel = [c for c in g.onto_regeln() if "geo3d:nebenbauKandidat true . } WHERE" in c]
    assert len(regel) == 1
    return {str(q.subject.value) for q in st.query(regel[0], custom_functions=g._oxigraph_funktionen())}


def test_carport_ohne_traeger():
    k = kandidaten()
    assert k == {"urn:dach:carport", "urn:dach:anbau"}, k


if __name__ == "__main__":
    test_carport_ohne_traeger()
    print("ok")
