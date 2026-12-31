"""PF.1: die schnelleren Fassungen rechnen gleich wie vorher.

  A. geo3d._ableitung_lesen: gleiche Tripel wie ableitung_graph() (isomorph), ableitung_graph() gibt weiter einen neuen Graphen.
  B. Gemerkte Funktionen (MERKBAR): gemerkt = gerechnet, die Ablage lebt nur in einer Funktionstabelle (ein Lauf), Fehler werden
     nicht gemerkt, und die gemerkten Werte sind unveränderlich (str/float/bool).
  C. baukasten._rastere (Kanten auf einmal, Zellnummern der Ecken mit zellnr_zahl) = alte Fassung (unten, wörtlich aus 0f9ba16),
     Bit für Bit, für Masken und Höhen; dazu zellnr_zahl = zellnr an Randfällen (genau auf Zellgrenzen, je eine Gleitkommastelle
     daneben, vor dem ersten und hinter dem letzten Feld, weit ausserhalb) und Dreiecke mit Ecken genau auf Rasterlinien.
  D. baukasten.lade_netze mit allen Kernen = mit einem Kern: gleiche Elemente in gleicher Reihenfolge, gleiche Ecken und Dreiecke
     (M0 Bassersdorf und M3 Richterswil; die Modelle aus varianten.MODELLE, fehlen sie: übersprungen).
  E. alti05: Kachel aus dem Zwischenspeicher (.npy) = Kachel aus der ZIP-Datei; ändert sich die ZIP-Datei, wird neu gelesen
     (eigene Probekacheln in einem temporären Ordner, die echten Kacheln bleiben unberührt).
Aufruf (im Ordner tools/dispatcher): python test_pf1.py
"""
import numpy as np
from rdflib.compare import isomorphic

import baukasten as bk
from baukasten import Hoehenraster

import geo3d as g3

fehler = 0


def melde(ok: bool, text: str):
    global fehler
    fehler += not ok
    print(("ok     " if ok else "FEHLER ") + text)


def _rastere_alt(T: np.ndarray, r: Hoehenraster, boden_fn, ziel: np.ndarray, hoehe: bool) -> None:
    """Dreiecke T (m,3,3) ins Raster: hoehe=True hebt `ziel` auf die höchste Stelle an den Zellmitten, sonst setzt es 1 an den
    Zellmitten und entlang der Kanten. Dreiecke ganz unter dem Boden (am Schwerpunkt) fallen weg."""
    if len(T) == 0:
        return
    s = T.mean(1)
    T = T[T[:, :, 2].max(1) > boden_fn(s[:, 0], s[:, 1])]
    ny, nx = r.form
    flach = ziel.reshape(-1)
    for t in T:
        (ax, ay, az), (bx, by, bz), (cx, cy, cz) = t
        if not hoehe:
            for (x0, y0), (x1, y1) in (((ax, ay), (bx, by)), ((bx, by), (cx, cy)), ((cx, cy), (ax, ay))):
                st = max(1, int(np.ceil(np.hypot(x1 - x0, y1 - y0) / (r.zelle * 0.5))))
                f = np.arange(st + 1) / st
                j, i = r.zellnr(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)
                flach[j * nx + i] = 1
        det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(det) < 1e-9:
            continue
        (j0, j1), (i0, i1) = (r.zellnr(0, min(ay, by, cy))[0], r.zellnr(0, max(ay, by, cy))[0]), \
                             (r.zellnr(min(ax, bx, cx), 0)[1], r.zellnr(max(ax, bx, cx), 0)[1])
        pe = r.e0 + (np.arange(i0, i1 + 1) + 0.5) * r.zelle
        pn = r.n0 + (np.arange(j0, j1 + 1) + 0.5) * r.zelle
        PE, PN = np.meshgrid(pe, pn)
        l1 = ((by - cy) * (PE - cx) + (cx - bx) * (PN - cy)) / det
        l2 = ((cy - ay) * (PE - cx) + (ax - cx) * (PN - cy)) / det
        l3 = 1 - l1 - l2
        ok = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
        if not ok.any():
            continue
        JJ, II = np.meshgrid(np.arange(j0, j1 + 1), np.arange(i0, i1 + 1), indexing="ij")
        k = (JJ * nx + II)[ok]
        if hoehe:
            np.maximum.at(flach, k, (l1 * az + l2 * bz + l3 * cz)[ok])
        else:
            flach[k] = 1


