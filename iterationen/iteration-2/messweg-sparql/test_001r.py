"""Spielfall 001.R: die Dachkonstruktion in ontologie/zielbild/ivhb.ttl (Abschnitt 9.M, bis 010.1 ableitung.ttl) ohne verschachteltes EXISTS (rdflib).

Gebäude A: Platte «falsch» und Dach «tragend» -> nur das Dach; Gebäude B: einzige Platte «falsch» -> zählt, mit Hinweis.
Aufruf (im Ordner tools/dispatcher): python -m pytest -q test_001r.py
"""
from pathlib import Path

from rdflib import Graph, URIRef

ABLEITUNG = Path(__file__).resolve().parents[2] / "ontologie" / "zielbild" / "ivhb.ttl"
IVHB, IVHBA, EX = "http://example.org/ivhb#", "http://example.org/ivhb-ableitung#", "http://example.org/spiel#"

SPIEL = """
@prefix bot:   <https://w3id.org/bot#> .
@prefix beo:   <https://pi.pauwel.be/voc/buildingelement#> .
@prefix bsddp: <https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/> .
@prefix ex:    <http://example.org/spiel#> .
ex:A bot:hasStorey ex:A1 . ex:A1 bot:containsElement ex:PlatteA , ex:DachA .
ex:PlatteA a beo:Slab-ROOF ; bsddp:LoadBearing false .
ex:DachA a beo:Roof ; bot:hasSubElement ex:TeilA .
ex:B bot:hasStorey ex:B1 . ex:B1 bot:containsElement ex:PlatteB .
ex:PlatteB a beo:Slab-ROOF ; bsddp:LoadBearing false .
"""


def lauf(q: str, gebaeude: str) -> set[str]:
    O = Graph().parse(ABLEITUNG)
    pf = "".join(f"PREFIX {p}: <{n}>\n" for p, n in O.namespaces() if p)
    F = Graph().parse(data=SPIEL, format="turtle")
    return {str(r[0]).rsplit("#", 1)[1] for r in F.query(pf + q, initBindings={"this": URIRef(EX + gebaeude)})}


def abfragen():
    O = Graph().parse(ABLEITUNG)
    d = URIRef(IVHB + "Dachkonstruktion")
    el = str(O.value(d, URIRef(IVHBA + "elemente")))
    hw = str(O.value(O.value(d, URIRef(IVHBA + "hinweis")), URIRef(IVHBA + "elemente")))
    return el, hw


def test_dach_ohne_verschachteltes_exists():
    el, hw = abfragen()
    assert lauf(el, "A") == {"TeilA"}
    assert lauf(el, "B") == {"PlatteB"}
    assert lauf(hw, "A") == set()
    assert lauf(hw, "B") == {"PlatteB"}
