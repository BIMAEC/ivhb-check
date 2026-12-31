"""TS.I4: Fokus und gekippte Urteile eines Laufs (V1, V2) gegen Python (python-referenz).

1. Fokus: Urteile als Multimenge von (mass, fokus).
   TS.MG8: Die Zuordnung der Baukörper über die Dachelemente (TS.I4) ist entfernt. Mit dem Korpus py-d7-d4 gab es 0 Zuordnungen;
   die Schlüssel «zugeordnet» bleiben für vergleich-30.mjs und heissen jetzt: ohne Umbenennung.
2. Gekippt: gleicher (mass, fokus, grenze), anderes «verletzt». Nahe an der Grenze, wenn |Ist - Grenze| < Schranke, mit
   a) den Schranken D12 je Mass (SCHRANKE_D12, TS.MG8; vorher ZA.TS je Art),
   b) dem Doppelten der grössten Abweichung |Ist_TS - Ist_Py| dieses Laufs je Art, über die nicht gekippten Urteile.
   Ist = der Wert von Python (das Referenzurteil); geprüft wird zusätzlich der Wert von TS.
3. TS.MG8, D12: gleich in der Schranke = zeichengleich, oder alles gleich ausser «ist» und |Ist_TS - Ist_Py| <= Schranke des Masses.
   Grenzfall-Hinweis = Urteil mit |Ist - Grenze| < Schranke (Schranke 0: nie), gezählt über alle Urteile von Python und von TS.

Aufruf: python -I -X utf8 test/kette/fokus.py <python-referenz-Checkout> <lauf-aus> [aus.json]
"""
import json
import os
import sys
from collections import Counter, defaultdict
from pathlib import Path

REF, AUS = Path(sys.argv[1]), Path(sys.argv[2])
# TS.I16: Ordner der Python-Urteile unter experiments/runs (Vorgabe pruefergebnis = A; pruefergebnis-atlas-v034 = B)
ERGEBNIS = os.environ.get("FOKUS_ERGEBNIS", "pruefergebnis")
# TS.I16: FOKUS_ZAHLEN=1: grenze und ist als Zahl in einer Form ("1.0" wie "1", "12.50" wie "12.5"); ältere Python-Läufe (z. B.
# pruefergebnis-atlas-v034, Commit 2da12f5) schreiben die Grenze mit ".0". Nur für den Vergleich; ohne den Schalter wie bisher.
ZAHLEN = os.environ.get("FOKUS_ZAHLEN") == "1"


def zahlform(u: dict) -> dict:
    def f(x):
        try:
            return format(float(x), ".15g") if isinstance(x, str) else x
        except ValueError:
            return x
    return dict(u, **{k: f(u[k]) for k in ("grenze", "ist") if k in u})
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


summe = Counter()
gekippt = []
ohne_schranke = set()


def grenzfall(liste) -> int:
    """TS.MG8, D12: Urteile mit |Ist - Grenze| < Schranke des Masses"""
    n = 0
    for u in liste:
        g, x, s = zahl(u.get("grenze")), zahl(u.get("ist")), SCHRANKE_D12.get(u["mass"])
        n += g is not None and x is not None and s is not None and abs(x - g) < s
    return n
