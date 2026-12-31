"""DL.1: Linien auf dem Terrain, nur zur Anzeige. Keine Wirkung auf Messwerte oder Urteile.

Methode nach cs2bim (FHNW Institut Digitales Bauen / Geomatik, github.com/idibau/cs2bim, docs/concepts.md; Schildknecht et al.
2025, DGPF), nur die Methode, kein Code: die Rasterpunkte des Terrains in einem Puffer um die Linie, darüber eine Delaunay-
Triangulierung, die Stützpunkte der Linie in die Dreiecke projizieren und die Höhe baryzentrisch interpolieren. Hier zusätzlich
die Linie alle SCHRITT m verdichtet (Eckpunkte bleiben), damit sie dem Terrain zwischen den Ecken folgt.

Terrain: swissALTI3D 0.5 m, LV95/LN02 (EPSG 2056/5728), Kacheln lokal wie messdienst alti05 (nur gelesen). Punkte ausserhalb der
vorhandenen Kacheln bekommen keine Höhe (z = null), ohne Rückfall.
Linien je Parzelle aus PARZELLE_<g>_umgebung.json (D.6–D.8): die Grenzen der Liegenschaften (eigene und Nachbarn) und die
Abstandslinien in Kraft (Verkehrsbaulinien, Wald-, Gewässer-, überlagernde Linien).

Aufruf (aus tools/dispatcher): python linien_terrain.py [ordner umgebung] [ausgabeordner]
Ausgabe: <ausgabe>/<gemeinde>.json {quelle, methode, linien: [{art, id, status, punkte: [[e, n, z], ...]}], pruefung} und
eine Zeile je Gemeinde auf stdout mit der Höhenabweichung gegen das Raster selbst (bilinear, unabhängig von der Triangulierung).
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import Delaunay, cKDTree

_BAEUME: dict[int, cKDTree] = {}


def baum(P: np.ndarray) -> cKDTree:
    """Ein k-d-Baum je Rasterpunktmenge (einmal je Gemeinde)."""
    if id(P) not in _BAEUME:
        _BAEUME.clear()
        _BAEUME[id(P)] = cKDTree(P[:, :2])
    return _BAEUME[id(P)]

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER.parent / "messdienst-ios"))
from messdienst import alti05  # noqa: E402

SCHRITT = 0.5   # m, Verdichtung (Rasterweite swissALTI3D)
PUFFER = 2.0    # m, Rasterpunkte um die Linie (cs2bim: Puffer um die Geometrie)


def verdichte(pkt: list) -> np.ndarray:
    """Polylinie (e, n) alle SCHRITT m, Eckpunkte bleiben."""
    aus = [pkt[0]]
    for a, b in zip(pkt, pkt[1:]):
        d = math.dist(a, b)
        k = max(1, math.ceil(d / SCHRITT))
        aus += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(1, k + 1)]
    return np.asarray(aus, dtype=float)


def raster(e0, n0, e1, n1):
    """Rasterpunkte der vorhandenen Kacheln im Kasten, mit Quellentext."""
    teile, namen, fehlt = [], [], []
    for ek in range(math.floor(e0 / 1000), math.floor(e1 / 1000) + 1):
        for nk in range(math.floor(n0 / 1000), math.floor(n1 / 1000) + 1):
            try:
                A, h = alti05._kachel(ek, nk, alti05.KACHELN)
            except FileNotFoundError:
                fehlt.append(f"{ek}-{nk}")
                continue
            m = (A[:, 0] >= e0) & (A[:, 0] <= e1) & (A[:, 1] >= n0) & (A[:, 1] <= n1)
            teile.append(A[m])
            namen.append(f"{alti05.kachel_datei(ek, nk).name} sha256 {h[:16]}")
    P = np.vstack(teile) if teile else np.zeros((0, 3))
    return P, namen, fehlt


def auf_terrain(xy: np.ndarray, P: np.ndarray) -> np.ndarray:
    """cs2bim: Rasterpunkte im Puffer, Delaunay, Punkt im Dreieck, Höhe baryzentrisch. NaN ausserhalb."""
    z = np.full(len(xy), np.nan)
    if len(P) < 3:
        return z
    # Puffer: Rasterpunkte höchstens PUFFER (+ halber Verdichtungsschritt) von einem verdichteten Linienpunkt
    idx = sorted({i for liste in baum(P).query_ball_point(xy, PUFFER + SCHRITT / 2) for i in liste})
    Q = P[idx]
    if len(Q) < 3:
        return z
    tri = Delaunay(Q[:, :2])
    s = tri.find_simplex(xy)
    ok = s >= 0
    T = tri.transform[s[ok]]
    b2 = np.einsum("ijk,ik->ij", T[:, :2], xy[ok] - T[:, 2])
    bary = np.column_stack([b2, 1 - b2.sum(axis=1)])
    z[ok] = (bary * Q[tri.simplices[s[ok]], 2]).sum(axis=1)
    return z


def linien(u: dict) -> list[dict]:
    aus = []
    for l in u["liegenschaften"]:
        for i, poly in enumerate(l["polygone"]):
            for j, ring in enumerate(poly):
                aus.append({"art": "grenzeEigene" if l.get("eigene") else "grenze", "id": f"{l['nummer']}:{i}:{j}", "status": "inKraft",
                            "pkt": [(c[0], c[1]) for c in ring]})
    for name, e in (u.get("abstandslinien") or {}).get("ebenen", {}).items():
        if e["status"] != "inKraft":
            continue
        for bl in e["linien"]:
            for k, l in enumerate(bl["linien"]):
                aus.append({"art": e["art"], "id": f"{bl['eigenschaften'].get('objid', '')}:{k}", "status": e["status"], "quelle": name,
                            "pkt": [(c[0], c[1]) for c in l]})
    return aus


class Raster:
    """Das Raster selbst als Referenz: swissALTI3D 0.5 m hat seine Punkte in den Zellmitten (x.25/x.75); Höhe bilinear aus den
    vier Nachbarn. Unabhängig von der Triangulierung, also eine Prüfung der Methode, nicht eine Wiederholung."""

    def __init__(self, P: np.ndarray):
        self.z = {(math.floor(e * 2), math.floor(n * 2)): h for e, n, h in P}

    def bilinear(self, e: float, n: float) -> float:
        a, b = e * 2 - 0.5, n * 2 - 0.5
        i, j = math.floor(a), math.floor(b)
        k = [self.z.get((i + s, j + t)) for s, t in ((0, 0), (1, 0), (0, 1), (1, 1))]
        if None in k:
            return math.nan
        fx, fy = a - i, b - j
        return k[0] * (1 - fx) * (1 - fy) + k[1] * fx * (1 - fy) + k[2] * (1 - fx) * fy + k[3] * fx * fy


def gitter(P: np.ndarray, e0, n0, e1, n1, schritt=2.0) -> dict:
    """Terrain für die Anzeige: jeder (schritt/0.5)-te Rasterpunkt im Kasten, Zeilen von Süd nach Nord, z = null ohne Kachel."""
    z = {(math.floor(e * 2), math.floor(n * 2)): h for e, n, h in P}
    s = round(schritt * 2)
    ie0, in0 = math.floor(e0 * 2) // s * s, math.floor(n0 * 2) // s * s
    zeilen = [[None if (i, j) not in z else round(float(z[(i, j)]), 2) for i in range(ie0, math.floor(e1 * 2) + 1, s)]
              for j in range(in0, math.floor(n1 * 2) + 1, s)]
    return {"e0": (ie0 + 0.5) / 2, "n0": (in0 + 0.5) / 2, "schritt": schritt, "zeilen": zeilen}


def main(ordner: Path, ziel: Path):
    ziel.mkdir(parents=True, exist_ok=True)
    for f in sorted(ordner.glob("PARZELLE_*_umgebung.json")):
        g = f.name.split("_")[1]
        u = json.loads(f.read_text(encoding="utf-8"))
        L = linien(u)
        alle = np.array([p for l in L for p in l["pkt"]])
        e0, n0 = alle.min(axis=0) - PUFFER - 1
        e1, n1 = alle.max(axis=0) + PUFFER + 1
        P, namen, fehlt = raster(e0, n0, e1, n1)
        R = Raster(P)
        aus, dz, ohne, n = [], [], 0, 0
        for l in L:
            xy = verdichte(l["pkt"])
            z = auf_terrain(xy, P)
            n += len(z)
            ohne += int(np.isnan(z).sum())
            for (a, b), c in zip(xy, z):
                r = R.bilinear(a, b)
                if not math.isnan(c) and not math.isnan(r):
                    dz.append(abs(c - r))
            aus.append({k: v for k, v in l.items() if k != "pkt"} | {"punkte": [[round(a, 3), round(b, 3), None if math.isnan(c) else round(float(c), 3)] for (a, b), c in zip(xy, z)]})
        dz = np.asarray(dz)
        q = (lambda p: round(float(np.quantile(dz, p)), 4)) if len(dz) else (lambda p: None)
        pruefung = {"punkte": n, "mitHoehe": n - ohne, "ohneHoehe": ohne, "fehlendeKacheln": fehlt,
                    "abweichungGegenRasterBilinear": {"verglichen": int(len(dz)), "mittel": round(float(dz.mean()), 4) if len(dz) else None,
                                                      "p95": q(0.95), "p99": q(0.99), "max": q(1.0), "ueber5cm": int((dz > 0.05).sum())}}
        # Terrain zur Anzeige: Kasten der eigenen Parzelle plus 30 m
        eig = np.array([c for l in u["liegenschaften"] if l.get("eigene") for poly in l["polygone"] for c in poly[0]])
        te0, tn0 = eig[:, :2].min(axis=0) - 30
        te1, tn1 = eig[:, :2].max(axis=0) + 30
        doc = {"gemeinde": g, "crs": "EPSG:2056+5728 (LV95/LN02)",
               "quelle": "swissALTI3D 0.5 m Ausgabe " + alti05.AUSGABE + "; " + "; ".join(namen) + f"; Linien aus {f.name}",
               "methode": f"cs2bim (idibau/cs2bim, docs/concepts.md; Schildknecht et al. 2025): Rasterpunkte im Puffer {PUFFER:g} m, Delaunay, "
                          f"Höhe baryzentrisch; Linie alle {SCHRITT:g} m verdichtet; nur Anzeige",
               "linien": aus, "terrain": gitter(P, te0, tn0, te1, tn1), "pruefung": pruefung}
        (ziel / f"{g}.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        print(json.dumps({"gemeinde": g, "linien": len(aus)} | pruefung, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    wurzel = HIER.parents[1]
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else wurzel / "experiments/runs/testmodelle-it2",
         Path(sys.argv[2]) if len(sys.argv) > 2 else wurzel / "experiments/runs/terrainlinien")
