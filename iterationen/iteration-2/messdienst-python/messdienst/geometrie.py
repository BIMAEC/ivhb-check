"""Geometry of the measuring service: IFC -> triangles in LV95 (IfcOpenShell), Fassadenflucht, roof height at a plan point.

Everything here is pure geometry without terrain. Coordinates: E, N, H in metres (LV95 / LN02 as the model states them);
the IfcMapConversion is applied when the model has one (most models carry absolute placements and an identity conversion).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
import shapely
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.element as ue
import ifcopenshell.util.geolocation as geoloc
from shapely.geometry import Polygon, LineString, Point

#: Element types whose geometry is not part of the building body.
NICHT_BAUKOERPER = {"IfcSpace", "IfcOpeningElement", "IfcSite", "IfcAnnotation", "IfcVirtualElement", "IfcGrid", "IfcBuildingElementProxy"}
#: Minimum rise of the roof along a facade side to call that side gable-sided (same value as the viewer, GABLE_MIN_RISE_M).
GIEBEL_MIN_ANSTIEG_M = 0.75
#: Simplification of the outline (m): removes vertices of the wall-triangle union that lie on a straight side.
UMRISS_VEREINFACHUNG_M = 0.05
#: Closing of the outline (m): fills notches at wall joints narrower than twice this value.
UMRISS_SCHLIESSEN_M = 0.05
#: Smaller rings are wall pieces, not building bodies (m²).
MIN_BAUKOERPER_M2 = 5.0
#: Sides shorter than this are steps of the outline (wall ends, re-entrant corners), not facades of their own (m). Own assumption.
MIN_SEITE_M = 1.0
#: Grid of every union in plan (m). GEOS 3.12 (Shapely in Pyodide) aborts the exact union of the wall triangles with
#: «TopologyException: found non-noded intersection», which there kills the whole interpreter; on a 1-µm grid it does not.
#: Natively the values stay the same (decision Projektteam 2026-11-20, «2 passt»; docs/bestandsaufnahme-d/teilen-betrieb.md 10.3).
VEREINIGUNG_RASTER_M = 1e-6
#: Start the ring at a fixed vertex before Douglas-Peucker (decision 008.R, Projektteam 2026-11-23): the vertex with the smallest
#: e, on a tie the smallest n. The simplification keeps the start vertex, so without it two programs with the same union can
#: keep different corners (M2 Richterswil: one corner 16.8 mm apart). Same rule in the dispatcher (Prüfarchitektur).
RING_FESTER_START = True
#: A roof outside every wall outline is a building body of its own (decision M.3, Projektteam 2026-11-23: garage and carport) when a
#: wall or column below it ends within this of the roof's underside (it carries the roof; a canopy on the house walls does not). Own assumption.
TRAG_TOLERANZ_M = 0.05


def vereinige(geometrien):
    """Union of shapely geometries on the grid VEREINIGUNG_RASTER_M (instead of shapely.ops.unary_union)."""
    return shapely.union_all(list(geometrien), grid_size=VEREINIGUNG_RASTER_M)


@dataclass
class Netz:
    """Triangles of one element in LV95: V (n,3), F (m,3)."""
    gid: str
    typ: str
    name: str | None
    V: np.ndarray
    F: np.ndarray
    predefined: str | None = None


@dataclass
class Modell:
    pfad: str
    datei: ifcopenshell.file
    kern: str
    netze: dict[str, Netz] = field(default_factory=dict)

    def von_typ(self, *typen: str) -> list[Netz]:
        return [n for n in self.netze.values() if n.typ in typen]


def _kartenumrechnung(f: ifcopenshell.file):
    """Parameters of the IfcMapConversion (identity without one)."""
    mc = f.by_type("IfcMapConversion")
    if not mc:
        return None
    m = mc[0]
    return dict(
        eastings=float(m.Eastings or 0.0),
        northings=float(m.Northings or 0.0),
        orthogonal_height=float(m.OrthogonalHeight or 0.0),
        x_axis_abscissa=float(m.XAxisAbscissa if m.XAxisAbscissa is not None else 1.0),
        x_axis_ordinate=float(m.XAxisOrdinate if m.XAxisOrdinate is not None else 0.0),
        scale=float(m.Scale if m.Scale is not None else 1.0),
    )


def _nach_lv95(V: np.ndarray, mc: dict | None) -> np.ndarray:
    if mc is None or (mc["eastings"] == 0 and mc["northings"] == 0 and mc["orthogonal_height"] == 0
                      and abs(mc["x_axis_abscissa"] - 1) < 1e-12 and abs(mc["x_axis_ordinate"]) < 1e-12 and mc["scale"] == 1):
        return V
    out = np.empty_like(V)
    for i, (x, y, z) in enumerate(V):
        out[i] = geoloc.xyz2enh(x, y, z, **mc)
    return out


def lade(pfad: str, kern: str = "opencascade") -> Modell:
    """Read the IFC and triangulate every element with the chosen geometry library (opencascade, cgal, ...)."""
    f = ifcopenshell.open(pfad)
    st = ifcopenshell.geom.settings()
    st.set("use-world-coords", True)
    mc = _kartenumrechnung(f)
    modell = Modell(pfad=pfad, datei=f, kern=kern)
    it = ifcopenshell.geom.iterator(st, f, geometry_library=kern)
    if it.initialize():
        while True:
            sh = it.get()
            el = f.by_id(sh.id)
            V = np.array(sh.geometry.verts, dtype=float).reshape(-1, 3)
            F = np.array(sh.geometry.faces, dtype=int).reshape(-1, 3)
            if len(F):
                modell.netze[el.GlobalId] = Netz(el.GlobalId, el.is_a(), el.Name, _nach_lv95(V, mc), F,
                                                 getattr(el, "PredefinedType", None))
            if not it.next():
                break
    return modell


def ist_aussenwand(modell: Modell, gid: str) -> bool:
    el = modell.datei.by_guid(gid)
    return bool(ue.get_psets(el).get("Pset_WallCommon", {}).get("IsExternal"))


def baukoerper_umrisse(modell: Modell) -> list[Polygon]:
    """Fassadenflucht in plan: the outer ring of the union of the external walls' triangles, one polygon per building body.

    Assumption: the external walls (Pset_WallCommon.IsExternal) form the facade; projecting edges (balconies) do not count.
    """
    ringe = _ringe(modell)
    return [r for r in ringe if not any(o is not r and o.buffer(0.01).contains(r) for o in ringe)]


def innere_ringe(modell: Modell) -> list[Polygon]:
    """Rings of external walls inside a building body's outline: set-back storeys (Attika) or courtyard walls."""
    ringe = _ringe(modell)
    return [r for r in ringe if any(o is not r and o.buffer(0.01).contains(r) for o in ringe)]


