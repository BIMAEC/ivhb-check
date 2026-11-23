"""Reader for the terrain samples of a viewer run (format of fork commit 209ff458), tested on a run built here, since no stored
run carries samples yet. M0 Bassersdorf: with 487.50 everywhere the Gesamthöhe is 497.7184 − 487.50 = 10.2184."""
from pathlib import Path

import numpy as np
import pytest

from messdienst.geometrie import lade
from messdienst.laufterrain import terrain_aus_lauf
from messdienst.messung import miss
from messdienst.terrain import Terrain

REPO = Path(__file__).resolve().parents[3]
M0 = REPO / "experiments" / "testmodelle" / "it2" / "EFH_M0_bassersdorf.ifc"
MM = 0.002


def _lauf(modell, h_eben=487.5, senke=None):
    """A run file as the viewer writes it: 2-m grid nodes over the footprint + 2 m, plus asked points (one twice)."""
    V = np.concatenate([n.V for n in modell.von_typ("IfcSlab")])
    e0, n0 = np.floor((V[:, :2].min(0) - 2) / 2) * 2
    e1, n1 = np.ceil((V[:, :2].max(0) + 2) / 2) * 2
    proben = []
    for e in np.arange(e0, e1 + 1e-9, 2.0):
        for n in np.arange(n0, n1 + 1e-9, 2.0):
            h = senke[2] if senke and abs(e - senke[0]) < 1e-6 and abs(n - senke[1]) < 1e-6 else h_eben
            proben.append({"e": float(e), "n": float(n), "h": h, "teil": "gitter", "art": "knoten"})
    m = V[:, :2].mean(0)
    proben += [{"e": float(m[0]), "n": float(m[1]), "h": h_eben, "teil": "hoechsterTeil", "art": "abfrage"}] * 2
    terrain = {"quelle": "swisstopo", "punkte": len(proben), "hoeheMin": h_eben, "hoeheMax": h_eben, "proben": proben,
               "gesamtHoeheAm": {"e": float(m[0]), "n": float(m[1]), "hTerrain": h_eben, "hDach": 497.72, "eindeckungAbgezogen": 0.122}}
    return {"laeufe": {"A-G1": {"resultate": {"daten": {"terrain": terrain}}}}}


pytestmark = pytest.mark.skipif(not M0.exists(), reason="Testmodell M0 Bassersdorf fehlt")


@pytest.fixture(scope="module")
def modell():
    return lade(str(M0))


def test_leser_format(modell):
    bl = terrain_aus_lauf(_lauf(modell))
    assert len(bl) == 1 and bl[0].pfad == "/resultate/daten/terrain"
    assert bl[0].anzahl["hoechsterTeil"] == 2
    assert len(bl[0].punkte) == bl[0].anzahl["gitter"] + 1  # the asked point twice counts once
    assert bl[0].gesamthoehe_am["hTerrain"] == 487.5


def test_alter_lauf_ohne_proben():
    assert terrain_aus_lauf({"laeufe": {"A-G1": {"resultate": {"daten": {"terrain": {"hoeheMin": 1, "hoeheMax": 2}}}}}}) == []


def test_gesamthoehe_mit_proben(modell):
    t = Terrain(terrain_aus_lauf(_lauf(modell))[0].als_terrain_daten())
    bk = miss(modell, t)[0]
    assert bk.gesamthoehe == pytest.approx(10.2184, abs=MM)
    assert not any("deckt" in h for h in bk.hinweise)


def test_senke_im_gitter(modell):
    """A grid node 1 m lower right under the ridge lowers the Gesamthöhe (linear between the nodes)."""
    bk0 = miss(modell, Terrain({"konstant": 487.5}))[0]
    e, n, _ = bk0.gesamthoehe_punkt
    knoten = (round(e / 2) * 2, round(n / 2) * 2)
    lauf = _lauf(modell, senke=(knoten[0], knoten[1], 486.5))
    bk = miss(modell, Terrain(terrain_aus_lauf(lauf)[0].als_terrain_daten()))[0]
    assert bk.gesamthoehe > 10.2184 + 0.1
    assert bk.gesamthoehe_terrain < 487.4
