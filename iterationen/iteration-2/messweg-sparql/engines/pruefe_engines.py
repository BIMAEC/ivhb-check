"""Engine-Vergleich der Regeln R0–R3 (Analyse 23.11., Bericht 9.12). Nur lesend; regeln.ttl bleibt unverändert.

1. Minimalbeispiele je Fehlerklasse:
   J1 Jena-Optimierer: FILTER(?a = ?b) in OPTIONAL, ?b links ungebunden  (j1_optional_filter.rq, Jena an/aus, Comunica)
   J2 MAX/MIN über eine Gruppe mit ungebundenem Wert                      (j2_max_ungebunden.rq, Jena, Comunica)
   R1 rdflib: äussere Variable in FILTER NOT EXISTS in UNION in FILTER NOT EXISTS (r1_rdflib_not_exists.py)
2. Spielfall in allen Wegen: Node/Comunica, P1 rdflib, P2 pyshacl, P3 Jena (Optimierer an und aus),
   mit regeln.ttl wie im Repo (seit R.2, Projektteam 23.11., umgeschrieben wie der Vorschlag aus umschreiben.py, der damit erledigt ist).
Aufruf (aus tools/dispatcher): python engines/pruefe_engines.py <arbeitsordner>
"""
import os
import subprocess
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER.parent))
import dispatcher  # noqa: E402
import r0r3_pyshacl as r  # noqa: E402

ARBEIT = Path(sys.argv[1]).resolve()
ARBEIT.mkdir(parents=True, exist_ok=True)
PY = sys.executable


def run(*a, **k):
    env = {**os.environ, "PYTHONIOENCODING": "utf-8"}
    return subprocess.run([str(x) for x in a], capture_output=True, text=True, encoding="utf-8", env=env, **k)


def jena_mini(rq):
    out = run(dispatcher.JAVA, "-cp", dispatcher.JENA_CP, HIER / "Mini.java", (HIER / "mini.ttl").read_text(encoding="utf-8"),
              (HIER / rq).read_text(encoding="utf-8")).stdout
    return out[out.index("Optimierer an"):]


print("== J1 Jena", jena_mini("j1_optional_filter.rq"))
print("== J1 Comunica\n" + run("node", HIER / "comunica.mjs", HIER / "mini.ttl", HIER / "j1_optional_filter.rq").stdout)
print("== J2 Jena", jena_mini("j2_max_ungebunden.rq"))
print("== J2 Comunica\n" + run("node", HIER / "comunica.mjs", HIER / "mini.ttl", HIER / "j2_max_ungebunden.rq").stdout)
print("== R1 rdflib\n" + run(PY, HIER / "r1_rdflib_not_exists.py").stdout)

original = HIER.parents[2] / "ontologie" / "zielbild"
repo = HIER.parents[2]

orig_jena = dispatcher.jena
ONTO0 = list(r.ONTO)


def jena_mit(opt):
    def f(*args):
        p = run(dispatcher.JAVA, f"-Dopt={opt}", "-cp", dispatcher.JENA_CP, HIER / "LaufOpt.java", *args)
        if p.returncode:
            raise RuntimeError(p.stderr[-2000:])
        return p.stdout
    return f


def zaehle(name, weg):
    e, e3 = r.erwartungen()
    g = r.lade()
    ist, r3, hws = r.pruefe(g, weg(g))
    gut = lambda x: any(y[0] == x[0] and y[1] == x[1] and abs(y[2] - x[2]) < 1e-9 and y[3] == x[3] for y in ist)
    ok = sum(map(gut, e)) + sum(1 for x in e3 if x in r3) + (hws == ["H2"])
    falsch = [f"{x[0]} {x[1]} erwartet {x[2]}, ist {[y[2] for y in ist if y[0] == x[0] and y[1] == x[1]]}" for x in e if not gut(x)]
    print(f"   {name}: {ok}/{len(e) + len(e3) + 1}" + ("" if not falsch else "  falsch: " + "; ".join(falsch)))


for titel, ordner in (("regeln.ttl wie im Repo", original),):
    print(f"== Spielfall, {titel}")
    s = run("node", repo / "tools" / "zielbild" / "spielfall.mjs", cwd=repo).stdout  # Spielfall des Repos (80 Prüfungen; spielfall_ordner.mjs ist ein älterer Stand mit 79)
    print("   Node/Comunica:", [z for z in s.splitlines() if "Prüfungen stimmen" in z][0].split(";")[0])
    r.ONTO = [ordner / p.name for p in ONTO0]
    zaehle("P1 rdflib", r.p1)
    zaehle("P2 pyshacl", r.p2)
    for opt in ("an", "aus"):
        dispatcher.jena = jena_mit(opt)
        zaehle(f"P3 Jena, Optimierer {opt}", r.p3)
    dispatcher.jena = orig_jena
