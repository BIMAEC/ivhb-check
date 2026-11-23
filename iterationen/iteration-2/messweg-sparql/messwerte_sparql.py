"""U.3 Teil 1: die Messwerte-Datei je Modell aus dem SPARQL-Weg.

Je Modell: materialisieren (geo3d.materialisiere, Baukörper samt Dachprojektion), Terrain = massgebendes Terrain, vereinfacht
(swissALTI3D 0.5 m, Ausgabe 2026, T.1c; Kacheln lokal, nur gelesen), in Oxigraph die Regeln der Ontologie anwenden
(ivhb.ttl 9.M3, 9.M9) und die Werte lesen. Format wie 5d10120 (tools/messdienst-ios/messwerte.py): je Wert ein Tripel
<urn:ifc:GUID> ivhb:<Mass> Wert und daneben die Messung (ms:Messung: groesse, wert, einheit, prov:wasGeneratedBy).
Schlüssel wie im Messdienst:
  ivhb:lichteHoehe, ivhb:lichteHoeheHalbeFlaeche   IfcSpace (ms:maximum = grösste lichte Höhe über dem Grundriss)
  ivhb:fassadenHoehe, ivhb:gesamtHoehe             Baukörper 1 aus der Fassadenflucht: erstes IfcBuilding; Baukörper aus der
                                                   Dachprojektion: erstes eigenes Dachelement (alle in ms:dachElement)
  ivhb:kniestockHoehe                              IfcBuildingStorey, das die Geschossplatte enthält (ms:platte)
Messdienst und Läufer bleiben nur Gegenprobe (vergleich_u3.py gegen 5d10120).

Aufruf (aus tools/dispatcher, sauberer Commit): python messwerte_sparql.py [Filter]
Ausgabe: experiments/runs/messwerte/<Modell>.ttl und messwerte-zusammenfassung.jsonl
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import ifcopenshell
import ifcopenshell.util.element as ue
from rdflib import BNode, Graph, Literal, URIRef
from rdflib.namespace import PROV, RDF, XSD
from geo3d import GEO, IVHBA

import geo3d as g3
from dispatcher import HIER
from varianten import MODELLE, lauf_zu

sys.path.insert(0, str(HIER.parents[0] / "messdienst-ios"))
from messdienst.ausgabe import IVHB, MS, UNIT, _dec  # noqa: E402  (gleiche Rundung wie das Ist-Format)

REPO = HIER.parents[1]
AUS = REPO / "experiments" / "runs" / "messwerte"
MASSE = ["lichteHoehe", "lichteHoeheHalbeFlaeche", "gesamtHoehe", "fassadenHoehe", "kniestockHoehe", "gebaeudeLaenge", "gebaeudeBreite",
         "anrechenbareGebaeudeflaeche", "anliegend",
         "grenzAbstand", "gebaeudeAbstand"]
#: Zählung in der Zusammenfassung (die Regeln wählt MASSE; die Seiten hängen an ivhb:fassadenHoehe)
ZAEHLE = MASSE + ["fassadenHoeheSeite"]
COMMIT = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, cwd=HIER).stdout.strip()
SAUBER = subprocess.run(["git", "status", "--porcelain", "--", ".", "../../ontologie", "../../experiments/runs/messwerte"],
                        capture_output=True, text=True, cwd=HIER).stdout.strip() == ""
PF = g3._praefixe(g3.ableitung_graph())
LICHTE = PF + """SELECT ?r ?h ?hh ?hmax WHERE {
  ?r geo3d:deckeTreffer ?pd .
  OPTIONAL { ?r ivhb:lichteHoehe ?h } OPTIONAL { ?r ivhb:lichteHoeheHalbeFlaeche ?hh }
  ivhb:lichteHoehe ivhba:aufloesung ?a . BIND(1.0e0 / xsd:double(?a) AS ?je)
  BIND(ROUND(geo3d:maxM(?pd) * ?je) / ?je AS ?hmax) }"""
KOERPER = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?nr ?quelle ?d ?zb WHERE { ?k a g3:Baukoerper ; g3:nr ?nr ; g3:zoneBoden ?zb .
  OPTIONAL { ?k g3:umrissQuelle ?quelle } OPTIONAL { ?k g3:dachElement ?d } }"""
