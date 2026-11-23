"""python -m messdienst <ifc> [--terrain swissalti3d|<datei>] --out <dir> [--parzelle <wkt-datei>] [--kern opencascade|cgal]"""
from __future__ import annotations

import argparse
import json
import sys

from shapely import wkt as shapely_wkt

from . import messe


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="messdienst", description="Baurechtliche Messgrössen aus IFC mit IfcOpenShell (Fassadenhöhe, Gesamthöhe, Kniestock, Grenzabstand 2D, lichte Höhe je Raum).")
    ap.add_argument("ifc")
    ap.add_argument("--terrain", default="swissalti3d", help="Standard swissalti3d (swissALTI3D 0.5 m, Ausgabe 2026, lokale Kacheln); sonst JSON: {\"konstant\": h} oder {\"punkte\": [[e, n, h], ...]}")
    ap.add_argument("--out", required=True)
    ap.add_argument("--parzelle", help="Datei mit einem WKT-Polygon der Parzelle (LV95)")
    ap.add_argument("--kern", default="opencascade", help="Geometriebibliothek von IfcOpenShell (opencascade, cgal, cgal-simple, hybrid-cgal-simple-opencascade)")
    ap.add_argument("--abstand", type=float, default=0.5, help="Abtastabstand entlang der Fassadenflucht, m")
    a = ap.parse_args(argv)
    parzelle = None
    if a.parzelle:
        with open(a.parzelle, encoding="utf-8") as fh:
            parzelle = shapely_wkt.loads(fh.read().strip().split(">")[-1].strip())
    erg = messe(a.ifc, a.terrain, out_dir=a.out, parzelle=parzelle, kern=a.kern, abstand=a.abstand)
    kurz = [{k: b[k] for k in ("nr", "fassadenhoehe", "fassadenhoehe_giebel", "gesamthoehe", "kniestock", "grenzabstand", "hinweise")} for b in erg["baukoerper"]]
    raeume = [{k: r[k] for k in ("name", "langname", "lichte_hoehe", "lichte_hoehe_max", "ifc_height", "ifc_finish_ceiling_height")} for r in erg["raeume"]]
    print(json.dumps({"dateien": erg["dateien"], "baukoerper": kurz, "raeume": raeume}, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
