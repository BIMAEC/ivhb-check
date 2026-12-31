"""QR.3 (Befunde M4 und N8 aus QR.1): zwei Prüfungen ohne Wirkung auf die Messwerte.
1. fakten.merkmal kodiert wie encodeURIComponent im Viewer (merkmale.ts): ! * ' ( ) bleiben, Leerzeichen und Umlaute werden kodiert;
   Namen ohne diese Zeichen geben dieselbe IRI wie vor QR.3.
2. messwerte_sparql meldet einen fehlenden Viewer-Lauf auf stderr («Warnung <Modell>: …») und gibt weiter None oder [] zurück.
Aufruf (im Ordner tools/dispatcher): python test_qr3.py
"""
import contextlib
import io
from urllib.parse import quote

import fakten as f
import messwerte_sparql as m

# 1. Kodierung
assert str(f.merkmal("Pset_WallCommon", "IsExternal")) == f.BSDDP_IRI + "IsExternal"
assert str(f.merkmal("Qto_SpaceBaseQuantities", "NetFloorArea")) == f.IFCP_IRI + "Qto_SpaceBaseQuantities.NetFloorArea"
assert str(f.merkmal("Pset_X", "Höhe (m)!*'")) == f.BSDDP_IRI + "H%C3%B6he%20(m)!*'"
assert str(f.merkmal("CustomPset_A", "Fläche (netto)")) == f.IFCP_IRI + "CustomPset_A.Fl%C3%A4che%20(netto)"
for name in ["IsExternal", "Geschosstyp", "Fläche netto", "a-b_c.d~e"]:  # ohne ! * ' ( ): gleich wie die frühere Kodierung
    assert str(f.merkmal("Pset_X", name)) == f.BSDDP_IRI + quote(name, safe="")
    assert str(f.merkmal("P", name)) == f.IFCP_IRI + quote(f"P.{name}", safe=".")

# 2. Warnung statt still leer
fehler = io.StringIO()
with contextlib.redirect_stderr(fehler):
    assert m.parzelle_aus_lauf("EFH_M9_gibtsnicht") is None
    assert m.verkehrsbaulinien_aus_lauf("EFH_M9_gibtsnicht") == []
    assert m.av_bodenflaechen_aus_lauf("EFH_M9_gibtsnicht") == []
zeilen = [z for z in fehler.getvalue().splitlines() if z.startswith("Warnung EFH_M9_gibtsnicht:")]
assert len(zeilen) == 3, zeilen
print("QR.3: Kodierung 4 + 8 Fälle, Warnungen 3 von 3: ok")
