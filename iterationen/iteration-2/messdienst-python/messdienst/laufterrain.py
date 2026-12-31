"""Reader for the terrain samples of a viewer run (fork commit 209ff458, branch zielbild-schritt6).

A run file holds per variant `laeufe/<variante>/resultate/daten/...`; every building's terrain block
(`GelaendeAngabe`, lib/geo/gebaeudeMessung.ts) carries:
  proben:        [{e, n, h, teil: dach|hoechsterTeil|fassade|gitter, art: abfrage|knoten}]   LV95, m a.s.l., cm
  gesamtHoeheAm: {e, n, hTerrain, hDach, eindeckungAbgezogen}
The grid nodes (teil gitter, 2 m in LV95) are left out above 2500 nodes or with a manual terrain height.
`terrain_aus_lauf` turns each block into the Terrain input of the measuring service: {"punkte": [[e, n, h], ...]}.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field


@dataclass
class LaufTerrain:
    pfad: str                     # JSON path of the terrain block inside the run, e.g. /resultate/daten/terrain
    quelle: str | None
    punkte: list[list[float]]     # [[e, n, h], ...], duplicates removed
    anzahl: dict = field(default_factory=dict)   # samples per teil
    gesamthoehe_am: dict | None = None

    def als_terrain_daten(self) -> dict:
        return {"punkte": self.punkte, "quelle": f"Viewerlauf: {self.quelle or 'unbekannt'} ({len(self.punkte)} Proben)", "crs": "EPSG:2056"}


def _bloecke(o, pfad=""):
    if isinstance(o, dict):
        if isinstance(o.get("proben"), list):
            yield pfad, o
        for k, v in o.items():
            yield from _bloecke(v, f"{pfad}/{k}")
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from _bloecke(v, f"{pfad}[{i}]")


def terrain_aus_lauf(lauf: str | dict, variante: str = "A-G1") -> list[LaufTerrain]:
    """All terrain blocks with samples of one variant of a run file, in file order (one per building). Empty when the run is
    older than 209ff458 (no samples)."""
    d = lauf if isinstance(lauf, dict) else json.load(open(lauf, encoding="utf-8"))
    teil = d["laeufe"][variante] if "laeufe" in d else d
    out = []
    for pfad, b in _bloecke(teil):
        gesehen, punkte, anzahl = set(), [], {}
        for p in b["proben"]:
            anzahl[p.get("teil", "?")] = anzahl.get(p.get("teil", "?"), 0) + 1
            k = (round(float(p["e"]), 2), round(float(p["n"]), 2))
            if k in gesehen:
                continue
            gesehen.add(k)
            punkte.append([float(p["e"]), float(p["n"]), float(p["h"])])
        out.append(LaufTerrain(pfad, b.get("quelle"), punkte, anzahl, b.get("gesamtHoeheAm")))
    return out
