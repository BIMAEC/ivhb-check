"""TS.I5: Schranken der Ebene b (ganze Kette mit ifc-lite-Netzen) aus einem V2-Lauf, wie ZA.TS (zielarchitektur-ts.md §3):
Schranke = 2 x die grösste Abweichung |Ist_V2 - Ist_Py| je Grösse und je Art (m, m², m³, Ziffer). Danach: wie viele Urteile
bekämen den Grenzfall-Hinweis «Netzquelle kann das Urteil ändern» (|Ist - Grenze| < Schranke)?

- Nur die Abweichung der Netzquelle zählt: Urteile, bei denen schon V1 (Pythons Geometrie, TS-Funktionen) von Python abweicht
  (mehr als die Auflösung 0.001), fallen weg. Das sind Fehler der Ebene a (TS.MG, TS.M), keine Netzquelle.
- Baukörper zugeordnet über die Dachelemente (fokus.py, Ergebnis-JSON mit «je_modell.zuordnung»).
- Gezählt wird mit dem Ist von V2 (so sähe es die TS-Kette selbst) und mit dem Ist von Python.

Aufruf: python -I -X utf8 test/kette/schranken.py <python-referenz> <v1-lauf> <v2-lauf> <fokus-v1.json> <fokus-v2.json> [aus.json]
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

REF, V1, V2 = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
ZU = {"v1": json.loads(Path(sys.argv[4]).read_text(encoding="utf-8"))["je_modell"],
      "v2": json.loads(Path(sys.argv[5]).read_text(encoding="utf-8"))["je_modell"]}
AUFLOESUNG = 0.001
# TS.MG8, D12: Schranke je Mass aus integration-remote b072e4d,
# reports/drafts/py-d12/daten/schranken-vorschlag.json (Feld «vorschlag»); ersetzt SCHRANKE_ZATS je Art. Höhen, Längen und
# Abstände 0.01 m, baumassenziffer und Ausnuetzungsziffer 0.0005, dachaufbautenAnteil 0.001, Geschosszahlen 0 (exakt).
SCHRANKE_D12 = {"Ausnuetzungsziffer": 0.0005, "baulinienAbstand": 0.01, "baumassenziffer": 0.0005, "dachUndAttikageschossZahl": 0,
                "dachaufbautenAnteil": 0.001, "fassadenHoehe": 0.01, "gebaeudeAbstandGebaeude": 0.01, "gebaeudeAbstandKleinbaute": 0.01,
                "gebaeudeLaenge": 0.01, "grenzAbstand": 0.01, "lichteHoehe": 0.01, "lichteHoeheHalbeFlaeche": 0.01, "strassenAbstand": 0.01,
                "untergeschossZahl": 0, "vollgeschossZahl": 0, "waldabstandslinienAbstand": 0.01}


def art(mass: str) -> str:
    m = mass.lower()
    if m.endswith("zahl"):
        return "anzahl"
    return "ziffer" if "ziffer" in m or "anteil" in m else "m2" if "flaeche" in m else "m3" if "volumen" in m else "m"


def zahl(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def urteile(lauf: Path, v: str, m: str) -> dict:
    z = ZU[v][m].get("zuordnung", {})  # TS.MG8: fokus.py ordnet nicht mehr zu (leer)

    def neu(f: str) -> str:
        r = re.match(r"^(\d+)(:.*)?$", f)
        return z.get(r.group(1), r.group(1)) + (r.group(2) or "") if r else f
    d = defaultdict(list)
    for u in json.loads((lauf / "pakete" / f"{m}.json").read_text(encoding="utf-8"))["urteile"]:
        d[(u["mass"], neu(u["fokus"]), u.get("grenze"))].append(u)
    return d


zeilen = []   # je Python-Urteil: mass, grenze, ist_py, ist_v1, ist_v2
ts_alle = []  # alle V2-Urteile (für die Zählung mit dem Ist von TS)
for p in sorted((V2 / "pakete").glob("*.json")):
    m = p.stem
    py = json.loads((REF / "experiments" / "runs" / "pruefergebnis" / f"{m}.json").read_text(encoding="utf-8"))["urteile"]
    a, b = urteile(V1, "v1", m), urteile(V2, "v2", m)
    ts_alle += [dict(u, modell=m) for us in b.values() for u in us]
    for u in py:
        k = (u["mass"], u["fokus"], u.get("grenze"))
        x, y = a.get(k, []), b.get(k, [])
        zeilen.append({"modell": m, "mass": u["mass"], "fokus": u["fokus"], "grenze": u.get("grenze"), "ist_py": u.get("ist"),
                       "ist_v1": x[0].get("ist") if len(x) == 1 else None, "ist_v2": y[0].get("ist") if len(y) == 1 else None})

abw_mass, abw_art, wo = defaultdict(float), defaultdict(float), {}
ausgelassen = Counter()
for e in zeilen:
    p, a, b = zahl(e["ist_py"]), zahl(e["ist_v1"]), zahl(e["ist_v2"])
    if p is None or b is None:
        continue
    if a is None or abs(a - p) > AUFLOESUNG + 1e-12:
        ausgelassen[e["mass"]] += 1
        continue
    d = abs(b - p)
    if d > abw_mass[e["mass"]]:
        abw_mass[e["mass"]] = d
        wo[e["mass"]] = f'{e["modell"]} {e["fokus"]}: py {e["ist_py"]}, v2 {e["ist_v2"]}'
    abw_art[art(e["mass"])] = max(abw_art[art(e["mass"])], d)
schranke_mass = {k: round(2 * v, 9) for k, v in sorted(abw_mass.items())}
schranke_art = {k: round(2 * v, 9) for k, v in sorted(abw_art.items())}


def zaehle(liste, ist_feld, schranke_von):
    n, je = 0, Counter()
    for e in liste:
        g, x = zahl(e.get("grenze")), zahl(e.get(ist_feld))
        s = schranke_von(e["mass"])
        if g is not None and x is not None and s and abs(x - g) < s:
            n += 1
            je[e["mass"]] += 1
    return {"anzahl": n, "je_mass": dict(je)}


hinweise = {}
for name, f in (("je_art", lambda m: schranke_art.get(art(m))), ("je_mass", lambda m: schranke_mass.get(m)),
                ("d12", lambda m: SCHRANKE_D12.get(m))):
    hinweise[name] = {"ist_v2": zaehle(ts_alle, "ist", f), "ist_py": zaehle(zeilen, "ist_py", f)}
aus = {"urteile_py": len(zeilen), "urteile_v2": len(ts_alle), "aufloesung": AUFLOESUNG,
       "groesste_abweichung_je_mass": dict(sorted(abw_mass.items())), "wo": wo, "schranke_je_mass": schranke_mass,
       "schranke_je_art": schranke_art, "schranke_d12": SCHRANKE_D12, "ausgelassen_v1_weicht_ab": dict(ausgelassen),
       "hinweise": hinweise}
if len(sys.argv) > 6:
    Path(sys.argv[6]).write_text(json.dumps(aus, indent=1, ensure_ascii=False), encoding="utf-8")
print(json.dumps(aus, indent=1, ensure_ascii=False))
