"""PF.2: die schnelleren Fassungen rechnen gleich wie vorher.

  P1. baukasten.lade_netze mit Zwischenspeicher (ifc_pfad): Netze aus dem Speicher = frisch trianguliert (Reihenfolge, Typ, Ecken,
      Dreiecke, dtype); der Schlüssel ändert sich mit den Elementen und der ifcopenshell-Version; beschädigte Datei: neu trianguliert.
      Eigener Temp-Ordner, der echte Speicher bleibt unberührt. M0 Bassersdorf (varianten.MODELLE; fehlt es: übersprungen).
  P2. baukasten._rastere vektorisiert: test_pf1.py Teil C (alte Fassung aus 0f9ba16, auch in kleinen Stücken). Hier:
      _treffer_viele = _treffer je Punkt (alle Punkte, gleiche Reihenfolge, Bit für Bit, auch in kleinen Stücken);
      tin_wkt = alte Fassung (wörtlich aus be029d9) Zeichen für Zeichen; lies_tins merkt nur in oxigraph_lauf, schreibgeschützt.
  P4. lies_tins schneller (ein Zug für Dreiecke mit 4 Punkten) = alte Fassung (wörtlich aus be029d9): gleiche Arrays, dtype und
      Form, für Z und ZM, mehrere TINs, leere TINs, Ringe mit 3 oder 5 Punkten (alter Weg), echte Netze von M0.
Aufruf (im Ordner tools/dispatcher): python test_pf2.py
"""
import tempfile
from pathlib import Path

import numpy as np

import baukasten as bk
import geo3d as g3

fehler = 0


def melde(ok: bool, text: str):
    global fehler
    fehler += not ok
    print(("ok     " if ok else "FEHLER ") + text)


def gleich(a, b) -> bool:
    return list(a) == list(b) and all(a[k].typ == b[k].typ and np.array_equal(a[k].V, b[k].V) and np.array_equal(a[k].F, b[k].F)
                                      and a[k].V.dtype == b[k].V.dtype and a[k].F.dtype == b[k].F.dtype for k in a)


def teil_p1():
    import ifcopenshell
    from varianten import MODELLE
    pfad = MODELLE / "EFH_M0_bassersdorf.ifc"
    if not pfad.exists():
        print("übersprungen P1: Modell fehlt")
        return
    f = ifcopenshell.open(str(pfad))
    gids = {p.GlobalId for p in f.by_type("IfcProduct") if getattr(p, "Representation", None) is not None}
    frisch = bk.lade_netze(f, gids)
    alt = bk.NETZE_ORDNER
    with tempfile.TemporaryDirectory() as d:
        bk.NETZE_ORDNER = d
        try:
            a = bk.lade_netze(f, gids, str(pfad))
            z = Path(d) / f"{bk.netze_schluessel(str(pfad), gids)}.npz"
            b = bk.lade_netze(f, gids, str(pfad))
            melde(z.exists() and gleich(frisch, a) and gleich(frisch, b), f"P1 {len(b)} Netze aus dem Speicher = frisch trianguliert")
            k1 = bk.netze_schluessel(str(pfad), gids)
            k2 = bk.netze_schluessel(str(pfad), gids - {next(iter(sorted(gids)))})
            v = ifcopenshell.version
            ifcopenshell.version = v + "-anders"
            k3 = bk.netze_schluessel(str(pfad), gids)
            ifcopenshell.version = v
            melde(len({k1, k2, k3}) == 3, "P1 Schlüssel hängt an Elementen und ifcopenshell-Version")
            z.write_bytes(b"kaputt")
            c = bk.lade_netze(f, gids, str(pfad))
            melde(gleich(frisch, c) and bk._netze_lesen(z) is not None, "P1 beschädigter Speicher: neu trianguliert und ersetzt")
        finally:
            bk.NETZE_ORDNER = alt


def tin_wkt_alt(T, M=None) -> str:  # wörtlich aus be029d9 (geo3d.tin_wkt)
    teile = []
    for i, t in enumerate(T):
        p = [tuple(map(float, q)) for q in (t[0], t[1], t[2], t[0])]
        if M is None:
            teile.append("((" + ", ".join(f"{x!r} {y!r} {z!r}" for x, y, z in p) + "))")
        else:
            m = float(M[i])
            teile.append("((" + ", ".join(f"{x!r} {y!r} {z!r} {m!r}" for x, y, z in p) + "))")
    return g3.CRS + ("TIN Z (" if M is None else "TIN ZM (") + ", ".join(teile) + ")"


