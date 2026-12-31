"""Spielfall CW.1: Vorhangfassaden mit IsExternal gehören zur Gruppe ivhba:Aussenwaende.

Liest die Auswahl (ivhba:elemente) aus ontologie/zielbild/ivhb.ttl (Abschnitt 9.M, bis 010.1 ableitung.ttl) und führt sie auf einem kleinen Graphen aus, ohne Modell.
Erwartet: Wand aussen und Vorhangfassade aussen; nicht: Vorhangfassade innen, Wand ohne IsExternal, Platte aussen.
Aufruf (im Ordner tools/dispatcher): python -m pytest -q test_cw1.py
"""
from pathlib import Path

from rdflib import Graph, URIRef

HIER = Path(__file__).resolve().parent
ABLEITUNG = HIER.parents[1] / "ontologie" / "zielbild" / "ivhb.ttl"
IVHBA = "http://example.org/ivhb-ableitung#"

SPIEL = """
@prefix bot:   <https://w3id.org/bot#> .
@prefix beo:   <https://pi.pauwel.be/voc/buildingelement#> .
@prefix bsddp: <https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/> .
@prefix ex:    <http://example.org/spiel#> .
ex:G a bot:Building ; bot:hasStorey ex:EG .
ex:EG bot:containsElement ex:WandAussen , ex:VFAussen , ex:VFInnen , ex:WandOhne , ex:PlatteAussen .
ex:WandAussen a beo:Wall ; bsddp:IsExternal true .
ex:VFAussen a beo:CurtainWall ; bsddp:IsExternal true .
ex:VFInnen a beo:CurtainWall ; bsddp:IsExternal false .
ex:WandOhne a beo:Wall .
ex:PlatteAussen a beo:Slab ; bsddp:IsExternal true .
"""


def auswahl() -> set[str]:
    O = Graph().parse(ABLEITUNG)
    q = str(O.value(URIRef(IVHBA + "Aussenwaende"), URIRef(IVHBA + "elemente")))
    pf = "".join(f"PREFIX {p}: <{n}>\n" for p, n in O.namespaces() if p)
    F = Graph().parse(data=SPIEL, format="turtle")
    g = URIRef("http://example.org/spiel#G")
    return {str(r[0]).rsplit("#", 1)[1] for r in F.query(pf + q.replace("$this", f"<{g}>"))}


def test_cw1_vorhangfassade_aussen_zaehlt():
    assert auswahl() == {"WandAussen", "VFAussen"}


def test_cw2_vorhangfassade_ist_aussenwand():
    """CW.2: istAussenwand gemessen an beo:CurtainWall, Regel A1 liefert IsExternal."""
    O = Graph().parse(ABLEITUNG)
    IVHB = "http://example.org/ivhb#"
    an = {str(o) for o in O.objects(URIRef(IVHB + "istAussenwand"), URIRef(IVHB + "gemessenAn"))}
    assert "https://pi.pauwel.be/voc/buildingelement#CurtainWall" in an
    SH = "http://www.w3.org/ns/shacl#"
    rg = O.value(URIRef(IVHBA + "istAussenwand_A1"), URIRef(IVHBA + "regel"))
    q = str(O.value(rg, URIRef(SH + "construct")))
    pf = "".join(f"PREFIX {p}: <{n}>\n" for p, n in O.namespaces() if p)
    F = Graph().parse(data=SPIEL, format="turtle")
    werte = {}
    for e in ("VFAussen", "VFInnen"):
        for _, _, w in F.query(pf + q.replace("$this", f"<http://example.org/spiel#{e}>")):
            werte[e] = w.toPython()
    assert werte == {"VFAussen": True, "VFInnen": False}
