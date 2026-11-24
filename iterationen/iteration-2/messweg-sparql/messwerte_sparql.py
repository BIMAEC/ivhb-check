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
from rdflib.namespace import PROV, RDF, RDFS, XSD, Namespace
from geo3d import GEO, IVHBA
from fakten import BEO

import geo3d as g3
from dispatcher import HIER
from varianten import MODELLE, lauf_zu

sys.path.insert(0, str(HIER.parents[0] / "messdienst-ios"))
from messdienst.ausgabe import IVHB, MS, UNIT, _dec  # noqa: E402  (gleiche Rundung wie das Ist-Format)

REPO = HIER.parents[1]
AUS = REPO / "experiments" / "runs" / "messwerte"
MASSE = ["lichteHoehe", "lichteHoeheHalbeFlaeche", "gesamtHoehe", "fassadenHoehe", "kniestockHoehe", "gebaeudeLaenge", "gebaeudeBreite",
         "anrechenbareGebaeudeflaeche", "anliegend", "Anbaute",
         "grenzAbstand", "gebaeudeAbstand", "ugAusragungMittel",
         "ruecksprungTraufseiten", "azGeschossflaeche", "bauvolumenUeberTerrain", "gruenflaechenziffer", "Hauptwohnseite"]
#: Zählung in der Zusammenfassung (die Regeln wählt MASSE; die Seiten hängen an ivhb:fassadenHoehe)
ZAEHLE = [m for m in MASSE if m not in ("bauvolumenUeberTerrain", "gruenflaechenziffer", "Hauptwohnseite")] + [
                                                                  "fensterflaeche", "anSeite", "raumFenster", "anrechenbareGruenflaeche",
                                                                  "unbebauteParzellenflaeche", "avBodenflaechen", "fassadenHoeheSeite", "ugAusragungMaximum", "geschossHoeheBisDach",
                                                                  "flachdachDarunter", "huellvolumen", "ueberdeckteTeile"]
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
SELECT ?k ?nr ?quelle ?d ?zb ?ab WHERE { ?k a g3:Baukoerper ; g3:nr ?nr ; g3:zoneBoden ?zb .
  OPTIONAL { ?k g3:umrissQuelle ?quelle } OPTIONAL { ?k g3:dachElement ?d } BIND(EXISTS { ?k a ivhb:Anbaute } AS ?ab) }"""
#: U.4 Schritt 1: die Gebäudeseiten, die die Regel ivhba:fassadenHoeheSeite_G3 geschrieben hat (nur lesen).
SEITEN = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?s ?nr ?h ?len ?az ?gs ?sw ?an ?ga WHERE { ?k a g3:Baukoerper ; g3:seite ?s . ?s a ivhb:Gebaeudeseite ; g3:nr ?nr ;
  ivhb:fassadenHoehe ?h ; ivhb:fassadenLaenge ?len ; ivhb:azimut ?az ; ivhb:giebelseite ?gs ; geo:asWKT ?sw .
  OPTIONAL { ?s ivhb:anliegend ?an } OPTIONAL { ?s ivhb:grenzAbstand ?ga } } ORDER BY ?k ?nr"""
#: Schlüssel des Kniestocks: die Geschossplatte, deren Oberseite der Regelwert «boden» ist (bei Gleichstand die grösste GUID,
#: wie Messdienst max((top, gid))); nur Zuordnung, kein Messen.
#: U.4 #7: AZ-Geschossfläche je Geschoss (Regel ivhba:azGeschossflaeche_Regel) mit ihren Teilen für die Messung
AZ = PF + """SELECT ?st ?s ?fr ?fw ?de WHERE { ?st ivhb:azGeschossflaeche ?s .
  OPTIONAL { SELECT ?st (SUM(?f) AS ?fr) WHERE { ?st bot:hasSpace ?r . ?r ivhba:azAnrechenbar true ; ivhba:raumflaeche ?f } GROUP BY ?st }
  OPTIONAL { SELECT ?st (SUM(?f2) AS ?fw) WHERE { { SELECT DISTINCT ?st ?w ?f2 WHERE { ?st bot:containsElement ?w . ?w a beo:Wall ;
      ivhb:istAussenwand false ; ivhb:wandGrundflaeche ?f2 . { ?w ivhba:wandBegrenztRaum ?r2 . ?r2 ivhba:azAnrechenbar true }
      UNION { FILTER NOT EXISTS { ?st bot:containsElement ?x . ?x ivhba:wandBegrenztRaum ?y } } } } } GROUP BY ?st }
  OPTIONAL { ?st ivhba:flaecheInnerhalbAussenwaende ?de } } ORDER BY ?st"""
