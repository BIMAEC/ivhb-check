"""geo3d: 3D-Gegenstück zu GeoSPARQL für den Prüfweg (Erkundung 22.11.2026, Stufe 0).

Idee: Die Geometrie wird EINMAL als Standard-Tripel materialisiert (GeoSPARQL 1.1:
geo:hasGeometry/geo:asWKT mit "TIN Z" im CRS EPSG:2056), die Terrainproben als ein "TIN Z", die Materialschichten als
Tripel. Danach laufen die 3D-Fragen deklarativ als Funktionen in SPARQL; der Baukasten wird nicht mehr je Mass gerufen,
er steht hinter den Funktionen.

Funktionen (Namensraum geo3d:, Vorschlag; Argumente und Ergebnis sind WKT-Literale oder Zahlen, wie geof:):
  geo3d:maxZ(g)                      höchste z (GeoSPARQL 1.1 kennt geof:maxZ; Jena 6 und Oxigraph 0.5 haben es nicht)
  geo3d:mitAbzug(g, d)               TIN Z -> TIN ZM; M = Abzug d (nur noch alte Gesamthöhe zum Vergleich)
  U.1: versetzeOberseite, hoechsteLinie, lotrechtAuf, probenEntlang, nachInnen, lotrechtJePunkt, leerIn, ersetzeLeer,
       maxJePunkt, ohneLeer (allgemein); was gemessen wird, steht in ivhb.ttl 9.M (ivhba:geo3d)
  geo3d:hoechsteOberseite(gc, a)     GEOMETRYCOLLECTION von TIN ZM -> MULTIPOINT Z: Probepunkte auf der Linie der höchsten
                                     Oberseite (Abstand a), je mit der gesenkten Höhe (bk.op_hoechste_linie_oberseite)
  geo3d:minZUnter(terrain, pts)      kleinste Terrainhöhe lotrecht unter den Punkten (linear im TIN, sonst nächster Punkt;
                                     wie bk.Terrain)
Engines: rdflib (register_custom_function) und Oxigraph (pyoxigraph, custom_functions). Aufruf:
  python geo3d.py            materialisiert M0 Bassersdorf, rechnet die Gesamthöhe in beiden Engines, vergleicht mit 3.1
"""
from __future__ import annotations

import collections
import os
import json
import re
import sys
import time
from functools import lru_cache
from pathlib import Path

import ifcopenshell
import numpy as np
from rdflib import BNode, Graph, Literal, Namespace, RDF, URIRef
from rdflib.namespace import XSD
from scipy.spatial import Delaunay, cKDTree
import shapely
from shapely.geometry import LineString, Point, Polygon

import baukasten as bk
from fakten import BSDDP_IRI, IFCP_IRI, fakten, knoten

BSDDP_IS_EXTERNAL = URIRef(BSDDP_IRI + "IsExternal")

HIER = Path(__file__).resolve().parent
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
#: Namensraum der geo3d-Funktionen und -Knoten (NS.1, Projektteam 23.11.; Namen nach ontologie/zielbild/geo3d.ttl).
GEO3D_IRI = "https://w3id.org/ivhb/geo3d#"
G3 = Namespace(GEO3D_IRI)
IFCM = Namespace("https://w3id.org/ivhb/ifcm#")    # Materialschichten (Rohfakten); NS.3, wie geo3d.ttl
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
CRS = "<http://www.opengis.net/def/crs/EPSG/0/2056> "
ZAHL = r"[-+0-9.eE]+"


# ---------------------------------------------------------------------------- WKT (TIN Z / TIN ZM / MULTIPOINT Z)

def tin_wkt(T: np.ndarray, M: np.ndarray | None = None) -> str:
    """Dreiecke (m, 3, 3) als 'TIN Z' (oder 'TIN ZM' mit M je Dreieck). Koordinaten mit repr (verlustfrei)."""
    # PF.2 P2: Zahlen einmal als Python-float (tolist), dann dieselben Zeichen wie vorher (float(q)!r je Koordinate)
    L = np.asarray(T, dtype=float).reshape(-1, 3, 3).tolist()
    if M is None:
        teile = [f"(({a[0]!r} {a[1]!r} {a[2]!r}, {b[0]!r} {b[1]!r} {b[2]!r}, {c[0]!r} {c[1]!r} {c[2]!r}, {a[0]!r} {a[1]!r} {a[2]!r}))"
                 for a, b, c in L]
    else:
        Ml = np.asarray(M, dtype=float).reshape(-1).tolist()
        teile = [f"(({a[0]!r} {a[1]!r} {a[2]!r} {m!r}, {b[0]!r} {b[1]!r} {b[2]!r} {m!r}, {c[0]!r} {c[1]!r} {c[2]!r} {m!r}, "
                 f"{a[0]!r} {a[1]!r} {a[2]!r} {m!r}))" for (a, b, c), m in zip(L, Ml)]
    return CRS + ("TIN Z (" if M is None else "TIN ZM (") + ", ".join(teile) + ")"


def _ohne_crs(s: str) -> str:
    s = s.strip()
    return s[s.index(">") + 1:].strip() if s.startswith("<") else s


_NICHT_ZAHL = re.compile(r"[(),]")
#: PF.2 P2: gelesene TINs, nur während eines oxigraph_lauf (eines Modells); sonst None (nicht gemerkt)
_TINS_MERK: dict[str, list] | None = None


def lies_tins(s: str) -> list[tuple[np.ndarray, np.ndarray | None]]:
    """Liest TIN Z / TIN ZM (auch in einer GEOMETRYCOLLECTION). Gibt je TIN (Dreiecke (m,3,3), M je Dreieck oder None).
    PF.2 P2: innerhalb eines oxigraph_lauf gemerkt; die Arrays sind dann schreibgeschützt, die Liste ist je Aufruf neu."""
    if _TINS_MERK is None:
        return _lies_tins(s)
    r = _TINS_MERK.get(s)
    if r is None:
        r = _lies_tins(s)
        for T, M in r:
            T.setflags(write=False)
            if M is not None:
                M.setflags(write=False)
        _TINS_MERK[s] = r
    return list(r)


def _lies_tins(s: str) -> list[tuple[np.ndarray, np.ndarray | None]]:
    s = _ohne_crs(s)
    out = []
    for m in re.finditer(r"TIN\s+(ZM|Z)\s*\(((?:\s*\(\([^()]*\)\)\s*,?)*)\)", s, re.I):
        zm = m.group(1).upper() == "ZM"
        # PF.2 P4: der übliche Fall (jedes Dreieck mit 4 Punkten, geschlossen) in einem Zug, Zahlen mit float() wie unten
        d, n = (4 if zm else 3), m.group(2).count("((")
        werte = list(map(float, _NICHT_ZAHL.sub(" ", m.group(2)).split()))
        if len(werte) == n * 4 * d and all(r.count(",") == 3 for r in re.findall(r"\(\(([^()]*)\)\)", m.group(2))):
            V = np.array(werte, dtype=float).reshape(n, 4, d)
            out.append((np.ascontiguousarray(V[:, :3, :3]), np.array(V[:, 0, 3]) if zm else None))
            continue
        tri, mm = [], []
        for ring in re.findall(r"\(\(([^()]*)\)\)", m.group(2)):
            pts = [list(map(float, p.split())) for p in ring.split(",")]
            tri.append([p[:3] for p in pts[:3]])
            if zm:
                mm.append(pts[0][3])
        out.append((np.array(tri, dtype=float).reshape(-1, 3, 3), np.array(mm) if zm else None))
    return out


def lies_punkte(s: str) -> np.ndarray:
    s = _ohne_crs(s)
    return np.array([list(map(float, p.split())) for p in re.findall(rf"({ZAHL}\s+{ZAHL}(?:\s+{ZAHL})?)", s)], dtype=float)


# ---------------------------------------------------------------------------- Funktionen (engine-neutral, auf Strings)

def f_maxZ(g: str) -> float:
    tins = lies_tins(g)
    if tins:
        return float(max(T[:, :, 2].max() for T, _ in tins))
    return float(lies_punkte(g)[:, 2].max())


def f_mitAbzug(g: str, d: float) -> str:
    T, _ = lies_tins(g)[0]
    return tin_wkt(T, np.full(len(T), d))


def f_hoechsteOberseite(gc: str, abstand: float) -> str:
    netze, abzug = [], {}
    for i, (T, M) in enumerate(lies_tins(gc)):
        V = T.reshape(-1, 3)
        netze.append(bk.Netz(f"t{i}", "TIN", V, np.arange(len(V)).reshape(-1, 3)))
        abzug[f"t{i}"] = float(M[0]) if M is not None and len(M) else 0.0
    r = bk.op_hoechste_linie_oberseite(netze, abzug, abstand)
    if not r.get("ok"):
        return ""
    # Probepunkte mit ihrer Höhe (die gesenkte Oberseite an dieser Stelle), der höchste zuerst
    T = np.concatenate([n.T for n in netze]); nz = bk._nz(T)
    ab = np.concatenate([np.full(len(n.F), abzug[n.gid]) for n in netze])
    pts = [(float(e), float(n), float(bk._oberseite_hoehe(T, nz, ab, e, n))) for e, n in r["probepunkte"]]
    pts.sort(key=lambda p: -p[2])
    return CRS + "MULTIPOINT Z (" + ", ".join(f"({e!r} {n!r} {z!r})" for e, n, z in pts) + ")"


class _TerrainTIN:
    _cache: dict[int, "_TerrainTIN"] = {}

    def __init__(self, s: str):
        T, _ = lies_tins(s)[0]
        P, inv = np.unique(T.reshape(-1, 3), axis=0, return_inverse=True)
        self.P, self.T = P, T
        self.baum = cKDTree(P[:, :2])

    @classmethod
    def von(cls, s: str):
        k = hash(s)
        if k not in cls._cache:
            cls._cache[k] = cls(s)
        return cls._cache[k]

    def hoehe(self, e, n):
        z, _ = bk._baryz(self.T, e, n)
        if len(z):
            return float(z[0])
        return float(self.P[self.baum.query([e, n])[1], 2])


def f_minZUnter(terrain: str, pts: str) -> float:
    t = _TerrainTIN.von(terrain)
    return float(min(t.hoehe(e, n) for e, n, *_ in lies_punkte(pts)))


def f_minZ(g: str) -> float:
    tins = lies_tins(g)
    if tins:
        return float(min(T[:, :, 2].min() for T, _ in tins))
    return float(lies_punkte(g)[:, 2].min())


def f_anzahl(g: str) -> float:
    return float(len(lies_punkte(g))) if g.strip() and "EMPTY" not in g else 0.0


def f_mitte2D(g: str) -> str:
    """Mittel der (verschiedenen) Eckpunkte im Grundriss als POINT (wie Messdienst: Netz.V.mean)."""
    T, _ = lies_tins(g)[0]
    P = np.unique(T.reshape(-1, 3), axis=0)
    e, n = P[:, :2].mean(0)
    return CRS + f"POINT({float(e)!r} {float(n)!r})"


def _proben(x0, y0, x1, y1, abstand):
    L = float(np.hypot(x1 - x0, y1 - y0))
    k = max(2, int(np.ceil(round(L, 3) / abstand)) + 1)
    return [(x0 + t * (x1 - x0), y0 + t * (y1 - y0)) for t in np.linspace(0, 1, k)]


def _nach_innen(umriss, x0, y0, x1, y1, e, n, d):
    from shapely.geometry import Point
    L = float(np.hypot(x1 - x0, y1 - y0)) or 1.0
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    p = (e + d * nx, n + d * ny)
    return p if umriss.contains(Point(p)) else (e - d * nx, n - d * ny)


def _mp(s: str) -> np.ndarray:
    """MULTIPOINT / MULTIPOINT Z als (k, 2) oder (k, 3); z darf nan sein (Punkt ohne Höhe, Stelle bleibt)."""
    s = _ohne_crs(s)
    if "EMPTY" in s.upper() or "(" not in s:
        return np.zeros((0, 3))
    body = s[s.index("(") + 1:s.rindex(")")]
    pts = [list(map(float, q.split())) for q in re.findall(r"\(\s*([^()]+?)\s*\)", body)]
    return np.array(pts, dtype=float) if pts else np.zeros((0, 3))


def _mp_wkt(P) -> str:
    if not len(P):
        return CRS + "MULTIPOINT Z EMPTY"
    if len(P[0]) == 2:
        return CRS + "MULTIPOINT (" + ", ".join(f"({float(e)!r} {float(n)!r})" for e, n in P) + ")"
    return CRS + "MULTIPOINT Z (" + ", ".join(f"({float(e)!r} {float(n)!r} {float(z)!r})" for e, n, z in P) + ")"


def f_probenEntlang(linie: str, abstand: float) -> str:
    """Punkte entlang der Strecke vom ersten zum letzten Punkt der Linie, beide Enden, Abstand höchstens `abstand`."""
    (x0, y0), (x1, y1) = lies_punkte(linie)[[0, -1], :2]
    return _mp_wkt(_proben(x0, y0, x1, y1, abstand))


def f_nachInnen(pts: str, linie: str, umriss: str, d: float) -> str:
    """Jeden Punkt um d senkrecht zur Linie verschieben, auf die Seite, die im Polygon `umriss` liegt."""
    import shapely
    (x0, y0), (x1, y1) = lies_punkte(linie)[[0, -1], :2]
    u = shapely.from_wkt(_ohne_crs(umriss))
    return _mp_wkt([_nach_innen(u, x0, y0, x1, y1, e, n, d) for e, n, *_ in _mp(pts)])


class _Oberseite:
    _cache: dict[int, "_Oberseite"] = {}

    def __init__(self, gc: str):
        tins = lies_tins(gc) if gc else []
        self.T = np.concatenate([T for T, _ in tins]) if tins else np.zeros((0, 3, 3))

    @classmethod
    def von(cls, gc: str):
        k = hash(gc)
        if k not in cls._cache:
            cls._cache[k] = cls(gc)
        return cls._cache[k]

    def hoehe(self, e, n, kante: float = 0.0):
        z, _ = bk._baryz(self.T, e, n) if len(self.T) else (np.zeros(0), None)
        if kante > 0 and len(self.T):
            z = np.concatenate([z, _ebene_nah(self.T, e, n, kante)])
        return float(z.max()) if len(z) else float("nan")


