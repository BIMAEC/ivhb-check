"""Minimalbeispiel rdflib: äussere Variable ?f in FILTER NOT EXISTS, verschachtelt in UNION in FILTER NOT EXISTS (wie R1a)."""
import rdflib
from rdflib import Graph

print("rdflib", rdflib.__version__)
g = Graph().parse(data="""@prefix : <http://ex/> .
:w :bed :b . :b :art :NichtWahr ; :eig :hws .
:f :kontext :f .                       # :f ist keine Hauptwohnseite -> Bedingung erfüllt -> :f gehört ins Ergebnis
:g :kontext :g . :g :hws true .        # :g ist Hauptwohnseite -> Bedingung nicht erfüllt
""", format="turtle")
P = "PREFIX : <http://ex/>\n"
V = {
    "A wie R1a (NOT EXISTS > UNION > NOT EXISTS mit ?f)": """SELECT ?f WHERE { ?f :kontext ?x .
  FILTER NOT EXISTS { :w :bed ?b . FILTER NOT EXISTS {
      { ?b :art :Wahr ; :eig ?be . ?f :kontext ?t . ?t ?be true }
      UNION { ?b :art :NichtWahr ; :eig ?be . FILTER NOT EXISTS { ?f :kontext ?t . ?t ?be true } } } } }""",
    "B ohne UNION (nur der zweite Zweig)": """SELECT ?f WHERE { ?f :kontext ?x .
  FILTER NOT EXISTS { :w :bed ?b . FILTER NOT EXISTS {
      ?b :art :NichtWahr ; :eig ?be . FILTER NOT EXISTS { ?f :kontext ?t . ?t ?be true } } } }""",
    "D UNION, innen MINUS (kein Ersatz) statt NOT EXISTS": """SELECT ?f WHERE { ?f :kontext ?x .
  FILTER NOT EXISTS { :w :bed ?b . FILTER NOT EXISTS {
      { ?b :art :Wahr ; :eig ?be . ?f :kontext ?t . ?t ?be true }
      UNION { ?b :art :NichtWahr ; :eig ?be . BIND(?f AS ?f2) MINUS { ?f2 :kontext ?t . ?t ?be true } } } } }""",
    "E UNION aufgelöst in zwei FILTER (je Art eine Bedingung)": """SELECT ?f WHERE { ?f :kontext ?x .
  FILTER NOT EXISTS { :w :bed ?b . ?b :art :Wahr ; :eig ?be . FILTER NOT EXISTS { ?f :kontext ?t . ?t ?be true } }
  FILTER NOT EXISTS { :w :bed ?b . ?b :art :NichtWahr ; :eig ?be . ?f :kontext ?t . ?t ?be true } }""",
}
for n, q in V.items():
    print(f"{n}: {sorted(str(r[0]).rsplit('/', 1)[1] for r in g.query(P + q))}  (erwartet ['f'])")
