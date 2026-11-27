"""Lichte Höhe per room (IfcSpace) from the geometry, compared with the IFC properties `Height` and `FinishCeilingHeight`.

Definition (ontologie, ivhb:lichteHoehe, IVHB 5.4): «Höhenunterschied zwischen der Oberkante des fertigen Bodens und der
Unterkante der fertigen Decke bzw. Balkenlage». The mapping «IFC Mapping» (Projektteam 19.11.) adds: including the beam layer
or the underside of girders.

Method: vertical rays on a grid over the room's plan (inset from its edge). At each point:
- floor = highest face of a floor element (IfcSlab, IfcCovering) at or just below the bottom of the room body;
- ceiling = lowest face of a ceiling element (IfcSlab, IfcRoof, IfcBeam, IfcMember, IfcCovering, IfcPlate) above the floor and
  not higher than the top of the room body (+ tolerance); points without a ceiling there lie under an opening (stairwell).
The lichte Höhe of the room is the smallest value over its plan (a beam or a girder lowers it). Under a pitched roof the value
varies; the result then also gives the largest value and says so (the rule «Fläche mit Mindesthöhe» is only a proposal).
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict

import numpy as np
import ifcopenshell.util.element as ue
from shapely.geometry import Polygon, Point

from .geometrie import Modell, STEIL_NZ, vereinige

#: Elements whose upper face can be the finished floor.
BODEN_TYPEN = ("IfcSlab", "IfcCovering")
#: Elements whose lower face can be the ceiling (incl. beam layer and girders).
DECKE_TYPEN = ("IfcSlab", "IfcRoof", "IfcBeam", "IfcMember", "IfcCovering", "IfcPlate")
#: Grid spacing over the room's plan (m).
RASTER_M = 0.25
#: Inset from the room's edge (m), so the rays do not hit the faces of the bounding walls' slabs at the edge.
#: SO.1 (26.11.): renamed from RAND_M, which in alti05.py means the 6 m terrain margin.
EINZUG_RAUMRAND_M = 0.05
#: The finished floor is searched from this much below to this much above the bottom of the room body (m). Own assumption.
BODEN_UNTEN_M, BODEN_OBEN_M = 0.5, 0.3
#: The ceiling is searched at most this much above the top of the room body (m); higher hits lie above an opening. Own assumption.
DECKE_UEBER_RAUM_M = 0.3
#: Variation of the ceiling above which the ceiling counts as sloped (m).
SCHRAEG_M = 0.05
#: IfcSpace.PredefinedType values that are no rooms (Revit exports one gross-floor-area space per storey as GFA).
KEIN_RAUM = {"GFA"}


@dataclass
class Raum:
    gid: str
    name: str | None
    langname: str | None
    geschoss: str | None
    lichte_hoehe: float | None = None        # smallest value over the plan (OK Fertigboden to UK Decke/Träger)
    lichte_hoehe_max: float | None = None    # largest value (differs under a pitched roof)
    boden: float | None = None               # OK Fertigboden (H), median over the plan
    decke_min: float | None = None           # UK Decke at the lowest point (H)
    decke_ort: list | None = None            # [E, N, H] of the point where the smallest value occurs
    decke_element: str | None = None         # element at that point (type and name)
    raumkoerper_hoehe: float | None = None   # top minus bottom of the IfcSpace body (informative)
    ifc_height: float | None = None          # Qto_SpaceBaseQuantities.Height
    ifc_finish_ceiling_height: float | None = None  # Qto_SpaceBaseQuantities.FinishCeilingHeight
    schraeg: bool = False
    punkte: int = 0                          # grid points measured
    punkte_ohne_boden: int = 0
    punkte_ohne_decke: int = 0               # under an opening (stairwell) or above the room body
    hinweise: list[str] = field(default_factory=list)

    def als_dict(self) -> dict:
        d = asdict(self)
        for k, v in d.items():
            if isinstance(v, float):
                d[k] = round(v, 4)
        return d


class _Strahl:
    """All triangles of a group of elements, for vertical rays (every hit, not only the highest)."""

    def __init__(self, netze):
        T, owner = [], []
        for i, n in enumerate(netze):
            T.append(n.V[n.F]); owner.append(np.full(len(n.F), i))
        self.netze = netze
        self.T = np.concatenate(T) if T else np.zeros((0, 3, 3))
        self.owner = np.concatenate(owner) if owner else np.zeros(0, int)
        if len(self.T):
            nrm = np.cross(self.T[:, 1] - self.T[:, 0], self.T[:, 2] - self.T[:, 0])
            ln = np.linalg.norm(nrm, axis=1)
            nz = np.where(ln > 0, np.abs(nrm[:, 2]) / np.where(ln > 0, ln, 1), 0.0)
            keep = nz >= STEIL_NZ  # edge faces are no floor or ceiling
            self.T, self.owner = self.T[keep], self.owner[keep]
        lo, hi = (self.T[:, :, :2].min(1), self.T[:, :, :2].max(1)) if len(self.T) else (np.zeros((0, 2)),) * 2
        self.lo, self.hi = lo, hi

    def treffer(self, e: float, n: float) -> tuple[np.ndarray, np.ndarray]:
        """Heights and owner indices of all triangles a vertical ray through (e, n) passes."""
        sel = (self.lo[:, 0] <= e + 1e-9) & (self.hi[:, 0] >= e - 1e-9) & (self.lo[:, 1] <= n + 1e-9) & (self.hi[:, 1] >= n - 1e-9)
        T = self.T[sel]
        if not len(T):
            return np.zeros(0), np.zeros(0, int)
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
        tol = -1e-7
        innen = ok & (u >= tol) & (v >= tol) & (w >= tol)
        z = u[innen] * a[innen, 2] + v[innen] * b[innen, 2] + w[innen] * c[innen, 2]
        return z, self.owner[sel][innen]


def _grundriss(netz) -> Polygon | None:
    teile = [Polygon(t[:, :2]) for t in netz.V[netz.F]]
    teile = [p for p in teile if p.is_valid and p.area > 1e-8]
    if not teile:
        return None
    u = vereinige(teile)
    return u if u.geom_type == "Polygon" else max(u.geoms, key=lambda g: g.area)


def _raster(flaeche: Polygon, schritt: float) -> list[tuple[float, float]]:
    x0, y0, x1, y1 = flaeche.bounds
    pts = [(x, y) for x in np.arange(x0 + schritt / 2, x1, schritt) for y in np.arange(y0 + schritt / 2, y1, schritt)
           if flaeche.contains(Point(x, y))]
    if not pts:
        p = flaeche.representative_point()
        pts = [(p.x, p.y)]
    return pts


def _qto(el, name: str) -> float | None:
    """The value of `name`, from Qto_SpaceBaseQuantities first, then from any property or quantity set."""
    sets = ue.get_psets(el)
    for pn in ["Qto_SpaceBaseQuantities"] + [p for p in sets if p != "Qto_SpaceBaseQuantities"]:
        v = sets.get(pn, {}).get(name)
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            return float(v)
    return None


def lichte_hoehen(modell: Modell, schritt: float = RASTER_M) -> list[Raum]:
    """One Raum per IfcSpace (except GFA spaces); rooms are measured, not filtered by use."""
    boden = _Strahl(modell.von_typ(*BODEN_TYPEN))
    decke = _Strahl(modell.von_typ(*DECKE_TYPEN))
    out = []
    for netz in modell.von_typ("IfcSpace"):
        el = modell.datei.by_guid(netz.gid)
        if (netz.predefined or "") in KEIN_RAUM:
            continue
        geschoss = next((r.RelatingObject.Name for r in getattr(el, "Decomposes", []) or []), None)
        if geschoss is None:
            c = ue.get_container(el)
            geschoss = c.Name if c else None
        r = Raum(netz.gid, el.Name, getattr(el, "LongName", None), geschoss)
        r.ifc_height = _qto(el, "Height")
        r.ifc_finish_ceiling_height = _qto(el, "FinishCeilingHeight")
        z_unten, z_oben = float(netz.V[:, 2].min()), float(netz.V[:, 2].max())
        r.raumkoerper_hoehe = z_oben - z_unten
        gr = _grundriss(netz)
        if gr is None:
            r.hinweise.append("Raumkörper ohne Grundfläche")
            out.append(r)
            continue
        innen = gr.buffer(-EINZUG_RAUMRAND_M)
        if innen.is_empty:
            innen = gr
        if innen.geom_type != "Polygon":
            innen = max(innen.geoms, key=lambda g: g.area)
        werte, boeden = [], []
        for e, n in _raster(innen, schritt):
            r.punkte += 1
            zb, _ = boden.treffer(e, n)
            zb = zb[(zb >= z_unten - BODEN_UNTEN_M) & (zb <= z_unten + BODEN_OBEN_M)]
            if not len(zb):
                r.punkte_ohne_boden += 1
                continue
            ok_boden = float(zb.max())
            zd, wer = decke.treffer(e, n)
            m = (zd > ok_boden + 0.01) & (zd <= z_oben + DECKE_UEBER_RAUM_M)
            if not m.any():
                r.punkte_ohne_decke += 1
                continue
            i = int(np.argmin(np.where(m, zd, np.inf)))
            werte.append((float(zd[i]) - ok_boden, e, n, float(zd[i]), int(wer[i])))
            boeden.append(ok_boden)
        if not werte:
            r.hinweise.append("kein Punkt mit Boden und Decke gefunden")
            out.append(r)
            continue
        lh = np.array([w[0] for w in werte])
        k = int(np.argmin(lh))
        r.lichte_hoehe, r.lichte_hoehe_max = float(lh.min()), float(lh.max())
        r.boden = float(np.median(boeden))
        r.decke_min = werte[k][3]
        r.decke_ort = [round(werte[k][1], 3), round(werte[k][2], 3), round(werte[k][3], 3)]
        w = decke.netze[werte[k][4]]
        r.decke_element = f"{w.typ} {w.name or w.gid}"
        if max(boeden) - min(boeden) > 0.01:
            r.hinweise.append(f"Boden nicht eben: {min(boeden):.3f} bis {max(boeden):.3f}")
        if r.lichte_hoehe_max - r.lichte_hoehe > SCHRAEG_M:
            r.schraeg = True
            r.hinweise.append("Decke nicht eben (Dachschräge oder Träger): lichte Höhe ist das Minimum; "
                              "die massgebende Fläche mit Mindesthöhe ist noch nicht bestimmt")
        if r.punkte_ohne_decke:
            r.hinweise.append(f"{r.punkte_ohne_decke} von {r.punkte} Rasterpunkten ohne Decke im Raumkörper (Deckenöffnung, Treppe)")
        if r.punkte_ohne_boden:
            r.hinweise.append(f"{r.punkte_ohne_boden} von {r.punkte} Rasterpunkten ohne Boden (Bodenöffnung, Treppe)")
        out.append(r)
    return out