def _ebene_nah(T: np.ndarray, e: float, n: float, tol: float) -> np.ndarray:
    """PY.D7 (Projektteam 27.11., Lesart (a), wie TS ebeneNah in pakete/baurecht/src/geo3d.ts, TS.M10): Höhen der Ebenen aller
    Dreiecke, deren Grundriss höchstens tol m von (e, n) entfernt liegt (Abstand zur nächsten Kante); senkrechte fallen weg."""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    v0, v1 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2]
    v2 = np.array([e, n]) - a[:, :2]
    d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
    den = d00 * d11 - d01 * d01
    ok = np.abs(den) > 1e-12
    q = np.array([e, n])

    def kd(p, r):
        d = r[:, :2] - p[:, :2]
        L = (d * d).sum(1)
        with np.errstate(divide="ignore", invalid="ignore"):
            s = np.where(L > 0, np.clip(((q - p[:, :2]) * d).sum(1) / L, 0, 1), 0)
        return np.hypot(q[0] - p[:, 0] - s * d[:, 0], q[1] - p[:, 1] - s * d[:, 1])
    nah = ok & (np.minimum(np.minimum(kd(a, b), kd(b, c)), kd(c, a)) <= tol)
    if not nah.any():
        return np.zeros(0)
    d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
    with np.errstate(divide="ignore", invalid="ignore"):
        v = (d11 * d20 - d01 * d21) / den
        w = (d00 * d21 - d01 * d20) / den
    return ((1 - v - w) * a[:, 2] + v * b[:, 2] + w * c[:, 2])[nah]


#: PY.D7: Vorgabe wie ivhba:MP_Lotrecht_Kante (ivhb.ttl), falls ein Rezept den dritten Eingang nicht gibt
LOTRECHT_KANTE = 1e-6


def f_lotrechtJePunkt(pts: str, gc: str, kante: float = LOTRECHT_KANTE) -> str:
    """Je Punkt die höchste Stelle der Fläche `gc` lotrecht darüber oder darunter (MULTIPOINT Z); ohne Fläche z = nan.
    PY.D7: eine Probe bis `kante` m neben einem Dreieck zählt als Treffer (Höhe der Ebene), es gilt der höchste Treffer."""
    F = _Oberseite.von(gc)
    k = float(kante)
    return _mp_wkt([(e, n, F.hoehe(e, n, k)) for e, n, *_ in _mp(pts)])


def f_leerIn(pts: str, poly: str) -> str:
    """z = nan für jeden Punkt, der im Polygon liegt."""
    import shapely
    from shapely.geometry import Point
    zr = shapely.from_wkt(_ohne_crs(poly)) if poly and poly.strip() else None
    return _mp_wkt([(e, n, float("nan") if zr is not None and zr.contains(Point(e, n)) else z) for e, n, z in _mp(pts)])


def f_ersetzeLeer(a: str, b: str) -> str:
    """Punktweise: Lage von a; z von a, wo es fehlt z von b."""
    A, B = _mp(a), _mp(b)
    return _mp_wkt([(e, n, z if not np.isnan(z) else B[i][2]) for i, (e, n, z) in enumerate(A)])


def f_maxJePunkt(a: str, b: str) -> str:
    """Punktweise: Lage von a; das grössere z von a und b (ein fehlendes zählt nicht)."""
    A, B = _mp(a), _mp(b)
    return _mp_wkt([(e, n, float(np.nanmax([z, B[i][2]])) if not (np.isnan(z) and np.isnan(B[i][2])) else float("nan"))
                    for i, (e, n, z) in enumerate(A)])


def f_ohneLeer(pts: str) -> str:
    """Punkte ohne z (nan) weglassen."""
    return _mp_wkt([q for q in _mp(pts) if not np.isnan(q[2])])


def f_enthaelt2D(a: str, b: str) -> bool:
    """Planares sfContains im CRS des Literals (Oxigraph 0.5.13 rechnet geof:sfContains mit EPSG:2056 nicht: ungebunden)."""
    import shapely
    return bool(shapely.from_wkt(_ohne_crs(a)).contains(shapely.from_wkt(_ohne_crs(b))))


def f_maxUeber(pts: str, terrain: str) -> float:
    """Grösste Höhe der Punkte über dem Terrain lotrecht darunter."""
    t = _TerrainTIN.von(terrain)
    return float(max(z - t.hoehe(e, n) for e, n, z in lies_punkte(pts)))


def f_abstand2D(a: str, b: str) -> float:
    """BR.1: waagrechter Abstand (m) zwischen der Hülle der Eckpunkte von `a` (z. B. ein TIN) und der Geometrie `b` im Grundriss;
    0, wenn sie sich schneiden (AB.7: Rückversatz der Absturzsicherung hinter der Fassadenflucht der Seite)."""
    P = lies_punkte(a)
    if not len(P):
        raise ValueError("geo3d:abstand2D: keine Punkte")
    h = shapely.MultiPoint([tuple(p[:2]) for p in P]).convex_hull
    return round(float(h.distance(shapely.force_2d(_g(b)))), 6)


def f_aufTerrain(seite: str, terrain: str, abstand: float) -> str:
    """Fassadenlinie (Vorlage 008.2): die Linie `seite` auf das Terrain-TIN gelegt, als LINESTRING Z. Eckpunkte sind die Enden,
    jeder Schnitt mit einer Dreieckskante (dort knickt das TIN) und die Probepunkte im Abstand `abstand`: Ausserhalb des TIN gilt
    der nächste Terrainpunkt, und der ist zwischen den Kanten nicht linear. Höhe je Eckpunkt wie geo3d:minZUnter."""
    t = _TerrainTIN.von(terrain)
    (x0, y0), (x1, y1) = lies_punkte(seite)[[0, -1], :2]
    d = np.array([x1 - x0, y1 - y0])
    ts = {0.0, 1.0}
    L = float(np.hypot(*d))
    k = max(2, int(np.ceil(round(L, 3) / abstand)) + 1)
    ts |= set(np.linspace(0, 1, k).tolist())
    A = t.T[:, :, :2]
    for a_, b_ in ((0, 1), (1, 2), (2, 0)):
        p, q = A[:, a_], A[:, b_]
        e = q - p
        den = d[0] * e[:, 1] - d[1] * e[:, 0]
        ok = np.abs(den) > 1e-12
        w = p - np.array([x0, y0])
        s = np.where(ok, (w[:, 0] * e[:, 1] - w[:, 1] * e[:, 0]) / np.where(ok, den, 1), -1)
        u = np.where(ok, (w[:, 0] * d[1] - w[:, 1] * d[0]) / np.where(ok, den, 1), -1)
        sel = ok & (s > 0) & (s < 1) & (u >= 0) & (u <= 1)
        ts |= set(np.round(s[sel], 12).tolist())
    pts = []
    for s in sorted(ts):
        e_, n_ = x0 + s * d[0], y0 + s * d[1]
        pts.append(f"{float(e_)!r} {float(n_)!r} {t.hoehe(e_, n_)!r}")
    return CRS + "LINESTRING Z (" + ", ".join(pts) + ")"


def f_maxUeberLinie(pts: str, linie: str) -> float:
    """Grösste Höhe der Punkte über der Linie (LINESTRING Z) lotrecht darunter; Höhe der Linie linear zwischen ihren Eckpunkten,
    am Ort des Punkts, projiziert auf die Linie im Grundriss."""
    P = lies_punkte(linie)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
    a, d = P[0, :2], P[-1, :2] - P[0, :2]
    tot = float(np.hypot(*d)) or 1.0
    out = []
    for e, n, z in lies_punkte(pts):
        s = float(np.dot([e - a[0], n - a[1]], d) / tot)
        out.append(z - float(np.interp(s, L, P[:, 2])))
    return float(max(out))


# ---------------------------------------------------------------------------- Raster und lotrechte Strahlen (U.2)
# Aus tools/onto-steuerung/geo3d_raster.py (Entwurf 22.11., Rechenweg wie Messdienst lichte_hoehe.py) unverändert übernommen.
# Ohne Baurecht: welche Elemente Boden und Decke sind und welche Zahlen gelten, steht in ivhb.ttl 9.M9.

@lru_cache(maxsize=64)
def _strahl(gc: str):
    tins = lies_tins(gc)
    if not tins:
        return np.zeros((0, 3, 3)), np.zeros((0, 2)), np.zeros((0, 2))
    T = np.concatenate([t for t, _ in tins])
    nrm = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    ln = np.linalg.norm(nrm, axis=1)
    nz = np.where(ln > 0, np.abs(nrm[:, 2]) / np.where(ln > 0, ln, 1), 0.0)
    T = T[nz >= bk.STEIL_NZ]
    return T, T[:, :, :2].min(1), T[:, :, :2].max(1)


def _treffer(S, e: float, n: float) -> np.ndarray:
    T, lo, hi = S
    sel = (lo[:, 0] <= e + 1e-9) & (hi[:, 0] >= e - 1e-9) & (lo[:, 1] <= n + 1e-9) & (hi[:, 1] >= n - 1e-9)
    T = T[sel]
    if not len(T):
        return np.zeros(0)
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    v0, v1, v2 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2], np.array([e, n]) - a[:, :2]
    d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
    d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
    den = d00 * d11 - d01 * d01
    ok = np.abs(den) > 1e-12
    with np.errstate(divide="ignore", invalid="ignore"):
        v = (d11 * d20 - d01 * d21) / den
        w = (d00 * d21 - d01 * d20) / den
        u = 1 - v - w
    tol = -1e-7
    innen = ok & (u >= tol) & (v >= tol) & (w >= tol)
    return u[innen] * a[innen, 2] + v[innen] * b[innen, 2] + w[innen] * c[innen, 2]


def _treffer_viele(S, pts: list[list[float]]) -> tuple[np.ndarray, np.ndarray]:
    """PF.2 P2: _treffer für alle Punkte auf einmal (gleiche Formeln Element für Element). Gibt (Punktnummer, z) je Treffer,
    nach Punkt und darin nach Dreieck geordnet wie _treffer; in Stücken von höchstens TREFFER_STUECK Paaren."""
    T, lo, hi = S
    if not len(pts) or not len(T):
        return np.zeros(0, dtype=int), np.zeros(0)
    P = np.array([q[:2] for q in pts], dtype=float)
    schritt = max(1, TREFFER_STUECK // len(T))
    pn, zz = [], []
    for s0 in range(0, len(P), schritt):
        e, n = P[s0:s0 + schritt, 0:1], P[s0:s0 + schritt, 1:2]
        sel = (lo[:, 0] <= e + 1e-9) & (hi[:, 0] >= e - 1e-9) & (lo[:, 1] <= n + 1e-9) & (hi[:, 1] >= n - 1e-9)
        pi, ti = np.nonzero(sel)
        a, b, c = T[ti, 0], T[ti, 1], T[ti, 2]
        q = P[s0 + pi]
        v0, v1 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2]
        v2 = q - a[:, :2]
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
        d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01
        ok = np.abs(den) > 1e-12
        with np.errstate(divide="ignore", invalid="ignore"):
            v = (d11 * d20 - d01 * d21) / den
            w = (d00 * d21 - d01 * d20) / den
            u = 1 - v - w
        tol = -1e-7
        innen = ok & (u >= tol) & (v >= tol) & (w >= tol)
        pn.append(s0 + pi[innen])
        zz.append(u[innen] * a[innen, 2] + v[innen] * b[innen, 2] + w[innen] * c[innen, 2])
    return np.concatenate(pn), np.concatenate(zz)


#: PF.2 P2: Paare Punkt × Dreieck je Stück in _treffer_viele (Speicher)
TREFFER_STUECK = 4_000_000


def _zahlen(s: str) -> list[list[float]]:
    s = _ohne_crs(s)
    return [list(map(float, p.split())) for p in re.findall(r"\(([^()]+)\)", s)]


def f_rasterIn(tin: str, schritt: float, rand: float) -> str:
    T, _ = lies_tins(tin)[0]
    teile = [Polygon(t[:, :2]) for t in T]
    teile = [p for p in teile if p.is_valid and p.area > 1e-8]
    if not teile:
        return "MULTIPOINT EMPTY"
    u = shapely.union_all(teile, grid_size=bk.RASTER_VEREINIGUNG_M)
    gr = u if u.geom_type == "Polygon" else max(u.geoms, key=lambda g: g.area)
    innen = gr.buffer(-rand)
    if innen.is_empty:
        innen = gr
    if innen.geom_type != "Polygon":
        innen = max(innen.geoms, key=lambda g: g.area)
    x0, y0, x1, y1 = innen.bounds
    pts = [(x, y) for x in np.arange(x0 + schritt / 2, x1, schritt) for y in np.arange(y0 + schritt / 2, y1, schritt)
           if innen.contains(Point(x, y))]
    if not pts:
        p = innen.representative_point()
        pts = [(p.x, p.y)]
    return CRS + "MULTIPOINT (" + ", ".join(f"({float(x)!r} {float(y)!r})" for x, y in pts) + ")"


def f_trefferOben(gc: str, pkt: str, zvon: float, zbis: float) -> str:
    S = _strahl(gc)
    out = []
    pts = _zahlen(pkt)
    pi, zz = _treffer_viele(S, pts)  # PF.2 P2: wie vorher _treffer je Punkt
    m = (zz >= zvon) & (zz <= zbis)
    pi, zz = pi[m], zz[m]
    grenzen = np.searchsorted(pi, np.arange(len(pts) + 1))
    for k, p in enumerate(pts):
        z = zz[grenzen[k]:grenzen[k + 1]]
        if len(z):
            out.append((p[0], p[1], float(z.max())))
    if not out:
        return "MULTIPOINT Z EMPTY"
    return CRS + "MULTIPOINT Z (" + ", ".join(f"({x!r} {y!r} {z!r})" for x, y, z in out) + ")"


def f_trefferDarueber(gc: str, pkt: str, spalt: float, zbis: float) -> str:
    S = _strahl(gc)
    out = []
    pts = [p for p in _zahlen(pkt) if len(p) >= 3]
    pi, zz = _treffer_viele(S, pts)  # PF.2 P2: wie vorher _treffer je Punkt
    grenzen = np.searchsorted(pi, np.arange(len(pts) + 1))
    for k, p in enumerate(pts):
        z = zz[grenzen[k]:grenzen[k + 1]]
        z = z[(z > p[2] + spalt) & (z <= zbis)]
        if len(z):
            zd = float(z.min())
            out.append((p[0], p[1], zd, zd - p[2]))
    if not out:
        return "MULTIPOINT ZM EMPTY"
    return CRS + "MULTIPOINT ZM (" + ", ".join(f"({x!r} {y!r} {z!r} {m!r})" for x, y, z, m in out) + ")"


def f_probenUmriss(g: str, abstand: float) -> str:
    """Punkte entlang der äusseren Ringe aller Polygone von g, je Kante gleichmässig, höchstens `abstand` auseinander, die Ecken
    eingeschlossen (wie punkteEntlang im Viewer, gebaeudeMessung.ts)."""
    import math
    import shapely
    geo = shapely.force_2d(_g(g))
    polys = [p for p in getattr(geo, "geoms", [geo]) if p.geom_type == "Polygon"]
    out = []
    for p in polys:
        r = list(p.exterior.coords)[:-1]
        for i, a in enumerate(r):
            b = r[(i + 1) % len(r)]
            n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / abstand))
            out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return _mp_wkt(out)


