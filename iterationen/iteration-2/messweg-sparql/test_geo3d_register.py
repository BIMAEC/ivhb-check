"""SO.1: das Register FUNKTIONEN in geo3d.py und die Einträge geo3d:Funktion in
ontologie/zielbild/geo3d.ttl stimmen 1:1 überein. Die GeoSPARQL-Funktionen (geof:distance, geof:boundary) registriert geo3d.py
unter ihrer vollen IRI; sie gehören nicht zu geo3d und zählen nicht.
Aufruf (im Ordner tools/dispatcher): python test_geo3d_register.py
"""
from pathlib import Path

from rdflib import Graph, Namespace
from rdflib.namespace import RDF

import geo3d as g3

GEO3D = Namespace("https://w3id.org/ivhb/geo3d#")
TTL = Path(__file__).resolve().parents[2] / "ontologie" / "zielbild" / "geo3d.ttl"


def main() -> int:
    code = {n for n in g3.FUNKTIONEN if not n.startswith("http")}
    g = Graph().parse(TTL, format="turtle")
    ttl = {str(s).removeprefix(str(GEO3D)) for s in g.subjects(RDF.type, GEO3D.Funktion)}
    nur_code, nur_ttl = sorted(code - ttl), sorted(ttl - code)
    print(f"geo3d.py: {len(code)} Funktionen, geo3d.ttl: {len(ttl)} Einträge")
    if nur_code:
        print("FEHLER nur in geo3d.py:", ", ".join(nur_code))
    if nur_ttl:
        print("FEHLER nur in geo3d.ttl:", ", ".join(nur_ttl))
    if not nur_code and not nur_ttl:
        print("ok     Register und geo3d.ttl stimmen 1:1 überein")
    return 1 if nur_code or nur_ttl else 0


if __name__ == "__main__":
    raise SystemExit(main())
