"""RD.2: xsd:integer in rdflib wie in Oxigraph (SPARQL 1.1, XPath-Casting), nach geo3d._rdflib_registrieren.
Aufruf (aus tools/dispatcher): python test_rd2_integer.py  → Exit-Code 0, wenn alles stimmt."""
import sys
import warnings
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
warnings.simplefilter("ignore")
import geo3d as g3  # noqa: E402
import pyoxigraph as ox  # noqa: E402
from rdflib import Graph  # noqa: E402

g3._rdflib_registrieren()
P = "PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> "
FAELLE = ["xsd:integer(1.0e0 + 1.0e0)", "xsd:integer(2.5e0)", "xsd:integer(-2.5e0)", "xsd:integer(2.0)", "xsd:integer(-0.9)",
          'xsd:integer("7")', 'xsd:integer(" 7 ")', 'xsd:integer("+7")', 'xsd:integer("-7")', "xsd:integer(true)", "xsd:integer(false)", "xsd:integer(42)",
          'xsd:integer("2.5")', 'xsd:integer("abc")', 'xsd:integer("NaN"^^xsd:double)', 'xsd:integer("INF"^^xsd:double)',
          'STR(xsd:integer(1.0e0 + 2.0e0))']


def rd(e):
    r = [row[0] for row in Graph().query(P + f"SELECT ?x WHERE {{ BIND({e} AS ?x) }}")]
    return None if not r or r[0] is None else str(r[0])


def oxi(e):
    r = [b["x"] for b in ox.Store().query(P + f"SELECT ?x WHERE {{ BIND({e} AS ?x) }}")]
    return None if not r or r[0] is None else r[0].value


fehler = 0
for e in FAELLE:
    a, b = rd(e), oxi(e)
    ok = a == b
    fehler += not ok
    print("ok    " if ok else "FEHLER", f"{e:40s} rdflib {a!r:8s} Oxigraph {b!r}")
print(f"{len(FAELLE) - fehler} von {len(FAELLE)} gleich wie Oxigraph")
sys.exit(1 if fehler else 0)
