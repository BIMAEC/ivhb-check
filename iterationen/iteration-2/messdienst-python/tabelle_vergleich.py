"""Markdown tables from experiments/runs/messdienst-ios/vergleich-ts-<datum>.json (output of vergleich_ts.py).

One table per quantity, one row per model. All numbers are taken from the JSON; nothing is typed by hand.
Run: <lokal>/werkzeuge\\ifc2graph-venv\\Scripts\\python.exe tabelle_vergleich.py [vergleich-ts-<datum>.json]
"""
from __future__ import annotations

import glob
import json
import sys
from pathlib import Path

AUS = Path(__file__).resolve().parents[2] / "experiments" / "runs" / "messdienst-ios"


def f(x, n=3):
    return "–" if x is None else f"{x + 0.0:.{n}f}".replace("-0.000", "0.000")


def d(a, b):
    return None if a is None or b is None else round(a - b, 3)


def main():
    pfad = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(sorted(glob.glob(str(AUS / "vergleich-ts-*.json")))[-1])
    z = json.load(open(pfad, encoding="utf-8"))
    print(f"Quelle: `{pfad.relative_to(AUS.parents[2]).as_posix()}`, {len(z)} Modelle\n")

    print("**Fassadenhöhe** (m; Terrain = aus dem TS-Lauf zurückgerechnet)\n")
    print("| Modell | TS-Weg | Terrain | TS alt | IOS Platte | IOS ohne Eindeckung | TS − IOS ohne Eindeckung | Ursache |")
    print("|---|---|---|---|---|---|---|---|")
    for r in z:
        dn = d(r.get("ts_fassade"), r.get("ios_fassade_netto"))
        if r.get("attika"):
            urs = "TS nimmt die höchste flache Wand, die Krone des zurückversetzten Attikageschosses; IOS misst an der Flucht (Wandkrone), Attikageschoss als Hinweis"
        elif r.get("diff_fassade") is not None and abs(r["diff_fassade"] + 0.184) < 0.002:
            urs = "TS Wandkrone (Geländer-Regel) statt Dach; Eindeckung 0.10 m"
        else:
            urs = "prüfen"
        t = f(r.get("terrain_fassade_impl"), 2) + ("" if r.get("terrain_fassade_im_bereich") else " (ausserhalb min/max)")
        print(f"| {r['modell'][4:]} | {r.get('ts_weg', '–')} ({r.get('ts_parapets')}) | {t} | {f(r.get('ts_fassade'))} | "
              f"{f(r.get('ios_fassade'))} | {f(r.get('ios_fassade_netto'))} | {f(dn)} | {urs} |")

    print("\n**Gesamthöhe** (m)\n")
    print("| Modell | Terrain | TS alt | IOS (First bzw. Dachfläche, ohne Eindeckung) | TS − IOS | Ursache |")
    print("|---|---|---|---|---|---|")
    for r in z:
        dn = d(r.get("ts_gesamt"), r.get("ios_gesamt_netto"))
        urs = ("Eindeckung (lotrecht 0.10 / cos α)" if dn and abs(dn - 0.123) < 0.002 else "Bitumenbahn 0.01 (Flachdach)" if dn and abs(dn - 0.01) < 0.002 else "prüfen" if dn and abs(dn) > 0.002 else "gleich")
        print(f"| {r['modell'][4:]} | {f(r.get('terrain_first_impl'), 2)} | {f(r.get('ts_gesamt'))} | {f(r.get('ios_gesamt_netto'))} | "
              f"{f(dn)} | {urs} |")

    print("\n**Kniestock** (m, ohne Terrain)\n")
    print("| Modell | TS alt | IOS Platte | IOS ohne Eindeckung | TS − IOS ohne Eindeckung |")
    print("|---|---|---|---|---|")
    for r in z:
        print(f"| {r['modell'][4:]} | {f(r.get('ts_kniestock'))} | {f(r.get('ios_kniestock'))} | {f(r.get('ios_kniestock_netto'))} | "
              f"{f(d(r.get('ts_kniestock'), r.get('ios_kniestock_netto')))} |")

    print("\n**Baukörper** (TS: Liste `gebaeude` im Lauf; fehlt sie, gilt 1)\n")
    print("| Modell | TS Gebäude | IOS Baukörper | Eindeckung (m je Dachelement) | Attika (Rückversatz/Krone) |")
    print("|---|---|---|---|---|")
    for r in z:
        print(f"| {r['modell'][4:]} | {r.get('ts_gebaeude') or 1} | {r.get('ios_baukoerper')} | {r.get('eindeckung') or '–'} | {r.get('attika') or '–'} |")


if __name__ == "__main__":
    main()
