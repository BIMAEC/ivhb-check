"""Reference values of the IfcOpenShell measuring service for all test models (experiments/testmodelle/it2), as raw data (JSONL)
for the comparisons of the fork and of «Prüfarchitektur». No rule is changed here; the service measures as it does (DECISIONS 38–40).

One line per building body (`art: baukoerper`) and one per room (`art: raum`), each with model, commit, script hash and IFC hash.
- Terrain (standard since T.1c, Projektteam 23.11.): swissALTI3D 0.5 m, edition 2026, linear (messdienst/alti05.py), around all bodies;
  `--terrain lauf` gives the earlier reading on the 2-m samples of the viewer run. With `lauf`, heights only where a run holds
  samples (format 209ff458); otherwise `null`, with the absolute upper edges (m a.s.l.) instead, measured over a constant terrain of 0: the caller subtracts its own
  terrain. The models are placed in LV95 heights, so these are heights above sea level.
- Kniestock and lichte Höhe need no terrain.
- Building bodies without a closed wall outline (garage, carport; M.3) come from the roof projection (`umriss_quelle`), with
  `kleinbaute_kandidat` / `kleinbaute_art` (§ 2a ABV). Their heights count only where `proben_decken_umriss` is true.
- Per building body: `proben_decken_umriss` (do the run's samples enclose the footprint, Terrain.deckt). For the main building
  (largest body) also the TS values of the same run (`gebaeudehoehe.ist`, `fassadenhoehe.ist`), the difference TS − Messdienst
  and `gleich_1mm` (|Δ| < 0.001 m). M1 is marked (`m1_gesondert`): there the difference is the open legal question (Attika).

Run (in tools/messdienst-ios, from a clean commit):
  <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe -I referenz_30.py [--modelle DIR] [--laeufe DIR] [--aus DATEI]
Defaults: the IFC models and runs of the main checkout (the IFC files are not in git).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.alti05 import terrain_um_modell  # noqa: E402
from messdienst.ausgabe import sha256_datei, skript_hash  # noqa: E402
from messdienst.geometrie import lade  # noqa: E402
from messdienst.laufterrain import terrain_aus_lauf  # noqa: E402
from messdienst.lichte_hoehe import lichte_hoehen  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402
from shapely import wkt as shapely_wkt  # noqa: E402

HIER = Path(__file__).resolve().parent
REPO = HIER.parents[1]
HAUPT = Path(r"<lokal>/FHNW\P-Masterarbeit_DMLK_M365 - General\06_Design_Science\pruefung")
VARIANTE = "A-G1"
GLEICH_M = 0.001


def r(x, n=4):
    return None if x is None else round(float(x), n)


def commit() -> str:
    out = subprocess.run(["git", "-C", str(HIER), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    sauber = subprocess.run(["git", "-C", str(HIER), "status", "--porcelain", "--", "."], capture_output=True, text=True).stdout.strip() == ""
    return out if sauber else out + "-dirty"


def lauf_mit_proben(laeufe: Path, stamm: str):
    for p in sorted(laeufe.glob(f"{stamm}_*.json"), reverse=True):
        try:
            bl = terrain_aus_lauf(str(p), VARIANTE)
        except (KeyError, json.JSONDecodeError):
            continue
        if bl and bl[0].punkte:
            return p, bl
    return None, []


def ts_werte(lauf: Path) -> dict:
    d = json.load(open(lauf, encoding="utf-8"))["laeufe"][VARIANTE]["resultate"]["daten"]
    return {"gesamthoehe": (d.get("gebaeudehoehe") or {}).get("ist"), "fassadenhoehe": (d.get("fassadenhoehe") or {}).get("ist")}


def vergleich(ts, ios) -> dict:
    if ts is None or ios is None:
        return {"ts": r(ts), "diff": None, "gleich_1mm": None}
    d = float(ts) - float(ios)
    return {"ts": r(ts), "diff": r(d), "gleich_1mm": abs(d) < GLEICH_M}


def baukoerper_zeilen(modell, basis: dict, lauf, bloecke, terrain_art: str = "swissalti3d") -> list[dict]:
    # Upper edges: over a constant terrain of 0 the heights are the absolute upper edges.
    absolut = sorted(miss(modell, Terrain({"konstant": 0.0, "quelle": "konstant 0 (absolute Oberkante)"})), key=lambda b: -b.flaeche)
    if terrain_art == "swissalti3d":  # standard since T.1c
        t = terrain_um_modell(modell)
    else:  # "lauf": the 2-m samples of the viewer run (before T.1c)
        t = Terrain(bloecke[0].als_terrain_daten()) if lauf else None
    ueber = sorted(miss(modell, t), key=lambda b: -b.flaeche) if t else []
    ts = ts_werte(lauf) if lauf else {}
    zeilen = []
    for i, a in enumerate(absolut):
        u = ueber[i] if i < len(ueber) else None
        extra = {}
        if u:
            extra["proben_decken_umriss"] = bool(t.deckt(shapely_wkt.loads(u.umriss_wkt)))
            if i == 0:
                vg, vf = vergleich(ts.get("gesamthoehe"), u.gesamthoehe), vergleich(ts.get("fassadenhoehe"), u.fassadenhoehe)
                extra.update({"ts_gesamthoehe": vg["ts"], "diff_gesamthoehe": vg["diff"], "gleich_1mm_gesamthoehe": vg["gleich_1mm"],
                              "ts_fassadenhoehe": vf["ts"], "diff_fassadenhoehe": vf["diff"], "gleich_1mm_fassadenhoehe": vf["gleich_1mm"]})
        if "_M1_" in basis["modell"]:
            extra["m1_gesondert"] = "offene Rechtsfrage Attika (M.2, Stufe 2): Differenz TS − Messdienst nicht als Fehler werten"
        zeilen.append({
            **basis, "art": "baukoerper", "baukoerper": a.nr, "flaeche_m2": r(a.flaeche, 2),
            "terrain": (t.quelle if terrain_art == "swissalti3d" else f"Viewerlauf {lauf.name} ({len(bloecke[0].punkte)} Proben)") if u else None,
            "fassadenhoehe": r(u.fassadenhoehe) if u else None,
            "fassadenhoehe_giebel": r(u.fassadenhoehe_giebel) if u else None,
            "gesamthoehe": r(u.gesamthoehe) if u else None,
            "gesamthoehe_terrain_m": r(u.gesamthoehe_terrain) if u else None,
            "oberkante_fassade_m": r(a.fassadenhoehe), "oberkante_fassade_giebel_m": r(a.fassadenhoehe_giebel),
            "oberkante_gesamt_m": r(a.gesamthoehe), "gesamthoehe_bezug": a.gesamthoehe_bezug,
            "kniestock": r(a.kniestock), "kniestock_boden_m": r(a.kniestock_boden), "kniestock_oben_m": r(a.kniestock_oben),
            "steildach": a.steildach, "umriss_quelle": a.umriss_quelle,
            "kleinbaute_kandidat": u.kleinbaute_kandidat if u else a.kleinbaute_kandidat, "kleinbaute_art": u.kleinbaute_art if u else a.kleinbaute_art,
            "hinweise": a.hinweise + ([h for h in u.hinweise if "-Kandidat (" in h] if u else []), **extra,
        })
    return zeilen


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--modelle", default=str(HAUPT / "experiments" / "testmodelle" / "it2"))
    ap.add_argument("--laeufe", default=str(REPO / "experiments" / "runs" / "testmodelle-it2"))
    ap.add_argument("--terrain", default="swissalti3d", choices=["swissalti3d", "lauf"], help="swissalti3d (Standard seit T.1c) oder lauf (2-m-Proben des Viewerlaufs)")
    ap.add_argument("--aus", default=str(REPO / "experiments" / "runs" / "messdienst-ios" / f"referenz-30-{dt.date.today().isoformat()}.jsonl"))
    a = ap.parse_args(argv)
    c, sh = commit(), skript_hash()
    aus = Path(a.aus)
    aus.parent.mkdir(parents=True, exist_ok=True)
    modelle = sorted(Path(a.modelle).glob("EFH_M*.ifc"))
    mit_werten = []
    with open(aus, "w", encoding="utf-8", newline="\n") as fh:
        for ifc in modelle:
            basis = {"modell": ifc.stem, "commit": c, "skript_sha256": sh, "ifc_sha256": sha256_datei(str(ifc))}
            try:
                modell = lade(str(ifc))
                lauf, bl = lauf_mit_proben(Path(a.laeufe), ifc.stem)
                zeilen = baukoerper_zeilen(modell, basis, lauf, bl, a.terrain)
                zeilen += [{**basis, "art": "raum", **{k: v for k, v in rm.als_dict().items() if k not in ("decke_ort",)}} for rm in lichte_hoehen(modell)]
                if not any(z["art"] == "baukoerper" for z in zeilen):
                    zeilen.append({**basis, "art": "fehler", "grund": "kein Baukörper-Umriss aus den Aussenwänden"})
            except Exception as e:  # noqa: BLE001
                zeilen = [{**basis, "art": "fehler", "grund": f"{type(e).__name__}: {e}"[:300], "stelle": traceback.format_exc(limit=2)[-300:]}]
            for z in zeilen:
                fh.write(json.dumps(z, ensure_ascii=False) + "\n")
            bk = [z for z in zeilen if z["art"] == "baukoerper"]
            rm = [z for z in zeilen if z["art"] == "raum"]
            if bk and any(z["oberkante_gesamt_m"] is not None for z in bk):
                mit_werten.append(ifc.stem)
            print(f"{ifc.stem}: {len(bk)} Baukörper, {len(rm)} Räume, {sum(z['lichte_hoehe'] is not None for z in rm)} mit lichter Höhe"
                  + (f", Fehler: {zeilen[-1]['grund']}" if zeilen[-1]["art"] == "fehler" else ""), flush=True)
    print(f"{len(mit_werten)} von {len(modelle)} Modellen mit Höhenwerten -> {aus}")
    haupt = [json.loads(z) for z in open(aus, encoding="utf-8") if '"baukoerper": 1,' in z]
    mit_terrain = [z for z in haupt if z.get("gesamthoehe") is not None and z.get("fassadenhoehe") is not None]
    gedeckt = [z for z in haupt if z.get("proben_decken_umriss")]
    print(f"Hauptbau mit Fassaden- und Gesamthöhe über Terrain: {len(mit_terrain)} von {len(modelle)}; Proben decken den Umriss: {len(gedeckt)} von {len(haupt)}")
    for gruppe, zz in (("ohne M1", [z for z in haupt if "m1_gesondert" not in z]), ("M1", [z for z in haupt if "m1_gesondert" in z])):
        for k in ("gesamthoehe", "fassadenhoehe"):
            n = [z for z in zz if z.get(f"gleich_1mm_{k}") is not None]
            print(f"  {gruppe}, {k}: TS = Messdienst auf 1 mm bei {sum(z[f'gleich_1mm_{k}'] for z in n)} von {len(n)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