def dach_baukoerper(modell: Modell, umrisse: list[Polygon], daecher: list[Netz]) -> list[tuple[Polygon, list[Netz]]]:
    """Building bodies without a closed wall outline (open garage, carport; decision M.3): roofs whose plan lies outside every
    wall outline and that are carried by a wall or column ending at their underside. Overlapping roofs form one body.
    Assumption (open question, § 258 Abs. 3 PBG): the outline is the projection of the roof."""
    trag = modell.von_typ("IfcColumn", "IfcWall", "IfcWallStandardCase")
    kand = []
    for d in daecher:
        pr = vereinige([Polygon(t[:, :2]) for t in d.V[d.F] if Polygon(t[:, :2]).area > 1e-9]).buffer(0)
        if pr.is_empty or any(u.buffer(0.01).contains(pr.centroid) for u in umrisse):
            continue
        unten = float(d.V[:, 2].min())
        if any(pr.buffer(0.3).contains(Point(t.V[:, :2].mean(0))) and abs(float(t.V[:, 2].max()) - unten) <= TRAG_TOLERANZ_M for t in trag):
            kand.append((pr, [d]))
    out: list[tuple[Polygon, list[Netz]]] = []
    for pr, ds in kand:
        for i, (q, dq) in enumerate(out):
            if q.intersects(pr):
                out[i] = (vereinige([q, pr]).buffer(0), dq + ds)
                break
        else:
            out.append((pr, ds))
    return [(ring_ab_festem_punkt(Polygon(p.exterior)), ds) for p, ds in out if p.geom_type == "Polygon" and p.area >= MIN_BAUKOERPER_M2]


def ring_ab_festem_punkt(p: Polygon) -> Polygon:
    """The same polygon, its outer ring starting at the vertex with the smallest e (tie: smallest n); orientation kept."""
    k = list(p.exterior.coords)[:-1]
    if not k:
        return p
    i = min(range(len(k)), key=lambda j: (k[j][0], k[j][1]))
    k = k[i:] + k[:i]
    return Polygon(k + [k[0]])


