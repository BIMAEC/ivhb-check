"""SIA.1 (Projektteam 26.11.2026: «Klassifikation ist Absicht, wir müssen das anpassen»): SIA 416 steht entweder im Pset
CustomPset_SIA416.Raumtyp oder in der Klassifikation «SIA 416» (IfcClassificationReference, Rohfakt ifcp:Klassifikation.SIA%20416,
fakten.klassifikationen). Führt die Regel ivhba:azAnrechenbarRezept der Ontologie aus.

Fälle in einem Geschoss: nur Pset HNF (anrechenbar), nur Klassifikation HNF (anrechenbar), keines von beiden (keine Angabe, AZ.R3),
Pset NNF gegen Klassifikation HNF (das Pset geht vor: nicht anrechenbar), nur Klassifikation VF in einem Geschoss mit HNF (anrechenbar).
Zweites Geschoss: nur Klassifikation VF ohne HNF (nicht anrechenbar).
Aufruf (im Ordner tools/dispatcher): python test_sia1_klassifikation.py
"""
import tempfile
from pathlib import Path

from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF

import geo3d as g3

BOT = Namespace("https://w3id.org/bot#")
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
IFCP = Namespace("https://w3id.org/ivhb/ifcp/")
PSET, KLASS = IFCP["CustomPset_SIA416.Raumtyp"], IFCP["Klassifikation.SIA%20416"]

FAELLE = {  # Raum: (Geschoss, Pset, Klassifikation, erwartet azAnrechenbar; None = keine Angabe)
    "nurPset": ("EG", "HNF", None, True),
    "nurKlass": ("EG", None, "HNF", True),
    "keines": ("EG", None, None, None),
    "beideAbweichend": ("EG", "NNF", "HNF", False),
    "vfKlass": ("EG", None, "VF", True),
    "vfOhneHnf": ("UG", None, "VF", False),
}


def main() -> int:
    import pyoxigraph as ox
    F = Graph()
    for raum, (gs, pset, klass, _) in FAELLE.items():
        st, r = URIRef(f"urn:ifc:{gs}"), URIRef(f"urn:ifc:{raum}")
        F.add((st, RDF.type, BOT.Storey)); F.add((st, BOT.hasSpace, r)); F.add((r, RDF.type, BOT.Space))
        if pset:
            F.add((r, PSET, Literal(pset)))
        if klass:
            F.add((r, KLASS, Literal(klass)))
    O = g3.ableitung_graph()
    with tempfile.TemporaryDirectory() as d:
        nt = Path(d) / "spiel.nt"
        (F + O).serialize(nt, format="nt", encoding="utf-8")
        s = ox.Store(); s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    cf, pf = g3._oxigraph_funktionen(), g3._praefixe(O)
    q = str(O.value(O.value(IVHBA.azAnrechenbarRezept, IVHBA.regel), URIRef("http://www.w3.org/ns/shacl#construct")))
    ist = {}
    for t in s.query(pf + q, custom_functions=cf):
        ist.setdefault(t.subject.value.split(":")[-1], []).append(t.object.value == "true")
    fehler = 0
    for raum, (*_, soll) in FAELLE.items():
        w = ist.get(raum)
        ok = (w is None and soll is None) or (w is not None and len(w) == 1 and w[0] == soll)
        fehler += not ok
        print(f"{'ok    ' if ok else 'FEHLER'} {raum}: azAnrechenbar {w} (soll {soll})")
    print(f"{len(FAELLE) - fehler} von {len(FAELLE)} Fällen wie Soll")
    return 1 if fehler else 0


if __name__ == "__main__":
    raise SystemExit(main())
