"""Lichte Höhe per room for M0 Bassersdorf and M4 Elgg: writes the raw values (JSON) and the Markdown table for
docs/bestandsaufnahme-d/messdienst-ifcopenshell.md (between the markers «erzeugt mit tools/messdienst-ios/tabelle_lichte_hoehe.py»).

python tabelle_lichte_hoehe.py [--doc]   (--doc replaces the table in the document)
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

from messdienst.ausgabe import herkunft
from messdienst.geometrie import lade
from messdienst.lichte_hoehe import lichte_hoehen
from messdienst.terrain import Terrain

REPO = Path(__file__).resolve().parents[2]
MODELLE = ["EFH_M0_bassersdorf.ifc", "EFH_M4_elgg.ifc"]
OUT = REPO / "experiments" / "runs" / "messdienst-ios" / f"lichte-hoehe-{dt.date.today().isoformat()}.json"
DOC = REPO / "docs" / "bestandsaufnahme-d" / "messdienst-ifcopenshell.md"
A0 = "<!-- erzeugt mit tools/messdienst-ios/tabelle_lichte_hoehe.py -->"
A1 = "<!-- Ende erzeugt lichte Höhe -->"
GRENZE = 0.05


def f(x):
    return "–" if x is None else f"{x:.3f}"


def erklaerung(r) -> str:
    if r["ifc_finish_ceiling_height"] is None:
        return "keine IFC-Eigenschaft"
    d = r["ifc_finish_ceiling_height"] - r["lichte_hoehe"]
    if abs(d) <= GRENZE:
        return "gleich"
    if r["schraeg"] and abs(r["ifc_finish_ceiling_height"] - r["lichte_hoehe_max"]) <= GRENZE:
        return "Dachschräge: IFC-Wert ist die Höhe unter dem First, gemessen ist das Minimum am Kniestock"
    return "nicht erklärt"


def main() -> int:
    daten = []
    for name in MODELLE:
        ifc = REPO / "experiments" / "testmodelle" / "it2" / name
        rs = lichte_hoehen(lade(str(ifc)))
        her = herkunft(str(ifc), "opencascade", Terrain({"konstant": 0.0}))
        her.pop("terrain_quelle"); her.pop("terrain_art")
        daten.append({"herkunft": her, "raeume": [r.als_dict() for r in rs]})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(daten, ensure_ascii=False, indent=1), encoding="utf-8")

    z = [A0, "", "| Modell | Raum | Geschoss | gemessen min | gemessen max | IFC `Height` | IFC `FinishCeilingHeight` | Δ IFC − min | Erklärung |",
         "|---|---|---|---:|---:|---:|---:|---:|---|"]
    n_raum = n_wert = n_ab = n_erkl = 0
    for d in daten:
        modell = d["herkunft"]["ifc"].replace("EFH_", "").replace(".ifc", "")
        for r in d["raeume"]:
            n_raum += 1
            n_wert += r["lichte_hoehe"] is not None
            fch = r["ifc_finish_ceiling_height"]
            delta = None if fch is None or r["lichte_hoehe"] is None else fch - r["lichte_hoehe"]
            e = erklaerung(r)
            if delta is not None and abs(delta) > GRENZE:
                n_ab += 1
                n_erkl += e != "nicht erklärt"
            z.append(f"| {modell} | {r['name']} {r['langname'] or ''} | {r['geschoss']} | {f(r['lichte_hoehe'])} | {f(r['lichte_hoehe_max'])} "
                     f"| {f(r['ifc_height'])} | {f(fch)} | {f(delta)} | {e} |")
    z += ["", f"Räume: {n_raum}, davon mit gemessenem Wert: {n_wert}. Abweichungen über {GRENZE:.2f} m zu `FinishCeilingHeight`: "
          f"{n_ab}, davon erklärt: {n_erkl}. Rohdaten: `{OUT.relative_to(REPO).as_posix()}`.", "", A1]
    tabelle = "\n".join(z)
    print(tabelle)
    if "--doc" in sys.argv:
        s = DOC.read_text(encoding="utf-8")
        i0, i1 = s.index(A0), s.index(A1) + len(A1)
        DOC.write_text(s[:i0] + tabelle + s[i1:], encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