#: U.4 Schritt 1: die Gebäudeseiten, die die Regel ivhba:fassadenHoeheSeite_G3 geschrieben hat (nur lesen).
SEITEN = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?s ?nr ?h ?len ?az ?gs ?sw ?an ?ga WHERE { ?k a g3:Baukoerper ; g3:seite ?s . ?s a ivhb:Gebaeudeseite ; g3:nr ?nr ;
  ivhb:fassadenHoehe ?h ; ivhb:fassadenLaenge ?len ; ivhb:azimut ?az ; ivhb:giebelseite ?gs ; geo:asWKT ?sw .
  OPTIONAL { ?s ivhb:anliegend ?an } OPTIONAL { ?s ivhb:grenzAbstand ?ga } } ORDER BY ?k ?nr"""
#: Schlüssel des Kniestocks: die Geschossplatte, deren Oberseite der Regelwert «boden» ist (bei Gleichstand die grösste GUID,
#: wie Messdienst max((top, gid))); nur Zuordnung, kein Messen.
PLATTEN = PF + """SELECT ?p ?pw WHERE { ?gb ivhba:gruppe ivhba:Geschossboeden . ?p ivhba:inGruppe ?gb ; geo:hasGeometry/geo:asWKT ?pw }"""


def parzelle_aus_lauf(modell: str) -> str | None:
    """Ring der eigenen Parzelle aus dem Viewer-Lauf (resultate.daten.baulinien.plan.eigene, LV95, im Lauf auf 0.1 m gerundet) als
    WKT; None ohne Lauf oder Ring."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError):
        return None
    for v in d.get("laeufe", {}).values():
        r = (((v.get("resultate") or {}).get("daten") or {}).get("baulinien") or {}).get("plan", {}).get("eigene")
        if r and len(r) >= 3:
            return g3.CRS + "POLYGON ((" + ", ".join(f"{e} {n}" for e, n in r) + "))"
    return None