def f_ueberEbene(pts: str, z: float, terrain: str) -> str:
    """Je Punkt das Terrain lotrecht darunter (z) und wie weit die Ebene auf Höhe `z` darüber liegt (M, nie unter 0: wo das
    Terrain höher liegt, zeigt die Fassade nichts)."""
    t = _TerrainTIN.von(terrain)
    out = []
    for e, n, *_ in _mp(pts):
        h = t.hoehe(e, n)
        out.append(f"({float(e)!r} {float(n)!r} {h!r} {max(0.0, float(z) - h)!r})")
    return CRS + "MULTIPOINT ZM (" + ", ".join(out) + ")"


def f_abgrabung(umriss: str, abstand: float, puffer: float, massgebend: str, gestaltet: str) -> float:
    """H4: grösste Tiefe des gestalteten unter dem massgebenden Terrain an der Fassade. Proben alle `abstand` entlang des um
    `puffer` nach aussen versetzten Umrisses (wie geo3d:probenUmriss); gezählt nur Proben über dem gestalteten Terrain (oberste
    Fläche des TIN dort), das massgebende lotrecht darunter. Nie unter 0 (Aufschüttung zählt nicht). Ohne Probe: kein Wert."""
    import shapely
    U = shapely.force_2d(_g(umriss)).buffer(float(puffer), join_style="mitre")
    T = np.concatenate([t for t, _ in lies_tins(gestaltet)]) if lies_tins(gestaltet) else np.zeros((0, 3, 3))
    T = T[np.lexsort(T.reshape(len(T), -1).T[::-1])] if len(T) else T
    m = _TerrainTIN.von(massgebend)
    tiefen = []
    for e, n, *_ in _mp(f_probenUmriss(shapely.to_wkt(U), abstand)):
        z, _ = bk._baryz(T, float(e), float(n))
        if len(z):
            tiefen.append(max(0.0, m.hoehe(float(e), float(n)) - float(np.max(z))))
    if not tiefen:
        raise ValueError("geo3d:abgrabung: kein gestaltetes Terrain an der Fassade")
    return max(tiefen)


def f_mittelM(g: str) -> float:
    """Mittel der M-Werte (gleich weit auseinander liegende Proben: Fläche über der Linie geteilt durch ihre Länge, § 29 ABV)."""
    m = [p[3] for p in _zahlen(g)]
    if not m:
        raise ValueError("geo3d:mittelM: keine Punkte")
    return float(sum(m) / len(m))


def f_traufRuecksprung(oben: str, unten: str, eindeutig: float) -> float:
    """Rücksprung der Traufseiten (§ 275 Abs. 4 PBG) wie traufseitenRuecksprung im Viewer (dachform.ts): Traufseiten sind die
    langen Seiten des flächenkleinsten Rechtecks um `oben`; je Richtung quer dazu, wie weit `unten` weiter hinaus reicht, das
    Kleinere der beiden Seiten. Ist das Rechteck fast quadratisch (Länge < eindeutig × Breite), zählt auch die andere Achse, die
    günstigere gilt. Nie unter 0."""
    import math
    import shapely
    o, u = shapely.force_2d(_g(oben)), shapely.force_2d(_g(unten))
    if o.is_empty or u.is_empty:
        raise ValueError("geo3d:traufRuecksprung: leere Geometrie")
    r = list(o.minimum_rotated_rectangle.exterior.coords)[:4]
    d = [math.dist(r[0], r[1]), math.dist(r[1], r[2])]
    lang = 0 if d[0] >= d[1] else 1
    def achse(i):  # Einheitsvektor der Kante i des Rechtecks
        a, b = r[i], r[i + 1]
        L = math.dist(a, b) or 1.0
        return ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    achsen = [achse(1 - lang)]  # Normalen der Traufseiten = kurze Achse
    if max(d) < min(d) * eindeutig:
        achsen.append(achse(lang))
    po = [c for g in getattr(o, "geoms", [o]) for c in shapely.convex_hull(g).exterior.coords] if o.geom_type != "Polygon" else list(shapely.convex_hull(o).exterior.coords)
    pu = [c for g in getattr(u, "geoms", [u]) for c in shapely.convex_hull(g).exterior.coords] if u.geom_type != "Polygon" else list(shapely.convex_hull(u).exterior.coords)
    reich = lambda P, n: max(p[0] * n[0] + p[1] * n[1] for p in P)
    best = -math.inf
    for n in achsen:
        m = (-n[0], -n[1])
        best = max(best, min(reich(pu, n) - reich(po, n), reich(pu, m) - reich(po, m)))
    return float(max(0.0, best))


def f_geneigtAnteil(gc: str, min_grad: float, max_grad: float) -> float:
    """Anteil der geneigten Fläche (Neigung ab min_grad) an der Fläche aller Dreiecke der TINs in gc; Dreiecke steiler als
    max_grad (Stirnflächen, Brüstungen) zählen nicht. Wie dachNeigung im Viewer (dachform.ts). Ohne Fläche: Fehler (kein Wert)."""
    geneigt = flach = 0.0
    for T, _ in lies_tins(gc):
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        L = np.linalg.norm(n, axis=1)
        ok = L > 1e-9
        w = np.degrees(np.arccos(np.clip(np.abs(n[ok, 2]) / L[ok], 0.0, 1.0)))
        a = L[ok] / 2
        geneigt += float(a[(w >= min_grad) & (w <= max_grad)].sum())
        flach += float(a[w < min_grad].sum())
    if geneigt + flach <= 0:
        raise ValueError("geo3d:geneigtAnteil: keine Dachfläche")
    return geneigt / (geneigt + flach)


def f_dachNeigung(gc: str, min_grad: float, max_grad: float) -> float:
    """ZA.7: mittlere Neigung (Grad) der geneigten Dachflächen in gc, nach Fläche gewichtet; geneigt
    wie geo3d:geneigtAnteil (ab min_grad, bis max_grad). Ohne geneigte Fläche: Fehler (kein Wert)."""
    s = a_sum = 0.0
    for T, _ in lies_tins(gc):
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        L = np.linalg.norm(n, axis=1)
        ok = L > 1e-9
        w = np.degrees(np.arccos(np.clip(np.abs(n[ok, 2]) / L[ok], 0.0, 1.0)))
        a = L[ok] / 2
        m = (w >= min_grad) & (w <= max_grad)
        s += float((w[m] * a[m]).sum()); a_sum += float(a[m].sum())
    if a_sum <= 0:
        raise ValueError("geo3d:dachNeigung: keine geneigte Dachfläche")
    return s / a_sum


def f_hauptdach(gc: str, umriss: str, anteil: float) -> str:
    """DA.1: die TINs der Sammlung (Dachelemente), deren Grundriss mindestens `anteil` der Umrissfläche deckt (Hauptdach ohne die
    kleinen Dächer der Dachaufbauten). Ergebnis GEOMETRYCOLLECTION Z."""
    A = shapely.force_2d(_g(umriss)).area
    teile = [_ohne_crs(tin_wkt(T)) for T, _ in lies_tins(gc) if _projektion(T).area >= float(anteil) * A]
    return CRS + ("GEOMETRYCOLLECTION Z (" + ", ".join(teile) + ")" if teile else "GEOMETRYCOLLECTION EMPTY")


def f_ueberDach(wand: str, dach: str, ab: float, tol: float) -> bool:
    """DA.1: wahr, wenn ein Eckpunkt der Wand höher als `ab` liegt und dort lotrecht keine Fläche von `dach` ist oder der Punkt
    mehr als `tol` über ihr liegt (die Wand durchstösst das Hauptdach: Dachaufbau)."""
    F = _Oberseite.von(dach if "TIN" in dach else "")
    for T, _ in lies_tins(wand):
        for x, y, z in T.reshape(-1, 3):
            if z <= float(ab):
                continue
            h = F.hoehe(x, y)
            if h != h or z > h + float(tol):
                return True
    return False


def f_grundriss(gc: str) -> str:
    """Vereinigte Grundrissprojektion aller TINs der Sammlung, mit Löchern (U.4 #7: Wände, Räume)."""
    pr = [_projektion(T) for T, _ in lies_tins(gc)]
    return CRS + (shapely.union_all(pr).wkt if pr else "GEOMETRYCOLLECTION EMPTY")


def f_maxAbstand(a: str, b: str) -> float:
    """ZA.4: grösster Abstand eines Eckpunkts von a zu b im Grundriss (Tiefe eines Vorsprungs über die Fassadenflucht); a leer: Fehler."""
    pa, pb = shapely.force_2d(_g(a)), shapely.force_2d(_g(b))
    pts = shapely.get_coordinates(pa)
    if pa.is_empty or len(pts) == 0:
        raise ValueError("geo3d:maxAbstand: a leer")
    return float(max(pb.distance(shapely.Point(x, y)) for x, y in pts))


def f_baulinienAbstand(flaeche: str, linie: str, umriss: str | None = None) -> float:
    """ZA.6 (§ 264, § 100 PBG): Abstand der Fläche (Fassadenflucht) zur Verkehrsbaulinie; die Strasse liegt links der Linienrichtung
    (der Lader richtet sie so aus). Schneidet die Fläche die Linie: negativ, die Eindringtiefe = grösster Abstand eines Punkts der
    Fläche links der Linie (wie Viewer baulinien.eindringtiefe); sonst der kürzeste Abstand (positiv).
    umriss (ZA.6, Seite eines Baukörpers): negativ nur, wenn der Umriss des Baukörpers die Linie schneidet; sonst liegt das Haus jenseits
    der Strasse, hinter der Baulinie der Gegenseite (Messlauf 03744d8: Elgg, Neftenbach, Richterswil −20 bis −40 m), und es zählt der
    kürzeste Abstand."""
    F = shapely.force_2d(_g(flaeche))
    L = shapely.force_2d(_g(linie))
    if umriss is not None and not shapely.force_2d(_g(umriss)).intersects(L):
        return float(F.distance(L))
    rein = F.intersection(L.buffer(500, single_sided=True))  # der Teil auf der Strassenseite (links, bis 500 m)
    if rein.is_empty or (rein.area < 1e-9 and rein.length < 1e-9):
        return float(F.distance(L))
    pts = shapely.get_coordinates(rein)
    return -float(max((L.distance(shapely.Point(x, y)) for x, y in pts), default=0.0))


def f_projektionsLaenge(teil: str, linie: str) -> float:
    """ZA.4b: Länge der Vereinigung der Projektionen aller Teile
    auf die Gerade der Linie (Teile auf mehreren Geschossen übereinander zählen einmal, versetzte nebeneinander); leer: 0."""
    import math
    L = _g(linie)
    if L.geom_type == "MultiLineString":
        L = L.geoms[0]
    (x0, y0), (x1, y1) = L.coords[0][:2], L.coords[-1][:2]
    d = math.hypot(x1 - x0, y1 - y0)
    if d < 1e-9:
        return 0.0
    ux, uy = (x1 - x0) / d, (y1 - y0) / d
    stuecke = []
    def flach(g):  # ZA.4c: auch Sammlungen aus Mehrfachflächen (Platten und Erker)
        for p in getattr(g, "geoms", [g]):
            yield from (flach(p) if hasattr(p, "geoms") else [p])
    for p in flach(shapely.force_2d(_g(teil))):
        if p.is_empty or p.area <= 0:
            continue
        s = [(x - x0) * ux + (y - y0) * uy for x, y in shapely.get_coordinates(p)]
        stuecke.append((min(s), max(s)))
    summe, ende = 0.0, -math.inf
    for a, b in sorted(stuecke):
        if b > ende:
            summe += b - max(a, ende)
            ende = b
    return float(summe)


def _ohne_buckel(ring: list, tiefe: float, anteil: float | None = None, innen: bool = False) -> list:
    """Entfernt rechteckige Buckel (Erker) aus einem Ring: Kanten A, B, C, D, E mit A und E auf einer Geraden, B und D lotrecht
    dazu, gleich lang und höchstens tiefe, C parallel zu A; nur nach aussen (die Fläche wird kleiner). ZA.4b: mit anteil nur, wenn
    C höchstens anteil × Länge des Fassadenabschnitts A bis E ist (§ 6c Abs. 1 ABV, Hälfte). Z6: mit innen umgekehrt rechteckige
    Rücksprünge (Nischen) schliessen: nur nach innen (die Fläche wird grösser; § 6d Abs. 2 ABV)."""
    import math
    pts = [tuple(p[:2]) for p in ring[:-1]]
    def gerade(p):  # kollineare Punkte weg
        q, i = list(p), 0
        while len(q) > 3 and i < len(q):
            a, b, c = q[i - 1], q[i], q[(i + 1) % len(q)]
            if abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6 * max(1.0, math.dist(a, c)):
                q.pop(i); i = 0
            else:
                i += 1
        return q
    pts = gerade(pts)
    flaeche = Polygon(pts).area
    weiter = True
    while weiter and len(pts) >= 8:
        weiter = False
        n = len(pts)
        for i in range(n):
            a0, a1, c0, c1, e0 = (pts[(i + k) % n] for k in range(5))  # A = a0-a1, B = a1-c0, C = c0-c1, D = c1-e0
            ux, uy = a1[0] - a0[0], a1[1] - a0[1]
            la = math.hypot(ux, uy)
            if la < 1e-6:
                continue
            ux, uy = ux / la, uy / la
            lb, ld = math.dist(a1, c0), math.dist(c1, e0)
            if lb > tiefe + 1e-6 or abs(lb - ld) > 0.01 or lb < 1e-3:
                continue
            if abs((c0[0] - a1[0]) * ux + (c0[1] - a1[1]) * uy) > 0.01 or abs((e0[0] - c1[0]) * ux + (e0[1] - c1[1]) * uy) > 0.01:
                continue  # B, D nicht lotrecht zu A
            if abs(-(e0[0] - a0[0]) * uy + (e0[1] - a0[1]) * ux) > 0.01:
                continue  # E nicht auf der Geraden von A
            e1 = pts[(i + 5) % n]
            if anteil is not None and math.dist(c0, c1) > anteil * abs((e1[0] - a0[0]) * ux + (e1[1] - a0[1]) * uy) + 1e-6:
                continue  # ZA.4b: breiter als die Hälfte des Abschnitts, gehört zum Gebäude
            neu = [p for k, p in enumerate(pts) if k not in ((i + 1) % n, (i + 2) % n, (i + 3) % n)]
            if len(neu) >= 3 and Polygon(neu).is_valid and (Polygon(neu).area > flaeche + 1e-6 if innen else Polygon(neu).area < flaeche - 1e-6):
                pts, flaeche, weiter = gerade(neu), Polygon(gerade(neu)).area, True
                break
    return pts + [pts[0]]


