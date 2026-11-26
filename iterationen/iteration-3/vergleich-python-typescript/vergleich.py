"""TS.K: Vergleich der ganzen Kette TS gegen Python (zielarchitektur-ts.md §4), Teil für Teil und je Modell.
Teile:
  kontext   Geodienst-WKT im Kontext gegen die Rohfakten in der Messwerte-Datei von Python (experiments/runs/messwerte/<m>.ttl):
            AV-Gebäude, Verkehrsbaulinien, Strassengebiet und die Flags ohneWald-/ohneGewaesserabstandslinie. Was dort nicht steht
            (Parzelle, Bodenflächen, Wald, Gewässer, Terrain), bleibt «nicht prüfbar» (kommt aus denselben Ladefunktionen).
  fakten    Fakten-Graph der CLI (--fakten) gegen fakten.py (TS.F, Ordner mit <m>.nt), Tripel für Tripel, Zahlen 1e-9 relativ.
  urteile   V1: Urteile, R3, Hinweise und Zustände des Pakets gegen experiments/runs/pruefergebnis/<m>.json, als Multimenge
            «zeichengleich»; bei Urteilen zusätzlich «wertgleich» (ist und grenze als Zahl, 1e-9 relativ). Welcher Messgraph
            einging, steht unter «messgraph» (python: Messwerte-Datei von Python, ts: in TS gemessen). Offen, solange «regeln»
            oder «shacl» offen sind.
Aufruf: python -I vergleich.py <python-referenz-Checkout> <fakten.py-nt-Ordner> <kontext-Ordner> <lauf-aus>  -> JSON nach stdout
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

from rdflib import Graph, Literal, URIRef
from rdflib.namespace import RDF

REF, PYNT, KONTEXT, AUS = (Path(a) for a in sys.argv[1:5])
IVHBA = "http://example.org/ivhb-ableitung#"
GEO = "http://www.opengis.net/ont/geosparql#"
KLASSE = {"avGebaeude": "AVGebaeude", "verkehrsbaulinien": "Verkehrsbaulinie", "strassengebiet": "Strassengebiet",
          "waldabstandslinien": "Waldabstandslinie", "gewaesserabstandslinien": "Gewaesserabstandslinie", "waldgrenzen": "Waldgrenze",
          "bodenflaechen": "Bodenflaeche", "parzelle": "AVParzelle"}
PANEL = re.compile(r"\.(Panel\w*|Lining\w*|Threshold\w*|Transom\w*|Casing\w*|Frame\w*|First\w*|Second\w*)$")


def wert(o):
    if isinstance(o, Literal):
        v = o.toPython()
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            return ("zahl", float(v), str(o.datatype or ""))
        return ("lit", str(o), str(o.datatype or ""))
    return ("iri", str(o))


def gleich(a, b):
    if a[0] == b[0] == "zahl":
        return a[2] == b[2] and abs(a[1] - b[1]) <= 1e-9 * max(1.0, abs(a[1]))
    return a == b


def fakten(py_nt, ts_nt):
    def lade(f):
        g = Graph(); g.parse(f, format="nt"); d = defaultdict(list)
        for s, p, o in g:
            d[(str(s), str(p))].append(wert(o))
        return d, len(g)
    py, n_py = lade(py_nt); ts, n_ts = lade(ts_nt)
    z = Counter(tripel_py=n_py, tripel_ts=n_ts)
    for k in set(py) | set(ts):
        a, b = list(py.get(k, [])), list(ts.get(k, []))
        for x in list(a):
            y = next((y for y in b if gleich(x, y)), None)
            if y is not None:
                a.remove(x); b.remove(y); z["gleich"] += 1
        n = min(len(a), len(b)); z["anders"] += n
        for x in a[n:]:
            z["fehlt_panel" if PANEL.search(k[1]) else "fehlt_unbekannt" if x[:2] == ("lit", "UNKNOWN") else "fehlt_rest"] += 1
        z["mehr"] += len(b) - n
    return dict(z)


def kontext(k, mw):
    g = Graph(); g.parse(mw, format="turtle")
    r = {}
    for schluessel, klasse in KLASSE.items():
        knoten = set(g.subjects(RDF.type, URIRef(IVHBA + klasse)))
        if not knoten:
            r[schluessel] = "nicht prüfbar" if k["geodienste"].get(schluessel) else "leer, auch in Python"
            continue
        py = Counter(str(w) for n in knoten for gm in g.objects(n, URIRef(GEO + "hasGeometry")) for w in g.objects(gm, URIRef(GEO + "asWKT")))
        ts = Counter(e["wkt"] if isinstance(e, dict) else e for e in k["geodienste"].get(schluessel, []))
        r[schluessel] = "gleich" if py == ts else f"anders: py {sum(py.values())}, ts {sum(ts.values())}, gemeinsam {sum((py & ts).values())}"
    for flag in ("ohneWaldabstandslinie", "ohneGewaesserabstandslinie"):
        py = any(True for _ in g.triples((URIRef("urn:parzelle:eigene"), URIRef(IVHBA + flag), None)))
        ts = k.get(flag, (k.get("zusatz") or {}).get(flag))
        r[flag] = "gleich" if py == bool(ts) else f"anders: py {py}, ts {ts}"
    return r


def zahl(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def urteile(py, ts):
    """Je Liste (urteile, r3, hinweise, zustaende): zeichengleich als Multimenge; bei urteile zusätzlich «wertgleich»
    (ist und grenze als Zahl auf 1e-9 relativ, sonst gleich wie zeichengleich)."""
    r = {}
    for art in ("urteile", "r3", "hinweise", "zustaende"):
        a = Counter(json.dumps({kk: vv for kk, vv in x.items() if kk != "modell"}, sort_keys=True, ensure_ascii=False) for x in py.get(art) or [])
        b = Counter(json.dumps({kk: vv for kk, vv in x.items() if kk != "modell" and vv is not None}, sort_keys=True, ensure_ascii=False) for x in ts.get(art) or [])
        a = Counter({kk: vv for kk, vv in a.items()})
        r[art] = {"py": sum(a.values()), "ts": sum(b.values()), "zeichengleich": sum((a & b).values())}
        if art == "urteile":
            def schluessel(x):
                return (x["mass"], x["fokus"], x.get("verletzt"))
            pa = sorted((json.loads(x) for x in (a - b).elements()), key=lambda x: str(schluessel(x)))
            tb = [json.loads(x) for x in (b - a).elements()]
            wg = 0
            for x in pa:
                y = next((y for y in tb if schluessel(y) == schluessel(x) and all(
                    (zahl(x.get(f)) is not None and zahl(y.get(f)) is not None and abs(zahl(x[f]) - zahl(y[f])) <= 1e-9 * max(1, abs(zahl(x[f]))))
                    or x.get(f) == y.get(f) for f in ("ist", "grenze"))), None)
                if y is not None:
                    tb.remove(y); wg += 1
            r[art]["wertgleich"] = r[art]["zeichengleich"] + wg
            r[art]["verletzt_py"] = sum(1 for x in py.get(art) or [] if x.get("verletzt"))
            r[art]["verletzt_ts"] = sum(1 for x in ts.get(art) or [] if x.get("verletzt"))
            if pa and len(tb):
                r[art]["beispiel"] = {"py": pa[0], "ts": tb[0]}
    return r


def urteile_ziel(p):
    d = json.loads(p.read_text(encoding="utf-8"))
    return {"urteile": len(d["urteile"]), "verletzt": sum(1 for u in d["urteile"] if u.get("verletzt")), "r3": len(d.get("r3") or []),
            "hinweise": len(d.get("hinweise") or [])}


lauf = json.loads((AUS / "lauf.json").read_text(encoding="utf-8"))
ergebnis, summe = {}, defaultdict(Counter)
for m in sorted(lauf):
    paket = json.loads((AUS / "pakete" / f"{m}.json").read_text(encoding="utf-8"))
    offen = set(paket.get("offen") or [])
    k = json.loads((KONTEXT / f"{m}.json").read_text(encoding="utf-8"))
    e = {"kontext": kontext(k, REF / "experiments" / "runs" / "messwerte" / f"{m}.ttl"),
         "fakten": fakten(PYNT / f"{m}.nt", AUS / "fakten" / f"{m}.nt"),
         "messgraph": (paket.get("kopf") or {}).get("messgraph", "keiner"),
         "urteile": ({"stand": "offen (" + ", ".join(sorted(offen & {"regeln", "shacl"})) + ")"} if offen & {"regeln", "shacl"} else
                     urteile(json.loads((REF / "experiments" / "runs" / "pruefergebnis" / f"{m}.json").read_text(encoding="utf-8")), paket)),
         "ziel_python": urteile_ziel(REF / "experiments" / "runs" / "pruefergebnis" / f"{m}.json")}
    ergebnis[m] = e
    summe["fakten"].update(e["fakten"])
    for s, v in e["kontext"].items():
        summe["kontext"][f"{s}: {v.split(':')[0]}"] += 1
    summe["urteile_ziel_python"].update(e["ziel_python"])
    for art, v in e["urteile"].items():
        if isinstance(v, dict):
            summe[art].update({kk: vv for kk, vv in v.items() if isinstance(vv, int)})
print(json.dumps({"modelle": len(ergebnis), "summe": {k: dict(v) for k, v in summe.items()}, "je_modell": ergebnis},
                 ensure_ascii=False, indent=1))
