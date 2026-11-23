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


def lade_netze(f: ifcopenshell.file, gids: set[str]) -> dict[str, Netz]:
    """Dreiecksnetze nur der genannten Elemente (Weltkoordinaten, LV95 nach IfcMapConversion).
    Nur was die Ontologie anfordert, wird trianguliert."""
    if not gids:
        return {}
    st = ifcopenshell.geom.settings()
    st.set("use-world-coords", True)
    mc = _kartenumrechnung(f)
    els = [f.by_guid(g) for g in gids]
    it = ifcopenshell.geom.iterator(st, f, include=els)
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
    return out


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


def op_schichtdicke_oben(f: ifcopenshell.file, gid: str, muster: list[str]) -> dict:
    """Dicke der obersten Materialschichten, deren Schicht- oder Materialname eines der Muster enthält (klein, Teilwort),
    von oben bis zur ersten anderen Schicht. Richtung nach IfcMaterialLayerSetUsage.DirectionSense; liegt das Muster nur am
    anderen Ende, wird dieses genommen und gemeldet (wie Messdienst `eindeckung`)."""
    el = f.by_guid(gid)
    usage = None
    for r in getattr(el, "HasAssociations", []) or []:
        if r.is_a("IfcRelAssociatesMaterial"):
            usage = r.RelatingMaterial
    if usage is None:
        return {"ok": False, "dicke": 0.0, "grund": "kein Material"}
    ls = usage.ForLayerSet if usage.is_a("IfcMaterialLayerSetUsage") else usage if usage.is_a("IfcMaterialLayerSet") else None
    if ls is None or not ls.MaterialLayers:
        return {"ok": False, "dicke": 0.0, "grund": "keine Schichten"}
    sch = list(ls.MaterialLayers)
    if usage.is_a("IfcMaterialLayerSetUsage") and usage.DirectionSense == "POSITIVE":
        sch = sch[::-1]
    m = [x.lower() for x in muster]

    def passt(s):
        t = ((getattr(s, "Name", None) or "") + " " + ((s.Material.Name if s.Material else "") or "")).lower()
        return any(k in t for k in m)

    def ab(folge):
        d, namen = 0.0, []
        for s in folge:
            if not passt(s):
                break
            d += float(s.LayerThickness or 0)
            namen.append(getattr(s, "Name", None) or (s.Material.Name if s.Material else ""))
        return d, namen

    d, namen = ab(sch)
    hinweis = None
    if not namen:
        d2, n2 = ab(sch[::-1])
        if n2:
            d, namen, hinweis = d2, n2, "Schichtrichtung widerspricht dem Aufbau: anderes Ende genommen"
    return {"ok": True, "dicke": d, "schichten": namen, "hinweis": hinweis}


def _oberseite_hoehe(T, nz, ab, e, n):
    z, idx = _baryz(T, e, n)
    keep = nz[idx] >= STEIL_NZ
    if not keep.any():
        return None
    z, idx = z[keep], idx[keep]
    return float((z - ab[idx] / np.maximum(nz[idx], STEIL_NZ)).max())


def op_hoechste_linie_oberseite(netze: list[Netz], abzug: dict[str, float], abstand: float = 0.5,
                                kante_toleranz: float = 0.02, flach_grad: float = 5.0) -> dict:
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


def op_terrain_minimum(terrain: Terrain, punkte: list[tuple[float, float]], lage_wkt: str | None = None) -> dict:
    """Tiefster Terrainpunkt unter den gegebenen Grundrisspunkten (lotrecht darunter). Meldet, ob die Terrainpunkte die Lage
    abdecken."""
    if not punkte:
        return {"ok": False, "grund": "keine Punkte"}
    h, e, n = min((terrain.hoehe(e, n), e, n) for e, n in punkte)
    deckt = True
    if lage_wkt:
        deckt = terrain.huelle.buffer(1e-6).contains(shapely.from_wkt(lage_wkt).buffer(0.01))
    return {"ok": True, "z": h, "punkt": (e, n, h), "deckt": deckt}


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


def op_fassadenflucht(netze: list[Netz], schliessen: float, vereinfachen: float, mindestflaeche: float) -> dict:
    """Ringe der Vereinigung aller Dreiecke im Grundriss (Verfahren wie Messdienst baukoerper_umrisse, innere_ringe, 03cb595):
    jedes Teil der Vereinigung -> äusserer Ring, morphologisch geschlossen (Puffer +s/-s, Gehrung), vereinfacht; Ringe unter
    `mindestflaeche` fallen weg. "aussen" = in keinem anderen Ring enthalten, "innen" = in einem anderen enthalten.
    Welche Netze (z. B. Aussenwände) und welche Zahlen, sagt das Rezept in der Ontologie."""
    teile = [Polygon(t[:, :2]) for n in netze for t in n.T]
    teile = [p for p in teile if p.area > 1e-8]
    if not teile:
        return {"ok": False, "grund": "keine Dreiecke", "aussen": [], "innen": []}
    u = shapely.union_all(teile, grid_size=RASTER_VEREINIGUNG_M)
    polys = [u] if u.geom_type == "Polygon" else [g for g in getattr(u, "geoms", []) if g.geom_type == "Polygon"]
    geschlossen = [Polygon(p.exterior).buffer(schliessen, join_style=2).buffer(-schliessen, join_style=2) for p in polys]
    # 008.R: vor dem Vereinfachen beginnt der Ring an einem festen Punkt, sonst hängt das Ergebnis von der
    # Reihenfolge der Dreiecke ab (Bericht 9.9, M2 Richterswil 16.8 mm); gleiche Regel wie Messdienst ring_ab_festem_punkt.
    ringe = [(ring_ab_festem_punkt(g) if g.geom_type == "Polygon" else g).simplify(vereinfachen) for g in geschlossen]
    ringe = [r for r in ringe if r.geom_type == "Polygon" and r.area >= mindestflaeche]
    innen_i = {i for i, r in enumerate(ringe) if any(j != i and o.buffer(0.01).contains(r) for j, o in enumerate(ringe))}
    return {"ok": True, "aussen": [r for i, r in enumerate(ringe) if i not in innen_i],
            "innen": [r for i, r in enumerate(ringe) if i in innen_i]}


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


#: Verzeichnis für den Dispatcher: Name der Operation in der Ontologie (bk:…) → Funktion.
OPERATIONEN = {
    "Grundrissprojektion": op_grundrissprojektion,
    "SchichtdickeOben": op_schichtdicke_oben,
    "HoechsteLinieOberseite": op_hoechste_linie_oberseite,
    "TerrainMinimum": op_terrain_minimum,
    "FlaecheMitMindesthoehe": op_flaeche_mit_mindesthoehe,
    "Fassadenflucht": op_fassadenflucht,
}