#: U.4 #11 BMZ.1: Hüllvolumen je Gebäude und die überdeckten Teile ohne Abschluss (Regeln ivhba:huellvolumen_G3, UeberdeckterTeil_G3)
HUELLE = PF + """SELECT ?b ?v WHERE { ?b ivhba:huellvolumen ?v } ORDER BY ?b"""
GRUEN = PF + """SELECT ?pz ?g ?u WHERE { ?pz a ivhba:AVParzelle . OPTIONAL { ?pz ivhb:anrechenbareGruenflaeche ?g }
  OPTIONAL { ?pz ivhba:unbebauteParzellenflaeche ?u } }"""
TEILE = PF + """SELECT ?t ?b ?a ?vt ?ft ?p WHERE { ?t a ivhba:UeberdeckterTeil ; ivhba:teilVon ?b ; ivhba:umgrenzungsanteil ?a ;
  ivhba:teilVolumen ?vt ; ivhba:teilFlaeche ?ft ; geo:asWKT ?p } ORDER BY ?t"""
#: U.4 Fenster: je Fenster Fläche, Seite und Raum (Regeln ivhb:fensterflaeche_G3, ivhba:anSeite_G3, ivhba:fensterBegrenztRaum_G3),
#: dazu Name und Langname des Raums (Rohfakten für die Einstufung Hauptwohnraum, R0d)
FENSTER = PF + """SELECT ?f ?a ?s ?r ?rl ?rn WHERE { ?f a beo:Window . OPTIONAL { ?f ivhb:fensterflaeche ?a } OPTIONAL { ?f ivhb:anSeite ?s }
  OPTIONAL { ?f ivhba:fensterBegrenztRaum ?r . OPTIONAL { ?r rdfs:label ?rl } OPTIONAL { ?r <https://example.org/ifc#longName> ?rn } } } ORDER BY ?f ?s ?r"""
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


