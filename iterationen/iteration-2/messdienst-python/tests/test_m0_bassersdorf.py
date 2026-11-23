"""Tests at M0 Bassersdorf (experiments/testmodelle/it2).

Expected values, from docs/bestandsaufnahme-d/ifc2graph-optionen-agenten.md section 3 and docs/bestandsaufnahme-d/messdienst-ifcopenshell.md:
- Upper face of the roof slab at the eaves Fassadenflucht 494.6898, ridge 497.8405.
- Roof covering (decision Projektteam 2026-11-19: not part of the Dachkonstruktion): Ziegel 0.04 + Luftschicht 0.06 = 0.10 m
  perpendicular to the roof face, vertically 0.10 / cos(roof pitch) = 0.1222 m. So: eaves 494.5675, ridge 497.7184.
- Terrain under the eaves facade 487.10 and under the ridge 487.50 (back-calculated from the viewer run of 14.11.; the run does not
  record terrain per point, so the tests use one constant terrain per quantity).
- Fassadenhöhe 494.5675 - 487.10 = 7.4675; Kniestock 494.5675 - 493.20 = 1.3675.
- Gesamthöhe (rule Projektteam 19.11.): ridge 497.7184 without covering - lowest terrain under the ridge 487.50 = 10.2184 (with covering 10.3405).
"""
from pathlib import Path

import numpy as np
import pytest
from rdflib import Graph, Namespace
from shapely.geometry import Polygon
from shapely.wkt import loads as wkt_loads

from messdienst import messe
from messdienst.geometrie import lade, baukoerper_umrisse
from messdienst.messung import miss
from messdienst.terrain import Terrain

REPO = Path(__file__).resolve().parents[3]
M0 = REPO / "experiments" / "testmodelle" / "it2" / "EFH_M0_bassersdorf.ifc"
M1 = REPO / "experiments" / "testmodelle" / "it2" / "EFH_M1_bassersdorf.ifc"
IVHB = Namespace("http://example.org/ivhb#")
MM = 0.002  # tolerance: 2 mm (sampling every 0.5 m against the exact cut)

pytestmark = pytest.mark.skipif(not M0.exists(), reason="Testmodell M0 Bassersdorf fehlt")


@pytest.fixture(scope="module")
def modell():
    return lade(str(M0))


def test_fassadenflucht_ein_rechteck(modell):
    u = baukoerper_umrisse(modell)
    assert len(u) == 1
    assert len(u[0].exterior.coords) - 1 == 4
    assert u[0].area == pytest.approx(90.0, abs=0.01)


def test_eindeckung_ziegel_und_luftschicht(modell):
    bk = miss(modell, Terrain({"konstant": 487.10}))[0]
    assert len(bk.eindeckung) == 1
    e = bk.eindeckung[0]
    assert e["dicke"] == pytest.approx(0.10, abs=1e-6)
    assert e["schichten"] == ["Dachdeckung - Ziegeldach", "Luftschicht"]
    assert not any("nicht abziehbar" in h for h in bk.hinweise)


def test_flachdach_bitumen_abgezogen():
    """M1: decision Projektteam 19.11. «bitumen auch abziehen». The layer set says POSITIVE (last layer on top = concrete); the
    bitumen sheet lies at the other end, so that end counts as the top and the result says so."""
    bk = miss(lade(str(M1)), Terrain({"konstant": 487.1}))[0]
    assert bk.eindeckung[0]["dicke"] == pytest.approx(0.01, abs=1e-6)
    assert bk.eindeckung[0]["schichten"] == ["Dachdeckung - Bitumenbahn"]
    assert any("Schichtrichtung" in h for h in bk.hinweise)
    assert bk.gesamthoehe == pytest.approx(496.55 - 487.1, abs=MM)


def test_fassadenhoehe_traufe_ohne_eindeckung(modell):
    bk = miss(modell, Terrain({"konstant": 487.10}))[0]
    trauf = [s for s in bk.seiten if s.giebelseitig is False]
    giebel = [s for s in bk.seiten if s.giebelseitig]
    assert len(trauf) == 2 and len(giebel) == 2
    for s in trauf:
        assert s.dach_max == pytest.approx(494.5675, abs=MM)
    assert bk.fassadenhoehe == pytest.approx(7.4675, abs=MM)


def test_plattenoberseite_wie_probe(modell):
    """Without removing the covering, the values of the probe (section 3) come back: 494.6898 and 7.59."""
    bk = miss(modell, Terrain({"konstant": 487.10}), eindeckung_abziehen=False)[0]
    assert max(s.dach_max for s in bk.seiten if s.giebelseitig is False) == pytest.approx(494.6898, abs=MM)
    assert bk.fassadenhoehe == pytest.approx(7.59, abs=MM)


def test_gesamthoehe(modell):
    """Gesamthöhe without the covering (rule Projektteam 19.11.), measured on the ridge line."""
    bk = miss(modell, Terrain({"konstant": 487.50}))[0]
    assert bk.gesamthoehe_bezug == "Firstlinie"
    assert bk.gesamthoehe == pytest.approx(10.2184, abs=MM)
    assert bk.gesamthoehe_punkt[2] == pytest.approx(497.7184, abs=MM)
    mit = miss(modell, Terrain({"konstant": 487.50}), gesamthoehe_mit_eindeckung=True)[0]
    assert mit.gesamthoehe == pytest.approx(10.3405, abs=MM)


