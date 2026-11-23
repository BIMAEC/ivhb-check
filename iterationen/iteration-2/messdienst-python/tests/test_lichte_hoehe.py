"""Lichte Höhe per room at M0 Bassersdorf and M4 Elgg (experiments/testmodelle/it2).

Expected values from the model itself: storey elevations UG −2.90, EG 0.00, OG 2.90, Estrich 5.80; the floor slabs are the floor
build-up only (0.20 m, finished floor on top); the Estrich floor is the slab «Bodenplatte STB 250» (0.25 m). So UG and EG
2.90 − 0.20 = 2.70, OG 2.90 − 0.25 = 2.65. FinishCeilingHeight in the IFC: 2.70 / 2.65, and 4.20 for the Estrich (up to the
underside of the roof at the ridge).
"""
from pathlib import Path

import numpy as np
import pytest
from rdflib import Graph, Namespace

from messdienst.ausgabe import als_turtle, herkunft
from messdienst.geometrie import lade, Netz
from messdienst.lichte_hoehe import lichte_hoehen
from messdienst.terrain import Terrain

REPO = Path(__file__).resolve().parents[3]
IT2 = REPO / "experiments" / "testmodelle" / "it2"
M0 = IT2 / "EFH_M0_bassersdorf.ifc"
M4 = IT2 / "EFH_M4_elgg.ifc"
IVHB = Namespace("http://example.org/ivhb#")
MM = 0.002

pytestmark = pytest.mark.skipif(not (M0.exists() and M4.exists()), reason="Testmodelle M0 Bassersdorf / M4 Elgg fehlen")


@pytest.fixture(scope="module", params=[M0, M4], ids=["M0_bassersdorf", "M4_elgg"])
def raeume(request):
    return {r.name: r for r in lichte_hoehen(lade(str(request.param)))}


def test_jeder_raum_gemessen(raeume):
    assert len(raeume) == 15  # 19 IfcSpace less 4 storey spaces (GFA)
    assert all(r.lichte_hoehe is not None for r in raeume.values())


@pytest.mark.parametrize("name,soll", [("UG01", 2.70), ("UG04", 2.70), ("EG01", 2.70), ("EG05", 2.70), ("OG01", 2.65), ("OG05", 2.65)])
def test_ebene_decken(raeume, name, soll):
    r = raeume[name]
    assert r.lichte_hoehe == pytest.approx(soll, abs=MM)
    assert r.lichte_hoehe_max == pytest.approx(soll, abs=MM)
    assert r.ifc_finish_ceiling_height == pytest.approx(r.lichte_hoehe, abs=0.005)
    assert not r.schraeg


def test_ohne_height_eigenschaft(raeume):
    # the export carries no Qto_SpaceBaseQuantities.Height; the viewer then falls back to FinishCeilingHeight
    assert all(r.ifc_height is None for r in raeume.values())


def test_treppenloch(raeume):
    # stairwell: in the hall UG no ceiling over the stair, in the hall OG no floor; both points are left out, not measured
    assert raeume["UG04"].punkte_ohne_decke > 0 and raeume["OG05"].punkte_ohne_boden > 0


def test_dachgeschoss_schraeg(raeume):
    r = raeume["DG01"]
    assert r.schraeg
    assert r.lichte_hoehe_max == pytest.approx(r.ifc_finish_ceiling_height, abs=0.005)  # 4.20 at the ridge
    assert 1.2 < r.lichte_hoehe < 1.5  # at the knee wall, 0.05 m inside the room's edge plus half a grid step
    assert r.decke_element.startswith("IfcSlab Basisdach")


def test_traeger_senkt_lichte_hoehe():
    """A girder 0.30 m deep under the ceiling of the living room: the lichte Höhe is the underside of the girder."""
    m = lade(str(M0))
    eg01 = next(n for n in m.von_typ("IfcSpace") if n.name == "EG01")
    e0, n0 = eg01.V[:, 0].min() + 1.0, eg01.V[:, 1].min() + 1.0
    V = np.array([[e0, n0, 489.8], [e0 + 0.2, n0, 489.8], [e0 + 0.2, n0 + 3, 489.8], [e0, n0 + 3, 489.8]])
    m.netze["traeger"] = Netz("traeger", "IfcBeam", "Unterzug", V, np.array([[0, 1, 2], [0, 2, 3]]))
    r = {x.name: x for x in lichte_hoehen(m)}["EG01"]
    assert r.lichte_hoehe == pytest.approx(2.40, abs=MM)
    assert r.lichte_hoehe_max == pytest.approx(2.70, abs=MM)
    assert r.decke_element == "IfcBeam Unterzug"


def test_turtle_lichte_hoehe():
    m = lade(str(M0))
    rs = lichte_hoehen(m)
    g = als_turtle([], herkunft(str(M0), "opencascade", Terrain({"konstant": 487.1})), rs)
    werte = [float(o) for o in g.objects(None, IVHB.lichteHoehe)]
    assert len(werte) == 15
    assert sorted(werte)[-1] == pytest.approx(2.70, abs=MM)
