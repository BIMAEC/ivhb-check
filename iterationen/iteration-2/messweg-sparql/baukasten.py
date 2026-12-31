"""Geometrie-Baukasten: zustandslose Basisoperationen ohne Baurecht.

Regel für diese Datei: keine Paragrafen, keine Begriffe der IVHB, keine Grenzwerte, keine Muster. Jede Operation bekommt
Dreiecksnetze (LV95, Meter) und Zahlen als Parameter und gibt Zahlen und Geometrie zurück. Was gemessen wird, an welchen
Elementen und mit welchen Parametern, sagt die Ontologie (ontologie/zielbild/ivhb.ttl Abschnitt 9.M, Rezept der Fassadenflucht in geo3d.ttl); der Dispatcher
ruft die Operation nur auf.

Herkunft: Die Rechenkerne sind aus dem Messdienst (tools/messdienst-ios, Repo-Stand 03cb595) herausgelöst und dort mit
Baurecht vermischt: Dach.hoehe_an, hoechster_teil, _Strahl, _grundriss, Terrain. Hier stehen sie ohne Baurecht.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import hashlib
import json
import math
import os
import sys

import numpy as np
import shapely
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.geolocation as geoloc
from shapely.geometry import LineString, MultiPoint, Point, Polygon

#: Raster jeder Vereinigung im Grundriss (m); wie Messdienst VEREINIGUNG_RASTER_M (GEOS-Stabilität, auch in Pyodide).
RASTER_VEREINIGUNG_M = 1e-6
#: Flächen mit |n_z| darunter sind Stirnflächen, keine Ober- oder Unterseite (wie Messdienst STEIL_NZ).
STEIL_NZ = 0.2


@dataclass
class Netz:
    gid: str
    typ: str
    V: np.ndarray  # (n, 3) E, N, H
    F: np.ndarray  # (m, 3)

    @property
    def T(self) -> np.ndarray:
        return self.V[self.F]


# ---------------------------------------------------------------------------- Laden

def _kartenumrechnung(f):
    mc = f.by_type("IfcMapConversion")
    if not mc:
        return None
    m = mc[0]
    d = dict(eastings=float(m.Eastings or 0), northings=float(m.Northings or 0),
             orthogonal_height=float(m.OrthogonalHeight or 0),
             x_axis_abscissa=float(m.XAxisAbscissa if m.XAxisAbscissa is not None else 1),
             x_axis_ordinate=float(m.XAxisOrdinate if m.XAxisOrdinate is not None else 0),
             scale=float(m.Scale if m.Scale is not None else 1))
    ident = (d["eastings"] == 0 and d["northings"] == 0 and d["orthogonal_height"] == 0
             and abs(d["x_axis_abscissa"] - 1) < 1e-12 and abs(d["x_axis_ordinate"]) < 1e-12 and d["scale"] == 1)
    return None if ident else d


def kerne() -> int:
    """PF.1 D: Kerne für den ifcopenshell-Iterator (MESSEN_KERNE setzt sie fest, 1 = wie vorher)."""
    if sys.platform == "emscripten":
        return 1
    return max(1, int(os.environ.get("MESSEN_KERNE", 0)) or os.cpu_count() or 1)


#: PF.2 P1: Zwischenspeicher der Netze (nicht im Repo); MESSEN_NETZE setzt den Ordner, "" schaltet ihn ab
NETZE_ORDNER = os.environ.get("MESSEN_NETZE", r"<lokal>/werkzeuge\daten\netze")
#: Triangulierungseinstellungen (gehen in den Schlüssel); NETZE_STAND erhöhen, wenn lade_netze anders rechnet
EINSTELLUNGEN = {"use-world-coords": True}
NETZE_STAND = 1


def netze_schluessel(ifc_pfad: str, gids: set[str]) -> str:
    """PF.2 P1: Schlüssel = Hash der IFC-Datei, ifcopenshell-Version, Einstellungen, Stand von lade_netze, angefragte Elemente."""
    h = hashlib.sha256(Path(ifc_pfad).read_bytes()).hexdigest()
    k = json.dumps({"ifc": h, "ifcopenshell": ifcopenshell.version, "einstellungen": EINSTELLUNGEN, "stand": NETZE_STAND,
                    "elemente": sorted(gids)}, sort_keys=True)
    return h[:16] + "-" + hashlib.sha256(k.encode()).hexdigest()[:16]


def _netze_lesen(z: Path) -> dict[str, Netz] | None:
    try:
        with np.load(z, allow_pickle=False) as d:
            kopf = json.loads(str(d["kopf"]))
            return {g: Netz(g, t, d[f"V{i}"], d[f"F{i}"]) for i, (g, t) in enumerate(kopf)}
    except (OSError, ValueError, KeyError):
        return None  # fehlt oder beschädigt: neu triangulieren


def _netze_schreiben(z: Path, netze: dict[str, Netz]) -> None:
    try:  # schreiben, dann umbenennen (kein halber Zwischenspeicher); ohne Schreibrecht ohne Zwischenspeicher
        z.parent.mkdir(parents=True, exist_ok=True)
        tmp = z.with_name(z.name + f".{os.getpid()}.tmp")
        arr = {"kopf": np.array(json.dumps([[g, n.typ] for g, n in netze.items()]))}
        for i, n in enumerate(netze.values()):
            arr[f"V{i}"], arr[f"F{i}"] = n.V, n.F
        with open(tmp, "wb") as fh:
            np.savez(fh, **arr)
        os.replace(tmp, z)
    except OSError:
        pass


def lade_netze(f: ifcopenshell.file, gids: set[str], ifc_pfad: str | None = None) -> dict[str, Netz]:
    """Dreiecksnetze nur der genannten Elemente (Weltkoordinaten, LV95 nach IfcMapConversion).
    Nur was die Ontologie anfordert, wird trianguliert.
    PF.2 P1: mit ifc_pfad aus dem Zwischenspeicher (Schlüssel netze_schluessel), sonst trianguliert und dort abgelegt."""
    if not gids:
        return {}
    z = Path(NETZE_ORDNER) / f"{netze_schluessel(ifc_pfad, gids)}.npz" if ifc_pfad and NETZE_ORDNER else None
    if z is not None and z.exists():
        n = _netze_lesen(z)
        if n is not None:
            return n
    n = _trianguliere(f, gids)
    if z is not None:
        _netze_schreiben(z, n)
    return n


def _trianguliere(f: ifcopenshell.file, gids: set[str]) -> dict[str, Netz]:
    st = ifcopenshell.geom.settings()
    for k, v in EINSTELLUNGEN.items():
        st.set(k, v)
    mc = _kartenumrechnung(f)
    els = [f.by_guid(g) for g in gids]
    # PF.1 D: nativ mit allen Kernen; die Reihenfolge, in der die Kerne liefern, zählt nicht (unten nach der Nummer in der IFC-Datei
    # sortiert; test_pf1.py Teil D: gleiche Netze, gleiche Reihenfolge wie mit einem Kern). In Pyodide (emscripten) ohne Threads einer.
    it = ifcopenshell.geom.iterator(st, f, kerne(), include=els)
    out: dict[str, Netz] = {}
    if it.initialize():
        while True:
            sh = it.get()
            el = f.by_id(sh.id)
            V = np.array(sh.geometry.verts, dtype=float).reshape(-1, 3)
            F = np.array(sh.geometry.faces, dtype=int).reshape(-1, 3)
            if mc is not None:
                V = np.array([geoloc.xyz2enh(x, y, z, **mc) for x, y, z in V])
            if len(F):
                out[el.GlobalId] = Netz(el.GlobalId, el.is_a(), V, F)
            if not it.next():
                break
    # U.3: feste Reihenfolge nach der Nummer in der IFC-Datei (wie der Messdienst die Baukörper nummeriert)
    return dict(sorted(out.items(), key=lambda t: f.by_guid(t[0]).id()))


def _nz(T: np.ndarray) -> np.ndarray:
    nrm = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    ln = np.linalg.norm(nrm, axis=1)
    return np.where(ln > 0, np.abs(nrm[:, 2]) / np.where(ln > 0, ln, 1), 0.0)


def _baryz(T: np.ndarray, e: float, n: float):
    """Höhen aller Dreiecke, die ein lotrechter Strahl durch (e, n) trifft, und ihre Indizes."""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    v0, v1 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2]
    v2 = np.array([e, n]) - a[:, :2]
    d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
    d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
    den = d00 * d11 - d01 * d01
    ok = np.abs(den) > 1e-12
    with np.errstate(divide="ignore", invalid="ignore"):
        v = (d11 * d20 - d01 * d21) / den
        w = (d00 * d21 - d01 * d20) / den
        u = 1 - v - w
    innen = ok & (u >= -1e-7) & (v >= -1e-7) & (w >= -1e-7)
    z = u[innen] * a[innen, 2] + v[innen] * b[innen, 2] + w[innen] * c[innen, 2]
    return z, np.nonzero(innen)[0]


# ---------------------------------------------------------------------------- Basisoperationen

def op_grundrissprojektion(netze: list[Netz]) -> dict:
    """2D-Grundrissprojektion: Vereinigung der Dreiecke im Grundriss. Gibt Fläche (m²) und WKT (EPSG:2056)."""
    teile = [Polygon(t[:, :2]) for n in netze for t in n.T]
    teile = [p for p in teile if p.is_valid and p.area > 1e-8]
    if not teile:
        return {"ok": False, "grund": "keine Grundfläche"}
    u = shapely.union_all(teile, grid_size=RASTER_VEREINIGUNG_M)
    return {"ok": True, "flaeche": float(u.area), "wkt": u.wkt}


def _oberseite_hoehe(T, nz, ab, e, n):
    z, idx = _baryz(T, e, n)
    keep = nz[idx] >= STEIL_NZ
    if not keep.any():
        return None
    z, idx = z[keep], idx[keep]
    return float((z - ab[idx] / np.maximum(nz[idx], STEIL_NZ)).max())


def op_hoechste_linie_oberseite(netze: list[Netz], abzug: dict[str, float], abstand: float = 0.5,
                                kante_toleranz: float = 0.02, flach_grad: float = 5.0, rand: bool = False) -> dict:
    """Globales Z-Maximum der Oberseite einer Netzgruppe und seine Lage im Grundriss.
    Lage: Linie der höchsten Kanten (First, Hochkante) oder, wenn alle Oberseiten flacher als `flach_grad` sind, die ganze
    Oberseite. Die Oberseite wird je Netz um `abzug` (senkrecht zur Fläche) gesenkt. Gibt z, WKT der Lage und Probepunkte."""
    T = np.concatenate([n.T for n in netze]) if netze else np.zeros((0, 3, 3))
    ab = np.concatenate([np.full(len(n.F), abzug.get(n.gid, 0.0)) for n in netze]) if netze else np.zeros(0)
    if not len(T):
        return {"ok": False, "grund": "keine Netze"}
    nz = _nz(T)
    oben = nz >= STEIL_NZ
    To = T[oben]
    if (nz[oben] >= np.cos(np.radians(flach_grad))).all():
        fl = shapely.union_all([Polygon(t[:, :2]) for t in To if Polygon(t[:, :2]).area > 1e-9], grid_size=RASTER_VEREINIGUNG_M)
        x0, y0, x1, y1 = fl.bounds
        gx, gy = np.meshgrid(np.arange(x0, x1 + abstand, abstand), np.arange(y0, y1 + abstand, abstand))
        pts = [(e, n) for e, n in zip(gx.ravel(), gy.ravel()) if fl.contains(Point(e, n))]
        if rand:  # U.3: auch Punkte auf dem Rand der Fläche im Abstand (wie Messdienst hoechster_teil, Flachdach)
            fl = fl.buffer(0)
            r = fl.exterior if fl.geom_type == "Polygon" else shapely.union_all([g.exterior for g in fl.geoms],
                                                                                 grid_size=RASTER_VEREINIGUNG_M)
            pts += [(q.x, q.y) for q in (r.interpolate(d) for d in np.arange(0, r.length, abstand))]
        lage, art = fl, "Fläche"
    else:
        zmax = To[:, :, 2].max()
        kanten = set()
        for t in To:
            for i, j in ((0, 1), (1, 2), (2, 0)):
                a, b = t[i], t[j]
                if a[2] >= zmax - kante_toleranz and b[2] >= zmax - kante_toleranz and np.hypot(*(a[:2] - b[:2])) > 1e-6:
                    kanten.add(tuple(sorted((tuple(np.round(a[:2], 6)), tuple(np.round(b[:2], 6))))))
        if not kanten:
            s = To.reshape(-1, 3)[To.reshape(-1, 3)[:, 2].argmax()]
            lage, art, pts = Point(s[:2]), "Punkt", [tuple(s[:2])]
        else:
            lage = shapely.union_all([LineString(k) for k in kanten], grid_size=RASTER_VEREINIGUNG_M)
            art = "Linie"
            pts = []
            for g in (list(lage.geoms) if hasattr(lage, "geoms") else [lage]):
                pts += [(q.x, q.y) for q in (g.interpolate(d) for d in np.append(np.arange(0, g.length, abstand), g.length))]
    werte = [(_oberseite_hoehe(T, nz, ab, e, n), e, n) for e, n in pts]
    werte = [w for w in werte if w[0] is not None]
    if not werte:
        return {"ok": False, "grund": "kein Punkt auf der Oberseite"}
    z, e, n = max(werte)
    return {"ok": True, "z": z, "art": art, "wkt": lage.wkt, "punkt": (e, n, z), "probepunkte": [(w[1], w[2]) for w in werte]}


class Terrain:
    """Terrainhöhen aus Punkten [e, n, h] (z. B. Proben des Viewerlaufs, swissALTI3D): linear innen, nächster Punkt aussen."""

    def __init__(self, punkte=None, konstant: float | None = None):
        from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
        self.konstant = konstant
        if konstant is not None:  # eine Höhe überall (Lauf ohne Proben)
            self._lin = None; self._nah = lambda e, n: konstant; self.huelle = Point(0, 0).buffer(1e9)
            return
        P = np.asarray(punkte, dtype=float)
        self._lin = LinearNDInterpolator(P[:, :2], P[:, 2]) if len(P) >= 3 else None
        self._nah = NearestNDInterpolator(P[:, :2], P[:, 2])
        self.huelle = MultiPoint([tuple(x) for x in P[:, :2]]).convex_hull

    def hoehe(self, e, n):
        if self._lin is not None:
            h = float(self._lin(e, n))
            if np.isfinite(h):
                return h
        return float(self._nah(e, n))


def op_flaeche_mit_mindesthoehe(raum: Netz, darueber: list[Netz], mindesthoehe: float, raster: float = 0.25) -> dict:
    """Vertikales Raycasting: Grundfläche des Raumkörpers, über der die nächste Unterseite der Netze `darueber` mindestens
    `mindesthoehe` über dem tiefsten Punkt des Raumkörpers liegt. Rasterzählung (Fläche = Treffer × raster²), dazu die
    ganze Grundfläche zum Vergleich. Kein Baurecht: welche Höhe, sagt der Aufrufer."""
    gr = op_grundrissprojektion([raum])
    if not gr["ok"]:
        return gr
    fl = shapely.from_wkt(gr["wkt"])
    z0, z1 = float(raum.V[:, 2].min()), float(raum.V[:, 2].max())
    T = np.concatenate([n.T for n in darueber]) if darueber else np.zeros((0, 3, 3))
    nz = _nz(T) if len(T) else np.zeros(0)
    T = T[nz >= STEIL_NZ] if len(T) else T
    x0, y0, x1, y1 = fl.bounds
    ja = nein = ohne = 0
    for x in np.arange(x0 + raster / 2, x1, raster):
        for y in np.arange(y0 + raster / 2, y1, raster):
            if not fl.contains(Point(x, y)):
                continue
            z, _ = _baryz(T, x, y) if len(T) else (np.zeros(0), None)
            z = z[(z > z0 + 0.01) & (z <= z1 + 0.3)]
            if not len(z):
                ohne += 1
                continue
            if z.min() - z0 >= mindesthoehe:
                ja += 1
            else:
                nein += 1
    a = raster * raster
    return {"ok": True, "flaeche": ja * a, "flaeche_unter": nein * a, "flaeche_ohne_decke": ohne * a,
            "grundflaeche": gr["flaeche"], "wkt": gr["wkt"]}


def _beruehrende_schliessen(polys: list, b: float) -> list:
    """Teile ohne eigenes Loch (offene Wandzüge), die höchstens `b` auseinander liegen, zu einem Teil verbinden, wenn sie zusammen
    einen Ring bilden (z. B. zwei L-förmige Wandzüge, die sich nur an den Ecken berühren, M3 Dürnten UG). Verbunden wird über
    Puffer +b, äusserer Ring, Puffer -b (Gehrung). Teile mit eigenem Loch (geschlossene Ringe, z. B. ein anliegender Anbau)
    bleiben, wie sie sind."""
    if b <= 0 or len(polys) < 2:
        return polys
    offen = [p for p in polys if not p.interiors]
    rest = [p for p in polys if p.interiors]
    if len(offen) < 2:
        return polys
    gruppen = shapely.union_all([p.buffer(b / 2, join_style=2) for p in offen])
    out = list(rest)
    for gr in getattr(gruppen, "geoms", [gruppen]):
        glieder = [p for p in offen if gr.intersects(p)]
        if len(glieder) < 2:
            out.extend(glieder)
            continue
        dick = shapely.union_all([p.buffer(b, join_style=2) for p in glieder])
        if dick.geom_type != "Polygon" or not dick.interiors:
            out.extend(glieder)  # zusammen kein Ring: nichts verbinden
            continue
        ring = Polygon(dick.exterior).buffer(-b, join_style=2)
        loecher = [i for i in dick.interiors]
        out.append(Polygon(ring.exterior, loecher) if ring.geom_type == "Polygon" else ring)
    return out


def op_fassadenflucht(netze: list[Netz], schliessen: float, vereinfachen: float, mindestflaeche: float,
                      beruehrung: float = 0.0) -> dict:
    """Ringe der Vereinigung aller Dreiecke im Grundriss (Verfahren wie Messdienst baukoerper_umrisse, innere_ringe, 03cb595):
    jedes Teil der Vereinigung -> äusserer Ring, morphologisch geschlossen (Puffer +s/-s, Gehrung), vereinfacht; Ringe unter
    `mindestflaeche` fallen weg. "aussen" = in keinem anderen Ring enthalten, "innen" = in einem anderen enthalten.
    Welche Netze (z. B. Aussenwände) und welche Zahlen, sagt das Rezept in der Ontologie. `beruehrung` > 0: offene Teile, die
    sich höchstens so nah kommen und zusammen einen Ring bilden, werden vorher verbunden (_beruehrende_schliessen)."""
    teile = [Polygon(t[:, :2]) for n in netze for t in n.T]
    teile = [p for p in teile if p.area > 1e-8]
    if not teile:
        return {"ok": False, "grund": "keine Dreiecke", "aussen": [], "innen": []}
    u = shapely.union_all(teile, grid_size=RASTER_VEREINIGUNG_M)
    polys = [u] if u.geom_type == "Polygon" else [g for g in getattr(u, "geoms", []) if g.geom_type == "Polygon"]
    polys = _beruehrende_schliessen(polys, beruehrung)
    geschlossen = [Polygon(p.exterior).buffer(schliessen, join_style=2).buffer(-schliessen, join_style=2) for p in polys]
    # 008.R: vor dem Vereinfachen beginnt der Ring an einem festen Punkt, sonst hängt das Ergebnis von der
    # Reihenfolge der Dreiecke ab (Bericht 9.9, M2 Richterswil 16.8 mm); gleiche Regel wie Messdienst ring_ab_festem_punkt.
    ringe = [(ring_ab_festem_punkt(g) if g.geom_type == "Polygon" else g).simplify(vereinfachen) for g in geschlossen]
    ringe = [r for r in ringe if r.geom_type == "Polygon" and r.area >= mindestflaeche]
    innen_i = {i for i, r in enumerate(ringe) if any(j != i and o.buffer(0.01).contains(r) for j, o in enumerate(ringe))}
    return {"ok": True, "aussen": [r for i, r in enumerate(ringe) if i not in innen_i],
            "innen": [r for i, r in enumerate(ringe) if i in innen_i]}


def op_dachprojektion(netze: list[Netz], traeger: list[Netz], ausser: list[Polygon], abstand: float, toleranz: float,
                      mindestflaeche: float) -> dict:
    """Umrisse aus der Projektion von Netzen (U.3; Verfahren wie Messdienst dach_baukoerper, 5d10120): ein Netz zählt, wenn der
    Schwerpunkt seiner Projektion in keinem der Polygone `ausser` (+0.01 m) liegt und ein Netz aus `traeger` mit Mittelpunkt
    in der Projektion + `abstand` oben höchstens `toleranz` von seiner Unterseite endet. Sich schneidende Projektionen
    werden vereinigt; Teile unter `mindestflaeche` und Mehrfachpolygone fallen weg. Ergebnis: Liste (Umriss, GUIDs)."""
    kand = []
    for d in netze:
        pr = shapely.union_all([p for p in (Polygon(t[:, :2]) for t in d.T) if p.area > 1e-9],
                               grid_size=RASTER_VEREINIGUNG_M).buffer(0)
        if pr.is_empty or any(u.buffer(0.01).contains(pr.centroid) for u in ausser):
            continue
        unten = float(d.V[:, 2].min())
        if any(pr.buffer(abstand).contains(Point(t.V[:, :2].mean(0))) and abs(float(t.V[:, 2].max()) - unten) <= toleranz
               for t in traeger):
            kand.append((pr, [d.gid]))
    out: list[tuple] = []
    for pr, ds in kand:
        for i, (q, dq) in enumerate(out):
            if q.intersects(pr):
                out[i] = (shapely.union_all([q, pr], grid_size=RASTER_VEREINIGUNG_M).buffer(0), dq + ds)
                break
        else:
            out.append((pr, ds))
    return {"ok": True, "koerper": [(ring_ab_festem_punkt(Polygon(p.exterior)), sorted(ds)) for p, ds in out
                                     if p.geom_type == "Polygon" and p.area >= mindestflaeche]}


def ring_ab_festem_punkt(p: Polygon) -> Polygon:
    """Dasselbe Polygon, der äussere Ring beginnt beim Eckpunkt mit dem kleinsten e, bei Gleichstand dem kleinsten n;
    die Orientierung bleibt (008.R, wie Messdienst geometrie.ring_ab_festem_punkt, f39fed7)."""
    k = list(p.exterior.coords)[:-1]
    if not k:
        return p
    i = min(range(len(k)), key=lambda j: (k[j][0], k[j][1]))
    k = k[i:] + k[:i]
    return Polygon(k + [k[0]])


def seiten(umriss: Polygon) -> list[LineString]:
    """Seiten des äusseren Rings, in seiner Reihenfolge (wie Messdienst seiten)."""
    k = list(umriss.exterior.coords)
    return [LineString([k[i], k[i + 1]]) for i in range(len(k) - 1) if LineString([k[i], k[i + 1]]).length > 1e-6]


# ---------------------------------------------------------------------------- Höhenraster (2.5D), Bauvolumen über Boden
# Verfahren wie Viewer lib/geo/bauvolumen.ts (rasterizeTop, markiereZellen, findeOffeneTeile; Stand ifc-zu-graph-nachtrag),
# damit die Werte vergleichbar sind: Zellweite = min(zelle_max, max(zelle_min, grösste Ausdehnung / zellen_max)); Boden je
# Zellmitte. Abweichung vom Viewer (U.4l, Projektteam 24.11.2026: Fehler im Baustein): die Höhe einer Zelle ist die höchste
# Stelle an ihrer Mitte (Mittelpunktregel), ohne die abgetasteten Kanten; die Kanten hoben Zellen, deren Mitte ausserhalb des
# Körpers liegt, und zählten am Rand eine Zelle mehr (Quader 10 x 8 x 6 m: 490.86 statt 480 m³). Die Maske der Abschlüsse
# tastet die Kanten weiter ab (dünne Teile).

@dataclass
class Hoehenraster:
    oben: np.ndarray    # (ny, nx) höchste Stelle je Zelle; Boden, wo nichts ist
    boden: np.ndarray   # (ny, nx) Boden an der Zellmitte
    e0: float
    n0: float
    zelle: float

    @property
    def form(self):
        return self.oben.shape

    def zellnr(self, e, n):
        ny, nx = self.form
        i = np.clip(np.floor((np.asarray(e) - self.e0) / self.zelle).astype(int), 0, nx - 1)
        j = np.clip(np.floor((np.asarray(n) - self.n0) / self.zelle).astype(int), 0, ny - 1)
        return j, i

    def zellnr_zahl(self, e: float, n: float) -> tuple[int, int]:
        """PF.1 C: wie zellnr für eine einzelne Stelle, ohne numpy (math.floor, dann an den Rand geklemmt); test_pf1.py Teil C."""
        ny, nx = self.form
        return (min(max(math.floor((n - self.n0) / self.zelle), 0), ny - 1),
                min(max(math.floor((e - self.e0) / self.zelle), 0), nx - 1))


#: PF.2 P2: Zellen je Stück beim Rastern (Speicher)
STUECK_ZELLEN = 2_000_000


def _rastere(T: np.ndarray, r: Hoehenraster, boden_fn, ziel: np.ndarray, hoehe: bool) -> None:
    """Dreiecke T (m,3,3) ins Raster: hoehe=True hebt `ziel` auf die höchste Stelle an den Zellmitten, sonst setzt es 1 an den
    Zellmitten und entlang der Kanten. Dreiecke ganz unter dem Boden (am Schwerpunkt) fallen weg.
    PF.1 C: gleiche Rechnung wie vorher, die Kanten aber für alle Dreiecke auf einmal und die Zellnummern der Ecken mit
    zellnr_zahl statt zellnr (vorher 171 000 Aufrufe mit np.clip bei M0); test_pf1.py vergleicht mit der alten Fassung."""
    if len(T) == 0:
        return
    s = T.mean(1)
    T = T[T[:, :, 2].max(1) > boden_fn(s[:, 0], s[:, 1])]
    ny, nx = r.form
    flach = ziel.reshape(-1)
    if not hoehe and len(T):  # Kanten a-b, b-c, c-a je Dreieck, in Schritten von höchstens einer halben Zelle
        A, B = T[:, [0, 1, 2], :2].reshape(-1, 2), T[:, [1, 2, 0], :2].reshape(-1, 2)
        st = np.maximum(1, np.ceil(np.hypot(B[:, 0] - A[:, 0], B[:, 1] - A[:, 1]) / (r.zelle * 0.5)).astype(int))
        k = np.arange(int((st + 1).sum())) - np.repeat(np.cumsum(st + 1) - (st + 1), st + 1)
        f = k / np.repeat(st, st + 1)
        A, B = np.repeat(A, st + 1, axis=0), np.repeat(B, st + 1, axis=0)
        j, i = r.zellnr(A[:, 0] + (B[:, 0] - A[:, 0]) * f, A[:, 1] + (B[:, 1] - A[:, 1]) * f)
        flach[j * nx + i] = 1
    # PF.2 P2: das Innere aller Dreiecke auf einmal (vorher je Dreieck meshgrid, M0: 27 000-mal); gleiche Formeln Element für Element,
    # in Stücken von höchstens STUECK_ZELLEN Zellen. np.maximum.at und das Setzen von 1 hängen nicht von der Reihenfolge ab.
    if not len(T):
        return
    ax, ay, az = T[:, 0, 0], T[:, 0, 1], T[:, 0, 2]
    bx, by, bz = T[:, 1, 0], T[:, 1, 1], T[:, 1, 2]
    cx, cy, cz = T[:, 2, 0], T[:, 2, 1], T[:, 2, 2]
    det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    gut = ~(np.abs(det) < 1e-9)

    def zi(v):  # wie zellnr_zahl, für Arrays
        return np.minimum(np.maximum(np.floor((v - r.e0) / r.zelle).astype(int), 0), nx - 1)

    def zj(v):
        return np.minimum(np.maximum(np.floor((v - r.n0) / r.zelle).astype(int), 0), ny - 1)
    i0, i1 = zi(np.minimum(np.minimum(ax, bx), cx)), zi(np.maximum(np.maximum(ax, bx), cx))
    j0, j1 = zj(np.minimum(np.minimum(ay, by), cy)), zj(np.maximum(np.maximum(ay, by), cy))
    ni, nj = i1 - i0 + 1, j1 - j0 + 1
    idx = np.flatnonzero(gut)
    zellen = (ni * nj)[idx]
    summe = np.cumsum(zellen)
    start = 0
    while start < len(idx):
        basis = int(summe[start - 1]) if start else 0
        ende = max(int(np.searchsorted(summe, basis + STUECK_ZELLEN, side="right")), start + 1)
        t = idx[start:ende]
        start = ende
        c = (ni * nj)[t]
        w = np.repeat(np.arange(len(t)), c)
        o = np.arange(int(c.sum())) - np.repeat(np.cumsum(c) - c, c)
        tw = t[w]
        II = i0[tw] + o % ni[tw]
        JJ = j0[tw] + o // ni[tw]
        PE = r.e0 + (II + 0.5) * r.zelle
        PN = r.n0 + (JJ + 0.5) * r.zelle
        Ax, Ay, Bx, By, Cx, Cy, D = ax[tw], ay[tw], bx[tw], by[tw], cx[tw], cy[tw], det[tw]
        l1 = ((By - Cy) * (PE - Cx) + (Cx - Bx) * (PN - Cy)) / D
        l2 = ((Cy - Ay) * (PE - Cx) + (Ax - Cx) * (PN - Cy)) / D
        l3 = 1 - l1 - l2
        ok = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
        k = (JJ * nx + II)[ok]
        if hoehe:
            np.maximum.at(flach, k, (l1 * az[tw] + l2 * bz[tw] + l3 * cz[tw])[ok])
        else:
            flach[k] = 1


def op_hoehenraster(T: np.ndarray, boden_fn, zelle_min: float, zelle_max: float, zellen_max: float) -> Hoehenraster | None:
    """Höhenraster der Dreiecke T (m,3,3) über dem Boden boden_fn(e, n) (Arrays). None, wenn nichts über den Boden reicht."""
    V = T.reshape(-1, 3)
    W = V[V[:, 2] > boden_fn(V[:, 0], V[:, 1])]
    if len(W) == 0:
        return None
    e0, e1, n0, n1 = W[:, 0].min(), W[:, 0].max(), W[:, 1].min(), W[:, 1].max()
    zelle = min(zelle_max, max(zelle_min, max(max(e1 - e0, 1e-6), max(n1 - n0, 1e-6)) / zellen_max))
    nx = max(1, int(np.ceil((e1 - e0) / zelle)) + 1)
    ny = max(1, int(np.ceil((n1 - n0) / zelle)) + 1)
    PE, PN = np.meshgrid(e0 + (np.arange(nx) + 0.5) * zelle, n0 + (np.arange(ny) + 0.5) * zelle)
    b = boden_fn(PE.ravel(), PN.ravel()).reshape(ny, nx)
    r = Hoehenraster(b.copy(), b, float(e0), float(n0), float(zelle))
    _rastere(T, r, boden_fn, r.oben, True)
    return r


def op_rastermaske(T: np.ndarray, r: Hoehenraster, boden_fn) -> np.ndarray | None:
    """Zellen, die ein Dreieck aus T über dem Boden berührt (Kanten und Inneres); None ohne solche Dreiecke."""
    m = np.zeros(r.form, dtype=np.uint8)
    _rastere(T, r, boden_fn, m, False)
    return m if m.any() else None


def op_ueberdeckte_teile(r: Hoehenraster, maske: np.ndarray) -> tuple[np.ndarray, int, np.ndarray, np.ndarray]:
    """Zusammenhängende Zellen über dem Boden ohne Maske (4 Nachbarn), je Teil die Zahl der Randkanten und davon an der Maske.
    Rand = Gitterrand, Maske oder Boden daneben. Ergebnis: Nummern (0 = kein Teil), Anzahl, kanten[1..], an_maske[1..]."""
    from scipy import ndimage
    ueber = (r.oben - r.boden) > 0
    frei = ueber & (maske == 0)
    nr, n = ndimage.label(frei, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
    kanten = np.zeros(n + 1, dtype=np.int64)
    an = np.zeros(n + 1, dtype=np.int64)
    ny, nx = r.form
    for dj, di in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        # Nachbar jeder Zelle; ausserhalb des Gitters = Rand ohne Maske
        nb_m = np.zeros((ny, nx), dtype=bool)
        nb_u = np.zeros((ny, nx), dtype=bool)
        aus = np.ones((ny, nx), dtype=bool)
        js, je = max(0, -dj), ny - max(0, dj)
        is_, ie = max(0, -di), nx - max(0, di)
        nb_m[js:je, is_:ie] = maske[js + dj:je + dj, is_ + di:ie + di] != 0
        nb_u[js:je, is_:ie] = ueber[js + dj:je + dj, is_ + di:ie + di]
        aus[js:je, is_:ie] = False
        rand = frei & (aus | nb_m | ~nb_u)
        kanten += np.bincount(nr[rand], minlength=n + 1)
        an += np.bincount(nr[frei & nb_m & ~aus], minlength=n + 1)
    return nr, n, kanten, an


def zellen_polygon(r: Hoehenraster, sel: np.ndarray):
    """Vereinigung der Zellen sel (bool, Form wie das Raster) als Polygon(e)."""
    j, i = np.nonzero(sel)
    e = r.e0 + i * r.zelle
    n = r.n0 + j * r.zelle
    return shapely.union_all(shapely.box(e, n, e + r.zelle, n + r.zelle), grid_size=RASTER_VEREINIGUNG_M)