def f_ohneVorspruenge(u: str, tiefe: float, anteil: float | None = None) -> str:
    """ZA.4 (§ 6 Abs. 2, § 6c Abs. 1 ABV): Umriss ohne rechteckige Vorsprünge (Erker) bis tiefe; tiefere bleiben (zählen ganz).
    ZA.4b: mit anteil bleiben auch Erker, die breiter sind als anteil × Fassadenabschnitt."""
    g = shapely.force_2d(_g(u))
    teile = []
    for p in getattr(g, "geoms", [g]):
        if isinstance(p, Polygon) and not p.is_empty:
            teile.append(Polygon(_ohne_buckel(list(p.exterior.coords), float(tiefe), None if anteil is None else float(anteil)),
                                 [list(r.coords) for r in p.interiors]))
        else:
            teile.append(p)
    r = teile[0] if len(teile) == 1 else shapely.MultiPolygon(teile)
    return CRS + r.wkt


def f_ohneRuecksprunge(u: str, tiefe: float, anteil: float) -> str:
    """Z6: Umriss mit geschlossenen rechteckigen Rücksprüngen bis tiefe und bis
    anteil × Fassadenabschnitt («unbedeutend rückspringend»); tiefere oder breitere bleiben (die Fassadenflucht folgt ihnen)."""
    g = shapely.force_2d(_g(u))
    teile, geschlossen = [], 0
    for p in getattr(g, "geoms", [g]):
        if isinstance(p, Polygon) and not p.is_empty:
            q = Polygon(_ohne_buckel(list(p.exterior.coords), float(tiefe), float(anteil), innen=True), [list(r.coords) for r in p.interiors])
            zu = q.area > p.area + 1e-6
            geschlossen += zu
            teile.append(q if zu else p)
        else:
            teile.append(p)
    if not geschlossen:
        return u  # nichts geschlossen: Eingang unverändert (Messwerte byte-gleich)
    r = teile[0] if len(teile) == 1 else shapely.MultiPolygon(teile)
    return CRS + r.wkt


def f_buendigLaenge(seite: str, umriss: str, tol: float) -> float:
    """H3: Länge der Seite, die höchstens tol vom Rand des Umrisses entfernt ist (Attika fassadenbündig, § 280 Abs. 2 PBG)."""
    S = shapely.force_2d(_g(seite))
    rand = [r for p in shapely.get_parts(shapely.force_2d(_g(umriss))) if isinstance(p, Polygon) for r in [p.exterior, *p.interiors]]
    if not rand:
        return 0.0
    return float(S.intersection(shapely.MultiLineString(rand).buffer(float(tol))).length)


def f_differenz(a: str, b: str) -> str:
    """a ohne b im Grundriss."""
    return CRS + shapely.force_2d(_g(a)).difference(shapely.force_2d(_g(b))).wkt


def f_tinsUeber(gc: str, poly: str) -> str:
    """Die TINs der Sammlung, deren Grundriss das Polygon mit Fläche schneidet (Teil 2a: Elemente über dem freien Teil eines
    Geschosses)."""
    p = shapely.force_2d(_g(poly))
    teile = []
    for T, _ in lies_tins(gc):
        dr = [Polygon(t[:, :2]) for t in T]
        u = shapely.union_all([d for d in dr if d.area > 1e-9])
        if not p.is_empty and u.intersection(p).area > 1e-6:
            teile.append(_ohne_crs(tin_wkt(T)))
    return CRS + ("GEOMETRYCOLLECTION Z (" + ", ".join(teile) + ")" if teile else "GEOMETRYCOLLECTION EMPTY")


def f_minM(g: str) -> float:
    return float(min(p[3] for p in _zahlen(g)))


def f_maxM(g: str) -> float:
    return float(max(p[3] for p in _zahlen(g)))


def f_punktzahl(g: str) -> float:
    return 0.0 if "EMPTY" in g else float(len(_zahlen(g)))


def _hoehen(pd: str, pb: str) -> tuple[list[float], int]:
    """Höhen (M) der Messpunkte, absteigend, und Nenner = Zahl der Rasterpunkte mit Bodentreffer (010.4b, vorläufig Projektteam)."""
    m = [] if "EMPTY" in pd else sorted((p[3] for p in _zahlen(pd)), reverse=True)
    n = 0 if "EMPTY" in pb else len(_zahlen(pb))
    return m, n


def f_anteilAb(pd: str, pb: str, grenze: float) -> float:
    """Anteil der Bodenfläche mit lichter Höhe >= grenze: |{p in pd : M >= grenze}| / |pb|. Punkte ohne Boden zählen nicht;
    Boden ohne Decke im Suchbereich zählt im Nenner, nicht im Zähler."""
    m, n = _hoehen(pd, pb)
    if not n:
        raise ValueError("kein Rasterpunkt mit Boden")
    return sum(x >= grenze for x in m) / n


def f_quantilM(pd: str, pb: str, q: float) -> float:
    """Grösste Höhe, die auf mindestens dem Anteil q der Bodenfläche erreicht wird: absteigend sortiert die Stelle ceil(q·|pb|);
    Punkte mit Boden ohne Decke zählen als nicht erreicht (0.0). Damit gilt: quantilM >= g genau dann, wenn anteilAb >= q."""
    import math
    m, n = _hoehen(pd, pb)
    if not n:
        raise ValueError("kein Rasterpunkt mit Boden")
    k = max(1, math.ceil(q * n - 1e-9))
    return float(m[k - 1]) if k <= len(m) else 0.0


def f_flaeche2D(tin: str) -> float:
    """Fläche der Grundrissprojektion eines TIN Z (Vereinigung der Dreiecke im Grundriss, wie bk.op_grundrissprojektion).
    Ersatz für geof:area, das Jena 6 und Oxigraph 0.5 nicht rechnen."""
    if "TIN" not in tin:  # U.4 Schritt 5: Polygon (z. B. geo3d:vereinige, geo3d:umriss): Fläche im Grundriss
        return float(shapely.force_2d(_g(tin)).area)
    T, _ = lies_tins(tin)[0]
    r = bk.op_grundrissprojektion([bk.Netz("t", "TIN", T.reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3))])
    return float(r["flaeche"]) if r.get("ok") else 0.0

# ---------------------------------------------------------------------------- Allgemeine Bausteine (U.1, Projektteam 23.11.)
# Nur Geometrie: was Dach, Krone oder Eindeckung ist, sagt die Abfrage in der Ontologie (ivhb.ttl 9.M).

def f_versetzeOberseite(g: str, d: float) -> str:
    """Oberseite eines TIN Z (Dreiecke mit |n_z| >= STEIL_NZ), jedes Dreieck um d senkrecht zu seiner Fläche nach unten
    versetzt (lotrecht d / |n_z|). Ergebnis TIN Z. Stirnflächen fallen weg."""
    T = np.concatenate([t for t, _ in lies_tins(g)]) if lies_tins(g) else np.zeros((0, 3, 3))
    if not len(T):
        return CRS + "TIN Z ()"
    nz = bk._nz(T)
    k = nz >= bk.STEIL_NZ
    T, nz = T[k].copy(), nz[k]
    T[:, :, 2] -= (float(d) / nz)[:, None]
    return tin_wkt(T)


_RUECKFALL_GEMELDET: set[str] = set()


def _rueckfall(funktion: str, mp: str, wert: float) -> float:
    """MP.1: Zahl, die die Abfrage nicht mitgibt (älterer Aufruf ohne Messparameter): Rückfall auf den alten Wert im Code,
    einmal je Funktion und Parameter auf stderr gemeldet. Regulär kommt die Zahl aus der Ontologie (ivhba:<mp> ivhb:wert)."""
    if (funktion, mp) not in _RUECKFALL_GEMELDET:
        _RUECKFALL_GEMELDET.add((funktion, mp))
        print(f"WARNUNG geo3d:{funktion}: ivhba:{mp} nicht übergeben, Rückfall {wert} aus dem Code (MP.1)", file=sys.stderr)
    return wert


def f_hoechsteLinie(gc: str, abstand: float, kante: float | None = None, flach: float | None = None) -> str:
    """Probepunkte (MULTIPOINT, Grundriss) auf der Linie der höchsten Kanten der Oberseite einer Sammlung von TIN Z, im
    Abstand `abstand`; ist alles flach, auf der ganzen Oberseite und ihrem Rand (U.3, wie Messdienst hoechster_teil;
    bk.op_hoechste_linie_oberseite ohne Abzug). MP.1: `kante` (ivhba:MP_First_Kantentoleranz) und `flach`
    (ivhba:MP_Flachdach_Neigung_Max) aus der Ontologie; fehlen sie, gelten die alten Werte von bk mit Warnung."""
    kante = _rueckfall("hoechsteLinie", "MP_First_Kantentoleranz", 0.02) if kante is None else float(kante)
    flach = _rueckfall("hoechsteLinie", "MP_Flachdach_Neigung_Max", 5.0) if flach is None else float(flach)
    netze = []
    for i, (T, _) in enumerate(lies_tins(gc)):
        V = T.reshape(-1, 3)
        netze.append(bk.Netz(f"t{i}", "TIN", V, np.arange(len(V)).reshape(-1, 3)))
    r = bk.op_hoechste_linie_oberseite(netze, {}, abstand, kante_toleranz=kante, flach_grad=flach, rand=True)
    if not r.get("ok"):
        return CRS + "MULTIPOINT EMPTY"
    return CRS + "MULTIPOINT (" + ", ".join(f"({float(e)!r} {float(n)!r})" for e, n in r["probepunkte"]) + ")"


def f_lotrechtAuf(pts: str, gc: str) -> str:
    """Je Punkt die höchste Stelle der Fläche `gc` lotrecht darüber oder darunter (MULTIPOINT Z); Punkte ohne Fläche
    fallen weg."""
    tins = lies_tins(gc)
    T = np.concatenate([t for t, _ in tins]) if tins else np.zeros((0, 3, 3))
    out = []
    for e, n, *_ in (lies_punkte(pts) if "EMPTY" not in pts else []):
        z, _ = bk._baryz(T, e, n) if len(T) else (np.zeros(0), None)
        if len(z):
            out.append((float(e), float(n), float(z.max())))
    return CRS + ("MULTIPOINT Z (" + ", ".join(f"({e!r} {n!r} {z!r})" for e, n, z in out) + ")" if out else "MULTIPOINT Z EMPTY")


# ---- U.3 Teil 2: Bausteine für Umrisse (Baukörper als Regel in ivhb.ttl 9.M3); ohne Recht, Zahlen kommen aus der Regel
def _netze(gc: str) -> list:
    """Je TIN ein Netz; V = verschiedene Eckpunkte (wie Netz.V des Messdiensts), F über alle Dreiecke. AB.3 (3): die TINs nach ihren
    Bytes geordnet, damit das Ergebnis nicht von der Reihenfolge abhängt, in der GROUP_CONCAT sie liefert (Laufrauschen der Umrisse)."""
    out = []
    for i, T in enumerate(sorted((T for T, _ in lies_tins(gc)), key=lambda T: (T.shape, T.tobytes()))):
        P = T.reshape(-1, 3)
        V, inv = np.unique(P, axis=0, return_inverse=True)
        out.append(bk.Netz(f"t{i}", "TIN", V, inv.reshape(-1, 3)))
    return out


def _g(s: str):
    s = _ohne_crs(s)
    return shapely.from_wkt(s) if s else shapely.from_wkt("GEOMETRYCOLLECTION EMPTY")


def _sammlung(teile) -> str:
    return CRS + (shapely.GeometryCollection(list(teile)).wkt if teile else "GEOMETRYCOLLECTION EMPTY")


@lru_cache(maxsize=32)
def _flucht(gc: str, s: float, v: float, m: float, b: float = 0.0) -> dict:
    return bk.op_fassadenflucht(_netze(gc), s, v, m, b)


def f_aussenRinge(gc: str, s: float, v: float, m: float, b: float = 0.0) -> str:
    """Äussere Ringe der Vereinigung im Grundriss (bk.op_fassadenflucht: schliessen s, vereinfachen v, Mindestfläche m,
    sich berührende offene Wandzüge bis b verbinden)."""
    return _sammlung(_flucht(gc, s, v, m, b)["aussen"])


def f_innenRinge(gc: str, s: float, v: float, m: float, b: float = 0.0) -> str:
    """Ringe, die in einem anderen liegen (wie f_aussenRinge)."""
    return _sammlung(_flucht(gc, s, v, m, b)["innen"])


def f_anzahlTeile(g: str) -> float:
    x = _g(g)
    return 0.0 if x.is_empty else float(len(getattr(x, "geoms", [x])))


def f_teil(g: str, i: float) -> str:
    """Das i-te Teil (ab 1) einer Sammlung."""
    return CRS + list(_g(g).geoms)[int(i) - 1].wkt


def f_puffer(g: str, d: float) -> str:
    return CRS + _g(g).buffer(d).wkt


def f_teileIn(g: str, poly: str) -> str:
    """Die Teile der Sammlung, die ganz im Polygon liegen."""
    p = _g(poly)
    return _sammlung([t for t in getattr(_g(g), "geoms", []) if p.contains(t)])


def f_huellenPuffer(g: str, d: float) -> str:
    """Vereinigung der konvexen Hüllen der Teile, je um d gepuffert (leer: POLYGON EMPTY)."""
    zr = [t.convex_hull.buffer(d) for t in getattr(_g(g), "geoms", [])]
    return CRS + (shapely.union_all(zr).wkt if zr else "POLYGON EMPTY")


def f_seiten(u: str) -> str:
    """Seiten des äusseren Rings in seiner Reihenfolge (MULTILINESTRING, bk.seiten)."""
    return CRS + shapely.MultiLineString(bk.seiten(_g(u))).wkt


def f_azimut(linie: str, flaeche: str) -> float:
    """Richtung der Normale der Linie (erstes bis letztes Punkt) aus der Fläche hinaus, Grad im Uhrzeigersinn ab Norden."""
    import math
    L = _g(linie)
    if L.geom_type == "MultiLineString":
        L = L.geoms[0]
    (x0, y0), (x1, y1) = L.coords[0][:2], L.coords[-1][:2]
    dx, dy = x1 - x0, y1 - y0
    nx, ny = dy, -dx  # rechts der Richtung
    n = math.hypot(nx, ny) or 1.0
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    if _g(flaeche).contains(Point(mx + 0.01 * nx / n, my + 0.01 * ny / n)):
        nx, ny = -nx, -ny
    return round(math.degrees(math.atan2(nx, ny)) % 360.0, 6)