def teil_p2():
    rng = np.random.default_rng(2)
    anders = paare = 0
    for fall in range(30):
        m = int(rng.integers(1, 400))
        T = rng.uniform(0, 20, (m, 3, 3)) + [2.6e6, 1.25e6, 400]
        if fall % 3 == 0:
            T[: m // 5, 1] = T[: m // 5, 0]  # entartet
        if fall % 4 == 0:
            T = np.round(T * 2) / 2  # Ecken auf einem Gitter, Punkte genau auf Kanten und Ecken
        S = g3._strahl(g3.tin_wkt(T))
        pts = [[float(x), float(y)] for x, y in rng.uniform(-2, 22, (int(rng.integers(0, 300)), 2)) + [2.6e6, 1.25e6]]
        pts += [[float(x), float(y)] for x, y in T[: 20, 0, :2]] + [[float(x), float(y)] for x, y in T[: 20].mean(1)[:, :2]]
        if fall % 2:
            pts = [[round(x * 2) / 2, round(y * 2) / 2] for x, y in pts]
        alt = g3.TREFFER_STUECK
        if fall % 3 == 1:
            g3.TREFFER_STUECK = int(rng.integers(1, 500))
        pi, zz = g3._treffer_viele(S, pts)
        g3.TREFFER_STUECK = alt
        grenzen = np.searchsorted(pi, np.arange(len(pts) + 1))
        for k, p in enumerate(pts):
            a = g3._treffer(S, p[0], p[1])
            b = zz[grenzen[k]:grenzen[k + 1]]
            anders += not (len(a) == len(b) and np.array_equal(a, b))
            paare += len(a)
    melde(anders == 0, f"P2 _treffer_viele = _treffer je Punkt in 30 Fällen ({paare} Treffer, Bit für Bit)")

    T = np.random.default_rng(3).uniform(-1e3, 3e6, (200, 3, 3))
    T[0] = 0.0
    T[1] = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
    M = np.random.default_rng(4).uniform(0, 5, 200)
    melde(g3.tin_wkt(T) == tin_wkt_alt(T) and g3.tin_wkt(T, M) == tin_wkt_alt(T, M) and g3.tin_wkt(T[:0]) == tin_wkt_alt(T[:0])
          and g3.tin_wkt(T.astype(np.float32)) == tin_wkt_alt(T.astype(np.float32)), "P2 tin_wkt = alte Fassung Zeichen für Zeichen")

    w = g3.tin_wkt(T[:3])
    melde(g3._TINS_MERK is None and g3.lies_tins(w)[0][0].flags.writeable, "P2 lies_tins ausserhalb eines Laufs: nicht gemerkt")
    g3._TINS_MERK = {}
    try:
        a, b = g3.lies_tins(w), g3.lies_tins(w)
        melde(a is not b and a[0][0] is b[0][0] and not a[0][0].flags.writeable and np.array_equal(a[0][0], g3._lies_tins(w)[0][0]),
              "P2 lies_tins im Lauf: gemerkt, schreibgeschützt, Liste je Aufruf neu")
    finally:
        g3._TINS_MERK = None


def lies_tins_alt(s: str):  # wörtlich aus be029d9 (geo3d.lies_tins)
    import re
    s = g3._ohne_crs(s)
    out = []
    for m in re.finditer(r"TIN\s+(ZM|Z)\s*\(((?:\s*\(\([^()]*\)\)\s*,?)*)\)", s, re.I):
        zm = m.group(1).upper() == "ZM"
        tri, mm = [], []
        for ring in re.findall(r"\(\(([^()]*)\)\)", m.group(2)):
            pts = [list(map(float, p.split())) for p in ring.split(",")]
            tri.append([p[:3] for p in pts[:3]])
            if zm:
                mm.append(pts[0][3])
        out.append((np.array(tri, dtype=float).reshape(-1, 3, 3), np.array(mm) if zm else None))
    return out


def gleich_tins(a, b) -> bool:
    return len(a) == len(b) and all(
        x.dtype == y.dtype and x.shape == y.shape and np.array_equal(x, y) and x.flags.c_contiguous == y.flags.c_contiguous
        and ((mx is None and my is None) or (mx is not None and my is not None and mx.dtype == my.dtype and np.array_equal(mx, my)))
        for (x, mx), (y, my) in zip(a, b))


def teil_p4():
    rng = np.random.default_rng(5)
    T = rng.uniform(-1e3, 3e6, (500, 3, 3))
    M = rng.uniform(0, 9, 500)
    faelle = [g3.tin_wkt(T), g3.tin_wkt(T, M), g3.tin_wkt(T[:0]), g3.tin_wkt(T[:0], M[:0]), "TIN Z ()",
              "GEOMETRYCOLLECTION (" + g3._ohne_crs(g3.tin_wkt(T[:7])) + ", POINT (1 2), " + g3._ohne_crs(g3.tin_wkt(T[7:9], M[7:9])) + ")",
              "TIN Z (((0 0 0, 1 0 0, 0 1 0)), ((0 0 0, 1 0 0, 1 1 0, 0 1 0, 0 0 0)))",  # 3 und 5 Punkte: alter Weg
              "TIN Z (((0 0 0, 1 0 0, 0 1 0, 0 0 0))((1 1 1, 2 1 1, 1 2 1, 1 1 1)))",  # ohne Komma zwischen den Ringen
              "tin z ( ((1e3 -2.5E-3 +4, 5 6 7, 8 9 10, 1e3 -2.5E-3 +4)) )", "kein WKT"]
    try:
        import ifcopenshell
        from varianten import MODELLE
        pfad = MODELLE / "EFH_M0_bassersdorf.ifc"
        f = ifcopenshell.open(str(pfad))
        N = bk.lade_netze(f, {p.GlobalId for p in f.by_type("IfcProduct") if getattr(p, "Representation", None) is not None})
        faelle += [g3.tin_wkt(n.T) for n in N.values()]
    except Exception as e:  # noqa: BLE001
        print(f"übersprungen P4 M0-Netze: {e!r}")
    anders = [i for i, w in enumerate(faelle) if not gleich_tins(g3._lies_tins(w), lies_tins_alt(w))]
    melde(not anders, f"P4 lies_tins = alte Fassung in {len(faelle)} Fällen" + (f" (anders: {anders[:5]})" if anders else ""))


def main() -> int:
    teil_p1()
    teil_p2()
    teil_p4()
    print("alles gleich" if not fehler else f"{fehler} Fehler")
    return 1 if fehler else 0


if __name__ == "__main__":
    raise SystemExit(main())
