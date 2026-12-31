"""Standard terrain of the service (decision Projektteam 23.11., T.1c): swissALTI3D 0.5 m, edition 2026, read linearly between the
grid points (Terrain, LinearNDInterpolator). The tiles are local files (XYZ, cell centres, cm), not in git and not fetched by
the service: swissalti3d_<AUSGABE>_<e>-<n>_0.5_2056_5728.xyz.zip in KACHELN (env MESSDIENST_ALTI3D overrides the folder).
The grid points taken are those inside the bounding box of all building bodies plus RAND_M."""
from __future__ import annotations

import hashlib
import io
import math
import os
import zipfile
from pathlib import Path

import numpy as np

from .terrain import Terrain

AUSGABE = "2026"
KACHELN = Path(os.environ.get("MESSDIENST_ALTI3D", r"<lokal>/werkzeuge\daten\swissalti3d"))
RAND_M = 6.0
_cache: dict[tuple[str, str], tuple[np.ndarray, str]] = {}


def kachel_datei(ek: int, nk: int, ordner: Path = KACHELN) -> Path:
    return Path(ordner) / f"swissalti3d_{AUSGABE}_{ek}-{nk}_0.5_2056_5728.xyz.zip"


def _kachel(ek: int, nk: int, ordner: Path) -> tuple[np.ndarray, str]:
    p = kachel_datei(ek, nk, ordner)
    key = (str(p), AUSGABE)
    if key not in _cache:
        if not p.exists():
            raise FileNotFoundError(f"swissALTI3D-Kachel fehlt: {p}")
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        _cache[key] = (_lies(p, h), h)
    return _cache[key]


def zwischenablage(p: Path, h: str) -> Path:
    """PF.1 E: Zwischenspeicher der gelesenen Kachel als .npy neben der Kachel (nicht im Repo). Der Name trägt den Hash der
    ZIP-Datei: ändert sich die Kachel, passt der Name nicht mehr, und sie wird neu gelesen."""
    return p.with_name(f"{p.name}.{h[:16]}.npy")


def _lies(p: Path, h: str) -> np.ndarray:
    z = zwischenablage(p, h)
    if z.exists():
        try:
            return np.load(z, allow_pickle=False)
        except (OSError, ValueError):
            pass  # beschädigt: neu lesen
    with zipfile.ZipFile(p) as zf, zf.open(zf.infolist()[0]) as f:
        A = np.loadtxt(io.TextIOWrapper(f), skiprows=1, dtype=float)
    try:  # schreiben, dann umbenennen (kein halber Zwischenspeicher); ohne Schreibrecht ohne Zwischenspeicher
        tmp = z.with_name(z.name + f".{os.getpid()}.tmp")
        with open(tmp, "wb") as fh:
            np.save(fh, A, allow_pickle=False)
        os.replace(tmp, z)
    except OSError:
        pass
    return A


def terrain_box(e0: float, n0: float, e1: float, n1: float, ordner: Path = KACHELN) -> Terrain:
    teile, namen = [], []
    for ek in range(math.floor(e0 / 1000), math.floor(e1 / 1000) + 1):
        for nk in range(math.floor(n0 / 1000), math.floor(n1 / 1000) + 1):
            A, h = _kachel(ek, nk, ordner)
            m = (A[:, 0] >= e0) & (A[:, 0] <= e1) & (A[:, 1] >= n0) & (A[:, 1] <= n1)
            teile.append(A[m])
            namen.append(f"{kachel_datei(ek, nk, ordner).name} sha256 {h[:16]}")
    P = np.vstack(teile)
    return Terrain({"punkte": P.tolist(), "quelle": f"swissALTI3D 0.5 m Ausgabe {AUSGABE}, linear; {len(P)} Punkte; " + "; ".join(namen)})


def terrain_um_modell(modell, rand: float = RAND_M, ordner: Path = KACHELN) -> Terrain:
    """Terrain around all building bodies of `modell` (outlines measured over a constant terrain, which does not affect them)."""
    from shapely import wkt as shapely_wkt
    from shapely.ops import unary_union

    from .messung import miss
    bk = miss(modell, Terrain({"konstant": 0.0}))
    if not bk:
        raise ValueError("kein Baukörper: Terrain 0.5 m braucht einen Umriss")
    e0, n0, e1, n1 = unary_union([shapely_wkt.loads(b.umriss_wkt) for b in bk]).bounds
    return terrain_box(e0 - rand, n0 - rand, e1 + rand, n1 + rand, ordner)
