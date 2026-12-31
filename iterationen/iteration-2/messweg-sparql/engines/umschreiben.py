"""Vorschlag (nur im Scratchpad): R1a und R1c so umgeschrieben, dass rdflib, Jena und Comunica gleich rechnen.
Aufruf: python umschreiben.py <zielordner>  (schreibt alle Dateien aus ontologie/zielbild dorthin, regeln.ttl umgeschrieben).
Das Original ontologie/zielbild/regeln.ttl bleibt unverändert. Analyse 23.11., Bericht 9.12; nur Vorschlag."""
import shutil
import sys
from pathlib import Path

QUELLE = Path(__file__).resolve().parents[3] / "ontologie" / "zielbild"
ZIEL = Path(sys.argv[1])
ZIEL.mkdir(exist_ok=True)
for f in QUELLE.glob("*.ttl"):
    shutil.copy(f, ZIEL / f.name)

t = (QUELLE / "regeln.ttl").read_text(encoding="utf-8").replace("\r\n", "\n")

# (1) rdflib: Bedingungen ohne UNION in FILTER NOT EXISTS; je Art ein eigener Filter (gleiche Bedeutung: jede Bedingung erfüllt,
#     eine Bedingung ohne bekannte Art ist nie erfüllt).
alt_bed = t[t.index("  FILTER NOT EXISTS { ?w ivhb:bedingung ?b .\n    FILTER NOT EXISTS {"):t.index('}""" ] ;\n\n  # R1b')]
neu_bed = """  FILTER NOT EXISTS { ?w ivhb:bedingung ?b . ?b ivhb:art ivhb:EigenschaftWahr ; ivhb:eigenschaft ?be .
    FILTER NOT EXISTS { ?f ivhb:kontext ?t . ?t ?be true } }
  FILTER NOT EXISTS { ?w ivhb:bedingung ?b . ?b ivhb:art ivhb:EigenschaftNichtWahr ; ivhb:eigenschaft ?be . ?f ivhb:kontext ?t . ?t ?be true }
  FILTER NOT EXISTS { ?w ivhb:bedingung ?b . ?b ivhb:art ivhb:MassUeberSchwelle ; ivhb:mass ?bm ; ivhb:schwelle ?bs .
    FILTER NOT EXISTS { ?f ivhb:kontext ?t . ?t ?bm ?bv . FILTER(?bv > ?bs) } }
  FILTER NOT EXISTS { ?w ivhb:bedingung ?b . ?b ivhb:art ivhb:MassHoechstensSchwelle ; ivhb:mass ?bm ; ivhb:schwelle ?bs .
    FILTER NOT EXISTS { ?f ivhb:kontext ?t . ?t ?bm ?bv . FILTER(?bv <= ?bs) } }
  FILTER NOT EXISTS { ?w ivhb:bedingung ?b .
    FILTER NOT EXISTS { ?b ivhb:art ?ba . FILTER(?ba IN (ivhb:EigenschaftWahr, ivhb:EigenschaftNichtWahr, ivhb:MassUeberSchwelle, ivhb:MassHoechstensSchwelle)) } }
"""
assert alt_bed.count("FILTER NOT EXISTS") == 3
t = t.replace(alt_bed, neu_bed, 1)

# (1b) dasselbe in R0d Einstufen (Fokus ?t statt ?f, zwei Arten mehr)
alt_r0d = t[t.index("  FILTER NOT EXISTS { ?r ivhb:bedingung ?b .\n    FILTER NOT EXISTS {"):t.index('}""" ] ;', t.index('rdfs:label "R0d Einstufen"'))]
neu_r0d = """  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:EigenschaftWahr ; ivhb:eigenschaft ?be . FILTER NOT EXISTS { ?t ?be true } }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:EigenschaftNichtWahr ; ivhb:eigenschaft ?be . ?t ?be true }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:MassUeberSchwelle ; ivhb:mass ?bm ; ivhb:schwelle ?bs .
    FILTER NOT EXISTS { ?t ?bm ?bv . FILTER(?bv > ?bs) } }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:MassHoechstensSchwelle ; ivhb:mass ?bm ; ivhb:schwelle ?bs .
    FILTER NOT EXISTS { ?t ?bm ?bv . FILTER(?bv <= ?bs) } }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:NameEnthaelt ; ivhb:muster ?mu .
    FILTER NOT EXISTS { ?t rdfs:label|ivhb:raumName ?nm . FILTER(REGEX(STR(?nm), ?mu, "i")) } }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b . ?b ivhb:art ivhb:NameEnthaeltNicht ; ivhb:muster ?mu .
    ?t rdfs:label|ivhb:raumName ?nm . FILTER(REGEX(STR(?nm), ?mu, "i")) }
  FILTER NOT EXISTS { ?r ivhb:bedingung ?b .
    FILTER NOT EXISTS { ?b ivhb:art ?ba . FILTER(?ba IN (ivhb:EigenschaftWahr, ivhb:EigenschaftNichtWahr, ivhb:MassUeberSchwelle,
                                                          ivhb:MassHoechstensSchwelle, ivhb:NameEnthaelt, ivhb:NameEnthaeltNicht)) } }
"""
assert alt_r0d.count("UNION") == 5, alt_r0d.count("UNION")
t = t.replace(alt_r0d, neu_r0d, 1)

# (2) Jena-Optimierer: kein FILTER(?a = ?b) mit einer Variablen, die links ungebunden sein kann; ?mm im selben OPTIONAL binden.
a = "OPTIONAL { ?z ivhb:mass ?mm } OPTIONAL { ?f ?mp ?mv . FILTER(?mp = ?mm) }"
assert a in t
t = t.replace(a, "OPTIONAL { ?z ivhb:mass ?mm . OPTIONAL { ?f ?mm ?mv } }", 1)

# (3) MAX/MIN über Zeilen mit ungebundenem Wert: in jeder Zeile einen Wert setzen (Platzhalter), danach zurück auf ungebunden.
for alt, neu in (("(MAX(?u) AS ?unter) (MIN(?o) AS ?ueber)", "(MAX(COALESCE(?u, -1.0e9)) AS ?unter0) (MIN(COALESCE(?o, 1.0e9)) AS ?ueber0)"),
                 ("  BIND(?basis + ?zs AS ?roh)\n",
                  "  BIND(IF(?unter0 > -1.0e8, ?unter0, ?ohne) AS ?unter) BIND(IF(?ueber0 < 1.0e8, ?ueber0, ?ohne) AS ?ueber)\n  BIND(?basis + ?zs AS ?roh)\n")):
    assert alt in t, alt
    t = t.replace(alt, neu, 1)
(ZIEL / "regeln.ttl").write_text(t, encoding="utf-8")
print("ok", ZIEL)
