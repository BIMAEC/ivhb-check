"""Compare the TS measurements of the viewer runs (experiments/runs/testmodelle-it2, latest run per model, variant A-G1) with
the IfcOpenShell measuring service, for every test model in experiments/testmodelle/it2.

The viewer runs store the result and the terrain range (min/max) but not the terrain height below each measured point. So:
- the upper edge TS used is recomputed here (wall path of fassadenhoehe.ts when parapetsApplied > 0, else roof path);
- the terrain TS used is back-calculated: TS upper edge - TS value ("implied terrain") and checked against the run's min/max;
- the IfcOpenShell value is then computed with that same implied terrain, so the two differ only in the upper edge.
Run: <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe vergleich_ts.py  (in tools/messdienst-ios)
Output: experiments/runs/messdienst-ios/vergleich-ts-<datum>.csv and .json
"""
from __future__ import annotations

import csv
import datetime as dt
import glob
import json
import math
import os
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.geometrie import lade, ist_aussenwand  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
MODELLE = REPO / "experiments" / "testmodelle" / "it2"
LAEUFE = REPO / "experiments" / "runs" / "testmodelle-it2"
AUS = REPO / "experiments" / "runs" / "messdienst-ios"

# --- TS wall path, same algorithm as computeFacadeTops (fassadenhoehe.ts) ---
BINS, GABLE, SETBACK = 16, 0.75, 1.0
WANDTYPEN = {"IfcWall", "IfcWallStandardCase", "IfcWallElementedCase", "IfcCurtainWall"}


def _profil(P):
    xy = P[:, :2]; m = xy.mean(0); d = xy - m
    th = 0.5 * math.atan2(2 * (d[:, 0] * d[:, 1]).sum(), (d[:, 0] ** 2).sum() - (d[:, 1] ** 2).sum())
    a = np.array([math.cos(th), math.sin(th)])
    s = d @ a; smin, span = s.min(), s.max() - s.min()
    if span <= 0:
        return None
    k = np.clip(np.floor((s - smin) / span * BINS).astype(int), 0, BINS - 1)
    b = [P[k == i, 2].max() for i in range(BINS) if (k == i).any()]
    return dict(top=float(max(b)), unten=float(min(b)), span=float(span),
                bbox=(P[:, 0].min(), P[:, 1].min(), P[:, 0].max(), P[:, 1].max()))


def ts_wandweg(modell):
    waende, gel = [], []
    for n in modell.netze.values():
        if n.typ in WANDTYPEN or n.typ == "IfcRailing":
            p = _profil(n.V)
            if not p:
                continue
            p["gid"], p["typ"] = n.gid, n.typ
            (gel if n.typ == "IfcRailing" else waende).append(p)
    for w in waende:
        w["schraeg"] = w["span"] >= 2 and w["top"] - w["unten"] >= GABLE
    angewandt = 0
    for w in waende:
        if w["schraeg"]:
            continue
        fx0, fz0, fx1, fz1 = w["bbox"]
        for r in gel:
            px0, pz0, px1, pz1 = r["bbox"]
            if px1 >= fx0 - SETBACK and px0 <= fx1 + SETBACK and pz1 >= fz0 - SETBACK and pz0 <= fz1 + SETBACK and r["top"] > w["top"]:
                w["top"] = r["top"]; angewandt += 1
    flach = [w for w in waende if not w["schraeg"]]
    return (max(w["top"] for w in flach) if flach else None), angewandt


def letzter_lauf(stamm):
    fs = sorted(glob.glob(str(LAEUFE / f"{stamm}_*.json")))
    return fs[-1] if fs else None


def r(x, n=3):
    return None if x is None else round(float(x), n)


