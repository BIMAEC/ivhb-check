"""Compare TS (viewer) and the IfcOpenShell measuring service on the SAME terrain: the terrain samples stored in the viewer run
(from fork commit 209ff458 on). No back-calculation of the terrain as in vergleich_ts.py.

For every test model in experiments/testmodelle/it2 the latest run in experiments/runs/testmodelle-it2 that carries samples
(variant A-G1) is used; runs without samples are listed as such.
Run: <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe vergleich_terrainproben.py [modell-filter]  (in tools/messdienst-ios)
Output: experiments/runs/messdienst-ios/vergleich-terrainproben-<datum>.json and .csv
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.geometrie import lade  # noqa: E402
from messdienst.laufterrain import terrain_aus_lauf  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from messdienst.terrain import Terrain  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
MODELLE = REPO / "experiments" / "testmodelle" / "it2"
LAEUFE = REPO / "experiments" / "runs" / "testmodelle-it2"
AUS = REPO / "experiments" / "runs" / "messdienst-ios"
VARIANTE = "A-G1"


def r(x, n=4):
    return None if x is None else round(float(x), n)


def lauf_mit_proben(stamm: str):
    for p in sorted(LAEUFE.glob(f"{stamm}_*.json"), reverse=True):
        try:
            bl = terrain_aus_lauf(str(p), VARIANTE)
        except (KeyError, json.JSONDecodeError):
            continue
        if bl and bl[0].punkte:
            return p, bl
    return None, []


def vergleiche(ifc: Path, lauf: Path, bloecke) -> dict:
    d = json.load(open(lauf, encoding="utf-8"))["laeufe"][VARIANTE]["resultate"]["daten"]
    b = bloecke[0]  # the main building (first block); further buildings are listed by count only
    t = Terrain(b.als_terrain_daten())
    bk = sorted(miss(lade(str(ifc)), t), key=lambda x: -x.flaeche)
    h = bk[0] if bk else None
    am = b.gesamthoehe_am or {}
    z = {"modell": ifc.stem, "lauf": lauf.name, "bloecke": len(bloecke), "proben": len(b.punkte), "proben_je_teil": b.anzahl,
         "ts_gesamt": r((d.get("gebaeudehoehe") or {}).get("ist")), "ts_fassade": r((d.get("fassadenhoehe") or {}).get("ist")),
         "ts_terrain_am": r(am.get("hTerrain")), "ts_dach_am": r(am.get("hDach")), "ts_eindeckung_am": am.get("eindeckungAbgezogen"),
         "ios_gesamt": r(h.gesamthoehe) if h else None, "ios_fassade": r(h.fassadenhoehe) if h else None,
         "ios_terrain_am": r(h.gesamthoehe_terrain) if h else None, "ios_dach_am": r(h.gesamthoehe_punkt[2]) if h and h.gesamthoehe_punkt else None,
         "ios_bezug": h.gesamthoehe_bezug if h else None, "ios_hinweise": "; ".join(h.hinweise) if h else "kein Umriss"}
    for k in ("gesamt", "fassade", "terrain_am", "dach_am"):
        a, c = z[f"ts_{k}"], z[f"ios_{k}"]
        z[f"diff_{k}"] = r(a - c) if a is not None and c is not None else None
    return z


def main(argv) -> int:
    filt = argv[1] if len(argv) > 1 else ""
    zeilen = []
    for ifc in sorted(MODELLE.glob("EFH_M*.ifc")):
        if filt not in ifc.stem:
            continue
        lauf, bl = lauf_mit_proben(ifc.stem)
        if lauf is None:
            zeilen.append({"modell": ifc.stem, "hinweis": "kein Viewerlauf mit Terrainproben"})
            continue
        try:
            zeilen.append(vergleiche(ifc, lauf, bl))
        except Exception as e:  # noqa: BLE001
            zeilen.append({"modell": ifc.stem, "lauf": lauf.name, "hinweis": f"Fehler: {e!r}"[:200]})
    AUS.mkdir(parents=True, exist_ok=True)
    stamm = AUS / f"vergleich-terrainproben-{dt.date.today().isoformat()}"
    stamm.with_suffix(".json").write_text(json.dumps(zeilen, ensure_ascii=False, indent=1), encoding="utf-8")
    felder = sorted({k for z in zeilen for k in z})
    with open(stamm.with_suffix(".csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=felder)
        w.writeheader()
        w.writerows(zeilen)
    mit = sum("lauf" in z and "hinweis" not in z for z in zeilen)
    print(f"{len(zeilen)} Modelle, {mit} mit Terrainproben verglichen -> {stamm.name}.json/.csv")
    for z in zeilen:
        print(json.dumps(z, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
