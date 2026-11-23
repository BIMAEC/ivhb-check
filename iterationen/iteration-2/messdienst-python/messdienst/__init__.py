"""Messdienst IfcOpenShell: baurechtliche Messgrössen aus IFC, zweiter unabhängiger Weg neben der TS-Messung im Viewer.

`messe()` is the one entry point (building quantities and the lichte Höhe per room), meant to be wrapped later as an MCP tool.
"""
from __future__ import annotations

from .geometrie import lade
from .messung import miss
from .lichte_hoehe import lichte_hoehen
from .terrain import Terrain
from .ausgabe import herkunft, als_json, schreibe

__all__ = ["messe"]


def messe(ifc: str, terrain=None, out_dir: str | None = None, parzelle=None, kern: str = "opencascade", abstand: float = 0.5) -> dict:
    """Measure one IFC. `terrain`: None or "swissalti3d" (standard: swissALTI3D 0.5 m, edition 2026, local tiles), a path to a terrain JSON, a dict, or a Terrain. Returns the JSON result (and writes JSON + Turtle when out_dir is given)."""
    modell = lade(ifc, kern=kern)
    if terrain is None or terrain == "swissalti3d":  # standard since T.1c: swissALTI3D 0.5 m, edition 2026
        from .alti05 import terrain_um_modell
        t = terrain_um_modell(modell)
    else:
        t = terrain if isinstance(terrain, Terrain) else (Terrain(terrain) if isinstance(terrain, dict) else Terrain.aus_datei(terrain))
    bk = miss(modell, t, parzelle=parzelle, abstand=abstand)
    raeume = lichte_hoehen(modell)
    her = herkunft(ifc, kern, t)
    erg = als_json(bk, her, raeume)
    erg["dateien"] = list(schreibe(bk, her, out_dir, raeume)) if out_dir else []
    return erg
