"""Comparison only (no rule changed, the service keeps its terrain): Fassadenhöhe and Gesamthöhe of all 30 test models with
three readings of the SAME terrain samples (viewer runs of 23.11.), as data for Projektteam's decision T.1.

  linear    as the service today: linear over all samples of the run (queries and 2-m nodes), the service's own points every 0.5 m
  zelle     as the viewer gets it from swisstopo: the value of the 2-m cell holding the point, i.e. the node at
            (floor(e/2)·2, floor(n/2)·2); checked on the run files: 2848 of 2849 queries equal within 0.5 cm
  bilinear  bilinear from the 2-m nodes, nodes placed at the cell centre (+1 m, +1 m), the service's points every 0.5 m
  bilinear_ecke  the same with the nodes at the cell corner as stored in the run (for comparison)

Outside the node grid the service's terrain (linear, nearest outside) is used, and the line says how often.
Grenzwerte: `soll` of fassadenhoehe and gebaeudehoehe as the viewer run holds them (Atlas Soll-Graph of 14.11.).

Run (in tools/messdienst-ios): <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe -I vergleich_terrainvarianten.py [filter]
Output: experiments/runs/messdienst-ios/vergleich-terrainvarianten-<datum>.json and .csv
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import RegularGridInterpolator

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.ausgabe import skript_hash  # noqa: E402
from messdienst.geometrie import lade  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402
from referenz_30 import HAUPT, REPO, VARIANTE, commit, lauf_mit_proben, r  # noqa: E402

RASTER = 2.0


class Gitter(Terrain):
    """Terrain from the 2-m nodes of a run; `art` zelle or bilinear. Falls back to the base terrain outside the grid."""

    def __init__(self, basis: dict, knoten: list[dict], art: str, versatz: float = 0.0):
        super().__init__(basis)
        self.art_lesung, self.ausserhalb = art, 0
        self.K = {(round(p["e"]), round(p["n"])): float(p["h"]) for p in knoten}
        es = sorted({k[0] for k in self.K})
        ns = sorted({k[1] for k in self.K})
        G = np.full((len(es), len(ns)), np.nan)
        for (e, n), h in self.K.items():
            G[es.index(e), ns.index(n)] = h
        self.bil = RegularGridInterpolator((np.array(es) + versatz, np.array(ns) + versatz), G, bounds_error=False, fill_value=np.nan)

    def hoehe(self, e: float, n: float) -> float:
        if self.art_lesung == "zelle":
            h = self.K.get((int(math.floor(e / RASTER) * RASTER), int(math.floor(n / RASTER) * RASTER)))
        else:
            h = float(self.bil((e, n)))
            h = h if np.isfinite(h) else None
        if h is None:
            self.ausserhalb += 1
            return super().hoehe(e, n)
        return h


def hauptbau(modell, t):
    bk = sorted(miss(modell, t), key=lambda b: -b.flaeche)
    return bk[0] if bk else None


def main(argv) -> int:
    filt = argv[1] if len(argv) > 1 else ""
    c, sh = commit(), skript_hash()
    laeufe = REPO / "experiments" / "runs" / "testmodelle-it2"
    zeilen = []
    for ifc in sorted((HAUPT / "experiments" / "testmodelle" / "it2").glob("EFH_M*.ifc")):
        if filt not in ifc.stem:
            continue
        lauf, bl = lauf_mit_proben(laeufe, ifc.stem)
        d = json.load(open(lauf, encoding="utf-8"))["laeufe"][VARIANTE]["resultate"]["daten"]
        knoten = [p for p in d["terrain"]["proben"] if p.get("art") == "knoten"]
        basis = bl[0].als_terrain_daten()
        modell = lade(str(ifc))
        varianten = {"linear": Terrain(basis), "zelle": Gitter(basis, knoten, "zelle"),
                     "bilinear": Gitter(basis, knoten, "bilinear", RASTER / 2), "bilinear_ecke": Gitter(basis, knoten, "bilinear")}
        z = {"modell": ifc.stem, "commit": c, "skript_sha256": sh, "lauf": lauf.name, "knoten": len(knoten),
             "soll_fassade": (d.get("fassadenhoehe") or {}).get("soll"), "soll_gesamt": (d.get("gebaeudehoehe") or {}).get("soll"),
             "ts_fassade": r((d.get("fassadenhoehe") or {}).get("ist")), "ts_gesamt": r((d.get("gebaeudehoehe") or {}).get("ist"))}
        for k, t in varianten.items():
            h = hauptbau(modell, t)
            z[f"fassade_{k}"] = h.fassadenhoehe if h else None
            z[f"gesamt_{k}"] = h.gesamthoehe if h else None
            if isinstance(t, Gitter):
                z[f"ausserhalb_{k}"] = t.ausserhalb
        for g in ("fassade", "gesamt"):
            v = [z[f"{g}_{k}"] for k in ("linear", "zelle", "bilinear") if z[f"{g}_{k}"] is not None]
            z[f"spanne_{g}"] = r(max(v) - min(v)) if len(v) == 3 else None
            soll = z[f"soll_{g}"]
            z[f"urteil_{g}"] = None if soll is None else {k: z[f"{g}_{k}"] <= soll + 1e-9 for k in ("linear", "zelle", "bilinear") if z[f"{g}_{k}"] is not None}
            z[f"kippt_{g}"] = None if soll is None else len(set(z[f"urteil_{g}"].values())) > 1
        zeilen.append(z)
        print(json.dumps({k: z[k] for k in z if k.startswith(("modell", "fassade_", "gesamt_", "spanne", "kippt", "soll"))}, ensure_ascii=False), flush=True)
    aus = REPO / "experiments" / "runs" / "messdienst-ios" / f"vergleich-terrainvarianten-{dt.date.today().isoformat()}"
    aus.with_suffix(".json").write_text(json.dumps(zeilen, ensure_ascii=False, indent=1), encoding="utf-8")
    felder = list(dict.fromkeys(k for z in zeilen for k in z))
    with open(aus.with_suffix(".csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=felder)
        w.writeheader()
        w.writerows({k: (json.dumps(v) if isinstance(v, dict) else v) for k, v in z.items()} for z in zeilen)
    n = len(zeilen)
    for g in ("fassade", "gesamt"):
        sp = [z[f"spanne_{g}"] for z in zeilen if z[f"spanne_{g}"] is not None]
        print(f"{g}: Spanne > 1 cm bei {sum(s > 0.01 for s in sp)} von {n}, > 5 cm bei {sum(s > 0.05 for s in sp)} von {n}, "
              f"grösste {max(sp) if sp else None}; mit Grenzwert {sum(z[f'soll_{g}'] is not None for z in zeilen)} von {n}, "
              f"Urteil kippt bei {sum(bool(z[f'kippt_{g}']) for z in zeilen)}")
    print(f"-> {aus.name}.json/.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