def av_gebaeude_aus_lauf(modell: str) -> list[str]:
    """Umrisse der AV-Gebäude der Umgebung aus dem Viewer-Lauf (resultate.daten.gebaeudeabstand.nachbarn[].umriss, LV95) als
    WKT. Die Läufe bis 23.11.2026 speichern sie nicht (nur ist und nachbar): dann leer, und es gibt keinen Gebäudeabstand."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError):
        return []
    for v in d.get("laeufe", {}).values():
        nb = (((v.get("resultate") or {}).get("daten") or {}).get("gebaeudeabstand") or {}).get("nachbarn") or []
        return [g3.CRS + "POLYGON ((" + ", ".join(f"{e} {n}" for e, n in (x["umriss"] + x["umriss"][:1])) + "))"
                for x in nb if len(x.get("umriss") or []) >= 3]
    return []


def sha(p: Path) -> str:
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def ifc(gid: str) -> URIRef:
    return URIRef(f"urn:ifc:{gid}")


def schreibe_modell(pfad: Path) -> tuple[Graph, dict]:
    F, info = g3.materialisiere(str(pfad))
    F.parse(g3.ABLEITUNG)
    parzelle = parzelle_aus_lauf(pfad.stem)  # U.4 Grenzabstand: Rohfakt aus dem Lauf (Laden, nicht Messen)
    if parzelle:
        p, gp = URIRef("urn:parzelle:eigene"), URIRef("urn:parzelle:eigene:geometrie")
        F.add((p, RDF.type, IVHBA.AVParzelle)); F.add((p, GEO.hasGeometry, gp))
        F.add((gp, GEO.asWKT, Literal(parzelle, datatype=GEO.wktLiteral)))
    for i, w in enumerate(av_gebaeude_aus_lauf(pfad.stem)):  # U.4 Gebäudeabstand: Rohfakt aus dem Lauf
        n, gn = URIRef(f"urn:avgebaeude:{i}"), URIRef(f"urn:avgebaeude:{i}:geometrie")
        F.add((n, RDF.type, IVHBA.AVGebaeude)); F.add((n, GEO.hasGeometry, gn))
        F.add((gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral)))
    nt = HIER / "aus" / "geo3d" / f"{pfad.stem}-messwerte.nt"
    nt.parent.mkdir(parents=True, exist_ok=True)
    F.serialize(nt, format="nt", encoding="utf-8")
    tq = []  # B.U3: massgebendes Terrain, vereinfacht swissALTI3D 0.5 m (geo3d.terrain_alti05)
    r = g3.oxigraph_lauf(nt, {"lichte": LICHTE, "koerper": KOERPER, "platten": PLATTEN,
                              "gesamt": g3.onto_abfrage("gesamtHoehe"), "fassade": g3.onto_abfrage("fassadenHoehe"),
                              "kniestock": g3.onto_abfrage("kniestockHoehe"), "seiten": SEITEN, "laenge": g3.onto_abfrage("gebaeudeLaenge"),
                              "breite": g3.onto_abfrage("gebaeudeBreite"),
                              "agbf": g3.onto_abfrage("anrechenbareGebaeudeflaeche"),
                              "gebaeudeabstand": g3.onto_abfrage("gebaeudeAbstand")}, masse=MASSE, nach_regeln=g3.terrain_alti05(tq))
    tq = tq[0]
    f = ifcopenshell.open(str(pfad))

    g = Graph()
    for p, ns in (("ivhb", IVHB), ("ms", MS), ("unit", UNIT), ("prov", PROV)):
        g.bind(p, ns)
    lauf = MS[f"lauf_sparql_{pfad.stem}"]
    g.add((lauf, RDF.type, PROV.Activity))
    for k, v in (("commit", COMMIT), ("sauber", SAUBER), ("werkzeug", "tools/dispatcher/messwerte_sparql.py (geo3d, Oxigraph, Regeln ivhb.ttl)"),
                 ("skriptSha256", sha(Path(__file__))), ("geo3dSha256", sha(HIER / "geo3d.py")),
                 ("ontologieSha256", sha(g3.ABLEITUNG)), ("geo3dOntologieSha256", sha(g3.ZIELBILD / "geo3d.ttl")),
                 ("ifc", pfad.name), ("ifcSha256", sha(pfad)), ("ifcopenshellVersion", ifcopenshell.version), ("terrainQuelle", tq)):
        g.add((lauf, MS[k], Literal(v)))
    g.add((lauf, PROV.endedAtTime, Literal(dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), datatype=XSD.dateTime)))

    def wert(s: URIRef, mass: URIRef, w, einheit=UNIT.M, **extra) -> int:
        if w is None:
            return 0
        g.add((s, mass, _dec(w)))
        m = BNode()
        g.add((s, MS.messung, m))
        for p, o in ((RDF.type, MS.Messung), (MS.groesse, mass), (MS.wert, _dec(w)), (MS.einheit, einheit), (PROV.wasGeneratedBy, lauf)):
            g.add((m, p, o))
        for k, v in extra.items():
            for x in (v if isinstance(v, list) else [v]):
                if x is not None:
                    g.add((m, MS[k], x if isinstance(x, URIRef) else (_dec(x) if isinstance(x, float) else Literal(x))))
        return 1

    z = {"modell": pfad.stem, "commit": COMMIT, "sauber": SAUBER, **{m: 0 for m in ZAEHLE}, "ohne_schluessel": [],
         "raeume": len(r["lichte"]["zeilen"]), "baukoerper": 0, "sek_regeln_und_laden": r["sek_laden"]}
    for x in r["lichte"]["zeilen"]:
        s = URIRef(x["r"])
        z["lichteHoehe"] += wert(s, IVHB.lichteHoehe, x["h"], maximum=x["hmax"])
        z["lichteHoeheHalbeFlaeche"] += wert(s, IVHB.lichteHoeheHalbeFlaeche, x["hh"])
    koerper = {}
    for x in r["koerper"]["zeilen"]:
        k = koerper.setdefault(x["k"], {"nr": int(x["nr"]), "quelle": x["quelle"], "daecher": [], "zb": x["zb"]})
        if x["d"]:
            k["daecher"].append(x["d"].rsplit(":", 1)[1])
    z["baukoerper"] = len(koerper)
    gesamt = {x["k"]: x["h"] for x in r["gesamt"]["zeilen"]}
    fassade = {x["k"]: x["h1mm"] for x in r["fassade"]["zeilen"] if x["art"] == "traufseitig"}
    knie = {x["k"]: x for x in r["kniestock"]["zeilen"]}
    laenge = {x["k"]: x["h"] for x in r["laenge"]["zeilen"]}
    breite = {x["k"]: x["h"] for x in r["breite"]["zeilen"]}
    seiten = {}
    for x in r["seiten"]["zeilen"]:
        seiten.setdefault(x["k"], []).append(x)
    gebaeude = f.by_type("IfcBuilding")
    for kiri, k in sorted(koerper.items(), key=lambda t: t[1]["nr"]):
        if k["quelle"] == "Dachprojektion":
            d = sorted(set(k["daecher"]))
            s, extra = ifc(d[0]), {"umrissQuelle": "Dachprojektion", "dachElement": [ifc(x) for x in d]}
        elif k["nr"] == 1 and gebaeude:
            s, extra = ifc(gebaeude[0].GlobalId), {"umrissQuelle": "Aussenwände"}
        else:
            z["ohne_schluessel"].append(k["nr"])
            continue
        extra["baukoerper"] = str(k["nr"])
        z["fassadenHoehe"] += wert(s, IVHB.fassadenHoehe, fassade.get(kiri), **extra)
        z["gesamtHoehe"] += wert(s, IVHB.gesamtHoehe, gesamt.get(kiri), **extra)
        z["gebaeudeLaenge"] += wert(s, IVHB.gebaeudeLaenge, laenge.get(kiri), **extra)
        z["gebaeudeBreite"] += wert(s, IVHB.gebaeudeBreite, breite.get(kiri), **extra)
        for x in seiten.get(kiri, []):
            si = URIRef(x["s"])
            g.add((si, RDF.type, IVHB.Gebaeudeseite))
            g.add((si, IVHB.seiteVon, s))
            g.add((si, IVHB.fassadenLaenge, _dec(round(x["len"], 2))))
            g.add((si, IVHB.azimut, _dec(round(x["az"], 1))))
            g.add((si, IVHB.giebelseite, Literal(x["gs"] == "true", datatype=XSD.boolean)))
            g.add((si, IVHB.anliegend, Literal(x["an"] == "true", datatype=XSD.boolean)))  # U.4e
            z["anliegend"] += x["an"] == "true"
            g.add((si, GEO.asWKT, Literal(x["sw"], datatype=GEO.wktLiteral)))
            z["fassadenHoeheSeite"] += wert(si, IVHB.fassadenHoehe, x["h"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
            z["grenzAbstand"] += wert(si, IVHB.grenzAbstand, x["ga"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
        if kiri in knie:
            from shapely import wkt
            zb = wkt.loads(g3._ohne_crs(k["zb"]))
            kand = [(g3.f_maxZ(x["pw"]), x["p"].rsplit(":", 1)[1]) for x in r["platten"]["zeilen"]
                    if zb.contains(wkt.loads(g3._ohne_crs(g3.f_mitte2D(x["pw"]))))]
            p = max(c for c in kand if abs(c[0] - knie[kiri]["boden"]) < 1e-9)[1]
            gs = ue.get_container(f.by_guid(p))
            z["kniestockHoehe"] += wert(ifc(gs.GlobalId), IVHB.kniestockHoehe, knie[kiri]["h1mm"], platte=ifc(p), baukoerper=str(k["nr"]))
    for x in r["agbf"]["zeilen"]:  # U.4 Schritt 5: je Gebäude (IfcBuilding), Baukörper vereinigt
        z["anrechenbareGebaeudeflaeche"] += wert(URIRef(x["b"]), IVHB.anrechenbareGebaeudeflaeche, x["h"], einheit=UNIT.M2)
    for x in r["gebaeudeabstand"]["zeilen"]:  # U.4 Gebäudeabstand: je Gebäude, zum nächsten AV-Gebäude
        z["gebaeudeAbstand"] += wert(URIRef(x["b"]), IVHB.gebaeudeAbstand, x["h"])
    return g, z


def main(argv) -> int:
    filt = argv[1] if len(argv) > 1 else ""
    AUS.mkdir(parents=True, exist_ok=True)
    zeilen = []
    for p in sorted(MODELLE.glob("EFH_M*.ifc")):
        if filt not in p.stem:
            continue
        g, z = schreibe_modell(p)
        g.serialize(AUS / f"{p.stem}.ttl", format="turtle", encoding="utf-8")
        zeilen.append(z)
        print(json.dumps(z, ensure_ascii=False), flush=True)
    if not filt:
        with open(AUS / "messwerte-zusammenfassung.jsonl", "w", encoding="utf-8", newline="\n") as fh:
            for z in zeilen:
                fh.write(json.dumps(z, ensure_ascii=False) + "\n")
    for k in ZAEHLE:
        print(f"{k}: {sum(z[k] for z in zeilen)} Werte in {sum(z[k] > 0 for z in zeilen)} von {len(zeilen)} Modellen")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