def _achse(dx: float, dy: float) -> float:
    """Richtung ohne Sinn (Achse), Grad im Uhrzeigersinn ab Norden, in [0, 180)."""
    import math
    r = round(math.degrees(math.atan2(dx, dy)) % 180.0, 6)
    return 0.0 if r >= 180.0 else r  # -0 bzw. 179.9999999 gilt als 0


def f_firstRichtung(gc: str, min_grad: float, max_grad: float, eindeutig: float) -> float:
    """FR.1: Richtung des Firsts (Achse, Grad ab Norden im Uhrzeigersinn, [0, 180)) aus den geneigten Dachflächen
    (Neigung wie geo3d:geneigtAnteil): der First liegt quer zur Fallrichtung. Mittel der Fallrichtungen als Achse (doppelter
    Winkel), nach Fläche gewichtet; bei einem Satteldach zeigen beide Flächen auf dieselbe Achse. Ist die Länge des Mittels
    (0 bis 1) kleiner als `eindeutig` (z. B. Walmdach mit gleich grossen Flächen in vier Richtungen) oder gibt es keine geneigte
    Fläche: Fehler (kein Wert; dann gilt die Längsachse)."""
    import math
    c = s = a_sum = 0.0
    for T, _ in lies_tins(gc):
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        L = np.linalg.norm(n, axis=1)
        ok = L > 1e-9
        n, L = n[ok], L[ok]
        w = np.degrees(np.arccos(np.clip(np.abs(n[:, 2]) / L, 0.0, 1.0)))
        m = (w >= min_grad) & (w <= max_grad)
        a = L[m] / 2
        t = np.arctan2(n[m, 0], n[m, 1])  # Richtung der waagrechten Normale, ab Norden
        c += float((a * np.cos(2 * t)).sum()); s += float((a * np.sin(2 * t)).sum()); a_sum += float(a.sum())
    if a_sum <= 0:
        raise ValueError("geo3d:firstRichtung: keine geneigte Dachfläche")
    if math.hypot(c, s) / a_sum < eindeutig:
        raise ValueError("geo3d:firstRichtung: Fallrichtungen nicht eindeutig")
    fall = math.atan2(s, c) / 2
    return round((math.degrees(fall) + 90.0) % 180.0, 6)


def f_laengsRichtung(g: str) -> float:
    """FR.1: Richtung der Längsachse (lange Seite des flächenkleinsten Rechtecks, wie ivhb:gebaeudeLaenge), Achse in [0, 180)."""
    r = shapely.minimum_rotated_rectangle(shapely.force_2d(_g(g)))
    p = list(r.exterior.coords)
    (x0, y0), (x1, y1), (x2, y2) = p[0][:2], p[1][:2], p[2][:2]
    a, b = (x1 - x0, y1 - y0), (x2 - x1, y2 - y1)
    return _achse(*(a if a[0] ** 2 + a[1] ** 2 >= b[0] ** 2 + b[1] ** 2 else b))


def f_winkel(a: float, b: float) -> float:
    """FR.1: Winkel zwischen zwei Achsen (Grad, [0, 90])."""
    d = abs(float(a) - float(b)) % 180.0
    return round(min(d, 180.0 - d), 6)


def f_hoehenlinie(terrain: str, ort: str, puffer: float, min_gefaelle: float, raster: float | None = None) -> float:
    """FR.1 (Dürnten Ziffer 3.3 Abs. 4 «parallel zum Hang»): Richtung der Höhenlinie (Achse, Grad ab Norden, [0, 180)) am Gebäude:
    Ebene durch das Terrain (Raster `raster`, ivhba:MP_Hoehenlinie_Raster, MP.1; ohne: 1 m mit Warnung) im Umriss `ort` samt
    `puffer`, Höhenlinie quer zum Gefälle. Gefälle (m/m) unter `min_gefaelle`: kein Hang, Fehler (kein Wert)."""
    import math
    r = _rueckfall("hoehenlinie", "MP_Hoehenlinie_Raster", 1.0) if raster is None else float(raster)
    t = _TerrainTIN.von(terrain)
    zone = shapely.force_2d(_g(ort)).buffer(float(puffer))
    x0, y0, x1, y1 = zone.bounds
    pts = [(x, y) for x in np.arange(x0, x1 + 1e-9, r) for y in np.arange(y0, y1 + 1e-9, r)
           if zone.contains(shapely.Point(x, y))]
    if len(pts) < 3:
        raise ValueError("geo3d:hoehenlinie: zu wenig Terrainpunkte")
    A = np.array([[x - x0, y - y0, 1.0] for x, y in pts])
    z = np.array([t.hoehe(x, y) for x, y in pts])
    (a, b, _), *_ = np.linalg.lstsq(A, z, rcond=None)
    if math.hypot(a, b) < float(min_gefaelle):
        raise ValueError("geo3d:hoehenlinie: kein Hang")
    return _achse(-b, a)


def f_winkelZurNaechsten(richtung: float, ort: str, linien: str) -> float:
    """FR.1: Winkel (Achse, [0, 90]) zwischen `richtung` und dem Abschnitt von `linien` (Linien; Flächen über ihren Rand), der `ort`
    am nächsten liegt. Ohne Abschnitt: Fehler."""
    o = shapely.force_2d(_g(ort))
    best = None
    li = _gc_oder_leer(linien)
    for g in getattr(li, "geoms", [li]):
        g = shapely.force_2d(g)
        if g.is_empty:
            continue
        r = g.boundary if g.geom_type in ("Polygon", "MultiPolygon") else g
        for L in getattr(r, "geoms", [r]):
            c = list(L.coords)
            for p, q in zip(c, c[1:]):
                seg = shapely.LineString([p[:2], q[:2]])
                if seg.length < 1e-6:
                    continue
                d = seg.distance(o)
                if best is None or d < best[0]:
                    best = (d, q[0] - p[0], q[1] - p[1])
    if best is None:
        raise ValueError("geo3d:winkelZurNaechsten: keine Linie")
    return f_winkel(richtung, _achse(best[1], best[2]))


def f_minRechteck(g: str) -> str:
    """Flächenkleinstes Rechteck um die Projektion in den Grundriss (shapely minimum_rotated_rectangle: Kanten der konvexen
    Hülle, wie footprintOBB im Viewer)."""
    return CRS + shapely.minimum_rotated_rectangle(shapely.force_2d(_g(g))).wkt


def f_laenge(g: str) -> float:  # ON.2: SPARQL geo3d:laenge2D, vorher geo3d:laenge (gleiche IRI wie die Eigenschaft)
    return float(_g(g).length)


def _projektion(T: np.ndarray):
    return shapely.union_all([p for p in (Polygon(t[:, :2]) for t in T) if p.area > 1e-9],
                             grid_size=bk.RASTER_VEREINIGUNG_M).buffer(0)


def f_schwerpunkt2D(w: str) -> str:
    """Schwerpunkt der Projektion eines TIN in den Grundriss (POINT)."""
    T, _ = lies_tins(w)[0]
    pr = _projektion(T)
    return CRS + (pr.centroid.wkt if not pr.is_empty else "POINT EMPTY")


@lru_cache(maxsize=8)
def _traeger(gc: str) -> list:
    return [(Point(n.V[:, :2].mean(0)), float(n.V[:, 2].max())) for n in _netze(gc)]


def f_getragen(w: str, traeger: str, abstand: float, toleranz: float) -> bool:
    """Wahr, wenn ein Netz aus `traeger` (Mittelpunkt in der Projektion + abstand) oben höchstens `toleranz` von der Unterseite
    des TIN `w` endet (wie bk.op_dachprojektion)."""
    T, _ = lies_tins(w)[0]
    pr = _projektion(T)
    if pr.is_empty:
        return False
    unten, zone = float(T[:, :, 2].min()), pr.buffer(abstand)
    return any(zone.contains(p) and abs(z - unten) <= toleranz for p, z in _traeger(traeger))


@lru_cache(maxsize=8)
def _vereinigt(gc: str, m: float) -> list:
    """B.U3: Teile = Zusammenhangskomponenten der sich schneidenden Projektionen (unabhängig von der Reihenfolge)."""
    pr = [_projektion(T) for T, _ in lies_tins(gc)]
    gruppe = list(range(len(pr)))

    def wurzel(i):
        while gruppe[i] != i:
            i = gruppe[i]
        return i
    for i in range(len(pr)):
        for j in range(i):
            if pr[i].intersects(pr[j]):
                gruppe[wurzel(i)] = wurzel(j)
    teile = {}
    for i, p in enumerate(pr):
        teile.setdefault(wurzel(i), []).append(p)
    out = [shapely.union_all(t, grid_size=bk.RASTER_VEREINIGUNG_M).buffer(0) for t in teile.values()]
    return [bk.ring_ab_festem_punkt(Polygon(p.exterior)) for p in out if p.geom_type == "Polygon" and p.area >= m]


def f_vereinigeSchneidende(gc: str, m: float) -> str:
    """Projektionen der TINs, die sich (auch über andere) schneiden, vereinigt; nur einfache Polygone ab Fläche m, Ring ab
    festem Punkt (B.U3: ohne Reihenfolge der Eingabe; Messdienst dach_baukoerper vereinigt der Reihe nach)."""
    return _sammlung(_vereinigt(gc, m) if "TIN" in gc else [])


GEOF_DISTANCE = "http://www.opengis.net/def/function/geosparql/distance"
UOM_METRE = "http://www.opengis.net/def/uom/OGC/1.0/metre"


def f_distance(a: str, b: str, uom: str) -> float:
    """geof:distance (GeoSPARQL 1.1) unter der Standard-IRI: kürzester Abstand im Grundriss (2D). Oxigraph 0.5 rechnet die
    Funktion nicht (Probe 23.11.2026: ungebunden). Nur EPSG:2056 (oder ohne CRS) und uom:metre; sonst Fehler statt einer
    stillen Umrechnung."""
    if uom != UOM_METRE:
        raise ValueError(f"geof:distance: nur uom:metre, nicht {uom}")
    for w in (a, b):
        w = w.strip()
        if w.startswith("<") and "EPSG/0/2056" not in w[:w.index(">")]:
            raise ValueError(f"geof:distance: nur EPSG:2056, nicht {w[:w.index('>') + 1]}")
    ga, gb = shapely.force_2d(_g(a)), shapely.force_2d(_g(b))
    if ga.is_empty or gb.is_empty:  # GeoSPARQL: kein Wert (ungebunden), nicht 0
        raise ValueError("geof:distance: leere Geometrie")
    return float(ga.distance(gb))


GEOF_BOUNDARY = "http://www.opengis.net/def/function/geosparql/boundary"


def f_boundary(g: str) -> str:
    """geof:boundary (GeoSPARQL) unter der Standard-IRI: Rand der Geometrie im Grundriss (bei einem Polygon die Ringe als Linien)."""
    return CRS + shapely.force_2d(_g(g)).boundary.wkt


def f_streifen(linie: str, flaeche: str, tiefe: float) -> str:
    """Rechteck auf der Aussenseite der Linie (Richtung wie geo3d:azimut, aus der Fläche hinaus), so breit wie die Linie und
    `tiefe` tief: der Bereich, den die Seite lotrecht vor sich hat (wie streifenAbstand im Viewer, pufferband.ts)."""
    import math
    L = _g(linie)
    if L.geom_type == "MultiLineString":
        L = L.geoms[0]
    (x0, y0), (x1, y1) = L.coords[0][:2], L.coords[-1][:2]
    a = math.radians(f_azimut(linie, flaeche))
    nx, ny = math.sin(a) * tiefe, math.cos(a) * tiefe
    return CRS + Polygon([(x0, y0), (x1, y1), (x1 + nx, y1 + ny), (x0 + nx, y0 + ny)]).wkt


def _gc_oder_leer(s: str):
    """BB.1 (Befund B3 aus PB.1): Rein flächige Sammlungen werden vereinigt (gleiche Fläche, also gleicher Puffer), weil GEOS 3.12
    (Pyodide 0.28.3) eine GeometryCollection nicht puffert."""
    s = _ohne_crs(s or "").strip()
    g = _g(s) if s and not s.replace(" ", "").endswith("()") else _g("")
    if g.geom_type == "GeometryCollection" and not g.is_empty and all(p.geom_type in ("Polygon", "MultiPolygon") for p in g.geoms):
        import shapely
        return shapely.unary_union(list(g.geoms))
    return g


def f_anStrasse(seite: str, umriss: str, parzelle: str, tiefe: float, angrenzend: float, spiel: float, strassen: str, linien: str) -> bool:
    """A8b: grenzt die Seite an die Strasse statt an eine Nachbarparzelle? Fünf Strahlen lotrecht aus der Seite (bei 10, 30, 50,
    70 und 90 % ihrer Länge, Richtung wie geo3d:streifen) treffen den Parzellenrand; ein Strahl zählt für die Strasse, wenn der
    erste Treffer höchstens `angrenzend` vom Strassengebiet liegt oder der Strahl vorher (bis `spiel` dahinter) eine
    Verkehrsbaulinie quert. Ja, wenn mindestens drei Strahlen zählen. Ohne Treffer: kein Wert."""
    import math
    from shapely.geometry import LineString, Point
    L = _g(seite)
    if L.geom_type == "MultiLineString":
        L = L.geoms[0]
    a = math.radians(f_azimut(seite, umriss))
    nx, ny = math.sin(a), math.cos(a)
    rand = _g(parzelle).boundary
    st, li = _gc_oder_leer(strassen), _gc_oder_leer(linien)
    stp = st.buffer(float(angrenzend)) if not st.is_empty else None
    ja = n = 0
    for t in (0.1, 0.3, 0.5, 0.7, 0.9):
        p = L.interpolate(t, normalized=True)
        p = Point(p.x + nx * 0.01, p.y + ny * 0.01)
        ray = LineString([(p.x, p.y), (p.x + nx * float(tiefe), p.y + ny * float(tiefe))])
        hit = ray.intersection(rand)
        if hit.is_empty:
            continue
        d = p.distance(hit)
        h = min((g for g in getattr(hit, "geoms", [hit])), key=lambda g: p.distance(g))
        n += 1
        q = ray.intersection(li) if not li.is_empty else None
        if (stp is not None and stp.intersects(h)) or (q is not None and not q.is_empty and p.distance(q) <= d + float(spiel)):
            ja += 1
    if n == 0:
        raise ValueError("geo3d:anStrasse: kein Parzellenrand vor der Seite")
    return ja >= 3