def _senke(bounds, mitte, tief, sonst, radius=1.5, rand=5.0, schritt=0.5):
    """Terrain grid over the footprint and around it: `sonst` everywhere, a flat-bottomed hollow `tief` within `radius` of `mitte`."""
    x0, y0, x1, y1 = bounds
    pts = []
    for x in np.arange(x0 - rand, x1 + rand + schritt, schritt):
        for y in np.arange(y0 - rand, y1 + rand + schritt, schritt):
            pts.append([x, y, tief if np.hypot(x - mitte[0], y - mitte[1]) <= radius else sonst])
    return Terrain({"punkte": pts, "quelle": "Test"})


def test_gesamthoehe_senke_unter_first(modell):
    """Satteldach with a hollow under the middle of the ridge: the lowest terrain point under the ridge line counts."""
    flach = miss(modell, Terrain({"konstant": 488.0}))[0]
    first = wkt_loads(flach.gesamthoehe_bezug_wkt)
    mitte = first.interpolate(0.5, normalized=True)
    u = baukoerper_umrisse(modell)[0]
    bk = miss(modell, _senke(u.bounds, (mitte.x, mitte.y), 486.5, 488.0))[0]
    assert bk.gesamthoehe_terrain == pytest.approx(486.5, abs=MM)
    assert bk.gesamthoehe == pytest.approx(497.7184 - 486.5, abs=MM)
    assert not any("deckt" in h for h in bk.hinweise)
    # the same hollow 3 m beside the ridge (under the roof surface, not under the ridge) does not count
    (ax, ay), (bx, by) = first.coords[0], first.coords[-1]
    ln = np.hypot(bx - ax, by - ay)
    seitlich = (mitte.x + 3.0 * (by - ay) / ln, mitte.y - 3.0 * (bx - ax) / ln)  # 3 m across the ridge
    neben = miss(modell, _senke(u.bounds, seitlich, 486.5, 488.0, radius=1.0))[0]
    assert neben.gesamthoehe_terrain == pytest.approx(488.0, abs=MM)


def test_gesamthoehe_flachdach_senke_in_der_mitte():
    """Flachdach (M1): the whole roof surface counts, so a hollow in the middle of the footprint lowers the terrain."""
    m1 = lade(str(M1))
    u = baukoerper_umrisse(m1)[0]
    c = u.centroid
    bk = miss(m1, _senke(u.bounds, (c.x, c.y), 486.0, 487.1))[0]
    assert bk.gesamthoehe_bezug.startswith("Dachfläche")
    assert bk.gesamthoehe_terrain == pytest.approx(486.0, abs=MM)
    assert bk.gesamthoehe == pytest.approx(496.55 - 486.0, abs=MM)
    eben = miss(m1, Terrain({"konstant": 487.1}))[0]
    assert eben.gesamthoehe == pytest.approx(496.55 - 487.1, abs=MM)
    # the hollow lies inside the footprint, away from the facades: the Fassadenhöhe does not change
    assert bk.fassadenhoehe == pytest.approx(eben.fassadenhoehe, abs=MM)


def test_kniestock_bis_dachkonstruktion(modell):
    bk = miss(modell, Terrain({"konstant": 487.10}))[0]
    assert bk.kniestock_boden == pytest.approx(493.20, abs=MM)
    assert bk.kniestock == pytest.approx(1.3675, abs=MM)


def test_terrain_je_punkt_zaehlt(modell):
    """An inclined terrain: the Fassadenhöhe uses the terrain below each point, not one value."""
    u = baukoerper_umrisse(modell)[0]
    x0, y0, x1, y1 = u.bounds
    punkte = [[x, y, 488.0 - (x - x0) / (x1 - x0)] for x in (x0 - 5, x1 + 5) for y in (y0 - 5, y1 + 5)]
    bk = miss(modell, Terrain({"punkte": punkte}))[0]
    flach = miss(modell, Terrain({"konstant": 488.0}))[0]
    assert bk.fassadenhoehe > flach.fassadenhoehe + 0.3


def test_grenzabstand_2d(modell):
    u = baukoerper_umrisse(modell)[0]
    parzelle = Polygon(u.buffer(4.0, join_style=2).exterior)
    bk = miss(modell, Terrain({"konstant": 487.10}), parzelle=parzelle)[0]
    assert bk.grenzabstand == pytest.approx(4.0, abs=MM)
    assert all(s.grenzabstand == pytest.approx(4.0, abs=MM) for s in bk.seiten)


def test_cgal_gleich_wie_occ():
    t = Terrain({"konstant": 487.10})
    occ = miss(lade(str(M0), "opencascade"), t)[0]
    cgal = miss(lade(str(M0), "cgal"), t)[0]
    assert cgal.fassadenhoehe == pytest.approx(occ.fassadenhoehe, abs=0.001)
    assert cgal.gesamthoehe == pytest.approx(occ.gesamthoehe, abs=0.001)


def test_ausgabe_json_und_turtle(tmp_path):
    erg = messe(str(M0), {"konstant": 487.10, "quelle": "Test"}, out_dir=str(tmp_path))
    assert erg["herkunft"]["kern"] == "opencascade"
    assert len(erg["herkunft"]["skript_sha256"]) == 64
    ttl = [p for p in erg["dateien"] if p.endswith(".ttl")][0]
    g = Graph().parse(ttl, format="turtle")
    werte = [float(o) for o in g.objects(None, IVHB.fassadenHoehe)]
    assert werte and werte[0] == pytest.approx(7.4675, abs=MM)
    assert any(True for _ in g.objects(None, IVHB.gesamtHoehe))