def _vergleiche(T, r, boden, ny, nx):
    """Anzahl abweichender Zellen alt/neu (Maske, Höhe) und belegte Zellen."""
    anders = belegt = 0
    for hoehe in (False, True):
        z1 = (r.boden.copy() if hoehe else np.zeros((ny, nx), dtype=np.uint8))
        z2 = z1.copy()
        _rastere_alt(T, r, boden, z1, hoehe)
        bk._rastere(T, r, boden, z2, hoehe)
        anders += int((z1 != z2).sum())
        belegt += int((z1 != (r.boden if hoehe else 0)).sum())
    return anders, belegt


def teil_c():
    # Randfälle der Zellnummer
    e0, n0, zelle, nx, ny = 2.6e6 + 3.3, 1.25e6 + 2.1, 0.25, 37, 23
    r = Hoehenraster(np.zeros((ny, nx)), np.zeros((ny, nx)), e0, n0, zelle)
    werte = []
    for k in range(-3, max(nx, ny) + 4):
        for basis in (e0, n0):
            g = basis + k * zelle
            werte += [g, np.nextafter(g, -np.inf), np.nextafter(g, np.inf), g + zelle / 2]
    werte += [-1e7, 0.0, 1e7, e0 - 1e-12, n0 - 1e-12]
    anders = 0
    for e in werte:
        for n in werte[:: max(1, len(werte) // 50)]:
            j, i = r.zellnr(np.float64(e), np.float64(n))
            anders += (int(j), int(i)) != r.zellnr_zahl(np.float64(e), np.float64(n))
    melde(anders == 0, f"C zellnr_zahl = zellnr an {len(werte)} × {len(werte[:: max(1, len(werte) // 50)])} Randstellen (Zellgrenzen ± 1 ulp, ausserhalb)")

    # alte gegen neue Fassung: zufällige, entartete, überstehende Dreiecke und Ecken genau auf Rasterlinien
    rng = np.random.default_rng(1)
    boden = lambda e, n: np.full(np.shape(e), 400.0)  # noqa: E731
    anders = belegt = 0
    for fall in range(60):
        m = int(rng.integers(1, 300))
        zelle = [0.25, 0.5, 1.0][fall % 3]
        nx, ny = int(rng.integers(5, 120)), int(rng.integers(5, 120))
        if fall % 4 == 3:  # Ecken genau auf Rasterlinien, auch auf dem äussersten Rand und ausserhalb
            T = np.empty((m, 3, 3))
            T[:, :, 0] = e0 + rng.integers(-3, nx + 4, (m, 3)) * zelle
            T[:, :, 1] = n0 + rng.integers(-3, ny + 4, (m, 3)) * zelle
            T[:, :, 2] = rng.uniform(395, 410, (m, 3))
        else:
            T = rng.uniform(0, 30, (m, 3, 3)) * [1, 1, 0.5] + [2.6e6, 1.25e6, 395]
        if fall % 3 == 0:  # entartete Dreiecke (zwei gleiche Ecken)
            T[: m // 4, 1] = T[: m // 4, 0]
        b = np.full((ny, nx), 400.0)
        stueck = bk.STUECK_ZELLEN  # PF.2 P2: auch in kleinen Stücken (jedes vierte Fall)
        if fall % 4 == 1:
            bk.STUECK_ZELLEN = int(rng.integers(1, 200))
        a, z = _vergleiche(T, Hoehenraster(b.copy(), b, e0, n0, zelle), boden, ny, nx)
        bk.STUECK_ZELLEN = stueck
        anders += a; belegt += z
    melde(anders == 0, f"C baukasten._rastere = alte Fassung in 60 Fällen × Maske und Höhe (Bit für Bit, {belegt} belegte Zellen)")


def teil_d():
    import os
    import ifcopenshell
    from varianten import MODELLE
    for name in ("EFH_M0_bassersdorf.ifc", "EFH_M3_richterswil.ifc"):
        if not (MODELLE / name).exists():
            print(f"übersprungen D {name}: Modell fehlt")
            continue
        f = ifcopenshell.open(str(MODELLE / name))
        gids = {p.GlobalId for p in f.by_type("IfcProduct") if getattr(p, "Representation", None) is not None}
        alt = os.environ.get("MESSEN_KERNE")
        os.environ["MESSEN_KERNE"] = "1"
        a = bk.lade_netze(f, gids)
        if alt is None:
            del os.environ["MESSEN_KERNE"]
        else:
            os.environ["MESSEN_KERNE"] = alt
        b = bk.lade_netze(f, gids)
        gleich = list(a) == list(b) and all(np.array_equal(a[k].V, b[k].V) and np.array_equal(a[k].F, b[k].F)
                                            and a[k].typ == b[k].typ for k in a)
        melde(gleich, f"D {name}: {len(a)} Netze mit {bk.kerne()} Kernen = mit 1 Kern (Reihenfolge, Ecken, Dreiecke)")


def teil_e():
    import sys
    import tempfile
    import zipfile
    from pathlib import Path
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "messdienst-ios"))
    from messdienst import alti05

    def kachel(ordner, text):
        p = alti05.kachel_datei(2690, 1253, ordner)
        with zipfile.ZipFile(p, "w") as zf:
            zf.writestr("k.xyz", "X Y Z\n" + text)
        return p
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        p = kachel(d, "2690000.25 1253000.25 431.07\n2690000.75 1253000.25 431.1\n")
        alti05._cache.clear()
        A1, h1 = alti05._kachel(2690, 1253, d)
        z1 = alti05.zwischenablage(p, h1)
        alti05._cache.clear()
        A2, h2 = alti05._kachel(2690, 1253, d)
        melde(z1.exists() and h1 == h2 and np.array_equal(A1, A2) and A1.dtype == A2.dtype and A1.shape == (2, 3),
              "E Kachel aus dem Zwischenspeicher = Kachel aus der ZIP-Datei")
        p = kachel(d, "2690000.25 1253000.25 500.0\n2690000.75 1253000.25 501.0\n")
        alti05._cache.clear()
        A3, h3 = alti05._kachel(2690, 1253, d)
        melde(h3 != h1 and A3.shape == (2, 3) and A3[0, 2] == 500.0 and alti05.zwischenablage(p, h3).exists(),
              "E geänderte Kachel: neuer Hash, neu gelesen, neuer Zwischenspeicher")
        alti05.zwischenablage(p, h3).write_bytes(b"kaputt")
        alti05._cache.clear()
        A4, _ = alti05._kachel(2690, 1253, d)
        melde(np.array_equal(A3, A4), "E beschädigter Zwischenspeicher: neu gelesen")
    alti05._cache.clear()


def teil_a():
    neu, fest = g3.ableitung_graph(), g3._ableitung_lesen()
    melde(neu is not g3.ableitung_graph() and fest is g3._ableitung_lesen(), "A ableitung_graph() neu je Aufruf, _ableitung_lesen() einmal")
    melde(isomorphic(neu, fest), f"A _ableitung_lesen: {len(fest)} Tripel, isomorph zu ableitung_graph()")


def teil_b():
    import pyoxigraph as ox
    W = ox.NamedNode(str(g3.GEO.wktLiteral))
    tin = g3.CRS + "TIN Z (((0 0 0, 4 0 0, 0 3 1, 0 0 0)), ((4 0 0, 4 3 1, 0 3 1, 4 0 0)))"
    arg = {"grundriss": tin, "anzahlTeile": "MULTIPOINT((0 0), (1 1))", "mitte2D": tin}
    cf1, cf2 = g3._oxigraph_funktionen(), g3._oxigraph_funktionen()
    for name in g3.MERKBAR:
        f1, f2 = cf1[ox.NamedNode(str(g3.G3[name]))], cf2[ox.NamedNode(str(g3.G3[name]))]
        x, y = f1(ox.Literal(arg[name], datatype=W)), f1(ox.Literal(arg[name], datatype=W))
        roh = g3.FUNKTIONEN[name](arg[name])
        melde(x == y and x.value == (roh if isinstance(roh, str) else repr(roh)), f"B {name}: gemerkt = gerechnet")
        m1, m2 = f1.__kwdefaults__["_merk"], f2.__kwdefaults__["_merk"]
        melde(len(m1) == 1 and len(m2) == 0 and m1 is not m2, f"B {name}: Ablage nur in der eigenen Funktionstabelle (Lauf)")
        melde(all(isinstance(v, (str, float, bool)) for v in m1.values()), f"B {name}: gemerkte Werte unveränderlich")
    andere = [n for n in g3.FUNKTIONEN if n not in g3.MERKBAR]
    melde(all(cf1[ox.NamedNode(n if n.startswith("http") else str(g3.G3[n]))].__kwdefaults__["_merk"] is None for n in andere),
          f"B {len(andere)} übrige Funktionen ohne Ablage")
    fg = cf1[ox.NamedNode(str(g3.G3["mitte2D"]))]
    n = len(fg.__kwdefaults__["_merk"])
    for _ in range(2):
        try:
            fg(ox.Literal("POLYGON EMPTY", datatype=W))  # kein TIN: IndexError
        except IndexError:
            pass
    melde(len(fg.__kwdefaults__["_merk"]) == n, "B Fehler werden nicht gemerkt")


def main() -> int:
    teil_a()
    teil_b()
    teil_c()
    teil_d()
    teil_e()
    print("alles gleich" if not fehler else f"{fehler} Fehler")
    return 1 if fehler else 0


if __name__ == "__main__":
    raise SystemExit(main())
