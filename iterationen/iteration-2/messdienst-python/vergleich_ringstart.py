"""Before/after for decision 008.R (fixed start vertex of the outline ring before Douglas-Peucker), all 30 test models.

Per model and building body: outline vertices and sides before/after, Hausdorff distance between the two outlines, and the
heights (Fassadenhöhe traufseitig and giebelseitig, Gesamthöhe, Kniestock) on the terrain of the viewer run of 23.11.
(same choice as referenz_30.py). Optional: the dispatcher's own outline (Prüfarchitektur, tools/dispatcher/baukasten.py,
read only) before and after the same rule, against the service's outline.

Run (in tools/messdienst-ios): <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe -I vergleich_ringstart.py [filter] [--dispatcher PFAD]
Output: experiments/runs/messdienst-ios/vergleich-ringstart-<datum>.json
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path

import shapely

sys.path.insert(0, str(Path(__file__).parent))
from messdienst import geometrie as G  # noqa: E402
from messdienst.ausgabe import skript_hash  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402
from referenz_30 import HAUPT, REPO, commit, lauf_mit_proben, r  # noqa: E402

HOEHEN = ("fassadenhoehe", "fassadenhoehe_giebel", "gesamthoehe", "kniestock")


def messen(modell, t, fest: bool):
    G.RING_FESTER_START = fest
    umrisse = G.baukoerper_umrisse(modell)
    bk = sorted(miss(modell, t), key=lambda b: -b.flaeche)
    return umrisse, bk


def dispatcher_ringe(bk_mod, modell, fest: bool):
    gids = {n.gid for n in G.aussenwaende(modell)}
    nz = bk_mod.lade_netze(modell.datei, gids)
    netze = [nz[g] for g in sorted(gids) if g in nz]  # order as geo3d (sorted by GUID)
    if not fest:
        return bk_mod.op_fassadenflucht(netze, G.UMRISS_SCHLIESSEN_M, G.UMRISS_VEREINFACHUNG_M, G.MIN_BAUKOERPER_M2)["aussen"]
    # the same rule applied to the dispatcher's own union (its code is not changed here)
    alt = bk_mod.Polygon.simplify
    try:
        bk_mod.Polygon.simplify = lambda self, tol, *a, **k: alt(G.ring_ab_festem_punkt(self), tol, *a, **k)
        return bk_mod.op_fassadenflucht(netze, G.UMRISS_SCHLIESSEN_M, G.UMRISS_VEREINFACHUNG_M, G.MIN_BAUKOERPER_M2)["aussen"]
    finally:
        bk_mod.Polygon.simplify = alt


def gleich(a_list, b_list) -> float | None:
    """Largest Hausdorff distance between matched outlines (by area order); None when the counts differ."""
    if len(a_list) != len(b_list):
        return None
    a_s = sorted(a_list, key=lambda p: -p.area)
    b_s = sorted(b_list, key=lambda p: -p.area)
    return max((a.exterior.hausdorff_distance(b.exterior) for a, b in zip(a_s, b_s)), default=0.0)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("filter", nargs="?", default="")
    ap.add_argument("--dispatcher", default=r"<lokal>/worktrees\pruefarchitektur\tools\dispatcher")
    a = ap.parse_args(argv)
    bk_mod = None
    if a.dispatcher and Path(a.dispatcher, "baukasten.py").exists():
        sys.path.insert(0, a.dispatcher)
        import baukasten as bk_mod  # noqa: E402
    c, sh = commit(), skript_hash()
    laeufe = REPO / "experiments" / "runs" / "testmodelle-it2"
    zeilen = []
    for ifc in sorted((HAUPT / "experiments" / "testmodelle" / "it2").glob("EFH_M*.ifc")):
        if a.filter not in ifc.stem:
            continue
        lauf, bl = lauf_mit_proben(laeufe, ifc.stem)
        t = Terrain(bl[0].als_terrain_daten())
        modell = G.lade(str(ifc))
        u0, b0 = messen(modell, t, False)
        u1, b1 = messen(modell, t, True)
        z = {"modell": ifc.stem, "commit": c, "skript_sha256": sh, "lauf": lauf.name,
             "baukoerper_vorher": len(u0), "baukoerper_nachher": len(u1),
             "ecken_vorher": [len(p.exterior.coords) - 1 for p in sorted(u0, key=lambda p: -p.area)],
             "ecken_nachher": [len(p.exterior.coords) - 1 for p in sorted(u1, key=lambda p: -p.area)],
             "hausdorff_vorher_nachher_m": r(gleich(u0, u1), 6)}
        diffs = []
        for x, y in zip(b0, b1):
            for k in HOEHEN:
                v0, v1 = getattr(x, k), getattr(y, k)
                if v0 is not None or v1 is not None:
                    diffs.append(None if v0 is None or v1 is None else abs(v1 - v0))
        z["hoehen_max_diff_m"] = None if None in diffs else r(max(diffs, default=0.0), 6)
        z["hoehen_gleich_1mm"] = None not in diffs and all(d < 0.001 for d in diffs)
        z["hoehen_nachher"] = [{k: getattr(y, k) for k in HOEHEN} for y in b1]
        if bk_mod is not None:
            d0, d1 = dispatcher_ringe(bk_mod, modell, False), dispatcher_ringe(bk_mod, modell, True)
            z["dispatcher_gegen_messdienst_vorher_m"] = r(gleich(d0, u0), 6)
            z["dispatcher_gegen_messdienst_nachher_m"] = r(gleich(d1, u1), 6)
        zeilen.append(z)
        print(json.dumps({k: v for k, v in z.items() if k not in ("hoehen_nachher", "commit", "skript_sha256", "lauf")}), flush=True)
    G.RING_FESTER_START = True
    aus = REPO / "experiments" / "runs" / "messdienst-ios" / f"vergleich-ringstart-{dt.date.today().isoformat()}.json"
    aus.write_text(json.dumps(zeilen, ensure_ascii=False, indent=1), encoding="utf-8")
    n = len(zeilen)
    print(f"Umriss geaendert (Hausdorff > 0.1 mm) bei {sum((z['hausdorff_vorher_nachher_m'] or 0) > 1e-4 for z in zeilen)} von {n}; "
          f"Hoehen gleich auf 1 mm bei {sum(z['hoehen_gleich_1mm'] for z in zeilen)} von {n}")
    if bk_mod is not None:
        print(f"Dispatcher = Messdienst (<= 0.1 mm): vorher {sum((z['dispatcher_gegen_messdienst_vorher_m'] if z['dispatcher_gegen_messdienst_vorher_m'] is not None else 1) <= 1e-4 for z in zeilen)} von {n}, "
              f"nachher {sum((z['dispatcher_gegen_messdienst_nachher_m'] if z['dispatcher_gegen_messdienst_nachher_m'] is not None else 1) <= 1e-4 for z in zeilen)} von {n}")
    print(f"-> {aus.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
