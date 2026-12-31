"""AL.1: Abstand zur Gewässerabstandslinie (§ 67 PBG), wie WA.1.
(1) Lader auf den 6 Gemeinden: die Ebene ist überall da, aber ohne Linie → [] (R1g «nicht anwendbar»).
(2) Lader auf einer erfundenen Umgebung: «rechts» wird umgedreht, «links» bleibt, ein anderer rechtsstatus zählt nicht, ohne Ebene None.
(3) Regel ivhba:gewaesserabstandslinienAbstandRezept an einem Baukörper 10 x 10 m: Linie 3 m vor der Westseite (Gewässer im Westen)
    positiv, Linie durch das Haus negativ (Eindringtiefe), ohne Linie kein Wert.
(4) Waldgrenze: Lader Dürnten 1, Neftenbach 4, sonst 0; Regel ivhba:waldAbstandRezept ohne Vorzeichen,
    und kein Wert, sobald eine Waldabstandslinie in den Daten steht (sie geht vor). Aufruf: python tools/dispatcher/test_al1.py"""
import json
import tempfile
from pathlib import Path

import pyoxigraph as ox
from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD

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


# (1) Lader auf den Daten
for gem in ("bassersdorf", "duernten", "elgg", "embrach", "neftenbach", "richterswil"):
    pruefe(f"{gem}: Gewässerabstandslinien in Kraft", m.gewaesserabstandslinien_aus_umgebung(f"EFH_M0_{gem}"), [])

# (2) Lader auf einer erfundenen Umgebung
echt = m.REPO
with tempfile.TemporaryDirectory() as t:
    ordner = Path(t) / "experiments" / "runs" / "testmodelle-it2"
    ordner.mkdir(parents=True)
    linien = [{"eigenschaften": {"wirksamkeit": "rechts", "rechtsstatus": "inKraft"}, "linien": [[[0, 0], [10, 0]]]},
              {"eigenschaften": {"wirksamkeit": "links"}, "linien": [[[0, 5], [10, 5]]]},
              {"eigenschaften": {"wirksamkeit": "links", "rechtsstatus": "aufgehoben"}, "linien": [[[0, 9], [10, 9]]]}]
    (ordner / "PARZELLE_test_umgebung.json").write_text(json.dumps({"abstandslinien": {"ebenen": {m.EBENE_GEWAESSERABSTANDSLINIEN: {"linien": linien}}}}), encoding="utf-8")
    (ordner / "PARZELLE_leer_umgebung.json").write_text(json.dumps({"abstandslinien": {"ebenen": {}}}), encoding="utf-8")
    m.REPO = Path(t)
    try:
        lin = m.gewaesserabstandslinien_aus_umgebung("EFH_M0_test")
        leer = m.gewaesserabstandslinien_aus_umgebung("EFH_M0_leer")
    finally:
        m.REPO = echt
pruefe("erfunden: 2 Linien (aufgehoben zählt nicht)", len(lin), 2)
pruefe("erfunden: «rechts» umgedreht", g3._ohne_crs(lin[0]), "LINESTRING (10 0, 0 0)")
pruefe("erfunden: «links» bleibt, ohne rechtsstatus zählt", g3._ohne_crs(lin[1]), "LINESTRING (0 5, 10 5)")
pruefe("ohne Ebene: None", leer, None)


# (3) Regel
def lauf(linie=None, klasse=None, regel=None, mass="gewaesserabstandslinienAbstand", dazu=None):
    O = g3.ableitung_graph().parse(g3.RECHT_ZH)
    F = Graph()
    for t in O:
        F.add(t)
    k, s = URIRef("urn:baukoerper:1"), URIRef("urn:baukoerper:1:seite:west")
    F.add((k, RDF.type, G3N.Baukoerper)); F.add((k, G3N.umriss, Literal(g3.CRS + "POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))", datatype=GEO.wktLiteral)))
    F.add((k, G3N.nr, Literal(1, datatype=XSD.integer)))
    F.add((k, G3N.seite, s)); F.add((s, GEO.asWKT, Literal(g3.CRS + "LINESTRING (0 10, 0 0)", datatype=GEO.wktLiteral)))
    for i, (kl, w) in enumerate(([(klasse or g3.IVHBA.Gewaesserabstandslinie, linie)] if linie else []) + (dazu or [])):
        n, gn = URIRef(f"urn:linie:{i}"), URIRef(f"urn:linie:{i}:g")
        F.add((n, RDF.type, kl)); F.add((n, GEO.hasGeometry, gn)); F.add((gn, GEO.asWKT, Literal(g3.CRS + w, datatype=GEO.wktLiteral)))
    st = ox.Store()
    st.load(F.serialize(format="nt").encode("utf-8"), format=ox.RdfFormat.N_TRIPLES)
    cf, pf = g3._oxigraph_funktionen(), g3._praefixe(O)
    regeln = list(O.objects(regel or g3.IVHBA.gewaesserabstandslinienAbstandRezept, g3.IVHBA.regel))
    assert regeln, "Regel fehlt"
    for r in regeln:
        for c in O.objects(r, SH.construct):
            st.extend([ox.Quad(x.subject, x.predicate, x.object) for x in st.query(pf + str(c), custom_functions=cf)])
    v = [float(q.object.value) for q in st.quads_for_pattern(ox.NamedNode(str(s)), ox.NamedNode("http://example.org/ivhb#" + mass), None)]
    return v[0] if v else None


pruefe("Linie 3 m westlich, Gewässer links (Westen): Abstand", lauf("LINESTRING (-3 -20, -3 30)"), 3.0)
pruefe("Linie durch das Haus bei x = 2: Eindringtiefe", lauf("LINESTRING (2 -20, 2 30)"), -2.0)
pruefe("ohne Linie: kein Wert", lauf(), None)

# (4) Waldgrenze
for gem, n in (("bassersdorf", 0), ("duernten", 1), ("elgg", 0), ("embrach", 0), ("neftenbach", 4), ("richterswil", 0)):
    pruefe(f"{gem}: Waldgrenzen in Kraft", len(m.waldgrenzen_aus_umgebung(f"EFH_M0_{gem}")), n)
W = dict(klasse=g3.IVHBA.Waldgrenze, regel=g3.IVHBA.waldAbstandRezept, mass="waldAbstand")
pruefe("Waldgrenze 12 m westlich: Waldabstand", lauf("LINESTRING (-12 -20, -12 30)", **W), 12.0)
pruefe("Waldgrenze 12 m westlich, Richtung umgekehrt: gleich", lauf("LINESTRING (-12 30, -12 -20)", **W), 12.0)
pruefe("Waldgrenze und Waldabstandslinie: kein Waldabstand (Linie geht vor)",
       lauf("LINESTRING (-12 -20, -12 30)", dazu=[(g3.IVHBA.Waldabstandslinie, "LINESTRING (-5 -20, -5 30)")], **W), None)
pruefe("ohne Waldgrenze: kein Waldabstand", lauf(**W), None)
print("ok" if not fehler else f"{fehler} Fehler")
raise SystemExit(1 if fehler else 0)