def _ringe(modell: Modell) -> list[Polygon]:
    teile = []
    for n in modell.von_typ("IfcWall", "IfcWallStandardCase", "IfcCurtainWall"):
        if not ist_aussenwand(modell, n.gid):
            continue
        for tri in n.F:
            p = Polygon(n.V[tri][:, :2])
            if p.area > 1e-8:
                teile.append(p)
    if not teile:
        return []
    u = vereinige(teile)
    polys = [u] if u.geom_type == "Polygon" else list(u.geoms)
    # closing removes notches at wall joints (wall ends sticking out by a few cm), then straight sides are simplified
    geschlossen = [Polygon(p.exterior).buffer(UMRISS_SCHLIESSEN_M, join_style=2).buffer(-UMRISS_SCHLIESSEN_M, join_style=2) for p in polys]
    if RING_FESTER_START:
        geschlossen = [ring_ab_festem_punkt(g) if g.geom_type == "Polygon" else g for g in geschlossen]
    ringe = [g.simplify(UMRISS_VEREINFACHUNG_M) for g in geschlossen]
    # a ring inside another one is a set-back storey (Attika) or an inner courtyard wall, not a building body of its own
    return [r for r in ringe if r.geom_type == "Polygon" and r.area >= MIN_BAUKOERPER_M2]


def dachnetze(modell: Modell) -> list[Netz]:
    """The roof construction: IfcRoof, IfcSlab ROOF, and parts aggregated in an IfcRoof."""
    out = []
    for n in modell.netze.values():
        if n.typ == "IfcRoof" or (n.typ == "IfcSlab" and n.predefined == "ROOF"):
            out.append(n)
            continue
        el = modell.datei.by_guid(n.gid)
        if any(r.RelatingObject.is_a("IfcRoof") for r in getattr(el, "Decomposes", []) or []):
            out.append(n)
    return out


#: Layer names (lower case, substring) that count as roof covering, not as roof construction (decisions Projektteam 2026-11-19:
#: «dacheindekcung gehört nicht dazu», «bitumen auch abziehen»). Removed from the top down until the first other layer.
#: To be kept equal to the viewer (lib/geo/eindeckung.ts).
EINDECKUNG_NAMEN = ("ziegel", "kies", "schiefer", "blech", "eternit", "faserzement", "substrat", "begrünung", "begruenung",
                    "vlies", "flies", "lattung", "luftschicht", "hinterlüftung", "hinterlueftung",
                    "bitumen", "abdichtung", "dachhaut", "dachbahn")


def _ist_eindeckung(s) -> bool:
    # layer name (IFC4) or material name; "Dachdeckung" alone is no pattern ("Dachdeckung - Holz" is construction)
    name = getattr(s, "Name", None) or ""
    mat = (s.Material.Name if s.Material else "") or ""
    return any(k in (name + " " + mat).lower() for k in EINDECKUNG_NAMEN)


def _abziehen(schichten) -> tuple[float, list[str]]:
    dicke, namen = 0.0, []
    for s in schichten:
        if not _ist_eindeckung(s):
            break
        dicke += float(s.LayerThickness or 0.0)
        namen.append(getattr(s, "Name", None) or (s.Material.Name if s.Material else "") or "")
    return dicke, namen


def eindeckung(modell: Modell, gid: str) -> tuple[float | None, list[str], str | None]:
    """Thickness of the roof covering on top of a roof element (perpendicular to the roof face), the layer names removed and a
    hint. Thickness `None` when the element has no layer set (then the upper face is used and the result says so).

    Which end is on top: DirectionSense NEGATIVE means the first layer, POSITIVE the last (IfcMaterialLayerSetUsage).
    When that end carries no covering but the other end does, the other end is taken and the hint says so: in the test models
    (Revit export) the flat roof M1 has POSITIVE with the bitumen sheet first and the concrete last, which cannot be the top."""
    el = modell.datei.by_guid(gid)
    usage = None
    for r in getattr(el, "HasAssociations", []) or []:
        if r.is_a("IfcRelAssociatesMaterial"):
            usage = r.RelatingMaterial
    if usage is None:
        return None, [], None
    ls = usage.ForLayerSet if usage.is_a("IfcMaterialLayerSetUsage") else usage if usage.is_a("IfcMaterialLayerSet") else None
    if ls is None or not ls.MaterialLayers:
        return None, [], None
    schichten = list(ls.MaterialLayers)
    if usage.is_a("IfcMaterialLayerSetUsage") and usage.DirectionSense == "POSITIVE":
        schichten = schichten[::-1]
    dicke, namen = _abziehen(schichten)
    if not namen:
        d2, n2 = _abziehen(schichten[::-1])
        if n2:
            return d2, n2, "Schichtrichtung widerspricht dem Aufbau: Eindeckung am anderen Ende der Schichtfolge genommen"
    return dicke, namen, None


