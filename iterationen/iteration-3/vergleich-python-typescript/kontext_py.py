"""TS.K: Kontext je Modell für cli/pruefe.mjs aus den Eingaben des Python-Laufs (python-referenz), ohne Netz.
Die Geodienst-Antworten lädt dieser Code mit denselben Funktionen wie messwerte_sparql.schreibe_modell (nur gelesen, unverändert):
Parzelle und Verkehrsbaulinien aus dem Viewer-Lauf bzw. der Umgebung D.6/D.8, AV-Gebäude aus der Nachbardatei, Wald-, Gewässer-
abstandslinien, Waldgrenzen, Strassengebiet und Bodenflächen aus der Umgebung. Terrain: das TIN, das geo3d.terrain_alti05 im Python-
Lauf in den Store schrieb (BT.1-Korpus, Argument der Terrainfunktionen). Sollwerte: Zonendatei der Gemeinde (zonen-zielbild).
Format wie Kontext in src/index.ts: Geodienste als {wkt, merkmale}, Flags und Kataster als eigene Felder;
terrain als Text (die CLI macht daraus die Funktion terrain(umrisse)).
Aufruf (Ordner tools/dispatcher eines Checkouts von python-referenz, pruefarchitektur-venv, PRUEF_HAUPT=<derselbe Checkout>):
  python <dieses Skript> <bt1-korpus> <aus> [Filter]   -> <aus>/<modell>.json
"""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))
import messwerte_sparql as ms  # noqa: E402
from varianten import lauf_zu  # noqa: E402

KORPUS, AUS = Path(sys.argv[1]), Path(sys.argv[2]); AUS.mkdir(parents=True, exist_ok=True)
FILTER = sys.argv[3] if len(sys.argv) > 3 else ""
REPO = ms.REPO
assert Path(os.environ.get("PRUEF_HAUPT", "")).resolve() == REPO.resolve(), "PRUEF_HAUPT muss der Checkout von python-referenz sein"
ZONEN = REPO / "experiments" / "regeldateien" / "zonen-zielbild"
GEMEINDE = {"bassersdorf": "Bassersdorf", "duernten": "Durnten", "elgg": "Elgg", "embrach": "Embrach", "neftenbach": "Neftenbach",
            "richterswil": "Richterswil"}
TERRAIN_ARG = {"ueberdeckteTeile": 2, "umgrenzungsanteil": 3, "volumenTeil": 3}
MODELLE = sorted(p.stem for p in KORPUS.glob("EFH_M*.jsonl") if FILTER in p.stem)


def terrain(modell):
    blobs = set()
    for z in (json.loads(l) for l in (KORPUS / f"{modell}.jsonl").read_text(encoding="utf-8").splitlines() if l):
        if z["fn"] in TERRAIN_ARG:
            a = z["args"][TERRAIN_ARG[z["fn"]]]
            blobs.add(a["blob"] if isinstance(a, dict) else a)
    assert len(blobs) == 1, (modell, blobs)
    b = blobs.pop()
    return (KORPUS / "blobs" / f"{b}.wkt").read_text(encoding="utf-8"), b


def kataster(modell):
    """wie za-messwerte.mjs lauf(): Grundstücksfläche (ivhb:katasterFlaeche) und Grünfläche aus dem jüngsten Viewer-Lauf."""
    d = REPO / "experiments" / "runs" / "testmodelle-it2"
    f = sorted(p for p in d.glob(f"{modell}_*.json") if not p.name.endswith(("terrainproben.json", "nachbarn.json")))
    if not f:
        return {}
    s = f[-1].read_text(encoding="utf-8")
    m = re.search(r"ivhb:katasterFlaeche ([-+]?\d[\d.]*(?:[eE][-+]?\d+)?)", s)
    laeufe = list(json.loads(s).get("laeufe", {}).values())
    g = (((laeufe[0] if laeufe else {}).get("resultate") or {}).get("daten") or {}).get("gruenflaechenziffer", {}).get("gruenflaeche")
    return {"katasterFlaeche": m.group(1) if m else None, "gruenflaeche": None if g is None else str(g), "lauf": f[-1].name}


for modell in MODELLE:
    parzelle = ms.parzelle_aus_lauf(modell)
    nachbardatei, nachbarn = ms.av_gebaeude_aus_lauf(modell)
    linien = ms.verkehrsbaulinien_aus_umgebung(modell)
    linien_quelle = "umgebung"
    if linien is None:
        linien, linien_quelle = ms.verkehrsbaulinien_aus_lauf(modell), "lauf"
    wald = ms.waldabstandslinien_aus_umgebung(modell)
    waldgrenzen = ms.waldgrenzen_aus_umgebung(modell)
    gewaesser = ms.gewaesserabstandslinien_aus_umgebung(modell)
    umgebungsdatei, strassen = ms.strassengebiet_aus_umgebung(modell)
    boden = ms.av_bodenflaechen_aus_umgebung(modell)
    boden_quelle = "AV-Bodenbedeckung aus der Umgebung D.6 (Bestand)"
    if boden is None:
        boden, boden_quelle = ms.av_bodenflaechen_aus_lauf(modell), "AV-Bodenbedeckung aus dem Viewer-Lauf (Bestand)"
    tin, tin_blob = terrain(modell)
    gem = GEMEINDE[modell.split("_")[2]]
    zf = next(p for p in sorted(ZONEN.glob(f"{gem}-*.ttl")))
    kat = kataster(modell)
    eintraege = lambda ws, **m: [{"wkt": w, **({"merkmale": {kk: vv for kk, vv in m.items() if vv is not None}} if any(v is not None for v in m.values()) else {})} for w in ws]
    k = {
        "modell": modell,
        "terrain": tin,
        "geodienste": {
            "parzelle": eintraege([parzelle] if parzelle else []),
            "avGebaeude": [{"wkt": w, **({"merkmale": {"label": b}} if b else {})} for b, w in nachbarn],
            "verkehrsbaulinien": eintraege(list(linien), quelle=linien_quelle),
            "waldabstandslinien": eintraege(list(wald or [])),
            "waldgrenzen": eintraege(list(waldgrenzen)),
            "gewaesserabstandslinien": eintraege(list(gewaesser or [])),
            "strassengebiet": [{"wkt": w, **({"merkmale": {"strassenname": n}} if n else {})} for n, w in strassen],
            "bodenflaechen": [{"wkt": w, "merkmale": {"bodenArt": t, "quelle": boden_quelle}} for t, w in boden],
        },
        "ohneWaldabstandslinie": wald == [] and bool(parzelle),
        "ohneGewaesserabstandslinie": gewaesser == [] and bool(parzelle),
        "katasterFlaeche": kat.get("katasterFlaeche"),
        "gruenflaeche": kat.get("gruenflaeche"),
        "zonen": zf.read_text(encoding="utf-8"),
        "quellen": {
            "commit": "python-referenz f2675e1", "terrainBlob": tin_blob, "zonen": zf.name, "nachbarn": nachbardatei,
            "umgebung": umgebungsdatei, "verkehrsbaulinien": linien_quelle, "lauf": kat.get("lauf"),
        },
    }
    s = json.dumps(k, ensure_ascii=False, indent=1)
    (AUS / f"{modell}.json").write_text(s, encoding="utf-8")
    print(modell, {kk: len(v) for kk, v in k["geodienste"].items()}, "terrain", len(tin), "zonen", zf.name,
          hashlib.sha256(s.encode()).hexdigest()[:12], flush=True)
