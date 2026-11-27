"""IE.1: Fehler der geo3d-Funktionen je Lauf zählen (geo3d.FEHLER).

Misst M0 Bassersdorf und M4 Bassersdorf (varianten.MODELLE; fehlen sie: übersprungen) mit messwerte_sparql.schreibe_modell (schreibt
keine Messwerte-Datei) und meldet je Modell die Fehler je Funktion und Art. FEHLER, wenn
  - geo3d:teil überhaupt scheitert (IE.1: das Baukörper-Rezept gab ihm alle 300 Nummern; jetzt nur gültige), oder
  - eine Funktion anders als mit ValueError scheitert (ValueError ist das gewollte «ungebunden», z. B. «leere Geometrie»).
Die übrigen ValueError werden nur gezeigt.
Aufruf (im Ordner tools/dispatcher): python test_ie1.py
"""
import contextlib
import io
import sys

import geo3d as g3

fehler = 0


def melde(ok: bool, text: str):
    global fehler
    fehler += not ok
    print(("ok     " if ok else "FEHLER ") + text)


def main() -> int:
    import messwerte_sparql as m
    for name in ("EFH_M0_bassersdorf", "EFH_M4_bassersdorf"):
        p = m.MODELLE / f"{name}.ifc"
        if not p.exists():
            print(f"übersprungen {name}: Modell fehlt")
            continue
        with contextlib.redirect_stderr(io.StringIO()):
            m.schreibe_modell(p)
        f = dict(g3.FEHLER)
        teil = sum(v for (fn, _), v in f.items() if fn == "teil")
        andere = {k: v for k, v in f.items() if k[1] != "ValueError"}
        melde(teil == 0, f"{name}: geo3d:teil ohne Fehler ({teil})")
        melde(not andere, f"{name}: nur ValueError (ungebunden)" + (f", sonst {andere}" if andere else ""))
        print("       ValueError je Funktion:", ", ".join(f"{fn} {v}" for (fn, art), v in sorted(f.items()) if art == "ValueError") or "keine")
    print("alles gleich" if not fehler else f"{fehler} Fehler")
    return 1 if fehler else 0


if __name__ == "__main__":
    sys.exit(main())
