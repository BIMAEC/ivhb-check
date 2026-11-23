"""Output: JSON and Turtle with measurement nodes and provenance (kernel, version, script hash, IFC hash)."""
from __future__ import annotations

import math
import datetime as dt
import hashlib
import json
import os
from pathlib import Path

import ifcopenshell
from rdflib import Graph, Literal, Namespace, URIRef, BNode
from rdflib.namespace import RDF, RDFS, XSD, PROV

IVHB = Namespace("http://example.org/ivhb#")
MS = Namespace("http://example.org/messdienst#")
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
BOT = Namespace("https://w3id.org/bot#")
UNIT = Namespace("http://qudt.org/vocab/unit/")
EX = Namespace("http://example.org/model#")
LV95 = "<http://www.opengis.net/def/crs/EPSG/0/2056> "


def sha256_datei(pfad: str) -> str:
    h = hashlib.sha256()
    with open(pfad, "rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def skript_hash() -> str:
    """Hash over the service's own source files, sorted by name."""
    h = hashlib.sha256()
    for p in sorted(Path(__file__).parent.glob("*.py")):
        h.update(p.name.encode())
        h.update(p.read_bytes())
    return h.hexdigest()


def herkunft(ifc: str, kern: str, terrain) -> dict:
    return {
        "werkzeug": "messdienst-ios",
        "kern": kern,
        "ifcopenshell": ifcopenshell.version,
        "skript_sha256": skript_hash(),
        "ifc": os.path.basename(ifc),
        "ifc_sha256": sha256_datei(ifc),
        "terrain_quelle": terrain.quelle,
        "terrain_art": terrain.art,
        "zeit": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
    }


def als_json(baukoerper, her: dict, raeume=()) -> dict:
    return {"herkunft": her, "baukoerper": [b.als_dict() for b in baukoerper], "raeume": [r.als_dict() for r in raeume]}


def als_ist_wert(x: float) -> float:
    """Value for the Ist-Graph, rounded to 1 mm with halves up (towards +inf), like `alsIstWert` in the viewer
    (lib/rdf/istWert.ts, JS Math.round(w/0.001)/1000). Not Python round() (to even) and not f"{x:.3f}" (binary)."""
    return math.floor(float(x) / 0.001 + 0.5) / 1000


def _dec(x):
    return Literal(f"{als_ist_wert(x):.3f}", datatype=XSD.decimal)


def als_turtle(baukoerper, her: dict, raeume=()) -> Graph:
    g = Graph()
    for p, ns in (("ivhb", IVHB), ("ms", MS), ("geo", GEO), ("bot", BOT), ("unit", UNIT), ("prov", PROV), ("ex", EX)):
        g.bind(p, ns)
    lauf = MS[f"lauf_{her['ifc_sha256'][:12]}_{her['kern']}"]
    g.add((lauf, RDF.type, PROV.Activity))
    g.add((lauf, MS.kern, Literal(her["kern"])))
    g.add((lauf, MS.ifcopenshellVersion, Literal(her["ifcopenshell"])))
    g.add((lauf, MS.skriptSha256, Literal(her["skript_sha256"])))
    g.add((lauf, MS.ifcSha256, Literal(her["ifc_sha256"])))
    g.add((lauf, MS.terrainQuelle, Literal(her["terrain_quelle"])))
    g.add((lauf, PROV.endedAtTime, Literal(her["zeit"], datatype=XSD.dateTime)))

    def messung(subjekt: URIRef, groesse: URIRef, wert, extra: dict):
        if wert is None:
            return
        g.add((subjekt, groesse, _dec(wert)))
        m = BNode()
        g.add((subjekt, MS.messung, m))
        g.add((m, RDF.type, MS.Messung))
        g.add((m, MS.groesse, groesse))
        g.add((m, MS.wert, _dec(wert)))
        g.add((m, MS.einheit, UNIT.M))
        g.add((m, PROV.wasGeneratedBy, lauf))
        for k, v in extra.items():
            if v is None:
                continue
            if k in ("ort", "terrainOrt") and isinstance(v, list) and len(v) == 3:
                g.add((m, MS[k], Literal(f"{LV95}POINT Z ({v[0]} {v[1]} {v[2]})", datatype=GEO.wktLiteral)))
            elif k == "bezugWkt":
                g.add((m, MS[k], Literal(LV95 + v, datatype=GEO.wktLiteral)))
            else:
                g.add((m, MS[k], _dec(v) if isinstance(v, float) else Literal(v)))

    for b in baukoerper:
        geb = EX[f"Gebaeude_{b.nr}"]
        g.add((geb, RDF.type, IVHB.Gebaeude))
        fl = EX[f"Fassadenflucht_{b.nr}"]
        g.add((geb, MS.fassadenflucht, fl))
        g.add((fl, GEO.asWKT, Literal(LV95 + b.umriss_wkt, datatype=GEO.wktLiteral)))
        trauf = next((s for s in b.seiten if s.nr == b.fassadenhoehe_seite), None)
        messung(geb, IVHB.fassadenHoehe, b.fassadenhoehe,
                {"ort": trauf.punkt if trauf else None, "terrain": trauf.terrain if trauf else None, "seite": b.fassadenhoehe_seite})
        messung(geb, IVHB.gesamtHoehe, b.gesamthoehe, {"ort": b.gesamthoehe_punkt, "terrain": b.gesamthoehe_terrain,
                 "terrainOrt": b.gesamthoehe_terrain_punkt, "bezug": b.gesamthoehe_bezug, "bezugWkt": b.gesamthoehe_bezug_wkt})
        messung(geb, IVHB.kniestockHoehe, b.kniestock, {"boden": b.kniestock_boden, "oben": b.kniestock_oben})
        for s in b.seiten:
            sn = EX[f"Gebaeudeseite_{b.nr}_{s.nr}"]
            g.add((sn, RDF.type, IVHB.Gebaeudeseite))
            g.add((geb, MS.seite, sn))
            g.add((sn, GEO.asWKT, Literal(LV95 + s.wkt, datatype=GEO.wktLiteral)))
            if s.giebelseitig is not None:
                g.add((sn, MS.giebelseitig, Literal(bool(s.giebelseitig))))
            messung(sn, IVHB.grenzAbstand, s.grenzabstand, {})
            messung(sn, MS.hoeheUeberTerrain, s.hoehe_ueber_terrain, {"ort": s.punkt, "terrain": s.terrain})
        for h in b.hinweise:
            g.add((geb, RDFS.comment, Literal(h, lang="de")))
    for r in raeume:
        rn = EX[f"Raum_{r.gid}"]
        g.add((rn, RDF.type, BOT.Space))
        g.add((rn, RDFS.label, Literal(" ".join(x for x in (r.name, r.langname) if x))))
        messung(rn, IVHB.lichteHoehe, r.lichte_hoehe, {"ort": r.decke_ort, "boden": r.boden, "deckeElement": r.decke_element,
                 "lichteHoeheMax": r.lichte_hoehe_max, "ifcHeight": r.ifc_height, "ifcFinishCeilingHeight": r.ifc_finish_ceiling_height})
        for h in r.hinweise:
            g.add((rn, RDFS.comment, Literal(h, lang="de")))
    return g


def schreibe(baukoerper, her: dict, out_dir: str, raeume=()) -> tuple[str, str]:
    os.makedirs(out_dir, exist_ok=True)
    stamm = Path(her["ifc"]).stem
    pj = os.path.join(out_dir, f"{stamm}.messung.json")
    pt = os.path.join(out_dir, f"{stamm}.messung.ttl")
    with open(pj, "w", encoding="utf-8") as fh:
        json.dump(als_json(baukoerper, her, raeume), fh, ensure_ascii=False, indent=1)
    als_turtle(baukoerper, her, raeume).serialize(pt, format="turtle")
    return pj, pt