def f_eckband(linie: str, flaeche: str, tiefe: float) -> str:
    """U.4f: Bereich, in dem die Seite den kleinen Grenzabstand misst (Pufferband mit Ecken): der Streifen lotrecht
    vor ihr (geo3d:streifen) und an jedem Ende, wo die Ecke nach aussen zeigt, der Kreissektor (Radius `tiefe`) zwischen ihrer
    Normalen und der Normalen der Nachbarseite im Ring der Fläche. Was im Sektor liegt, ist der Ecke am nächsten; gegenüber
    Gebäudeecken gilt der kleine Grenzabstand (IVHB 7.1, Erläuterung), darum zählt der Sektor zu beiden Seiten der Ecke.
    An einer einspringenden Ecke überlappen sich die Streifen, dort gibt es keinen Sektor."""
    import math
    L = _g(linie)
    if L.geom_type == "MultiLineString":
        L = L.geoms[0]
    F = _g(flaeche)
    streifen = _g(f_streifen(linie, flaeche, tiefe))
    teile = [streifen]
    a1 = f_azimut(linie, flaeche)
    polys = list(getattr(F, "geoms", [F]))
    for c in (L.coords[0][:2], L.coords[-1][:2]):
        for P in polys:
            r = list(P.exterior.coords)[:-1]
            for i, q in enumerate(r):
                if math.hypot(q[0] - c[0], q[1] - c[1]) > 1e-6:
                    continue
                for nb in (r[i - 1], r[(i + 1) % len(r)]):  # die Kante am Eckpunkt, die nicht auf der Seite liegt
                    if L.distance(Point(nb)) < 1e-6:
                        continue
                    a2 = f_azimut(LineString([c, nb[:2]]).wkt, flaeche)
                    d = (a2 - a1 + 540.0) % 360.0 - 180.0  # kürzerer Winkel von a1 nach a2
                    am = math.radians(a1 + d / 2)
                    if abs(d) < 1e-9 or streifen.contains(Point(c[0] + 0.01 * math.sin(am), c[1] + 0.01 * math.cos(am))):
                        continue  # gleiche Richtung oder einspringende Ecke
                    n = max(2, int(abs(d) / 5) + 1)
                    bogen = [(c[0] + tiefe * math.sin(math.radians(a1 + d * j / n)), c[1] + tiefe * math.cos(math.radians(a1 + d * j / n)))
                             for j in range(n + 1)]
                    teile.append(Polygon([c, *bogen]))
    return CRS + shapely.union_all(teile).wkt


def f_schnitt(a: str, b: str) -> str:
    """Schnittmenge zweier Geometrien im Grundriss (U.4e: Überlappung einer Seite mit dem Puffer einer anderen)."""
    return CRS + shapely.force_2d(_g(a)).intersection(shapely.force_2d(_g(b))).wkt


def f_vereinige(g: str) -> str:
    """Vereinigung aller Teile einer Sammlung im Grundriss (U.4 Schritt 5: Gebäudefläche ohne doppelt gezählte Überlappung)."""
    t = [shapely.force_2d(x) for x in getattr(_g(g), "geoms", [])]
    return CRS + (shapely.union_all(t).wkt if t else "GEOMETRYCOLLECTION EMPTY")


def f_nachFlaeche(g: str) -> str:
    """Die Teile einer Sammlung nach Fläche absteigend, bei gleicher Fläche (1 mm²) nach kleinstem e, dann n der Hülle (B.U3:
    stabile Nummern, unabhängig von Datei- und Rechenreihenfolge)."""
    t = list(getattr(_g(g), "geoms", []))
    return _sammlung(sorted(t, key=lambda x: (-round(x.area, 6), round(x.bounds[0], 6), round(x.bounds[1], 6))))


def f_teilNr(g: str, w: str) -> float:
    """Nummer (ab 1) des ersten Teils, das die Projektion des TIN `w` schneidet; 0, wenn keins."""
    pr = _projektion(lies_tins(w)[0][0])
    for i, t in enumerate(getattr(_g(g), "geoms", []), start=1):
        if t.intersects(pr):
            return float(i)
    return 0.0


# ---- U.4 #11 BMZ: Höhenraster wie Viewer bauvolumen.ts (bk.op_hoehenraster), Boden = Terrain-TIN (Delaunay, linear)

@lru_cache(maxsize=8)
def _boden(terrain: str):
    """Terrainhöhe als Funktion von Arrays (e, n): linear in den Dreiecken des TIN-Literals, wie geliefert (PY.D3, Projektteam 27.11.;
    vorher Qhull neu über die Punkte, dort entschied auf dem 0.5-m-Raster das Rundungsrauschen die Diagonale), ausserhalb der
    nächste Punkt (wie _TerrainTIN.hoehe). Gleiche Rechnung wie TS boden() (reports/drafts/ts1/ueberdeckt.ts): Gitter 64 × 64
    zum Suchen, erstes Dreieck in Literal-Reihenfolge, das den Punkt enthält (Toleranz 1e-12), gleiche Formeln."""
    t = _TerrainTIN.von(terrain)
    P, T = t.P, t.T
    m = len(T)
    e0, e1 = T[:, :, 0].min(), T[:, :, 0].max()
    n0, n1 = T[:, :, 1].min(), T[:, :, 1].max()
    w = max((e1 - e0) / 64, (n1 - n0) / 64, 1e-6)
    gx, gy = int(np.floor((e1 - e0) / w)) + 1, int(np.floor((n1 - n0) / w)) + 1
    zellen: dict[int, list[int]] = {}
    ia = np.floor((T[:, :, 0].min(1) - e0) / w).astype(int); ib = np.floor((T[:, :, 0].max(1) - e0) / w).astype(int)
    ja = np.floor((T[:, :, 1].min(1) - n0) / w).astype(int); jb = np.floor((T[:, :, 1].max(1) - n0) / w).astype(int)
    for k in range(m):
        for j in range(ja[k], jb[k] + 1):
            for i in range(ia[k], ib[k] + 1):
                zellen.setdefault(j * gx + i, []).append(k)
    zellen_np = {c: np.array(v) for c, v in zellen.items()}
    ax, ay, az = T[:, 0, 0], T[:, 0, 1], T[:, 0, 2]
    bx, by, bz = T[:, 1, 0], T[:, 1, 1], T[:, 1, 2]
    cx, cy, cz = T[:, 2, 0], T[:, 2, 1], T[:, 2, 2]
    det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)

    def fn(e, n):
        e, n = np.asarray(e, dtype=float), np.asarray(n, dtype=float)
        form = e.shape
        e, n = e.ravel(), n.ravel()
        z = np.full(e.shape, np.nan)
        i, j = np.floor((e - e0) / w).astype(int), np.floor((n - n0) / w).astype(int)
        innen = (i >= 0) & (j >= 0) & (i < gx) & (j < gy)
        zelle = np.where(innen, j * gx + i, -1)
        for c in np.unique(zelle[innen]):
            kand = zellen_np.get(int(c))
            if kand is None:
                continue
            q = np.nonzero(zelle == c)[0]
            E, N = e[q][:, None], n[q][:, None]
            k = kand[None, :]
            with np.errstate(divide="ignore", invalid="ignore"):
                l1 = ((by[k] - cy[k]) * (E - cx[k]) + (cx[k] - bx[k]) * (N - cy[k])) / det[k]
                l2 = ((cy[k] - ay[k]) * (E - cx[k]) + (ax[k] - cx[k]) * (N - cy[k])) / det[k]
                l3 = 1 - l1 - l2
            drin = (det[k] != 0) & (l1 >= -1e-12) & (l2 >= -1e-12) & (l3 >= -1e-12)
            hat = drin.any(1)
            erst = drin.argmax(1)
            r = np.arange(len(q))
            zz = l1[r, erst] * az[kand[erst]] + l2[r, erst] * bz[kand[erst]] + l3[r, erst] * cz[kand[erst]]
            z[q[hat]] = zz[hat]
        leer = np.isnan(z)
        if leer.any():
            z[leer] = P[t.baum.query(np.column_stack([e[leer], n[leer]]))[1], 2]
        return z.reshape(form)
    return fn


def _alle_dreiecke(gc: str) -> np.ndarray:
    T = [t for t, _ in lies_tins(gc) if len(t)]
    return np.concatenate(T) if T else np.zeros((0, 3, 3))


@lru_cache(maxsize=8)
def _raster(gc: str, terrain: str, zmin: float, zmax: float, nmax: float):
    return bk.op_hoehenraster(_alle_dreiecke(gc), _boden(terrain), zmin, zmax, nmax)


@lru_cache(maxsize=8)
def _teile(gc: str, gw: str, terrain: str, zmin: float, zmax: float, nmax: float):
    r = _raster(gc, terrain, zmin, zmax, nmax)
    if r is None:
        return None
    m = bk.op_rastermaske(_alle_dreiecke(gw), r, _boden(terrain)) if gw and "EMPTY" not in gw else None
    if m is None:
        return None
    nr, n, kanten, an = bk.op_ueberdeckte_teile(r, m)
    return r, nr, n, kanten, an


def _teil_nr(teil: str, t) -> int:
    r, nr = t[0], t[1]
    p = _g(teil).representative_point()
    j, i = r.zellnr(p.x, p.y)
    return int(nr[j, i])


def f_volumenUeber(gc: str, terrain: str, zmin: float, zmax: float, nmax: float) -> float:
    """Volumen (m³) über dem Terrain im Höhenraster: Σ (höchste Stelle − Terrain) × Zellfläche, wo positiv (Viewer
    computeEnvelopeVolume ohne offene Teile)."""
    r = _raster(gc, terrain, zmin, zmax, nmax)
    if r is None:
        return 0.0
    h = r.oben - r.boden
    return float(h[h > 0].sum() * r.zelle ** 2)


def f_ueberdeckteTeile(gc: str, gw: str, terrain: str, zmin: float, zmax: float, nmax: float) -> str:
    """Teile über dem Terrain ohne Abschluss (Zellen, die kein Element aus gw berührt), zusammenhängend über 4 Nachbarn, als
    Sammlung von Polygonen in Rasterfolge. Leer ohne Abschlüsse (dann gilt die Regel nicht, wie im Viewer)."""
    t = _teile(gc, gw, terrain, zmin, zmax, nmax)
    if t is None:
        return _sammlung([])
    r, nr, n = t[0], t[1], t[2]
    return _sammlung([bk.zellen_polygon(r, nr == k) for k in range(1, n + 1)])


def f_umgrenzungsanteil(teil: str, gc: str, gw: str, terrain: str, zmin: float, zmax: float, nmax: float) -> float:
    """Anteil der Randkanten des Teils, die an einem Abschluss liegen (Viewer findeOffeneTeile: umschlossen / kanten)."""
    t = _teile(gc, gw, terrain, zmin, zmax, nmax)
    k = _teil_nr(teil, t)
    if k == 0 or t[3][k] == 0:
        raise ValueError("Teil nicht im Raster")
    return float(t[4][k] / t[3][k])


def f_volumenTeil(teil: str, gc: str, gw: str, terrain: str, zmin: float, zmax: float, nmax: float) -> float:
    """Volumen (m³) des Teils über dem Terrain im selben Raster."""
    t = _teile(gc, gw, terrain, zmin, zmax, nmax)
    r, k = t[0], _teil_nr(teil, t)
    if k == 0:
        raise ValueError("Teil nicht im Raster")
    h = (r.oben - r.boden)[t[1] == k]
    return float(h.sum() * r.zelle ** 2)


FUNKTIONEN = {"aussenRinge": f_aussenRinge, "innenRinge": f_innenRinge, "anzahlTeile": f_anzahlTeile, "teil": f_teil,
              "puffer": f_puffer, "teileIn": f_teileIn, "huellenPuffer": f_huellenPuffer, "seiten": f_seiten, "laenge2D": f_laenge, "azimut": f_azimut, "minRechteck": f_minRechteck, "firstRichtung": f_firstRichtung, "laengsRichtung": f_laengsRichtung,
              "winkel": f_winkel, "winkelZurNaechsten": f_winkelZurNaechsten, "hoehenlinie": f_hoehenlinie,
              "schwerpunkt2D": f_schwerpunkt2D, "getragen": f_getragen, "vereinigeSchneidende": f_vereinigeSchneidende,
              "teilNr": f_teilNr, "nachFlaeche": f_nachFlaeche, "vereinige": f_vereinige, "schnitt": f_schnitt, GEOF_DISTANCE: f_distance, GEOF_BOUNDARY: f_boundary, "streifen": f_streifen, "eckband": f_eckband,
              "probenUmriss": f_probenUmriss, "ueberEbene": f_ueberEbene, "abgrabung": f_abgrabung, "anStrasse": f_anStrasse, "mittelM": f_mittelM, "traufRuecksprung": f_traufRuecksprung, "geneigtAnteil": f_geneigtAnteil, "dachNeigung": f_dachNeigung, "differenz": f_differenz, "maxAbstand": f_maxAbstand, "ohneVorspruenge": f_ohneVorspruenge, "ohneRuecksprunge": f_ohneRuecksprunge, "buendigLaenge": f_buendigLaenge, "projektionsLaenge": f_projektionsLaenge, "baulinienAbstand": f_baulinienAbstand, "grundriss": f_grundriss, "hauptdach": f_hauptdach, "ueberDach": f_ueberDach, "tinsUeber": f_tinsUeber,
              "versetzeOberseite": f_versetzeOberseite, "hoechsteLinie": f_hoechsteLinie, "lotrechtAuf": f_lotrechtAuf,
              "aufTerrain": f_aufTerrain, "abstand2D": f_abstand2D, "maxUeberLinie": f_maxUeberLinie, "maxZ": f_maxZ, "mitAbzug": f_mitAbzug, "hoechsteOberseite": f_hoechsteOberseite, "minZUnter": f_minZUnter,
              "minZ": f_minZ, "anzahl": f_anzahl, "mitte2D": f_mitte2D, "probenEntlang": f_probenEntlang, "nachInnen": f_nachInnen,
              "lotrechtJePunkt": f_lotrechtJePunkt, "leerIn": f_leerIn, "ersetzeLeer": f_ersetzeLeer, "maxJePunkt": f_maxJePunkt,
              "ohneLeer": f_ohneLeer, "rasterIn": f_rasterIn, "trefferOben": f_trefferOben, "trefferDarueber": f_trefferDarueber,
              "minM": f_minM, "maxM": f_maxM, "punktzahl": f_punktzahl, "flaeche2D": f_flaeche2D, "anteilAb": f_anteilAb,
              "quantilM": f_quantilM,
              "maxUeber": f_maxUeber, "enthaelt2D": f_enthaelt2D,
              "volumenUeber": f_volumenUeber, "ueberdeckteTeile": f_ueberdeckteTeile, "umgrenzungsanteil": f_umgrenzungsanteil,
              "volumenTeil": f_volumenTeil}