abw = defaultdict(float)
je = {}
paare_alle = []
for p in sorted((AUS / "pakete").glob("*.json")):
    m = p.stem
    pyu = json.loads((REF / "experiments" / "runs" / ERGEBNIS / f"{m}.json").read_text(encoding="utf-8"))["urteile"]
    tsu = json.loads(p.read_text(encoding="utf-8"))["urteile"]
    if ZAHLEN:
        pyu, tsu = [zahlform(u) for u in pyu], [zahlform(u) for u in tsu]
    tsz = tsu
    a = Counter((u["mass"], u["fokus"]) for u in pyu)
    b = Counter((u["mass"], u["fokus"]) for u in tsz)
    summe["fokus_gleich"] += sum((a & b).values())
    summe["urteile_py"] += len(pyu)
    bi = defaultdict(list)
    for u in tsz:
        bi[(u["mass"], u["fokus"], u.get("grenze"))].append(u)
    for u in pyu:
        for v in bi.get((u["mass"], u["fokus"], u.get("grenze")), []):
            e = {"modell": m, "mass": u["mass"], "fokus": u["fokus"], "grenze": u.get("grenze"),
                 "ist_py": u.get("ist"), "ist_ts": v.get("ist"), "verletzt_py": u.get("verletzt"), "verletzt_ts": v.get("verletzt")}
            paare_alle.append(e)
            if v.get("verletzt") != u.get("verletzt"):
                gekippt.append(e)
    # TS.I7: je Modell: zeichengleich (Multimenge wie vergleich.py), gekippt, fehlt (Python-Urteil ohne
    # Partner mit gleichem mass, fokus, grenze), mehr (TS-Urteil ohne Partner)
    ka = lambda u: json.dumps({k: v for k, v in u.items() if k != "modell" and v is not None}, sort_keys=True, ensure_ascii=False)
    A3 = Counter((u["mass"], u["fokus"], u.get("grenze")) for u in pyu)
    B3 = Counter((u["mass"], u["fokus"], u.get("grenze")) for u in tsz)
    je[m] = {"urteile_py": len(pyu), "urteile_ts": len(tsz),
             "zeichengleich": sum((Counter(map(ka, pyu)) & Counter(map(ka, tsz))).values()),
             "gekippt": sum(1 for e in gekippt if e["modell"] == m), "fehlt": sum((A3 - B3).values()), "mehr": sum((B3 - A3).values()),
             "fehlt_liste": sorted("|".join(map(str, k)) for k in (A3 - B3).elements()),
             "mehr_liste": sorted("|".join(map(str, k)) for k in (B3 - A3).elements())}
    # TS.MG8, D12: gleich in der Schranke (Punkt 3 oben): nach den zeichengleichen je Rest von Python ein Rest von TS mit
    # denselben Feldern ausser «ist» und |Ist_TS - Ist_Py| <= Schranke
    ohne_ist = lambda u: json.dumps({k: v for k, v in u.items() if k not in ("modell", "ist") and v is not None}, sort_keys=True, ensure_ascii=False)
    offen = defaultdict(list)
    for k in (Counter(map(ka, tsz)) - Counter(map(ka, pyu))).elements():
        offen[ohne_ist(json.loads(k))].append(zahl(json.loads(k).get("ist")))
    in_schranke = 0
    for k in (Counter(map(ka, pyu)) - Counter(map(ka, tsz))).elements():
        u = json.loads(k)
        s, a, kand = SCHRANKE_D12.get(u["mass"]), zahl(u.get("ist")), offen.get(ohne_ist(u), [])
        i = next((i for i, b in enumerate(kand) if s is not None and a is not None and b is not None and abs(a - b) <= s), None)
        if i is not None:
            in_schranke += 1
            kand.pop(i)
    je[m]["gleich_schranke"] = je[m]["zeichengleich"] + in_schranke
    je[m]["grenzfall_py"], je[m]["grenzfall_ts"] = grenzfall(pyu), grenzfall(tsz)
    ohne_schranke.update(u["mass"] for u in pyu + tsz if u["mass"] not in SCHRANKE_D12)
    # TS.I8: Hinweise (mit Fokus der Seite), zeichengleich als Multimenge wie vergleich.py
    hp = json.loads((REF / "experiments" / "runs" / ERGEBNIS / f"{m}.json").read_text(encoding="utf-8")).get("hinweise") or []
    ht = json.loads(p.read_text(encoding="utf-8")).get("hinweise") or []
    je[m]["hinweise_py"], je[m]["hinweise_gleich"] = len(hp), sum((Counter(map(ka, hp)) & Counter(map(ka, ht))).values())
    summe["hinweise_py"] += len(hp)
    for k in ("zeichengleich", "fehlt", "mehr", "hinweise_gleich", "gleich_schranke", "grenzfall_py", "grenzfall_ts"):
        summe[k] += je[m][k]

for e in paare_alle:
    a, b = zahl(e["ist_py"]), zahl(e["ist_ts"])
    if a is not None and b is not None and e["verletzt_py"] == e["verletzt_ts"]:
        abw[art(e["mass"])] = max(abw[art(e["mass"])], abs(a - b))
schranke_lauf = {k: 2 * v for k, v in abw.items()}


def nahe(e, schranke):
    g, a, b, s = zahl(e["grenze"]), zahl(e["ist_py"]), zahl(e["ist_ts"]), schranke(e["mass"])
    if g is None or a is None or s is None:
        return {"py": False, "ts": False}
    return {"py": abs(a - g) < s, "ts": b is not None and abs(b - g) < s}


for e in gekippt:
    e["nahe_d12"] = nahe(e, SCHRANKE_D12.get)
    e["nahe_lauf"] = nahe(e, lambda m: schranke_lauf.get(art(m)))
aus = {
    "urteile_py": summe["urteile_py"],
    "zugeordnet": {"zeichengleich": summe["zeichengleich"], "fehlt": summe["fehlt"], "mehr": summe["mehr"],
                   "hinweise_py": summe["hinweise_py"], "hinweise_gleich": summe["hinweise_gleich"],
                   "gleich_schranke": summe["gleich_schranke"], "grenzfall_py": summe["grenzfall_py"], "grenzfall_ts": summe["grenzfall_ts"]},
    "fokus_gleich": summe["fokus_gleich"],
    "gekippt": {"zugeordnet": len(gekippt),
                "nahe_d12_py": sum(e["nahe_d12"]["py"] for e in gekippt), "nahe_lauf_py": sum(e["nahe_lauf"]["py"] for e in gekippt),
                "nahe_d12_ts": sum(e["nahe_d12"]["ts"] for e in gekippt), "nahe_lauf_ts": sum(e["nahe_lauf"]["ts"] for e in gekippt)},
    "groesste_abweichung_nicht_gekippt": dict(abw), "schranke_lauf": schranke_lauf, "schranke_d12": SCHRANKE_D12, "masse_ohne_schranke": sorted(ohne_schranke),
    "gekippt_liste": gekippt, "je_modell": je,
}
if len(sys.argv) > 3:
    Path(sys.argv[3]).write_text(json.dumps(aus, indent=1, ensure_ascii=False), encoding="utf-8")
print(json.dumps({k: v for k, v in aus.items() if not k.endswith("liste") and k != "je_modell"}, ensure_ascii=False))
