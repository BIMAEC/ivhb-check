"""Terrain heights supplied by the caller (no network access in the service).

File format (JSON), one of:
  {"konstant": 487.10, "quelle": "..."}                               one height everywhere
  {"punkte": [[e, n, h], ...], "quelle": "swissALTI3D 2 m", "crs": "EPSG:2056"}   points; linear inside their hull, nearest outside

The points must cover the whole footprint plus about 2 m around it, not only the facades: the Gesamthöhe looks for the lowest
terrain point under the ridge line or under the whole flat roof (rule Projektteam 2026-11-19). Recommended: the swissALTI3D grid points
(2 m, or 0.5 m) inside the footprint buffered by 2 m. Where the points do not cover the footprint, the result says so.
"""
from __future__ import annotations

import json

import numpy as np


class Terrain:
    def __init__(self, daten: dict):
        self.quelle = daten.get("quelle", "unbekannt")
        self.konstant = daten.get("konstant")
        self._lin = self._nah = None
        self.huelle = None
        if self.konstant is None:
            P = np.asarray(daten["punkte"], dtype=float)
            if P.ndim != 2 or P.shape[1] != 3 or len(P) == 0:
                raise ValueError("terrain: 'punkte' braucht eine Liste [e, n, h]")
            from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
            self._nah = NearestNDInterpolator(P[:, :2], P[:, 2])
            from shapely.geometry import MultiPoint
            self.huelle = MultiPoint([tuple(x) for x in P[:, :2]]).convex_hull
            if len(P) >= 3:
                try:
                    self._lin = LinearNDInterpolator(P[:, :2], P[:, 2])
                except Exception:  # collinear points
                    self._lin = None
        self.art = "konstant" if self.konstant is not None else "punkte"

    @classmethod
    def aus_datei(cls, pfad: str) -> "Terrain":
        with open(pfad, encoding="utf-8") as fh:
            return cls(json.load(fh))

    def deckt(self, flaeche) -> bool:
        """True when the terrain is constant or its points enclose `flaeche` (a shapely geometry in plan)."""
        return self.konstant is not None or (self.huelle is not None and self.huelle.buffer(1e-6).contains(flaeche))

    def hoehe(self, e: float, n: float) -> float:
        if self.konstant is not None:
            return float(self.konstant)
        if self._lin is not None:
            h = float(self._lin(e, n))
            if np.isfinite(h):
                return h
        return float(self._nah(e, n))
