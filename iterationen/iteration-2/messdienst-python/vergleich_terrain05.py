"""T.1c, trial only (no rule changed, the service keeps its terrain): Fassadenhöhe and Gesamthöhe of all 30 test models on the
swissALTI3D 0.5 m grid (edition 2026, XYZ, cell centres), linear between the grid points (the service's Terrain class with
the 0.5-m points around the building), the service's own points every 0.5 m along facade and ridge line. Compared with the
three readings of vergleich_terrainvarianten.py (2c3793a: linear = service today, zelle = viewer's swisstopo value, bilinear)
on the 2-m samples of the viewer runs of 23.11., and with the viewer value (TS) of the same run.

Tiles (not in git, decision Projektteam 23.11. «Ja, herunterladen»): <lokal>/werkzeuge\daten\swissalti3d\swissalti3d_2026_<e>-<n>_0.5_2056_5728.xyz.zip

Run (in tools/messdienst-ios): <lokal>/werkzeuge\ifc2graph-venv\Scripts\python.exe -I vergleich_terrain05.py [filter]
Output: experiments/runs/messdienst-ios/vergleich-terrain05-<datum>.json and .csv
"""
from __future__ import annotations

import csv
import datetime as dt
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.ausgabe import skript_hash  # noqa: E402
from messdienst.geometrie import lade  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402
from referenz_30 import HAUPT, REPO, VARIANTE, commit, lauf_mit_proben, r  # noqa: E402
from vergleich_terrainvarianten import RASTER, Gitter, hauptbau  # noqa: E402

KACHELN = Path(r"<lokal>/werkzeuge\daten\swissalti3d")
from messdienst.alti05 import RAND_M  # noqa: E402  SO.1: grid points taken around the run's sample extent (6 m, the samples already cover the footprint plus about 2 m); one value with alti05
_cache: dict[str, tuple[np.ndarray, str]] = {}


def kachel(e: float, n: float) -> tuple[np.ndarray, str, str]:
    k = f"{int(e // 1000)}-{int(n // 1000)}"
    if k not in _cache:
        p = KACHELN / f"swissalti3d_2026_{k}_0.5_2056_5728.xyz.zip"
        with zipfile.ZipFile(p) as zf, zf.open(zf.infolist()[0]) as f:
            A = np.loadtxt(io.TextIOWrapper(f), skiprows=1, dtype=float)
        _cache[k] = (A, hashlib.sha256(p.read_bytes()).hexdigest())
    A, h = _cache[k]
    return A, k, h


def terrain05(proben: list[dict]) -> tuple[Terrain, dict]:
    es, ns = [p["e"] for p in proben], [p["n"] for p in proben]
    A, k, h = kachel((min(es) + max(es)) / 2, (min(ns) + max(ns)) / 2)
    m = (A[:, 0] >= min(es) - RAND_M) & (A[:, 0] <= max(es) + RAND_M) & (A[:, 1] >= min(ns) - RAND_M) & (A[:, 1] <= max(ns) + RAND_M)
    P = A[m]
    return Terrain({"punkte": P.tolist(), "quelle": f"swissALTI3D 0.5 m 2026, Kachel {k}"}), {"kachel": k, "kachel_sha256": h, "punkte_05": int(len(P))}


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
        proben = d["terrain"]["proben"]
        knoten = [p for p in proben if p.get("art") == "knoten"]
        basis = bl[0].als_terrain_daten()
        modell = lade(str(ifc))
        t05, info = terrain05(proben)
        varianten = {"linear": Terrain(basis), "zelle": Gitter(basis, knoten, "zelle"),
                     "bilinear": Gitter(basis, knoten, "bilinear", RASTER / 2), "fein05": t05}
        z = {"modell": ifc.stem, "commit": c, "skript_sha256": sh, "lauf": lauf.name, **info,
             "soll_fassade": (d.get("fassadenhoehe") or {}).get("soll"), "soll_gesamt": (d.get("gebaeudehoehe") or {}).get("soll"),
             "ts_fassade": r((d.get("fassadenhoehe") or {}).get("ist")), "ts_gesamt": r((d.get("gebaeudehoehe") or {}).get("ist"))}
        for k, t in varianten.items():
            h = hauptbau(modell, t)
            z[f"fassade_{k}"] = h.fassadenhoehe if h else None
            z[f"gesamt_{k}"] = h.gesamthoehe if h else None
            if k == "fein05" and h:
                z["fein05_deckt_umriss"] = bool(t05.deckt(__import__("shapely").wkt.loads(h.umriss_wkt)))
        for g in ("fassade", "gesamt"):
            f = z[f"{g}_fein05"]
            for k in ("linear", "zelle", "bilinear", "ts"):
                v = z[f"{k}_{g}"] if k == "ts" else z[f"{g}_{k}"]
                z[f"diff_{g}_fein05_{k}"] = None if f is None or v is None else r(f - v)
            soll = z[f"soll_{g}"]
            if soll is not None:
                u = {k: z[f"{g}_{k}"] <= soll + 1e-9 for k in ("linear", "zelle", "bilinear", "fein05") if z[f"{g}_{k}"] is not None}
                if z[f"ts_{g}"] is not None:
                    u["ts"] = z[f"ts_{g}"] <= soll + 1e-9
                z[f"urteil_{g}"] = u
                z[f"kippt_{g}"] = len(set(u.values())) > 1
                z[f"abstand_{g}_fein05"] = None if f is None else r(soll - f)
        zeilen.append(z)
        print(json.dumps({k: z[k] for k in z if k.startswith(("modell", "fassade_", "gesamt_", "diff_", "kippt", "abstand"))}), flush=True)
    aus = REPO / "experiments" / "runs" / "messdienst-ios" / f"vergleich-terrain05-{dt.date.today().isoformat()}"
    aus.with_suffix(".json").write_text(json.dumps(zeilen, ensure_ascii=False, indent=1), encoding="utf-8")
    felder = list(dict.fromkeys(k for z in zeilen for k in z))
    with open(aus.with_suffix(".csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=felder)
        w.writeheader()
        w.writerows({k: (json.dumps(v) if isinstance(v, dict) else v) for k, v in z.items()} for z in zeilen)
    n = len(zeilen)
    print(f"fein05 deckt Umriss bei {sum(bool(z.get('fein05_deckt_umriss')) for z in zeilen)} von {n}")
    for g in ("fassade", "gesamt"):
        for k in ("linear", "zelle", "bilinear", "ts"):
            ds = [abs(z[f"diff_{g}_fein05_{k}"]) for z in zeilen if z[f"diff_{g}_fein05_{k}"] is not None]
            print(f"{g} fein05-{k}: n={len(ds)}, > 1 cm bei {sum(x > 0.01 for x in ds)} von {n}, > 5 cm bei {sum(x > 0.05 for x in ds)} von {n}, "
                  f"groesste {max(ds) if ds else None}")
        a = [(z[f"abstand_{g}_fein05"], z["modell"]) for z in zeilen if z.get(f"abstand_{g}_fein05") is not None]
        print(f"{g}: mit Grenzwert {len(a)} von {n}, Urteil kippt (eine der 5 Lesungen anders) bei {sum(bool(z.get(f'kippt_{g}')) for z in zeilen)}, "
              f"knappster Abstand fein05 {min(a) if a else None}")
    print(f"-> {aus.name}.json/.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