def main():
    zeilen = []
    for ifc in sorted(MODELLE.glob("EFH_M*.ifc")):
        stamm = ifc.stem
        lauf = letzter_lauf(stamm)
        z = {"modell": stamm, "lauf": os.path.basename(lauf) if lauf else None}
        if not lauf:
            z["hinweis"] = "kein Viewerlauf"
            zeilen.append(z); continue
        d = json.load(open(lauf, encoding="utf-8"))["laeufe"]["A-G1"]
        dat = d["resultate"]["daten"]
        ter = dat.get("terrain") or {}
        fh = dat.get("fassadenhoehe") or {}
        z.update(ts_fassade=fh.get("ist"), ts_gesamt=(dat.get("gebaeudehoehe") or {}).get("ist"),
                 ts_kniestock=((d.get("hoehenschema") or {}).get("kniestock") or {}).get("ist"),
                 ts_parapets=fh.get("parapetsApplied"), terrain_min=ter.get("hoeheMin"), terrain_max=ter.get("hoeheMax"),
                 ts_gebaeude=len(dat.get("gebaeude") or []))
        try:
            modell = lade(str(ifc))
            wand_top, angewandt = ts_wandweg(modell)
            # with terrain 0 the heights are absolute: upper face of the roof element (roh) and of the construction (netto)
            bks = sorted(miss(modell, Terrain({"konstant": 0.0}), eindeckung_abziehen=False), key=lambda b: -b.flaeche)
            netto = sorted(miss(modell, Terrain({"konstant": 0.0})), key=lambda b: -b.flaeche)
        except Exception as e:  # noqa: BLE001
            z["hinweis"] = f"Messdienst-Fehler: {e!r}"[:200]
            zeilen.append(z); continue
        z["ios_baukoerper"] = len(bks)
        hb = bks[0] if bks else None
        nb = netto[0] if netto else None
        ios_top = hb.fassadenhoehe if hb else None
        ios_first = hb.gesamthoehe if hb else None
        z.update(ios_dachschnitt=r(ios_top, 4), ios_first=r(ios_first, 4), ts_wandkrone=r(wand_top, 4), py_parapets=angewandt,
                 ios_kniestock=r(hb.kniestock if hb else None), ios_steildach=hb.steildach if hb else None,
                 ios_dachschnitt_netto=r(nb.fassadenhoehe if nb else None, 4), ios_first_netto=r(nb.gesamthoehe if nb else None, 4),
                 ios_kniestock_netto=r(nb.kniestock if nb else None),
                 eindeckung=";".join(f"{e['dicke']}" for e in (nb.eindeckung if nb else [])),
                 attika=";".join(f"{a['rueckversatz_min']}m/{a['krone']}" for a in (nb.attika if nb else [])),
                 ios_hinweise="; ".join(hb.hinweise) if hb else "kein Umriss")
        weg = "Wand" if (fh.get("parapetsApplied") or 0) > 0 else "Dach"
        z["ts_weg"] = weg
        ts_top = wand_top if weg == "Wand" else ios_top  # Dach: the TS roof raster reads the same upper face (assumption)
        if z["ts_fassade"] is not None and ts_top is not None:
            t = ts_top - z["ts_fassade"]
            z["terrain_fassade_impl"] = r(t)
            z["terrain_fassade_im_bereich"] = (ter.get("hoeheMin") is not None and ter["hoeheMin"] - 0.05 <= t <= ter["hoeheMax"] + 0.05)
            if ios_top is not None:
                z["ios_fassade"] = r(ios_top - t)
                z["diff_fassade"] = r(z["ts_fassade"] - z["ios_fassade"])
            if z.get("ios_dachschnitt_netto") is not None:
                z["ios_fassade_netto"] = r(z["ios_dachschnitt_netto"] - t)
        if z["ts_gesamt"] is not None and ios_first is not None:
            t = ios_first - z["ts_gesamt"]
            z["terrain_first_impl"] = r(t)
            z["terrain_first_im_bereich"] = (ter.get("hoeheMin") is not None and ter["hoeheMin"] - 0.05 <= t <= ter["hoeheMax"] + 0.05)
            if z.get("ios_first_netto") is not None:
                z["ios_gesamt_netto"] = r(z["ios_first_netto"] - t)
        if z.get("ts_kniestock") is not None and z.get("ios_kniestock") is not None:
            z["diff_kniestock"] = r(z["ts_kniestock"] - z["ios_kniestock"])
        zeilen.append(z)
        print(json.dumps(z, ensure_ascii=False), flush=True)
    AUS.mkdir(parents=True, exist_ok=True)
    tag = dt.date.today().isoformat()
    json.dump(zeilen, open(AUS / f"vergleich-ts-{tag}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    felder = sorted({k for z in zeilen for k in z}, key=lambda k: list(zeilen[0].keys()).index(k) if k in zeilen[0] else 99)
    with open(AUS / f"vergleich-ts-{tag}.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=felder); w.writeheader(); w.writerows(zeilen)


if __name__ == "__main__":
    main()
