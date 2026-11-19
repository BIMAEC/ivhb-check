"""Messdienst IfcOpenShell: baurechtliche Messgrössen aus IFC, zweiter unabhängiger Weg neben der TS-Messung im Viewer.

`messe()` is the one entry point, meant to be wrapped later as an MCP tool.
"""
from __future__ import annotations

from .geometrie import lade
from .messung import miss
from .terrain import Terrain
from .ausgabe import herkunft, als_json, schreibe

__all__ = ["messe"]


def messe(ifc: str, terrain, out_dir: str | None = None, parzelle=None, kern: str = "opencascade", abstand: float = 0.5) -> dict:
    """Measure one IFC. `terrain`: path to a terrain JSON, a dict, or a Terrain. Returns the JSON result (and writes JSON + Turtle when out_dir is given)."""
    t = terrain if isinstance(terrain, Terrain) else (Terrain(terrain) if isinstance(terrain, dict) else Terrain.aus_datei(terrain))
    modell = lade(ifc, kern=kern)
    bk = miss(modell, t, parzelle=parzelle, abstand=abstand)
    her = herkunft(ifc, kern, t)
    erg = als_json(bk, her)
    erg["dateien"] = list(schreibe(bk, her, out_dir)) if out_dir else []
    return erg