def terrain_tin(punkte=None, konstant=None) -> str:
    """Terrain als TIN Z: Proben (Delaunay) oder eine konstante Höhe (zwei grosse Dreiecke um LV95)."""
    if punkte:
        P = np.asarray(punkte, dtype=float)
        return tin_wkt(P[Delaunay(P[:, :2]).simplices])
    a, b, c, d = (2.4e6, 1.0e6), (2.9e6, 1.0e6), (2.9e6, 1.4e6), (2.4e6, 1.4e6)
    h = float(konstant)
    return tin_wkt(np.array([[[*a, h], [*b, h], [*c, h]], [[*a, h], [*c, h], [*d, h]]]))


def alti05_gelaende(umrisse: list[str]) -> tuple[list, str]:
    """Rasterpunkte swissALTI3D 0.5 m wie Messdienst alti05.terrain_um_modell: Kasten um alle Umrisse plus RAND_M."""
    import math
    sys.path.insert(0, str(HIER.parents[0] / "messdienst-ios"))
    from messdienst import alti05
    from shapely.ops import unary_union
    e0, n0, e1, n1 = unary_union([shapely.from_wkt(_ohne_crs(u)) for u in umrisse]).bounds
    r = alti05.RAND_M
    e0, n0, e1, n1 = e0 - r, n0 - r, e1 + r, n1 + r
    teile, namen = [], []
    for ek in range(math.floor(e0 / 1000), math.floor(e1 / 1000) + 1):
        for nk in range(math.floor(n0 / 1000), math.floor(n1 / 1000) + 1):
            A, h = alti05._kachel(ek, nk, alti05.KACHELN)
            m = (A[:, 0] >= e0) & (A[:, 0] <= e1) & (A[:, 1] >= n0) & (A[:, 1] <= n1)
            teile.append(A[m])
            namen.append(f"{alti05.kachel_datei(ek, nk).name} sha256 {h[:16]}")
    P = np.vstack(teile)
    return P.tolist(), f"swissALTI3D 0.5 m Ausgabe {alti05.AUSGABE}, linear; {len(P)} Punkte; " + "; ".join(namen)


def terrain_alti05(quelle: list):
    """Haken für oxigraph_lauf(nach_regeln=...): das massgebende Terrain, vereinfacht durch swissALTI3D 0.5 m (Projektteam 23.11.,
    ivhb:MassgebendesTerrain ivhba:vereinfachtDurch ivhba:SwissALTI3D_05), um alle Baukörper, die die Regeln geschrieben haben.
    Ersetzt ein Terrain des Aufrufers. Ohne Baukörper oder Kachel: Fehler «kein Terrain» (kein Rückfall). quelle bekommt den
    Quellentext (Kacheln mit Hash)."""
    def haken(store, cf):
        import pyoxigraph as ox
        pf = _praefixe(_ableitung_lesen())
        umr = [r["u"].value for r in store.query(pf + "SELECT ?u WHERE { ?k a geo3d:Baukoerper ; geo3d:umriss ?u }")]
        if not umr:
            raise ValueError("kein Terrain: kein Baukörper")
        try:
            punkte, q = alti05_gelaende(umr)
        except FileNotFoundError as e:
            raise ValueError(f"kein Terrain: {e}") from e
        quelle.append(q)
        AS = ox.NamedNode(str(GEO.asWKT))
        for r in list(store.query(pf + "SELECT ?g ?w WHERE { ?t a ivhba:Terrainquelle ; geo:hasGeometry ?g . ?g geo:asWKT ?w }")):
            store.remove(ox.Quad(r["g"], AS, r["w"]))
        t, gt = ox.NamedNode("urn:terrain:proben"), ox.NamedNode("urn:terrain:proben:geometrie")
        store.add(ox.Quad(t, ox.NamedNode(str(RDF.type)), ox.NamedNode(str(IVHBA.Terrainquelle))))
        store.add(ox.Quad(t, ox.NamedNode(str(GEO.hasGeometry)), gt))
        store.add(ox.Quad(gt, AS, ox.Literal(terrain_tin(punkte), datatype=ox.NamedNode(str(GEO.wktLiteral)))))
    return haken


# ---------------------------------------------------------------------------- Materialisieren (einmal je Modell)

#: Quelle: ivhb.ttl Abschnitt 9.M (Elementmengen, Messparameter; seit 010.1, vorher ableitung.ttl) und geo3d.ttl (Rezept
#: der Fassadenflucht). Vor 001.R Entwurf docs/entwuerfe/ableitung-muster-2026-11-21.ttl.
ZIELBILD = HIER.parents[1] / "ontologie" / "zielbild"
ABLEITUNG = ZIELBILD / "ivhb.ttl"
RECHT_ZH = ZIELBILD / "recht-zh.ttl"  # Z6: Zürcher Messparameter (ZH_MP_*), vom Rezept der Fassadenflucht gelesen


def ableitung_graph() -> Graph:
    """Neuer Graph (der Aufrufer darf ihn ändern, z. B. .parse(RECHT_ZH)). Nur lesen: _ableitung_lesen()."""
    return Graph().parse(ABLEITUNG).parse(ZIELBILD / "geo3d.ttl")


@lru_cache(maxsize=1)
def _ableitung_fest(stand: tuple) -> Graph:
    return ableitung_graph()


@lru_cache(maxsize=4)
def _ontologie_nt_fest(dateien: tuple, stand: tuple) -> bytes:
    g = Graph()
    for d in dateien:
        g.parse(d)
    return g.serialize(format="nt", encoding="utf-8")


def ontologie_nt(*dateien: Path) -> bytes:
    """PF.2 P4: die Ontologie-Dateien als N-Triples, einmal je Stand der Dateien (Änderungszeit, Grösse) statt je Modell in den
    Faktengraphen geparst. Gleiche Tripel wie Graph().parse(...) je Datei."""
    return _ontologie_nt_fest(tuple(str(d) for d in dateien), tuple((Path(d).stat().st_mtime_ns, Path(d).stat().st_size) for d in dateien))


def _ableitung_lesen() -> Graph:
    """PF.1 A: die Ontologie einmal parsen statt 18-mal je Modell (onto_abfrage, onto_regeln, rezept_elemente, Haken). Nur lesen;
    neu geparst wird, wenn sich eine der beiden Dateien ändert (Stand = Änderungszeit und Grösse)."""
    return _ableitung_fest(tuple((p.stat().st_mtime_ns, p.stat().st_size) for p in (ABLEITUNG, ZIELBILD / "geo3d.ttl")))


def rezept_elemente(F: Graph, onto: Graph | None = None) -> set[str]:
    """GUIDs der Elemente, die ein Rezept anfordert: alle ivhba:elemente der Ontologie (ohne die Abfragen der Hinweise),
    je bot:Building als $this. So folgt die Auswahl aus der Ontologie und nicht aus dem Code (DECISIONS 49, Vorlage 002 Teilfrage 2)."""
    from dispatcher import binde, prefixe
    import pyoxigraph as ox
    O = onto if onto is not None else _ableitung_lesen()
    pf = prefixe(O)
    out = set()
    hinweise = set(O.objects(None, IVHBA.hinweis))
    # DT.3: die Abfragen laufen in Oxigraph, nicht in rdflib. Die Gruppen-Tripel unten liest keine
    # dieser Abfragen (geprüft: 0 von 13 ivhba:elemente nennen ivhba:gruppe oder ivhba:inGruppe), darum genügt ein Store von F.
    st = ox.Store()
    st.load(F.serialize(format="nt", encoding="utf-8"), format=ox.RdfFormat.N_TRIPLES)
    for s, q in O.subject_objects(IVHBA.elemente):
        if s in hinweise:
            continue
        for b in list(F.subjects(RDF.type, URIRef("https://w3id.org/bot#Building"))):
            es = [URIRef(r[0].value) for r in st.query(pf + binde(str(q), b)) if isinstance(r[0], ox.NamedNode)]
            out |= {str(e).rsplit(":", 1)[1] for e in es}
            if isinstance(s, URIRef):  # Gruppe als Tripel (wie onto_lauf.gruppen), damit Abfragen die Menge lesen
                gk = URIRef(f"urn:gruppe:{str(s).rsplit('#', 1)[1]}:{str(b).rsplit(':', 1)[1]}")
                F.add((gk, IVHBA.gruppe, s)); F.add((gk, IVHBA.von, b))
                for e in es:
                    F.add((e, IVHBA.inGruppe, gk))
    return out


def materialisiere(ifc: str, terrainpunkte: list | None = None, konstant: float | None = None,
                   mit_baukoerper: bool = False, auswahl: str = "rezept", baukoerper_quelle: str = "baukasten",
                   datei=None) -> tuple[Graph, dict]:
    """auswahl "rezept": nur die Elemente aus rezept_elemente (Standard seit DECISIONS 49); "alle": jedes Element mit Geometrie.
    datei (PF.2 P4): die schon geöffnete IFC-Datei zu ifc (nur gelesen)."""
    t0 = time.time()
    F, f = fakten(ifc, datei)
    t_fakten = time.time() - t0
    gids = {p.GlobalId for p in f.by_type("IfcProduct") if getattr(p, "Representation", None) is not None
            and not p.is_a("IfcSpatialStructureElement") and not p.is_a("IfcOpeningElement")}
    n_alle = len(gids)
    if auswahl == "rezept":  # U.2: Räume (IfcSpace) zählen, wenn eine Gruppe sie nennt (ivhba:Raumkoerper)
        gids = (gids | {p.GlobalId for p in f.by_type("IfcSpace") if getattr(p, "Representation", None) is not None}) \
            & rezept_elemente(F)
    t1 = time.time()
    netze = bk.lade_netze(f, gids, ifc)  # PF.2 P1: Zwischenspeicher je IFC-Hash
    t_netze = time.time() - t1
    t2 = time.time()
    n_dreiecke = 0
    for gid, nz in netze.items():
        g = BNode()
        F.add((knoten(gid), GEO.hasGeometry, g))
        F.add((g, GEO.asWKT, Literal(tin_wkt(nz.T), datatype=GEO.wktLiteral)))
        n_dreiecke += len(nz.F)
    # Materialschichten: Reihenfolge von oben (nach DirectionSense) und von unten, Name = Schicht + Material
    for el in f.by_type("IfcElement"):
        usage = None
        for r in getattr(el, "HasAssociations", []) or []:
            if r.is_a("IfcRelAssociatesMaterial"):
                usage = r.RelatingMaterial
        ls = (usage.ForLayerSet if usage is not None and usage.is_a("IfcMaterialLayerSetUsage")
              else usage if usage is not None and usage.is_a("IfcMaterialLayerSet") else None)
        if ls is None or not ls.MaterialLayers:
            continue
        sch = list(ls.MaterialLayers)
        if usage.is_a("IfcMaterialLayerSetUsage") and usage.DirectionSense == "POSITIVE":
            sch = sch[::-1]
        for i, s in enumerate(sch):
            b = BNode()
            F.add((knoten(el.GlobalId), IFCM.schicht, b))
            F.add((b, IFCM.vonOben, Literal(i + 1)))
            F.add((b, IFCM.vonUnten, Literal(len(sch) - i)))
            F.add((b, IFCM.name, Literal(((getattr(s, "Name", None) or "") + " " + ((s.Material.Name if s.Material else "") or "")).strip())))
            F.add((b, IFCM.dicke, Literal(float(s.LayerThickness or 0), datatype=XSD.double)))
    # Terrain nur, wenn der Aufrufer es gibt (Vergleiche); sonst setzt terrain_alti05 nach den Regeln das massgebende Terrain
    tw = terrain_tin(terrainpunkte, konstant) if (terrainpunkte or konstant is not None) else ""
    if tw:
        ter = URIRef("urn:terrain:proben")
        F.add((ter, RDF.type, IVHBA.Terrainquelle))
        F.add((ter, GEO.hasGeometry, URIRef("urn:terrain:proben:geometrie")))
        F.add((URIRef("urn:terrain:proben:geometrie"), GEO.asWKT, Literal(tw, datatype=GEO.wktLiteral)))
    t_mat = time.time() - t2
    # U.3 Teil 2: Baukörper, Zonen und Seiten schreiben die Regeln der Ontologie (ivhb.ttl 9.M3); mit_baukoerper und
    # baukoerper_quelle bleiben nur der Aufrufer wegen.
    t3 = time.time()
    bkr, n_bk = None, None
    return F, {"auswahl": auswahl, "elemente_mit_repraesentation": n_alle, "elemente_mit_geometrie": len(netze), "dreiecke": n_dreiecke, "terrain_dreiecke": tw.count("(("),
               "baukoerper": n_bk, "tripel": len(F), "sek_fakten": round(t_fakten, 2), "sek_netze": round(t_netze, 2),
               "sek_tripel": round(t_mat, 2), "sek_baukoerper": round(time.time() - t3, 2),
               "baukoerper_quelle": bkr and bkr["quelle"], "aussenwaende": bkr and bkr["aussenwaende"],
               "umrisse": None}


# ---------------------------------------------------------------------------- Abfrage Gesamthöhe (deklarativ)

PFX = """PREFIX bot: <https://w3id.org/bot#> PREFIX beo: <https://pi.pauwel.be/voc/buildingelement#>
PREFIX ifc: <https://example.org/ifc#> PREFIX ifcp: <""" + IFCP_IRI + """> PREFIX bsddp: <""" + BSDDP_IRI + """> PREFIX ifcm: <https://w3id.org/ivhb/ifcm#>
PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geo3d: <""" + GEO3D_IRI + """>
PREFIX ivhb: <http://example.org/ivhb#> PREFIX ivhba: <http://example.org/ivhb-ableitung#>
"""

# Die alten Abfragen GESAMTHOEHE, FASSADENHOEHE und KNIESTOCK (Fassungen "streng" und "ohne" zu LoadBearing) sind entfernt
# (ALT.1, Projektteam 26.11.2026). Die Messweise steht nur noch in der Ontologie (ivhb.ttl 9.M, DECISIONS 47 Fassung C).

# Fassadenlinie (Vorlage 008.2, IVHB 3.3: Schnittlinie von Fassadenflucht und massgebendem Terrain) je Seite, für den Ist-Graphen
# (ivhb:Fassadenlinie, Lage als LINESTRING Z). Dieselbe Funktion und dieselben Argumente wie in der Fassadenhöhe.
FASSADENLINIE = PFX + """PREFIX g3: <""" + GEO3D_IRI + """>
SELECT ?k ?s ?nr ?fl WHERE {
  ?k a g3:Baukoerper ; g3:seite ?s . ?s g3:nr ?nr ; geo:asWKT ?sw .
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  ivhba:MP_Fassadenlinie_Probe ivhb:wert ?pa .
  BIND(geo3d:aufTerrain(?sw, ?tw, ?pa) AS ?fl)
} ORDER BY ?k ?nr"""
FASSADENLINIE_TRIPEL = PFX + """PREFIX g3: <""" + GEO3D_IRI + """>
CONSTRUCT { ?s g3:fassadenlinie ?l . ?l a ivhb:Fassadenlinie ; geo:asWKT ?fl . } WHERE {
  ?k a g3:Baukoerper ; g3:seite ?s . ?s geo:asWKT ?sw .
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  BIND(IRI(CONCAT(STR(?s), ":fassadenlinie")) AS ?l)
  ivhba:MP_Fassadenlinie_Probe ivhb:wert ?pa .
  BIND(geo3d:aufTerrain(?sw, ?tw, ?pa) AS ?fl)
}"""


