"""Messwerte-Datei je Modell (ARCH.2/ARCH.3, Projektteam 23.11.; format agreed with the Projektteam 23.11.): Turtle with the measured
values of steps 1 to 3, keyed by the IFC element, for the viewer to read instead of measuring itself.

Per value one direct triple <urn:ifc:GUID> ivhb:<Mass> value, and beside it the measurement (ms:Messung: groesse, wert, einheit,
prov:wasGeneratedBy the run). Values rounded like the viewer's Ist-Graph (als_ist_wert, 1 mm).
  ivhb:lichteHoehe              IfcSpace         Messdienst (smallest value over the plan; ms:maximum beside it)
  ivhb:lichteHoeheHalbeFlaeche  IfcSpace         Läufer of Onto-Steuerung (A.1), read from tools/onto-steuerung/aus/halbflaeche
  ivhb:kniestockHoehe           IfcBuildingStorey that contains the Dachgeschoss floor slab (ms:platte)
  ivhb:fassadenHoehe, ivhb:gesamtHoehe
                                IfcBuilding for the main body (outline from the outer walls); for bodies from the roof
                                projection (M.3) the first roof GUID, all roofs in ms:dachElement, ms:umrissQuelle
Terrain: standard of the service (swissALTI3D 0.5 m, edition 2026, T.1c).

Run (in tools/messdienst-ios, from a clean commit): <lokal>/werkzeuge\ifc2graph-venv\Scripts\python.exe -I messwerte.py [filter]
Output: experiments/runs/messwerte/<Modell>.ttl and messwerte-zusammenfassung.jsonl
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import ifcopenshell.util.element as ue
from rdflib import BNode, Graph, Literal, URIRef
from rdflib.namespace import PROV, RDF, XSD

sys.path.insert(0, str(Path(__file__).parent))
from messdienst.alti05 import terrain_um_modell  # noqa: E402
from messdienst.ausgabe import IVHB, MS, UNIT, _dec, herkunft  # noqa: E402
from messdienst.geometrie import lade  # noqa: E402
from messdienst.lichte_hoehe import lichte_hoehen  # noqa: E402
from messdienst.messung import miss  # noqa: E402
from referenz_30 import HAUPT, REPO, commit  # noqa: E402

LAEUFER = REPO / "tools" / "onto-steuerung" / "aus" / "halbflaeche"
AUS = REPO / "experiments" / "runs" / "messwerte"


def ifc(gid: str) -> URIRef:
    return URIRef(f"urn:ifc:{gid}")


def schreibe_modell(pfad: Path, c: str) -> tuple[Graph, dict]:
    modell = lade(str(pfad))
    t = terrain_um_modell(modell)
    bk = sorted(miss(modell, t), key=lambda b: b.nr)
    raeume = lichte_hoehen(modell)
    her = herkunft(str(pfad), modell.kern, t)
    lj = json.load(open(LAEUFER / f"nachweis-{pfad.stem}.json", encoding="utf-8"))
    halb = {z["fokus"]: z["halbe_flaeche"] for z in lj["zeilen"] if z.get("halbe_flaeche") is not None}

    g = Graph()
    for p, ns in (("ivhb", IVHB), ("ms", MS), ("unit", UNIT), ("prov", PROV)):
        g.bind(p, ns)
    ld = MS[f"lauf_messdienst_{pfad.stem}"]
    g.add((ld, RDF.type, PROV.Activity))
    for k, v in (("commit", c), ("skriptSha256", her["skript_sha256"]), ("ifc", her["ifc"]), ("ifcSha256", her["ifc_sha256"]),
                 ("kern", her["kern"]), ("ifcopenshellVersion", her["ifcopenshell"]), ("terrainQuelle", her["terrain_quelle"])):
        g.add((ld, MS[k], Literal(v)))
    g.add((ld, PROV.endedAtTime, Literal(her["zeit"], datatype=XSD.dateTime)))
    ll = MS[f"lauf_laeufer_{pfad.stem}"]
    g.add((ll, RDF.type, PROV.Activity))
    g.add((ll, MS.commit, Literal(lj["commit"])))
    g.add((ll, MS.werkzeug, Literal("tools/onto-steuerung/nachweis_halbflaeche.py")))
    g.add((ll, MS.ausgabe, Literal(f"tools/onto-steuerung/aus/halbflaeche/nachweis-{pfad.stem}.json")))

    def wert(s: URIRef, mass: URIRef, w, lauf: URIRef, **extra):
        if w is None:
            return 0
        g.add((s, mass, _dec(w)))
        m = BNode()
        g.add((s, MS.messung, m))
        for p, o in ((RDF.type, MS.Messung), (MS.groesse, mass), (MS.wert, _dec(w)), (MS.einheit, UNIT.M), (PROV.wasGeneratedBy, lauf)):
            g.add((m, p, o))
        for k, v in extra.items():
            for x in (v if isinstance(v, list) else [v]):
                if x is not None:
                    g.add((m, MS[k], x if isinstance(x, URIRef) else (_dec(x) if isinstance(x, float) else Literal(x))))
        return 1

    z = {"modell": pfad.stem, "commit": c, "laeufer_commit": lj["commit"], "lichteHoehe": 0, "lichteHoeheHalbeFlaeche": 0,
         "kniestockHoehe": 0, "fassadenHoehe": 0, "gesamtHoehe": 0, "ohne_schluessel": [], "raeume": len(raeume)}
    for r in raeume:
        z["lichteHoehe"] += wert(ifc(r.gid), IVHB.lichteHoehe, r.lichte_hoehe, ld, maximum=r.lichte_hoehe_max)
        z["lichteHoeheHalbeFlaeche"] += wert(ifc(r.gid), IVHB.lichteHoeheHalbeFlaeche, halb.get(r.gid), ll)
    z["halbe_ohne_raum"] = sorted(set(halb) - {r.gid for r in raeume})
    gebaeude = modell.datei.by_type("IfcBuilding")
    for b in bk:
        if b.umriss_quelle == "Dachprojektion":
            s = ifc(b.dach_gids[0])
            extra = {"umrissQuelle": b.umriss_quelle, "dachElement": [ifc(x) for x in b.dach_gids]}
        elif b.nr == 1 and gebaeude:
            s, extra = ifc(gebaeude[0].GlobalId), {"umrissQuelle": b.umriss_quelle}
        else:
            z["ohne_schluessel"].append(b.nr)
            continue
        extra["baukoerper"] = str(b.nr)
        z["fassadenHoehe"] += wert(s, IVHB.fassadenHoehe, b.fassadenhoehe, ld, **extra)
        z["gesamtHoehe"] += wert(s, IVHB.gesamtHoehe, b.gesamthoehe, ld, **extra)
        if b.kniestock is not None and b.kniestock_platte:
            gs = ue.get_container(modell.datei.by_guid(b.kniestock_platte))
            z["kniestockHoehe"] += wert(ifc(gs.GlobalId), IVHB.kniestockHoehe, b.kniestock, ld, platte=ifc(b.kniestock_platte), baukoerper=str(b.nr))
    return g, z


def main(argv) -> int:
    filt = argv[1] if len(argv) > 1 else ""
    c = commit()
    AUS.mkdir(parents=True, exist_ok=True)
    zeilen = []
    for p in sorted((HAUPT / "experiments" / "testmodelle" / "it2").glob("EFH_M*.ifc")):
        if filt not in p.stem:
            continue
        g, z = schreibe_modell(p, c)
        g.serialize(AUS / f"{p.stem}.ttl", format="turtle", encoding="utf-8")
        zeilen.append(z)
        print(json.dumps(z), flush=True)
    with open(AUS / "messwerte-zusammenfassung.jsonl", "w", encoding="utf-8", newline="\n") as fh:
        for z in zeilen:
            fh.write(json.dumps(z, ensure_ascii=False) + "\n")
    n = len(zeilen)
    for k in ("lichteHoehe", "lichteHoeheHalbeFlaeche", "kniestockHoehe", "fassadenHoehe", "gesamtHoehe"):
        print(f"{k}: {sum(z[k] for z in zeilen)} Werte in {sum(z[k] > 0 for z in zeilen)} von {n} Modellen")
    print(f"Raeume {sum(z['raeume'] for z in zeilen)}; Baukoerper ohne Schluessel {sum(len(z['ohne_schluessel']) for z in zeilen)}; "
          f"halbe Flaeche ohne Raum {sum(len(z['halbe_ohne_raum']) for z in zeilen)} -> {AUS}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
