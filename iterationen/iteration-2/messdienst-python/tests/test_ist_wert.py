"""Rounding of the Ist-Graph values: 1 mm, halves up, the same as alsIstWert in the viewer (agreed with «IFC zu Graph», 20.11.)."""
from messdienst.ausgabe import _dec, als_ist_wert


def test_halbe_millimeter_auf():
    assert als_ist_wert(7.5005) == 7.501
    assert als_ist_wert(2.0005) == 2.001
    assert als_ist_wert(7.5004) == 7.5
    assert als_ist_wert(7.5) == 7.5


def test_literal_hat_drei_stellen():
    assert str(_dec(7.5005)) == "7.501"
    assert str(_dec(10.21844)) == "10.218"