def kniestock_abfrage() -> str:
    """Abfrage aus der Ontologie (U.1)."""
    return onto_abfrage("kniestockHoehe")


def fassadenhoehe_abfrage() -> str:
    """Abfrage aus der Ontologie (U.1)."""
    return onto_abfrage("fassadenHoehe")


def onto_abfrage(mass: str, O: Graph | None = None) -> str:
    """SELECT der geo3d-Messung eines Masses aus der Ontologie (ivhb:<mass> ivhba:geo3d/ivhba:regel/sh:select), mit den
    PREFIX-Zeilen von PFX (Vorrang: so schreibt materialisiere die Daten) und den übrigen der Ontologie
    (ifcm: seit NS.3 in beiden gleich)."""
    O = O if O is not None else _ableitung_lesen()
    SH = Namespace("http://www.w3.org/ns/shacl#")
    m = O.value(URIRef(f"http://example.org/ivhb#{mass}"), IVHBA.geo3d)
    q = O.value(O.value(m, IVHBA.regel), SH.select) if m is not None else None
    if q is None:
        raise ValueError(f"Ontologie ohne geo3d-Abfrage für ivhb:{mass}")
    return _praefixe(O) + str(q)


def _praefixe(O: Graph) -> str:
    d = {p: str(n) for p, n in O.namespaces() if p}
    d.update(dict(re.findall(r"PREFIX (\w+): <([^>]+)>", PFX)))
    return "".join(f"PREFIX {p}: <{n}>\n" for p, n in d.items())


def onto_regeln(O: Graph | None = None, masse: list[str] | None = None, terrain: bool | None = None) -> list[str]:
    """CONSTRUCT-Regeln der Ontologie für geo3d (?x ivhba:geo3d/ivhba:regel/sh:construct), mit PREFIX-Zeilen (U.1c).
    masse: Namen in ivhb: (z. B. "fassadenHoehe"); ohne: alle Knoten mit ivhba:geo3d. Reihenfolge (U.2): was ein Knoten mit
    ivhba:benoetigt nennt, kommt vorher dran."""
    O = O if O is not None else _ableitung_lesen()
    SH = Namespace("http://www.w3.org/ns/shacl#")
    pf = _praefixe(O)
    start = [URIRef(f"http://example.org/ivhb#{m}") for m in masse] if masse else sorted(set(O.subjects(IVHBA.geo3d, None)))
    folge, gesehen = [], set()

    def tief(x):
        if x in gesehen:
            return
        gesehen.add(x)
        for v in sorted(O.objects(x, IVHBA.benoetigt)):
            tief(v)
        folge.append(x)
    for x in start:
        tief(x)
    if terrain is not None:  # U.4: Regeln, die (über ivhba:benoetigt) das massgebende Terrain brauchen, laufen nach dem Haken
        IV = Namespace("http://example.org/ivhb#")

        def braucht(x, weg=()):
            return x == IV.MassgebendesTerrain or any(braucht(v, weg + (x,)) for v in O.objects(x, IVHBA.benoetigt) if v not in weg)
        folge = [x for x in folge if braucht(x) == terrain]
    return [pf + str(c) for x in folge for m in sorted(O.objects(x, IVHBA.geo3d))
            for r in O.objects(m, IVHBA.regel) for c in O.objects(r, SH.construct)]


def gesamthoehe_abfrage() -> str:
    """Abfrage aus der Ontologie (U.1, DECISIONS 47 Fassung C)."""
    return onto_abfrage("gesamtHoehe")


def oxigraph_lauf(nt: Path, abfragen: dict[str, str], masse: list[str] | None = None, nach_regeln=None) -> dict:
    """Lädt N-Triples in Oxigraph, wendet die CONSTRUCT-Regeln an (masse: nur die dieser Masse samt ivhba:benoetigt; ohne:
    alle) und führt die Abfragen mit den geo3d-Funktionen aus; Zeilen als Listen, Zeiten in s."""
    global _TINS_MERK
    _TINS_MERK = {}  # PF.2 P2: TINs nur in diesem Lauf merken
    FEHLER.clear()  # IE.1
    try:
        return _oxigraph_lauf(nt, abfragen, masse, nach_regeln)
    finally:
        _TINS_MERK = None


def _oxigraph_lauf(nt: Path, abfragen: dict[str, str], masse: list[str] | None = None, nach_regeln=None) -> dict:
    import pyoxigraph as ox
    s = ox.Store()
    t = time.time()
    s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    out = {"sek_laden": round(time.time() - t, 3)}
    cf = _oxigraph_funktionen()
    # U.1c: zuerst die Regeln der Ontologie (ivhba:geo3d mit sh:construct, z. B. ivhb:giebelseite), Ergebnis in den Store.
    # Die Zeit zählt zu sek_laden (die Abfragen lesen das Ergebnis nur noch).
    t = time.time()
    for c in onto_regeln(masse=masse, terrain=False):
        neu = [ox.Quad(x.subject, x.predicate, x.object) for x in s.query(c, custom_functions=cf)]
        s.extend(neu)
    if nach_regeln is not None:  # U.3: z. B. das Terrain um die Baukörper, die erst die Regeln schreiben
        nach_regeln(s, cf)
    for c in onto_regeln(masse=masse, terrain=True):  # U.4: Regeln, die das Terrain brauchen
        neu = [ox.Quad(x.subject, x.predicate, x.object) for x in s.query(c, custom_functions=cf)]
        s.extend(neu)
    out["sek_laden"] = round(out["sek_laden"] + time.time() - t, 3)
    for name, q in abfragen.items():
        t = time.time()
        res = s.query(q, custom_functions=cf)
        vs = [v.value for v in res.variables]
        rows = []
        for r in res:
            rows.append({v: (None if r[v] is None else float(r[v].value) if isinstance(r[v], ox.Literal)
                             and r[v].datatype.value.endswith(("double", "decimal", "integer")) else r[v].value) for v in vs})
        out[name] = {"zeilen": rows, "sek": round(time.time() - t, 3)}
    return out


def _rdflib_registrieren():
    """BB.1 (Befund B2 aus PB.1): Ein Fehler lässt den Wert ungebunden (SPARQLError), wie in Oxigraph. rdflib reicht den Fehler
    einer inneren Funktion sonst als Argument an die äussere weiter."""
    from rdflib.plugins.sparql.operators import register_custom_function
    from rdflib.plugins.sparql.sparql import SPARQLError
    for name, fn in FUNKTIONEN.items():
        def wrap(*args, _fn=fn):
            if any(isinstance(x, Exception) for x in args):
                raise SPARQLError("Fehler im Argument")
            a = [float(x) if isinstance(x, Literal) and x.datatype in (XSD.double, XSD.decimal, XSD.integer, XSD.float)
                 else str(x) for x in args]
            try:
                r = _fn(*a)
            except Exception as e:
                raise SPARQLError(repr(e))
            if isinstance(r, bool):
                return Literal(r)
            return Literal(r, datatype=XSD.double) if isinstance(r, float) else Literal(r, datatype=GEO.wktLiteral)
        try:
            register_custom_function(URIRef(name) if name.startswith("http") else G3[name], wrap)
        except ValueError:
            pass
    # RD.2 (Befund RD.1): rdflib 7.6.0 wandelt xsd:double/xsd:decimal nicht in xsd:integer (Fehler, Wert ungebunden); SPARQL 1.1
    # (XPath-Casting) und Oxigraph schneiden ab. Betrifft ivhba:dachprojektionRezept (Nummer des Baukörpers), sonst keine Stelle.
    register_custom_function(XSD.integer, _rdflib_ganzzahl, override=True)


def _rdflib_ganzzahl(x):
    """xsd:integer(x) für rdflib wie XPath 2.0 (17.1.3.4): Zahl → abgeschnitten, NaN/INF → Fehler; boolean → 0/1; Text → nur
    gültige ganze Zahl."""
    import math
    from rdflib.plugins.sparql.sparql import SPARQLError
    if isinstance(x, Exception) or not isinstance(x, Literal):
        raise SPARQLError("xsd:integer: kein Literal")
    if x.datatype in (XSD.double, XSD.float, XSD.decimal):
        try:
            v = float(x)
        except ValueError as e:
            raise SPARQLError(repr(e))
        if math.isnan(v) or math.isinf(v):
            raise SPARQLError("xsd:integer: NaN oder INF")
        return Literal(math.trunc(v), datatype=XSD.integer)
    if x.datatype == XSD.boolean:
        return Literal(1 if x.toPython() is True else 0, datatype=XSD.integer)
    import re
    s = str(x)
    if not re.fullmatch(r"[+-]?[0-9]+", s):  # wie Oxigraph: ohne Leerzeichen, ohne Dezimalpunkt
        raise SPARQLError("xsd:integer: keine ganze Zahl")
    return Literal(int(s), datatype=XSD.integer)


#: PF.1 B: reine Funktionen (Ergebnis nur aus den Argumenten, Rückgabe str/float/bool, also unveränderlich). Ihre Ergebnisse merkt
#: sich die Funktionstabelle von _oxigraph_funktionen, d. h. nur innerhalb eines oxigraph_lauf (eines Modells), nie über Modelle.
#: M0: grundriss 666 Aufrufe mit 68 verschiedenen Sammlungen, anzahlTeile 1101/4, mitte2D 173/27.
MERKBAR = ("grundriss", "anzahlTeile", "mitte2D")


#: IE.1: Fehler der geo3d-Funktionen im letzten oxigraph_lauf, je (Funktion, Fehlerart); oxigraph_lauf setzt sie zurück
FEHLER: "collections.Counter[tuple[str, str]]" = collections.Counter()


def _oxigraph_funktionen():
    import pyoxigraph as ox
    D = ox.NamedNode(str(XSD.double)); W = ox.NamedNode(str(GEO.wktLiteral))
    zahl = {str(XSD.double), str(XSD.decimal), str(XSD.integer), str(XSD.float)}
    out = {}
    for name, fn in FUNKTIONEN.items():
        def wrap(*args, _fn=fn, _merk=({} if name in MERKBAR else None)):
            a = [float(x.value) if isinstance(x, ox.Literal) and x.datatype.value in zahl else x.value for x in args]
            k = tuple(a) if _merk is not None else None
            if k is not None and k in _merk:
                r = _merk[k]
            else:
                try:
                    r = _fn(*a)
                except Exception as e:  # Oxigraph verschluckt Fehler (ungebunden); hier melden (Fehler werden nicht gemerkt)
                    FEHLER[(_fn.__name__[2:], type(e).__name__)] += 1  # IE.1: je Lauf gezählt
                    print(f"geo3d:{_fn.__name__[2:]} Fehler: {e!r}; Argumente {[str(x)[:60] for x in a]}", file=sys.stderr)
                    raise
                if k is not None:
                    if not isinstance(r, (str, float, bool)):
                        raise TypeError(f"geo3d:{_fn.__name__[2:]} in MERKBAR gibt {type(r).__name__} zurück (nur str/float/bool)")
                    _merk[k] = r
            if isinstance(r, bool):
                return ox.Literal("true" if r else "false", datatype=ox.NamedNode(str(XSD.boolean)))
            return ox.Literal(repr(r), datatype=D) if isinstance(r, float) else ox.Literal(r, datatype=W)
        out[ox.NamedNode(name if name.startswith("http") else str(G3[name]))] = wrap
    return out


def frage_rdflib(g: Graph):
    _rdflib_registrieren()
    t = time.time()
    rows = [[None if v is None else (float(v) if isinstance(v, Literal) and v.datatype in (XSD.double, XSD.decimal, XSD.integer) else str(v))
             for v in r] for r in g.query(gesamthoehe_abfrage())]
    return rows, time.time() - t


def frage_oxigraph(nt: Path):
    import pyoxigraph as ox
    s = ox.Store()
    t = time.time()
    s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    t_laden = time.time() - t
    t = time.time()
    res = s.query(gesamthoehe_abfrage(), custom_functions=_oxigraph_funktionen())
    rows = []
    for r in res:
        rows.append([None if r[v] is None else (float(r[v].value) if isinstance(r[v], ox.Literal) and r[v].datatype.value.endswith(("double", "decimal", "integer")) else r[v].value)
                     for v in ("b", "zo", "zu", "h", "n")])
    return rows, time.time() - t, t_laden


def main():
    from dispatcher import gis_aus_lauf
    REPO = Path(os.environ.get("PRUEF_HAUPT", r"<lokal>/FHNW\P-Masterarbeit_DMLK_M365 - General\06_Design_Science\pruefung"))
    ifc = REPO / "experiments/testmodelle/it2/EFH_M0_bassersdorf.ifc"
    lauf = REPO / "experiments/runs/testmodelle-it2/EFH_M0_bassersdorf_20261120-095524_terrainproben.json"
    punkte, _, _ = gis_aus_lauf(str(lauf))
    g, info = materialisiere(str(ifc), punkte)
    g.parse(ABLEITUNG)
    aus = HIER / "aus" / "geo3d"; aus.mkdir(parents=True, exist_ok=True)
    nt = aus / "m0-geo3d.nt"
    g.serialize(nt, format="nt", encoding="utf-8")
    info["nt_mb"] = round(nt.stat().st_size / 1e6, 2)
    r1, t1 = frage_rdflib(g)
    r2, t2, tl = frage_oxigraph(nt)
    soll = json.load(open(HIER / "aus" / "nachweis-m0.json", encoding="utf-8"))["gesamthoehe"]
    erg = {"materialisierung": info, "rdflib": {"zeilen": r1, "sek": round(t1, 3)},
           "oxigraph": {"zeilen": r2, "sek": round(t2, 3), "sek_laden": round(tl, 2)},
           "soll_dispatcher_3_1": {"ist": soll["ist"], "z_oben": soll["z_oben"], "z_unten": soll["z_unten"]}}
    for k in ("rdflib", "oxigraph"):
        z = erg[k]["zeilen"]
        if z:
            erg[k]["gleich_auf_1mm"] = abs(z[0][3] - float(soll["ist"])) < 1e-9
            erg[k]["d_z_oben_mm"] = round((z[0][1] - soll["z_oben"]) * 1000, 4)
            erg[k]["d_z_unten_mm"] = round((z[0][2] - soll["z_unten"]) * 1000, 4)
    json.dump(erg, open(HIER / "aus" / "geo3d-m0.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(erg, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
