"""Geometry of the measuring service: IFC -> triangles in LV95 (IfcOpenShell), Fassadenflucht, roof height at a plan point.

Everything here is pure geometry without terrain. Coordinates: E, N, H in metres (LV95 / LN02 as the model states them);
the IfcMapConversion is applied when the model has one (most models carry absolute placements and an identity conversion).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.element as ue
import ifcopenshell.util.geolocation as geoloc
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union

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
    u = unary_union(teile)
    polys = [u] if u.geom_type == "Polygon" else list(u.geoms)
    # closing removes notches at wall joints (wall ends sticking out by a few cm), then straight sides are simplified
    ringe = [Polygon(p.exterior).buffer(UMRISS_SCHLIESSEN_M, join_style=2).buffer(-UMRISS_SCHLIESSEN_M, join_style=2)
             .simplify(UMRISS_VEREINFACHUNG_M) for p in polys]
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


#: Layer names (lower case, substring) that count as roof covering, not as roof construction (decision Projektteam 2026-11-19:
#: «dacheindekcung gehört nicht dazu»). Removed from the top down until the first other layer. To be kept equal to the viewer.
EINDECKUNG_NAMEN = ("ziegel", "kies", "schiefer", "blech", "eternit", "faserzement", "substrat", "begrünung", "begruenung",
                    "vlies", "flies", "lattung", "luftschicht", "hinterlüftung", "hinterlueftung")


def eindeckung(modell: Modell, gid: str) -> tuple[float | None, list[str]]:
    """Thickness of the roof covering on top of a roof element (perpendicular to the roof face) and the layer names removed.
    `None` when the element has no layer set (then the upper face is used and the result says so)."""
    el = modell.datei.by_guid(gid)
    usage = None
    for r in getattr(el, "HasAssociations", []) or []:
        if r.is_a("IfcRelAssociatesMaterial"):
            usage = r.RelatingMaterial
    if usage is None:
        return None, []
    ls = usage.ForLayerSet if usage.is_a("IfcMaterialLayerSetUsage") else usage if usage.is_a("IfcMaterialLayerSet") else None
    if ls is None or not ls.MaterialLayers:
        return None, []
    schichten = list(ls.MaterialLayers)
    # NEGATIVE: the layers run from the reference plane downward, so the first layer is on top. POSITIVE: the last one is.
    if usage.is_a("IfcMaterialLayerSetUsage") and usage.DirectionSense == "POSITIVE":
        schichten = schichten[::-1]
    dicke, namen = 0.0, []
    for s in schichten:
        # layer name (IFC4) or material name; "Dachdeckung" alone is no pattern ("Dachdeckung - Holz" is construction)
        name = getattr(s, "Name", None) or (s.Material.Name if s.Material else "") or ""
        mat = (s.Material.Name if s.Material else "") or ""
        if not any(k in (name + " " + mat).lower() for k in EINDECKUNG_NAMEN):
            break
        dicke += float(s.LayerThickness or 0.0)
        namen.append(name)
    return dicke, namen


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
    """Sample points along one side: both ends and at most `abstand` apart."""
    n = max(2, int(np.ceil(seite.length / abstand)) + 1)
    return [tuple(seite.interpolate(t, normalized=True).coords[0]) for t in np.linspace(0, 1, n)]
