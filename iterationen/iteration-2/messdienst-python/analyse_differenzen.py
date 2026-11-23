"""Analysis only (no rule changed): where do TS (viewer) and the Messdienst part on the SAME terrain (viewer runs of 23.11.)?

For every model the newest run with samples is read (same choice as referenz_30.py). Per model, main building:
- Fassadenhöhe: TS value, Messdienst value with its point (side, e, n, top, terrain there), and the TS samples on the facade line
  (`teil: fassade`, terrain as the service answered). Reconstructed TS top = TS value + terrain at the TS sample that gives the
  maximum; it is the same top along a facade, so it is found as TS value + min(terrain of the TS facade samples) when the facade
  tops are equal (flat roof). Both candidates are written; the reading is in the report.
- Terrain at the Messdienst point: Messdienst interpolation vs. nearest TS sample.
- Gesamthöhe: TS `gesamtHoeheAm` (terrain, roof) vs. Messdienst point and terrain.

Run (in tools/messdienst-ios): <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe -I analyse_differenzen.py [filter]
Output: experiments/runs/messdienst-ios/analyse-differenzen-<datum>.json
"""
from __future__ import annotations

import datetime as dt
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.geometrie import lade  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402
from referenz_30 import HAUPT, REPO, VARIANTE, lauf_mit_proben, r  # noqa: E402


def proben(lauf: Path) -> tuple[dict, list[dict]]:
    d = json.load(open(lauf, encoding="utf-8"))["laeufe"][VARIANTE]["resultate"]["daten"]
    return d, d["terrain"]["proben"]


def naechste(ps, e, n):
    return min(ps, key=lambda p: math.hypot(p["e"] - e, p["n"] - n)) if ps else None


def analyse(ifc: Path, laeufe: Path) -> dict:
    lauf, bl = lauf_mit_proben(laeufe, ifc.stem)
    d, pr = proben(lauf)
    t = Terrain(bl[0].als_terrain_daten())
    bk = sorted(miss(lade(str(ifc)), t), key=lambda b: -b.flaeche)[0]
    fass = [p for p in pr if p.get("teil") == "fassade"]
    ts_f = (d.get("fassadenhoehe") or {}).get("ist")
    ts_g = (d.get("gebaeudehoehe") or {}).get("ist")
    am = d["terrain"].get("gesamtHoeheAm") or {}
    seite = next((s for s in bk.seiten if s.nr == bk.fassadenhoehe_seite), None)
    z = {"modell": ifc.stem, "lauf": lauf.name,
         "ts_fassade": r(ts_f), "ios_fassade": bk.fassadenhoehe, "diff_fassade": r(ts_f - bk.fassadenhoehe) if ts_f and bk.fassadenhoehe else None,
         "ts_fassade_proben": len(fass), "ts_fassade_terrain_min": r(min(p["h"] for p in fass), 3) if fass else None,
         "ts_fassade_terrain_max": r(max(p["h"] for p in fass), 3) if fass else None,
         "ts_oberkante_wenn_tiefster": r(ts_f + min(p["h"] for p in fass), 3) if fass and ts_f else None,
         "parapetsApplied": (d.get("fassadenhoehe") or {}).get("parapetsApplied")}
    if seite:
        e, n, h = seite.punkt
        q = naechste(fass, e, n)
        z.update({"ios_seite": seite.nr, "ios_punkt_e": e, "ios_punkt_n": n, "ios_oberkante": h, "ios_terrain": seite.terrain,
                  "ios_dach_min": seite.dach_min, "ios_dach_max": seite.dach_max,
                  "ts_probe_naechst_abstand": r(math.hypot(q["e"] - e, q["n"] - n), 2) if q else None,
                  "ts_probe_naechst_terrain": q["h"] if q else None,
                  "ios_terrain_tiefster_ts_probe": r(t.hoehe(*min(((p["e"], p["n"]) for p in fass), key=lambda en: next(p["h"] for p in fass if (p["e"], p["n"]) == en))), 3) if fass else None})
        # every side of the Messdienst: top and terrain at its maximum
        z["ios_seiten"] = [{"nr": s.nr, "giebelseitig": s.giebelseitig, "hoehe": s.hoehe_ueber_terrain, "oberkante": s.punkt[2] if s.punkt else None,
                            "terrain": s.terrain, "dach_min": s.dach_min, "dach_max": s.dach_max} for s in bk.seiten]
    z.update({"ts_gesamt": r(ts_g), "ios_gesamt": bk.gesamthoehe, "diff_gesamt": r(ts_g - bk.gesamthoehe) if ts_g and bk.gesamthoehe else None,
              "ts_gesamt_terrain": am.get("hTerrain"), "ts_gesamt_dach": am.get("hDach"), "ts_gesamt_e": am.get("e"), "ts_gesamt_n": am.get("n"),
              "ts_eindeckung_abgezogen": am.get("eindeckungAbgezogen"),
              "ios_gesamt_terrain": bk.gesamthoehe_terrain, "ios_gesamt_dach": bk.gesamthoehe_punkt[2] if bk.gesamthoehe_punkt else None,
              "ios_gesamt_terrain_punkt": bk.gesamthoehe_terrain_punkt, "ios_gesamt_bezug": bk.gesamthoehe_bezug,
              "ios_eindeckung": bk.eindeckung, "hinweise": bk.hinweise})
    if am.get("e") is not None:
        z["ios_terrain_am_ts_punkt"] = r(t.hoehe(am["e"], am["n"]), 3)
    return z


def main(argv) -> int:
    filt = argv[1] if len(argv) > 1 else ""
    laeufe = REPO / "experiments" / "runs" / "testmodelle-it2"
    zeilen = []
    for ifc in sorted((HAUPT / "experiments" / "testmodelle" / "it2").glob("EFH_M*.ifc")):
        if filt in ifc.stem:
            zeilen.append(analyse(ifc, laeufe))
    aus = REPO / "experiments" / "runs" / "messdienst-ios" / f"analyse-differenzen-{dt.date.today().isoformat()}.json"
    aus.write_text(json.dumps(zeilen, ensure_ascii=False, indent=1), encoding="utf-8")
    for z in zeilen:
        print({k: z.get(k) for k in ("modell", "diff_fassade", "ts_oberkante_wenn_tiefster", "ios_oberkante", "ios_terrain", "ts_probe_naechst_terrain",
                                     "ts_fassade_terrain_min", "diff_gesamt", "ts_gesamt_terrain", "ios_gesamt_terrain", "ts_gesamt_dach", "ios_gesamt_dach")})
    print(f"{len(zeilen)} Modelle -> {aus.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