def av_bodenflaechen_aus_lauf(modell: str) -> list[tuple[str, str]]:
    """U.4 #12: Bodenflächen mit Art, heute nur aus dem Viewer-Lauf (resultate.daten.bodenbedeckung[]: art, artzh, polygone =
    Polygone als Ringe, LV95), je Fläche (Art «art artzh», WKT). Die Läufe bis 24.11.2026 speichern sie nicht: dann leer, und es
    gibt keine Grünfläche. Die Quelle ist offen (U.4m: vom Idealbild her die Umgebung im IFC); diese Funktion lädt nur."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError):
        return []
    out = []
    for v in d.get("laeufe", {}).values():
        for x in (((v.get("resultate") or {}).get("daten") or {}).get("bodenbedeckung") or []):
            text = " ".join(t for t in (x.get("art"), x.get("artzh"), x.get("bezeichnung")) if isinstance(t, str) and t).strip()
            polys = ["((" + "), (".join(", ".join(f"{e} {n}" for e, n in (list(r) + list(r[:1]))) for r in p) + "))"
                     for p in (x.get("polygone") or []) if p and len(p[0]) >= 3]
            if text and polys:
                out.append((text, g3.CRS + "MULTIPOLYGON (" + ", ".join(polys) + ")"))
        break
    return out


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
    boden = av_bodenflaechen_aus_lauf(pfad.stem)
    for i, (t, w) in enumerate(boden):  # U.4 #12: Rohfakt aus dem Lauf
        n, gn = URIRef(f"urn:bodenflaeche:{i}"), URIRef(f"urn:bodenflaeche:{i}:geometrie")
        F.add((n, RDF.type, IVHBA.Bodenflaeche)); F.add((n, IVHBA.bodenArt, Literal(t))); F.add((n, GEO.hasGeometry, gn))
        F.add((n, IVHBA.quelle, Literal("AV-Bodenbedeckung aus dem Viewer-Lauf (Bestand)")))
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
                              "gebaeudeabstand": g3.onto_abfrage("gebaeudeAbstand"), "az": AZ, "huelle": HUELLE, "teile": TEILE, "gruen": GRUEN, "fenster": FENSTER,
                              "ugausragung": g3.onto_abfrage("ugAusragungMittel"),
                              "ruecksprung": g3.onto_abfrage("ruecksprungTraufseiten")}, masse=MASSE, nach_regeln=g3.terrain_alti05(tq))
    tq = tq[0]
    f = ifcopenshell.open(str(pfad))

    g = Graph()
    for p, ns in (("ivhb", IVHB), ("ivhba", IVHBA), ("geo", GEO), ("ms", MS), ("unit", UNIT), ("prov", PROV)):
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
        k = koerper.setdefault(x["k"], {"nr": int(x["nr"]), "quelle": x["quelle"], "daecher": [], "zb": x["zb"], "ab": x.get("ab")})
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
    bot = Namespace("https://w3id.org/bot#")
    for st in f.by_type("IfcBuildingStorey"):  # U.4 Geschossarten Teil 2: Geschoss, Gebäude und Name (Rohfakten für R0d, R0z)
        b = ue.get_aggregate(st)
        g.add((ifc(st.GlobalId), RDF.type, bot.Storey))
        if st.Name:
            g.add((ifc(st.GlobalId), RDFS.label, Literal(st.Name)))
        if b is not None and b.is_a("IfcBuilding"):
            g.add((ifc(b.GlobalId), bot.hasStorey, ifc(st.GlobalId)))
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
        if k["ab"] is not None:  # U.4h
            if k["ab"] == "true":
                g.add((s, RDF.type, IVHB.Anbaute))
            z["Anbaute"] += k["ab"] == "true"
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
    for x in r["ugausragung"]["zeilen"]:  # U.4 Geschossarten Teil 1: je Geschoss (IfcBuildingStorey)
        z["ugAusragungMittel"] += wert(URIRef(x["st"]), IVHB.ugAusragungMittel, x["h"])
        z["ugAusragungMaximum"] += wert(URIRef(x["st"]), IVHB.ugAusragungMaximum, x["hmax"])
    for x in r["ruecksprung"]["zeilen"]:  # U.4 Geschossarten Teil 1b: je Geschoss
        z["ruecksprungTraufseiten"] += wert(URIRef(x["st"]), IVHB.ruecksprungTraufseiten, x["h"])
        z["geschossHoeheBisDach"] += wert(URIRef(x["st"]), IVHB.geschossHoeheBisDach, x.get("hg"))
        if x.get("fl") is not None:  # U.4 Geschossarten Teil 2: Merkmal ohne Messung (wie ivhb:anliegend)
            g.add((URIRef(x["st"]), IVHB.flachdachDarunter, Literal(x["fl"] == "true", datatype=XSD.boolean)))
            z["flachdachDarunter"] += 1
    for x in r["az"]["zeilen"]:  # U.4 #7: je Geschoss, AZ Stufe B (Räume, Innenwände, Deckel)
        z["azGeschossflaeche"] += wert(URIRef(x["st"]), IVHB.azGeschossflaeche, x["s"], einheit=UNIT.M2, raeume=x.get("fr"),
                                       innenwaende=x.get("fw"), deckel=x.get("de"))
    for x in r["huelle"]["zeilen"]:  # U.4 #11 BMZ.1: je Gebäude, mit offenen Teilen (die Regel R1n3 zieht sie ab)
        z["huellvolumen"] += wert(URIRef(x["b"]), IVHBA.huellvolumen, x["v"], einheit=UNIT.M3)
    for x in r["teile"]["zeilen"]:  # je überdeckter Teil ohne Abschluss: Merkmale ohne Messung (wie die Gebäudeseiten)
        t = URIRef(x["t"])
        g.add((t, RDF.type, IVHBA.UeberdeckterTeil)); g.add((t, IVHBA.teilVon, URIRef(x["b"])))
        for p, k in ((IVHBA.umgrenzungsanteil, "a"), (IVHBA.teilVolumen, "vt"), (IVHBA.teilFlaeche, "ft")):
            g.add((t, p, Literal(x[k], datatype=XSD.decimal)))
        g.add((t, GEO.asWKT, Literal(x["p"], datatype=GEO.wktLiteral)))
        z["ueberdeckteTeile"] += 1
    for x in r["gruen"]["zeilen"]:  # U.4 #12: an der eigenen Parzelle (urn:parzelle:eigene)
        z["anrechenbareGruenflaeche"] += wert(URIRef(x["pz"]), IVHB.anrechenbareGruenflaeche, x.get("g"), einheit=UNIT.M2)
        z["unbebauteParzellenflaeche"] += wert(URIRef(x["pz"]), IVHBA.unbebauteParzellenflaeche, x.get("u"), einheit=UNIT.M2)
    z["avBodenflaechen"] = len(boden)
    seitenda = {x["s"] for v in seiten.values() for x in v}
    for x in r["fenster"]["zeilen"]:  # U.4 Fenster: je Fenster (beo:Window), Seite nur, wenn sie in dieser Datei steht
        fi = URIRef(x["f"])
        if (fi, RDF.type, BEO.Window) not in g:
            g.add((fi, RDF.type, BEO.Window))
            z["fensterflaeche"] += wert(fi, IVHB.fensterflaeche, x.get("a"), einheit=UNIT.M2)
        if x.get("s") and x["s"] in seitenda and (fi, IVHB.anSeite, URIRef(x["s"])) not in g:
            g.add((fi, IVHB.anSeite, URIRef(x["s"]))); z["anSeite"] += 1
        if x.get("r") and (URIRef(x["r"]), bot.adjacentElement, fi) not in g:  # aus ivhba:fensterBegrenztRaum (IFC, sonst Geometrie)
            ri = URIRef(x["r"])
            g.add((ri, RDF.type, bot.Space)); g.add((ri, bot.adjacentElement, fi)); z["raumFenster"] += 1
            if x.get("rl"):
                g.add((ri, RDFS.label, Literal(x["rl"])))
            if x.get("rn"):
                g.add((ri, IVHB.raumName, Literal(x["rn"])))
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