#: Faces with |n_z| below this are edge faces of the slab, not its upper face (agreed with the viewer, «MA: Ontologie» 19.11.).
STEIL_NZ = 0.2


class Dach:
    """Upper surface of the roof construction: highest triangle above a plan point (vertical ray), less the roof covering
    (`abzug` per element, perpendicular to the face, applied vertically as abzug / |n_z|)."""

    def __init__(self, netze: list[Netz], abzug: dict[str, float] | None = None):
        tris = [n.V[n.F] for n in netze]
        self.T = np.concatenate(tris) if tris else np.zeros((0, 3, 3))
        ab = [np.full(len(n.F), (abzug or {}).get(n.gid, 0.0)) for n in netze]
        self.ab = np.concatenate(ab) if ab else np.zeros(0)
        if len(self.T):
            nrm = np.cross(self.T[:, 1] - self.T[:, 0], self.T[:, 2] - self.T[:, 0])
            ln = np.linalg.norm(nrm, axis=1)
            self.nz = np.where(ln > 0, np.abs(nrm[:, 2]) / np.where(ln > 0, ln, 1), 0.0)
        else:
            self.nz = np.zeros(0)

    def __bool__(self) -> bool:
        return len(self.T) > 0

    def hoehe_an(self, e: float, n: float) -> float | None:
        T = self.T
        a, b, c = T[:, 0], T[:, 1], T[:, 2]
        v0, v1 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2]
        v2 = np.array([e, n]) - a[:, :2]
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
        d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01
        ok = np.abs(den) > 1e-12  # vertical triangles have no area in plan
        with np.errstate(divide="ignore", invalid="ignore"):
            v = (d11 * d20 - d01 * d21) / den
            w = (d00 * d21 - d01 * d20) / den
            u = 1 - v - w
        tol = -1e-7
        # near-vertical faces (edge faces of the slab, |n_z| < STEIL_NZ) are not part of the upper face (same as the viewer)
        innen = ok & (self.nz >= STEIL_NZ) & (u >= tol) & (v >= tol) & (w >= tol)
        if not innen.any():
            return None
        z = u[innen] * a[innen, 2] + v[innen] * b[innen, 2] + w[innen] * c[innen, 2]
        z = z - self.ab[innen] / np.maximum(self.nz[innen], STEIL_NZ)
        return float(z.max())


def seiten(umriss: Polygon) -> list[LineString]:
    k = list(umriss.exterior.coords)
    return [LineString([k[i], k[i + 1]]) for i in range(len(k) - 1) if LineString([k[i], k[i + 1]]).length > 1e-6]


def aussenwaende(modell: Modell) -> list[Netz]:
    return [n for n in modell.von_typ("IfcWall", "IfcWallStandardCase", "IfcCurtainWall") if ist_aussenwand(modell, n.gid)]


def nach_innen(umriss: Polygon, seite: LineString, e: float, n: float, d: float = 0.05) -> tuple[float, float]:
    """The point moved `d` metres from the side into the building (to read the wall crown below the Fassadenflucht)."""
    (x0, y0), (x1, y1) = seite.coords[0], seite.coords[-1]
    L = math.hypot(x1 - x0, y1 - y0) or 1.0
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    p = (e + d * nx, n + d * ny)
    return p if umriss.contains(Point(p)) else (e - d * nx, n - d * ny)


def proben(seite: LineString, abstand: float = 0.5) -> list[tuple[float, float]]:
    """Sample points along one side: both ends and at most `abstand` apart.

    The length is rounded to 1 mm first: a side of 9.0000003 m (union on the 1-µm grid) must get the same points as one of
    9.0 m, else the count flips from odd to even and the middle point (the ridge on a gable side) is no longer sampled."""
    n = max(2, int(np.ceil(round(seite.length, 3) / abstand)) + 1)
    return [tuple(seite.interpolate(t, normalized=True).coords[0]) for t in np.linspace(0, 1, n)]
