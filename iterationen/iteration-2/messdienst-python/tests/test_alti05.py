"""Standard terrain swissALTI3D 0.5 m (T.1c): tiles read from a local folder, linear between the grid points. Built here on a
small synthetic tile (a tilted plane), since the real tiles are not in git."""
import zipfile

import pytest

from messdienst import alti05


def _kachel(ordner, ek=2690, nk=1254, n=40):
    zeilen = ["X Y Z"]
    for i in range(n):
        for j in range(n):
            e, nn = ek * 1000 + 0.25 + 0.5 * i, nk * 1000 + 999.75 - 0.5 * j
            zeilen.append(f"{e:.2f} {nn:.2f} {400 + 0.1 * (e - ek * 1000) + 0.05 * (nn - nk * 1000):.4f}")
    p = alti05.kachel_datei(ek, nk, ordner)
    with zipfile.ZipFile(p, "w") as zf:
        zf.writestr(f"SWISSALTI3D_0.5_XYZ_CHLV95_LN02_{ek}_{nk}.xyz", "\n".join(zeilen) + "\n")
    return p


def test_linear_zwischen_punkten_und_ausgabe(tmp_path):
    _kachel(tmp_path)
    t = alti05.terrain_box(2690001.0, 1254985.0, 2690015.0, 1254999.0, tmp_path)
    assert "Ausgabe 2026" in t.quelle and "2690-1254" in t.quelle
    e, n = 2690007.3, 1254990.6
    assert t.hoehe(e, n) == pytest.approx(400 + 0.1 * 7.3 + 0.05 * 990.6, abs=1e-6)


def test_fehlende_kachel(tmp_path):
    with pytest.raises(FileNotFoundError):
        alti05.terrain_box(2700001.0, 1254001.0, 2700002.0, 1254002.0, tmp_path)
