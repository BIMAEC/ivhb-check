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
Einzelnes Zusatzmodell (TM.1): python messwerte_sparql.py --datei <ifc> --basis <Stamm des Ausgangsmodells>
  Parzelle, Nachbarn und Bodenflächen kommen aus den Läufen des Ausgangsmodells; Ausgabe in experiments/runs/messwerte-it2-erweitert/.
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
         "grenzAbstand", "grenzAbstandLotrecht", "gebaeudeAbstand", "baulinienAbstand", "waldabstandslinienAbstand", "gewaesserabstandslinienAbstand", "waldAbstand", "strassenAbstand", "ugAusragungMittel",
         "ruecksprungTraufseiten", "dachNeigung", "azGeschossflaeche", "bauvolumenUeberTerrain", "gruenflaechenziffer", "Hauptwohnseite", "hatAnrechenbareRaeume", "grundflaeche",
         "terrainUeberragen", "abgrabungTiefe", "grenzeAnStrasse", "dachaufbautenAnteil"]
#: Zählung in der Zusammenfassung (die Regeln wählt MASSE; die Seiten hängen an ivhb:fassadenHoehe)
ZAEHLE = [m for m in MASSE if m not in ("bauvolumenUeberTerrain", "gruenflaechenziffer", "Hauptwohnseite")] + [
                                                                  "abstandZuAV", "abstandZuEigen", "fensterflaeche", "anSeite", "raumFenster", "anrechenbareGruenflaeche",
                                                                  "unbebauteParzellenflaeche", "avBodenflaechen", "fassadenHoeheSeite", "ugAusragungMaximum", "geschossHoeheBisDach",
                                                                  "flachdachDarunter", "huellvolumen", "ueberdeckteTeile", "vorsprung", "vorsprungBreite", "abstandJeZiel",
                                                                  "raumflaeche", "azAnrechenbar", "raumtypSia416", "sia416Klassifikation", "sia416Abweichung", "nutzungsangabe", "raumOhneGeometrie", "verkehrsbaulinien", "waldabstandslinien", "gewaesserabstandslinien", "waldgrenzen", "strassengebiete", "schraegdach", "attikaFassadenbuendig",
                                                                  "absturzsicherung", "dachaufbautenBreite",
                                                                  "firstRichtung", "firstAusDach", "winkelZu_Parzellengrenze", "winkelZu_Strasse", "winkelZu_Himmelsrichtung", "winkelZu_Hoehenlinie"]  # ON.1
COMMIT = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, cwd=HIER).stdout.strip()
SAUBER = subprocess.run(["git", "status", "--porcelain", "--", ".", "../../ontologie", "../../experiments/runs/messwerte"],
                        capture_output=True, text=True, cwd=HIER).stdout.strip() == ""
PF = g3._praefixe(g3._ableitung_lesen())  # PF.1 A: einmal geparst, mit geo3d geteilt
LICHTE = PF + """SELECT ?r ?h ?hh ?hmax WHERE {
  ?r geo3d:deckeTreffer ?pd .
  OPTIONAL { ?r ivhb:lichteHoehe ?h } OPTIONAL { ?r ivhb:lichteHoeheHalbeFlaeche ?hh }
  ivhb:lichteHoehe ivhba:aufloesung ?a . BIND(1.0e0 / xsd:double(?a) AS ?je)
  BIND(ROUND(geo3d:maxM(?pd) * ?je) / ?je AS ?hmax) }"""
KOERPER = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?nr ?quelle ?d ?zb ?ab ?sd ?dn WHERE { ?k a g3:Baukoerper ; g3:nr ?nr ; g3:zoneBoden ?zb .
  OPTIONAL { ?k g3:umrissQuelle ?quelle } OPTIONAL { ?k g3:dachElement ?d } BIND(EXISTS { ?k a ivhb:Anbaute } AS ?ab)
  OPTIONAL { ?k ivhb:schraegdach ?sd } OPTIONAL { ?k ivhb:dachNeigung ?dn } }"""  # ZA.7
#: U.4 Schritt 1: die Gebäudeseiten, die die Regel ivhba:fassadenHoeheSeiteRezept geschrieben hat (nur lesen).
SEITEN = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?s ?nr ?h ?len ?az ?gs ?sw ?an ?ga ?gl ?vor ?vbr ?bl ?wal ?gwl ?wab ?sa ?da ?db WHERE { ?k a g3:Baukoerper ; g3:seite ?s . ?s a ivhb:Gebaeudeseite ; g3:nr ?nr ;
  ivhb:fassadenHoehe ?h ; ivhb:fassadenLaenge ?len ; ivhb:azimut ?az ; ivhb:giebelseite ?gs ; geo:asWKT ?sw .
  OPTIONAL { ?s ivhb:anliegend ?an } OPTIONAL { ?s ivhb:grenzAbstand ?ga }
  OPTIONAL { ?s ivhb:grenzAbstandLotrecht ?gl } OPTIONAL { ?s ivhba:vorsprung ?vor } OPTIONAL { ?s ivhba:vorsprungBreite ?vbr }
  OPTIONAL { ?s ivhb:baulinienAbstand ?bl } OPTIONAL { ?s ivhb:waldabstandslinienAbstand ?wal }
  OPTIONAL { ?s ivhb:gewaesserabstandslinienAbstand ?gwl } OPTIONAL { ?s ivhb:waldAbstand ?wab } OPTIONAL { ?s ivhb:strassenAbstand ?sa }
  OPTIONAL { ?s ivhb:dachaufbautenAnteil ?da ; ivhba:dachaufbautenBreite ?db } } ORDER BY ?k ?nr"""
#: Schlüssel des Kniestocks: die Geschossplatte, deren Oberseite der Regelwert «boden» ist (bei Gleichstand die grösste GUID,
#: wie Messdienst max((top, gid))); nur Zuordnung, kein Messen.
#: U.4 #7: AZ-Geschossfläche je Geschoss (Regel ivhba:azGeschossflaeche_Regel) mit ihren Teilen für die Messung
AZ = PF + """SELECT ?st ?s ?fr ?fw ?de WHERE { ?st ivhb:azGeschossflaeche ?s .
  OPTIONAL { SELECT ?st (SUM(?f) AS ?fr) WHERE { ?st bot:hasSpace ?r . ?r ivhba:azAnrechenbar true ; ivhba:raumflaeche ?f } GROUP BY ?st }
  OPTIONAL { SELECT ?st (SUM(?f2) AS ?fw) WHERE { { SELECT DISTINCT ?st ?w ?f2 WHERE { ?st bot:containsElement ?w . { ?w a beo:Wall } UNION { ?w a beo:CurtainWall }  # CW.3
      ?w ivhb:istAussenwand false ; ivhb:wandGrundflaeche ?f2 . { ?w ivhba:wandBegrenztRaum ?r2 . ?r2 ivhba:azAnrechenbar true }
      UNION { FILTER NOT EXISTS { ?st bot:containsElement ?x . ?x ivhba:wandBegrenztRaum ?y } } } } } GROUP BY ?st }
  OPTIONAL { ?st ivhba:flaecheInnerhalbAussenwaende ?de } } ORDER BY ?st"""
#: FR.1 (Projektteam 25.11.; Begriffe seit ON.1 in ivhb.ttl: ivhb:firstRichtung, ivhb:winkelZu mit ivhb:Richtungsbezug, Rohfakten ohne Prüfung):
#: je Baukörper die Firstrichtung aus den geneigten Dachflächen, sonst die Längsachse, und die Winkel zur nächsten Parzellengrenze,
#: zur nächsten Verkehrsbaulinie bzw. zum nächsten Rand des Strassengebiets und zur nächsten Himmelsrichtung (N-S oder O-W).
#: MP.1: die Zahlen (vorher FR1_HANG = (3.0, 0.05), FR1_EINDEUTIG = 0.5, Raster 1 m in geo3d.f_hoehenlinie)
#: stehen als Messparameter in ivhb.ttl 9.M8 (ivhba:MP_First_Eindeutig, MP_Hoehenlinie_Puffer, _Gefaelle_Min, _Raster).
FIRST = PF + """PREFIX g3: <""" + g3.GEO3D_IRI + """>
SELECT ?k ?fd ?la ?wg ?wl ?ws ?w0 ?w90 ?wh WHERE {
  ?k a g3:Baukoerper ; g3:umriss ?u .
  OPTIONAL { SELECT ?k (CONCAT("GEOMETRYCOLLECTION Z (", GROUP_CONCAT(REPLACE(STR(?w), "^<[^>]*> *", ""); separator=", "), ")") AS ?gd) WHERE {
      { SELECT DISTINCT ?k ?w WHERE { ?k a g3:Baukoerper ; g3:dach ?e . ?e geo:hasGeometry/geo:asWKT ?w } } } GROUP BY ?k }
  { SELECT (CONCAT("GEOMETRYCOLLECTION (", GROUP_CONCAT(REPLACE(STR(?lw), "^<[^>]*> *", ""); separator=", "), ")") AS ?linien) WHERE {
      ?l a ivhba:Verkehrsbaulinie ; geo:hasGeometry/geo:asWKT ?lw } }
  { SELECT (CONCAT("GEOMETRYCOLLECTION (", GROUP_CONCAT(REPLACE(STR(?sw), "^<[^>]*> *", ""); separator=", "), ")") AS ?strassen) WHERE {
      ?sg a ivhba:Strassengebiet ; geo:hasGeometry/geo:asWKT ?sw } }
  OPTIONAL { ?p a ivhba:AVParzelle ; geo:hasGeometry/geo:asWKT ?pw }
  ivhba:MP_Dach_Neigung_Min ivhb:wert ?nmin . ivhba:MP_Dach_Neigung_Max ivhb:wert ?nmax . ivhba:MP_First_Eindeutig ivhb:wert ?eind .
  ivhba:MP_Hoehenlinie_Puffer ivhb:wert ?hpuf . ivhba:MP_Hoehenlinie_Gefaelle_Min ivhb:wert ?hgef . ivhba:MP_Hoehenlinie_Raster ivhb:wert ?hras .
  BIND(g3:firstRichtung(?gd, ?nmin, ?nmax, ?eind) AS ?fd)
  BIND(g3:laengsRichtung(?u) AS ?la)
  BIND(COALESCE(?fd, ?la) AS ?r)
  BIND(g3:winkelZurNaechsten(?r, ?u, ?pw) AS ?wg)
  BIND(g3:winkelZurNaechsten(?r, ?u, ?linien) AS ?wl)
  BIND(g3:winkelZurNaechsten(?r, ?u, ?strassen) AS ?ws)
  BIND(g3:winkel(?r, 0) AS ?w0) BIND(g3:winkel(?r, 90) AS ?w90)
  OPTIONAL { ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw }
  BIND(g3:winkel(?r, g3:hoehenlinie(?tw, ?u, ?hpuf, ?hgef, ?hras)) AS ?wh)
} ORDER BY ?k"""
#: BR.1 (AB.7): Rohfakten der Absturzsicherungen, die die Regel ivhba:absturzsicherungRezept geschrieben hat (nur lesen; R0f liest sie).
ABSTURZ = PF + """SELECT ?e ?s ?r ?h WHERE { ?e ivhb:absturzsicherungAn ?s ; ivhb:rueckversatz ?r ; ivhb:oberkanteUeberFassadenlinie ?h } ORDER BY ?e ?s"""
#: U.4 #11 BMZ.1: Hüllvolumen je Gebäude und die überdeckten Teile ohne Abschluss (Regeln ivhba:huellvolumenRezept, UeberdeckterTeilRezept)
HUELLE = PF + """SELECT ?b ?v WHERE { ?b ivhba:huellvolumen ?v } ORDER BY ?b"""
GRUEN = PF + """SELECT ?pz ?g ?u WHERE { ?pz a ivhba:AVParzelle . OPTIONAL { ?pz ivhb:anrechenbareGruenflaeche ?g }
  OPTIONAL { ?pz ivhba:unbebauteParzellenflaeche ?u } }"""
TEILE = PF + """SELECT ?t ?b ?a ?vt ?ft ?p WHERE { ?t a ivhba:UeberdeckterTeil ; ivhba:teilVon ?b ; ivhba:umgrenzungsanteil ?a ;
  ivhba:teilVolumen ?vt ; ivhba:teilFlaeche ?ft ; geo:asWKT ?p } ORDER BY ?t"""
#: U.4 Fenster: je Fenster Fläche, Seite und Raum (Regeln ivhb:fensterflaecheRezept, ivhba:anSeiteRezept, ivhba:fensterBegrenztRaumRezept),
#: dazu Name und Langname des Raums (Rohfakten für die Einstufung Hauptwohnraum, R0d)
FENSTER = PF + """SELECT ?f ?a ?s ?r ?rl ?rn WHERE { ?f a beo:Window . OPTIONAL { ?f ivhb:fensterflaeche ?a } OPTIONAL { ?f ivhb:anSeite ?s }
  OPTIONAL { ?f ivhba:fensterBegrenztRaum ?r . OPTIONAL { ?r rdfs:label ?rl } OPTIONAL { ?r <https://example.org/ifc#longName> ?rn } } } ORDER BY ?f ?s ?r"""
#: U.4k: Geschoss mit anrechenbaren Räumen (Regel ivhba:hatAnrechenbareRaeumeRezept), für das Zählen der Untergeschosse (R0z)
ANRAUM = PF + """SELECT ?st ?w WHERE { ?st ivhb:hatAnrechenbareRaeume ?w } ORDER BY ?st"""
#: FL.1: je Raum (ohne GFA) die Raumfläche aus der Geometrie (Regel ivhba:raumflaecheRezept,
#: keine Qto) und die Angabe azAnrechenbar, mit dem Geschoss (bot:hasSpace); für die AZ im Viewer (IFC zu Graph) und R1n2f
RAUM = PF + """SELECT ?st ?r ?f ?an ?rt ?rk ?nu WHERE { ?st a bot:Storey ; bot:hasSpace ?r . FILTER NOT EXISTS { ?r ifcp:PredefinedType "GFA" }
  OPTIONAL { ?r ivhba:raumflaeche ?f } OPTIONAL { ?r ivhba:azAnrechenbar ?an }
  OPTIONAL { ?r ifcp:CustomPset_SIA416.Raumtyp ?rt } OPTIONAL { ?r ifcp:Klassifikation.SIA%20416 ?rk } OPTIONAL { ?r bsddp:OccupancyType ?nu } } ORDER BY ?st ?r"""
#: SIA.1: SIA 416 auch aus der Klassifikation (?rk, fakten.klassifikationen); das Pset (?rt) geht vor
#: GW.2: dazu je Raum der SIA-416-Raumtyp und die Nutzungsangabe (Pset_SpaceOccupancyRequirements.OccupancyType, als Standard-Pset bsddp:, fakten.merkmal) als Rohfakten, für R0wg (Wohn- und Gewerbeanteil)
PLATTEN = PF + """SELECT ?p ?pw WHERE { ?gb ivhba:gruppe ivhba:Geschossboeden . ?p ivhba:inGruppe ?gb ; geo:hasGeometry/geo:asWKT ?pw }"""


def parzelle_aus_lauf(modell: str) -> str | None:
    """Ring der eigenen Parzelle aus dem Viewer-Lauf (resultate.daten.baulinien.plan.eigene, LV95, im Lauf auf 0.1 m gerundet) als
    WKT; None ohne Lauf oder Ring."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError) as e:  # QR.3 (M4): melden statt still leer
        print(f"Warnung {modell}: kein Viewer-Lauf lesbar, ohne Parzelle ({type(e).__name__})", file=sys.stderr)
        return None
    for v in d.get("laeufe", {}).values():
        r = (((v.get("resultate") or {}).get("daten") or {}).get("baulinien") or {}).get("plan", {}).get("eigene")
        if r and len(r) >= 3:
            return g3.CRS + "POLYGON ((" + ", ".join(f"{e} {n}" for e, n in r) + "))"
    return None


def verkehrsbaulinien_aus_lauf(modell: str) -> list[str]:
    """ZA.6: Verkehrsbaulinien aus dem Viewer-Lauf (resultate.daten.baulinien.linien mit Art
    «Baulinie.Verkehr»; die Punkte in plan.linien, gleiche Reihenfolge, LV95) als LINESTRING-WKT, so gerichtet, dass die Seite der
    Wirksamkeit (die Strasse) links liegt: «rechts» wird umgedreht. Leer ohne Lauf oder Linie."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError) as e:  # QR.3 (M4): melden statt still leer
        print(f"Warnung {modell}: kein Viewer-Lauf lesbar, ohne Verkehrsbaulinien ({type(e).__name__})", file=sys.stderr)
        return []
    out = []
    for v in d.get("laeufe", {}).values():
        b = ((v.get("resultate") or {}).get("daten") or {}).get("baulinien") or {}
        for x, pl in zip(b.get("linien") or [], (b.get("plan") or {}).get("linien") or []):
            pts = [tuple(p) for p in (pl.get("punkte") or [])]
            if x.get("art") != "Baulinie.Verkehr" or len(pts) < 2:
                continue
            if x.get("wirksamkeit") == "rechts":
                pts = pts[::-1]
            out.append(g3.CRS + "LINESTRING (" + ", ".join(f"{e} {n}" for e, n in pts) + ")")
        break
    return out


#: ZA.6d: Ebene der Verkehrsbaulinien in Kraft (GIS-ZH OGDZHWFS, D.8); die projektierten (…_proj_l) zählen nicht.
EBENE_VERKEHRSBAULINIEN = "ms:ogd-0158_arv_basis_abstandslinie_baulinie_l"


def verkehrsbaulinien_aus_umgebung(modell: str) -> list[str] | None:
    """ZA.6d: Verkehrsbaulinien in Kraft aus der Umgebung der Testparzelle (D.8, Schlüssel
    abstandslinien, LV95), Typ «Baulinie.Verkehr», als LINESTRING-WKT so gerichtet, dass die wirksame Seite (die Strasse) links liegt:
    «rechts» wird umgedreht (geprüft: an allen 11 Linien des Viewer-Laufs liegt die Strassenachse dann links). None ohne Datei oder
    ohne Schlüssel (dann gilt der Viewer-Lauf)."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        eb = json.load(open(p, encoding="utf-8"))["abstandslinien"]["ebenen"][EBENE_VERKEHRSBAULINIEN]
    except (OSError, KeyError, TypeError, ValueError):
        return None
    out = []
    for l in eb.get("linien") or []:
        e = l.get("eigenschaften") or {}
        if e.get("typ_txt") != "Baulinie.Verkehr" or e.get("wirksamkeit") not in ("links", "rechts"):
            continue
        for teil in l.get("linien") or []:
            pts = [tuple(q[:2]) for q in teil]
            if len(pts) < 2:
                continue
            if e["wirksamkeit"] == "rechts":
                pts = pts[::-1]
            out.append(g3.CRS + "LINESTRING (" + ", ".join(f"{x} {y}" for x, y in pts) + ")")
    return out


#: WA.1: Ebene der Waldabstandslinien in Kraft (GIS-ZH OGDZHWFS, D.8).
EBENE_WALDABSTANDSLINIEN = "ms:ogd-0152_arv_basis_abstandslinie_wald_l"


def waldabstandslinien_aus_umgebung(modell: str) -> list[str] | None:
    """WA.1: Waldabstandslinien in Kraft aus der Umgebung der Testparzelle (D.8, Schlüssel
    abstandslinien, LV95), Typ «Waldabstandslinie», als LINESTRING-WKT so gerichtet, dass die wirksame Seite (der Wald) links liegt:
    «rechts» wird umgedreht (wie verkehrsbaulinien_aus_umgebung; geprüft an den 3 Linien von Dürnten und Neftenbach: die Waldpunkte
    der Bodenbedeckung nahe der Linie liegen alle links). None ohne Datei oder ohne die Ebene; [] mit der Ebene, aber ohne Linie."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        eb = json.load(open(p, encoding="utf-8"))["abstandslinien"]["ebenen"][EBENE_WALDABSTANDSLINIEN]
    except (OSError, KeyError, TypeError, ValueError):
        return None
    out = []
    for l in eb.get("linien") or []:
        e = l.get("eigenschaften") or {}
        if e.get("typ_txt") != "Waldabstandslinie" or e.get("rechtsstatus") != "inKraft" or e.get("wirksamkeit") not in ("links", "rechts"):
            continue
        for teil in l.get("linien") or []:
            pts = [tuple(q[:2]) for q in teil]
            if len(pts) < 2:
                continue
            if e["wirksamkeit"] == "rechts":
                pts = pts[::-1]
            out.append(g3.CRS + "LINESTRING (" + ", ".join(f"{x} {y}" for x, y in pts) + ")")
    return out


#: AL.1: Ebene der Gewässerabstandslinien in Kraft (GIS-ZH OGDZHWFS, D.8); die projektierten (…_proj_l) zählen nicht.
EBENE_GEWAESSERABSTANDSLINIEN = "ms:ogd-0153_arv_basis_abstandslinie_gewaesser_l"


def gewaesserabstandslinien_aus_umgebung(modell: str) -> list[str] | None:
    """AL.1: Gewässerabstandslinien in Kraft aus der Umgebung der
    Testparzelle (D.8), wie waldabstandslinien_aus_umgebung, das Gewässer (Seite der Wirksamkeit) links. [O] In den 6 Gemeinden hat
    die Ebene keine Linie; typ_txt und rechtsstatus dieser Ebene sind darum nicht gesehen: jede Linie der Ebene zählt, ausser mit
    einem rechtsstatus, der nicht «inKraft» ist. None ohne Datei oder ohne die Ebene; [] mit der Ebene, aber ohne Linie."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        eb = json.load(open(p, encoding="utf-8"))["abstandslinien"]["ebenen"][EBENE_GEWAESSERABSTANDSLINIEN]
    except (OSError, KeyError, TypeError, ValueError):
        return None
    out = []
    for l in eb.get("linien") or []:
        e = l.get("eigenschaften") or {}
        if e.get("rechtsstatus", "inKraft") != "inKraft" or e.get("wirksamkeit") not in ("links", "rechts"):
            continue
        for teil in l.get("linien") or []:
            pts = [tuple(q[:2]) for q in teil]
            if len(pts) < 2:
                continue
            if e["wirksamkeit"] == "rechts":
                pts = pts[::-1]
            out.append(g3.CRS + "LINESTRING (" + ", ".join(f"{x} {y}" for x, y in pts) + ")")
    return out


#: AL.1: Ebene der forstrechtlichen Waldgrenze in Kraft (GIS-ZH OGDZHWFS, D.8); die projektierte (…_prj_l) zählt nicht.
EBENE_WALDGRENZE = "ms:ogd-0150_arv_basis_abstandslinie_waldgrenze_l"


def waldgrenzen_aus_umgebung(modell: str) -> list[str]:
    """AL.1 (vorläufig Projektteam 26.11.: die Waldgrenze als Bezug für ivhb:waldAbstand, wo keine Waldabstandslinie gilt): Waldgrenzen
    in Kraft aus der Umgebung der Testparzelle (D.8) als LINESTRING-WKT. Die Ebene hat keine Wirksamkeit, die Richtung bleibt wie
    geliefert; gemessen wird ohne Vorzeichen. [] ohne Datei, Ebene oder Linie."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        eb = json.load(open(p, encoding="utf-8"))["abstandslinien"]["ebenen"][EBENE_WALDGRENZE]
    except (OSError, KeyError, TypeError, ValueError):
        return []
    out = []
    for l in eb.get("linien") or []:
        for teil in l.get("linien") or []:
            pts = [tuple(q[:2]) for q in teil]
            if len(pts) >= 2:
                out.append(g3.CRS + "LINESTRING (" + ", ".join(f"{x} {y}" for x, y in pts) + ")")
    return out


def strassengebiet_aus_umgebung(modell: str) -> tuple[str | None, list[tuple[str, str]]]:
    """ZA.6 Teil 2: Liegenschaften mit Kennzeichen strassengebiet (nicht die eigene) aus der
    Umgebung der Testparzelle (D.6, testmodelle-it2/PARZELLE_<gemeinde>_umgebung.json, LV95), je (Strassennamen, MULTIPOLYGON-WKT);
    dazu der Dateiname. Ohne Datei: (None, [])."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        d = json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError, IndexError):
        return None, []
    out = []
    for x in d.get("liegenschaften") or []:
        if not x.get("strassengebiet") or x.get("eigene"):
            continue
        polys = ["(" + ", ".join("(" + ", ".join(f"{e} {n}" for e, n in (list(r) + list(r[:1]))) + ")" for r in poly) + ")"
                 for poly in (x.get("polygone") or []) if poly and len(poly[0]) >= 3]
        if polys:
            out.append(("; ".join(x.get("strassen") or []), g3.CRS + "MULTIPOLYGON (" + ", ".join(polys) + ")"))
    return p.name, out


def av_bodenflaechen_aus_lauf(modell: str) -> list[tuple[str, str]]:
    """U.4 #12: Bodenflächen mit Art, heute nur aus dem Viewer-Lauf (resultate.daten.bodenbedeckung[]: art, artzh, polygone =
    Polygone als Ringe, LV95), je Fläche (Art «art artzh», WKT). Die Läufe bis 24.11.2026 speichern sie nicht: dann leer, und es
    gibt keine Grünfläche. Die Quelle ist offen (U.4m: vom Idealbild her die Umgebung im IFC); diese Funktion lädt nur."""
    try:
        d = json.load(open(lauf_zu(modell), encoding="utf-8"))
    except (OSError, TypeError, ValueError) as e:  # QR.3 (M4): melden statt still leer
        print(f"Warnung {modell}: kein Viewer-Lauf lesbar, ohne Bodenflaechen ({type(e).__name__})", file=sys.stderr)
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


def av_bodenflaechen_aus_umgebung(modell: str) -> list[tuple[str, str]] | None:
    """GZ.1: Bodenflächen mit Art aus der Umgebung der Testparzelle (D.6, Schlüssel bodenbedeckung: art,
    artzh, polygone, LV95), gleiches Format wie im Viewer-Lauf; None ohne Datei oder Schlüssel (dann gilt der Lauf). Bestand der AV,
    nicht die geplante Umgebung (U.4m)."""
    p = REPO / "experiments" / "runs" / "testmodelle-it2" / f"PARZELLE_{modell.split('_')[2]}_umgebung.json"
    try:
        liste = json.load(open(p, encoding="utf-8"))["bodenbedeckung"]
    except (OSError, KeyError, TypeError, ValueError):
        return None
    out = []
    for x in liste or []:
        text = " ".join(t for t in (x.get("art"), x.get("artzh"), x.get("bezeichnung")) if isinstance(t, str) and t).strip()
        polys = ["((" + "), (".join(", ".join(f"{q[0]} {q[1]}" for q in (list(r) + list(r[:1]))) for r in poly) + "))"
                 for poly in (x.get("polygone") or []) if poly and len(poly[0]) >= 3]
        if text and polys:
            out.append((text, g3.CRS + "MULTIPOLYGON (" + ", ".join(polys) + ")"))
    return out


def av_gebaeude_aus_lauf(modell: str) -> tuple[str | None, list[tuple[str, str]]]:
    """Umrisse der AV-Gebäude der Umgebung (resultate.daten.gebaeudeabstand.nachbarn[]: bezeichnung, umriss in LV95/EPSG:2056)
    aus der Nachbardatei des Laufs (<Modell>_*_nachbarn.json, die jüngste; GA.1), als (Bezeichnung, WKT). Ohne Nachbardatei
    (None, []): dann gibt es keinen Gebäudeabstand, und die Prüfung meldet «nicht prüfbar»."""
    # im eigenen Repo (varianten.LAEUFE zeigt auf den Haupt-Checkout, die Nachbardateien kommen über den Branch)
    dateien = sorted((REPO / "experiments" / "runs" / "testmodelle-it2").glob(f"{modell}_*_nachbarn.json"), reverse=True)
    if not dateien:
        return None, []
    d = json.load(open(dateien[0], encoding="utf-8"))
    for v in d.get("laeufe", {}).values():
        nb = (((v.get("resultate") or {}).get("daten") or {}).get("gebaeudeabstand") or {}).get("nachbarn") or []
        ring = lambda u: u if u[0] == u[-1] else u + u[:1]
        return dateien[0].name, [(x.get("bezeichnung") or "", g3.CRS + "POLYGON ((" + ", ".join(f"{e} {n}" for e, n in ring(x["umriss"])) + "))")
                                 for x in nb if len(x.get("umriss") or []) >= 3]
    return dateien[0].name, []


def sha(p: Path) -> str:
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def ifc(gid: str) -> URIRef:
    return URIRef(f"urn:ifc:{gid}")


def schreibe_modell(pfad: Path, basis: str | None = None) -> tuple[Graph, dict]:
    """basis: Stamm des Ausgangsmodells für Parzelle, Nachbarn und Bodenflächen (TM.1); sonst das Modell selbst."""
    lauf_stamm = basis or pfad.stem
    f = ifcopenshell.open(str(pfad))  # PF.2 P4: einmal öffnen, für materialisiere und unten (nur gelesen)
    F, info = g3.materialisiere(str(pfad), datei=f)
    # Ontologie und Z6 (ZH_MP_UnbedeutendRueckspringend_* für ivhba:fassadenfluchtRezept): PF.2 P4 nicht mehr je Modell in F geparst,
    # sondern einmal als N-Triples (g3.ontologie_nt) an die Fakten gehängt; gleiche Tripel in der nt-Datei und im Store
    parzelle = parzelle_aus_lauf(lauf_stamm)  # U.4 Grenzabstand: Rohfakt aus dem Lauf (Laden, nicht Messen)
    if parzelle:
        p, gp = URIRef("urn:parzelle:eigene"), URIRef("urn:parzelle:eigene:geometrie")
        F.add((p, RDF.type, IVHBA.AVParzelle)); F.add((p, GEO.hasGeometry, gp))
        F.add((gp, GEO.asWKT, Literal(parzelle, datatype=GEO.wktLiteral)))
    nachbardatei, nachbarn = av_gebaeude_aus_lauf(lauf_stamm)  # U.4 Gebäudeabstand: Rohfakt aus der Nachbardatei (GA.1)
    avg = []
    for i, (bez, w) in enumerate(nachbarn):
        n, gn = URIRef(f"urn:avgebaeude:{i}"), URIRef(f"urn:avgebaeude:{i}:geometrie")
        avg += [(n, RDF.type, IVHBA.AVGebaeude), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
        if bez:
            avg.append((n, RDFS.label, Literal(bez)))
    for t in avg:
        F.add(t)
    linien = verkehrsbaulinien_aus_umgebung(lauf_stamm)  # ZA.6d: Rohfakt aus GIS-ZH (D.8), wirksame Seite links
    if linien is None:
        linien = verkehrsbaulinien_aus_lauf(lauf_stamm)  # ZA.6: sonst aus dem Viewer-Lauf (Laden, nicht Messen)
    bl = []
    for i, w in enumerate(linien):
        n, gn = URIRef(f"urn:verkehrsbaulinie:{i}"), URIRef(f"urn:verkehrsbaulinie:{i}:geometrie")
        bl += [(n, RDF.type, IVHBA.Verkehrsbaulinie), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
    wald = waldabstandslinien_aus_umgebung(lauf_stamm)  # WA.1: Rohfakt aus GIS-ZH (D.8), Wald links
    for i, w in enumerate(wald or []):
        n, gn = URIRef(f"urn:waldabstandslinie:{i}"), URIRef(f"urn:waldabstandslinie:{i}:geometrie")
        bl += [(n, RDF.type, IVHBA.Waldabstandslinie), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
    if wald == [] and parzelle:  # WA.1: Ebene da, keine Linie in Kraft (R1w: nicht anwendbar)
        bl.append((URIRef("urn:parzelle:eigene"), IVHBA.ohneWaldabstandslinie, Literal(True, datatype=XSD.boolean)))
    waldgrenzen = waldgrenzen_aus_umgebung(lauf_stamm)  # AL.1: Rohfakt aus GIS-ZH (D.8), Bezug für ivhb:waldAbstand
    for i, w in enumerate(waldgrenzen):
        n, gn = URIRef(f"urn:waldgrenze:{i}"), URIRef(f"urn:waldgrenze:{i}:geometrie")
        bl += [(n, RDF.type, IVHBA.Waldgrenze), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
    gewaesser = gewaesserabstandslinien_aus_umgebung(lauf_stamm)  # AL.1: Rohfakt aus GIS-ZH (D.8), Gewässer links
    for i, w in enumerate(gewaesser or []):
        n, gn = URIRef(f"urn:gewaesserabstandslinie:{i}"), URIRef(f"urn:gewaesserabstandslinie:{i}:geometrie")
        bl += [(n, RDF.type, IVHBA.Gewaesserabstandslinie), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
    if gewaesser == [] and parzelle:  # AL.1: Ebene da, keine Linie in Kraft (R1g: nicht anwendbar)
        bl.append((URIRef("urn:parzelle:eigene"), IVHBA.ohneGewaesserabstandslinie, Literal(True, datatype=XSD.boolean)))
    umgebungsdatei, strassen = strassengebiet_aus_umgebung(lauf_stamm)  # ZA.6 Teil 2: Rohfakt aus der Umgebung (D.6)
    for i, (namen, w) in enumerate(strassen):
        n, gn = URIRef(f"urn:strassengebiet:{i}"), URIRef(f"urn:strassengebiet:{i}:geometrie")
        bl += [(n, RDF.type, IVHBA.Strassengebiet), (n, GEO.hasGeometry, gn), (gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral))]
        if namen:
            bl.append((n, RDFS.label, Literal(namen)))
    for t in bl:
        F.add(t)
    boden = av_bodenflaechen_aus_umgebung(lauf_stamm)  # GZ.1: Rohfakt aus der Umgebung (D.6)
    quelle = "AV-Bodenbedeckung aus der Umgebung D.6 (Bestand)"
    if boden is None:
        boden, quelle = av_bodenflaechen_aus_lauf(lauf_stamm), "AV-Bodenbedeckung aus dem Viewer-Lauf (Bestand)"
    for i, (t, w) in enumerate(boden):  # U.4 #12: Rohfakt
        n, gn = URIRef(f"urn:bodenflaeche:{i}"), URIRef(f"urn:bodenflaeche:{i}:geometrie")
        F.add((n, RDF.type, IVHBA.Bodenflaeche)); F.add((n, IVHBA.bodenArt, Literal(t))); F.add((n, GEO.hasGeometry, gn))
        F.add((n, IVHBA.quelle, Literal(quelle)))
        F.add((gn, GEO.asWKT, Literal(w, datatype=GEO.wktLiteral)))
    nt = HIER / "aus" / "geo3d" / f"{pfad.stem}-messwerte.nt"
    nt.parent.mkdir(parents=True, exist_ok=True)
    nt.write_bytes(F.serialize(format="nt", encoding="utf-8") + g3.ontologie_nt(g3.ABLEITUNG, g3.RECHT_ZH))  # PF.2 P4
    tq = []  # B.U3: massgebendes Terrain, vereinfacht swissALTI3D 0.5 m (geo3d.terrain_alti05)
    r = g3.oxigraph_lauf(nt, {"lichte": LICHTE, "koerper": KOERPER, "platten": PLATTEN,
                              "gesamt": g3.onto_abfrage("gesamtHoehe"), "fassade": g3.onto_abfrage("fassadenHoehe"),
                              "kniestock": g3.onto_abfrage("kniestockHoehe"), "seiten": SEITEN, "laenge": g3.onto_abfrage("gebaeudeLaenge"),
                              "breite": g3.onto_abfrage("gebaeudeBreite"), "grundfl": g3.onto_abfrage("grundflaeche"),
                              "agbf": g3.onto_abfrage("anrechenbareGebaeudeflaeche"),
                              "gebaeudeabstand": g3.onto_abfrage("gebaeudeAbstand"), "az": AZ, "huelle": HUELLE, "teile": TEILE, "gruen": GRUEN, "fenster": FENSTER, "anraum": ANRAUM, "raum": RAUM,
                              "ugausragung": g3.onto_abfrage("ugAusragungMittel"),
                              "ruecksprung": g3.onto_abfrage("ruecksprungTraufseiten"),
                              "ueberragen": g3.onto_abfrage("terrainUeberragen"),
                              "abgrabung": g3.onto_abfrage("abgrabungTiefe"),
                              "anstrasse": g3.onto_abfrage("grenzeAnStrasse"), "absturz": ABSTURZ, "first": FIRST}, masse=MASSE, nach_regeln=g3.terrain_alti05(tq))
    tq = tq[0]

    g = Graph()
    for p, ns in (("ivhb", IVHB), ("ivhba", IVHBA), ("geo", GEO), ("ms", MS), ("unit", UNIT), ("prov", PROV)):
        g.bind(p, ns)
    lauf = MS[f"lauf_sparql_{pfad.stem}"]
    g.add((lauf, RDF.type, PROV.Activity))
    for k, v in (("commit", COMMIT), ("sauber", SAUBER), ("werkzeug", "tools/dispatcher/messwerte_sparql.py (geo3d, Oxigraph, Regeln ivhb.ttl)"),
                 ("skriptSha256", sha(Path(__file__))), ("geo3dSha256", sha(HIER / "geo3d.py")),
                 ("ontologieSha256", sha(g3.ABLEITUNG)), ("geo3dOntologieSha256", sha(g3.ZIELBILD / "geo3d.ttl")), ("rechtZhSha256", sha(g3.RECHT_ZH)),
                 ("ifc", pfad.name), ("ifcSha256", sha(pfad)), ("ifcopenshellVersion", ifcopenshell.version), ("terrainQuelle", tq),
                 ("nachbarQuelle", nachbardatei or "keine Nachbardatei"), ("umgebungQuelle", umgebungsdatei or "keine Umgebungsdatei")):
        g.add((lauf, MS[k], Literal(v)))
    for t in avg + bl:  # GA.1: Nachbarumrisse, ZA.6: Verkehrsbaulinien als Rohfakten in der Messwerte-Datei (EPSG:2056, wie die Parzelle)
        g.add(t)
    z_avgebaeude = len(nachbarn)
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

    def winkel(s: URIRef, ziel: URIRef, w, **extra) -> int:
        """ON.1: Winkel der Firstrichtung zu einem Bezug (ivhb:winkelZu, Grad). Wie ZA.3d: s ivhb:winkelZu Bezug, der Winkel als
        rdf:Statement (rdf:value); die Messung nennt ms:groesse ivhb:winkelZu und ms:zu den Bezug. Ersetzt ivhba:winkelZur*."""
        if w is None:
            return 0
        g.add((s, IVHB.winkelZu, ziel))
        a = BNode()
        for p, o in ((RDF.type, RDF.Statement), (RDF.subject, s), (RDF.predicate, IVHB.winkelZu), (RDF.object, ziel), (RDF.value, _dec(w))):
            g.add((a, p, o))
        m = BNode()
        g.add((s, MS.messung, m))
        for p, o in ((RDF.type, MS.Messung), (MS.groesse, IVHB.winkelZu), (MS.zu, ziel), (MS.wert, _dec(w)), (MS.einheit, UNIT.DEG),
                     (PROV.wasGeneratedBy, lauf)):
            g.add((m, p, o))
        for k, v in extra.items():
            for x in (v if isinstance(v, list) else [v]):
                if x is not None:
                    g.add((m, MS[k], x if isinstance(x, URIRef) else (_dec(x) if isinstance(x, float) else Literal(x))))
        return 1

    z = {"modell": pfad.stem, "commit": COMMIT, "sauber": SAUBER, **{m: 0 for m in ZAEHLE}, "avGebaeude": z_avgebaeude, "verkehrsbaulinien": len(linien), "waldabstandslinien": len(wald or []), "gewaesserabstandslinien": len(gewaesser or []), "waldgrenzen": len(waldgrenzen), "strassengebiete": len(strassen), "ohne_schluessel": [],
         "raeume": len(r["lichte"]["zeilen"]), "baukoerper": 0, "sek_regeln_und_laden": r["sek_laden"]}
    for x in r["lichte"]["zeilen"]:
        s = URIRef(x["r"])
        z["lichteHoehe"] += wert(s, IVHB.lichteHoehe, x["h"], maximum=x["hmax"])
        z["lichteHoeheHalbeFlaeche"] += wert(s, IVHB.lichteHoeheHalbeFlaeche, x["hh"])
    koerper = {}
    for x in r["koerper"]["zeilen"]:
        k = koerper.setdefault(x["k"], {"nr": int(x["nr"]), "quelle": x["quelle"], "daecher": [], "zb": x["zb"], "ab": x.get("ab"), "sd": x.get("sd"), "dn": x.get("dn")})
        if x["d"]:
            k["daecher"].append(x["d"].rsplit(":", 1)[1])
    z["baukoerper"] = len(koerper)
    gesamt = {x["k"]: x["h"] for x in r["gesamt"]["zeilen"]}
    fassade = {x["k"]: x["h1mm"] for x in r["fassade"]["zeilen"] if x["art"] == "traufseitig"}
    knie = {x["k"]: x for x in r["kniestock"]["zeilen"]}
    laenge = {x["k"]: x["h"] for x in r["laenge"]["zeilen"]}
    breite = {x["k"]: x["h"] for x in r["breite"]["zeilen"]}
    grundfl = {x["k"]: x["h"] for x in r["grundfl"]["zeilen"]}  # U.4g
    ueberragen = {x["k"]: x["h"] for x in r["ueberragen"]["zeilen"]}  # H6
    abgrabung = {x["k"]: x["h"] for x in r["abgrabung"]["zeilen"]}  # H4
    anstrasse = {x["s"]: x["an"] == "true" for x in r["anstrasse"]["zeilen"]}  # A8b
    first = {x["k"]: x for x in r["first"]["zeilen"]}  # FR.1
    absturz = {}  # BR.1
    for x in r["absturz"]["zeilen"]:
        absturz.setdefault(x["s"], []).append(x)
    ziele, schluessel = [], {}  # ZA.3: (Seite, Ziel) und Baukörper -> Schlüssel im Graphen
    gabst, gzu = {}, {}  # GA.1: je Seite der kleinste Abstand; ZA.2a: das Gebäude dazu (bei gleichem Wert das erste nach IRI)
    for x in sorted(r["gebaeudeabstand"]["zeilen"], key=lambda x: (x["s"], float(x["h"]), x["n"])):
        if x["s"] not in gabst:
            gabst[x["s"]], gzu[x["s"]] = x["h"], x["n"]
    seiten = {}
    for x in r["seiten"]["zeilen"]:
        seiten.setdefault(x["k"], []).append(x)
    gebaeude = f.by_type("IfcBuilding")
    bot = Namespace("https://w3id.org/bot#")
    for b in gebaeude:  # KN.1 (a), Projektteam 26.11.: Name des Gebäudes (Rohfakt für R0n2, «Garage» = Nebennutzfläche)
        if b.Name:
            g.add((ifc(b.GlobalId), RDFS.label, Literal(b.Name)))
    for st in f.by_type("IfcBuildingStorey"):  # U.4 Geschossarten Teil 2: Geschoss, Gebäude und Name (Rohfakten für R0d, R0z)
        b = ue.get_aggregate(st)
        g.add((ifc(st.GlobalId), RDF.type, bot.Storey))
        if st.Name:
            g.add((ifc(st.GlobalId), RDFS.label, Literal(st.Name)))
        if b is not None and b.is_a("IfcBuilding"):
            g.add((ifc(b.GlobalId), bot.hasStorey, ifc(st.GlobalId)))
    # H3: Geschosse mit Flachdach darunter und ihrem Umriss je Gebäude (Kandidaten Attika; ivhba:ruecksprungRezept)
    st_geb = {ifc(st.GlobalId): ifc(ue.get_aggregate(st).GlobalId) for st in f.by_type("IfcBuildingStorey")
              if ue.get_aggregate(st) is not None and ue.get_aggregate(st).is_a("IfcBuilding")}
    oberstes = {}  # nur das oberste Geschoss des Gebäudes (aufgesetzt; M4: das OG über dem flachen Teil des EG ist keine Attika)
    for st in f.by_type("IfcBuildingStorey"):
        if ifc(st.GlobalId) in st_geb and (st_geb[ifc(st.GlobalId)] not in oberstes or (st.Elevation or 0) > oberstes[st_geb[ifc(st.GlobalId)]][0]):
            oberstes[st_geb[ifc(st.GlobalId)]] = (st.Elevation or 0, ifc(st.GlobalId))
    attika = {}
    for x in r["ruecksprung"]["zeilen"]:
        if x.get("fl") == "true" and x.get("oben") and URIRef(x["st"]) in st_geb and oberstes[st_geb[URIRef(x["st"])]][1] == URIRef(x["st"]):
            attika.setdefault(st_geb[URIRef(x["st"])], []).append(x["oben"])
    tol_ab = float(next(iter(g3._ableitung_lesen().objects(IVHBA.MP_Attika_Buendig, IVHB.wert))))  # PF.2 P4: ivhb.ttl
    for kiri, k in sorted(koerper.items(), key=lambda t: t[1]["nr"]):
        if k["quelle"] == "Dachprojektion":
            d = sorted(set(k["daecher"]))
            s, extra = ifc(d[0]), {"umrissQuelle": "Dachprojektion", "dachElement": [ifc(x) for x in d]}
            # Gebäude des Baukörpers (Gebäude des ersten Dachelements): Grundfläche und Höhe für R0d am Gebäude mit den Geschossen
            c = ue.get_container(f.by_guid(d[0]))
            bg = ue.get_aggregate(c) if c is not None else None
            if bg is not None and bg.is_a("IfcBuilding") and ifc(bg.GlobalId) != s:
                g.add((ifc(bg.GlobalId), bot.hasElement, s))
        elif k["nr"] == 1 and gebaeude:
            s, extra, bg = ifc(gebaeude[0].GlobalId), {"umrissQuelle": "Aussenwände"}, None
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
        z["grundflaeche"] += wert(s, IVHB.grundflaeche, grundfl.get(kiri), einheit=UNIT.M2, **extra)
        z["terrainUeberragen"] += wert(s, IVHB.terrainUeberragen, ueberragen.get(kiri), **extra)  # H6
        z["abgrabungTiefe"] += wert(s, IVHB.abgrabungTiefe, abgrabung.get(kiri), **extra)  # H4
        fr = first.get(kiri)  # FR.1: Richtung als Achse (Grad ab Norden, [0, 180)), Quelle Dach oder Längsachse, Winkel [0, 90]
        if fr is not None:
            r1 = fr.get("fd") if fr.get("fd") is not None else fr.get("la")
            z["firstRichtung"] += wert(s, IVHB.firstRichtung, r1, einheit=UNIT.DEG, quelle="Dach" if fr.get("fd") is not None else "Längsachse", **extra)
            z["firstAusDach"] += fr.get("fd") is not None
            hw = [w for w in (fr.get("w0"), fr.get("w90")) if w is not None]
            # ON.1: vorher ivhba:winkelZurGrenze, -Strasse, -Himmelsrichtung, -Hoehenlinie; jetzt ivhb:winkelZu mit Bezug, Werte gleich
            for bez, w, ex in (("Parzellengrenze", fr.get("wg"), {}),
                               ("Strasse", fr.get("wl") if fr.get("wl") is not None else fr.get("ws"),
                                {"bezug": "Verkehrsbaulinie" if fr.get("wl") is not None else "Strassengebiet"}),
                               ("Himmelsrichtung", min(hw) if hw else None, {}),
                               ("Hoehenlinie", fr.get("wh"), {})):  # FR.1 Hang
                z["winkelZu_" + bez] += winkel(s, IVHB["Bezug_" + bez], w, **ex, **extra)
        if k.get("sd") is not None:  # ZA.7: Dachform und Dachneigung je Baukörper
            g.add((s, IVHB.schraegdach, Literal(k["sd"] == "true", datatype=XSD.boolean)))
            z["schraegdach"] += k["sd"] == "true"
        z["dachNeigung"] += wert(s, IVHB.dachNeigung, k.get("dn"), einheit=UNIT.DEG, **extra)
        for x in seiten.get(kiri, []):
            si = URIRef(x["s"])
            g.add((si, RDF.type, IVHB.Gebaeudeseite))
            g.add((si, IVHB.seiteVon, s))
            g.add((si, IVHB.fassadenLaenge, _dec(round(x["len"], 2))))
            g.add((si, IVHB.azimut, _dec(round(x["az"], 1))))
            g.add((si, IVHB.giebelseite, Literal(x["gs"] == "true", datatype=XSD.boolean)))
            g.add((si, IVHB.anliegend, Literal(x["an"] == "true", datatype=XSD.boolean)))  # U.4e
            if x["s"] in anstrasse:  # A8b
                g.add((si, IVHB.grenzeAnStrasse, Literal(anstrasse[x["s"]], datatype=XSD.boolean)))
                z["grenzeAnStrasse"] += anstrasse[x["s"]]
            z["anliegend"] += x["an"] == "true"
            g.add((si, GEO.asWKT, Literal(x["sw"], datatype=GEO.wktLiteral)))
            z["fassadenHoeheSeite"] += wert(si, IVHB.fassadenHoehe, x["h"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
            for a in absturz.get(x["s"], []):  # BR.1 (AB.7): Rohfakten je Absturzsicherung an dieser Seite
                ae = URIRef(a["e"])
                g.add((ae, IVHB.absturzsicherungAn, si))
                wert(ae, IVHB.rueckversatz, a["r"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
                wert(ae, IVHB.oberkanteUeberFassadenlinie, a["h"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
                z["absturzsicherung"] += 1
            ob = attika.get(s, []) + (attika.get(ifc(bg.GlobalId), []) if bg is not None and bg.is_a("IfcBuilding") else [])
            if ob:  # H3: Merkmal ohne Messung (wie ivhb:giebelseite)
                b = any(g3.f_buendigLaenge(x["sw"], o, tol_ab) > 2 * tol_ab for o in ob)
                g.add((si, IVHB.attikaFassadenbuendig, Literal(b, datatype=XSD.boolean)))
                z["attikaFassadenbuendig"] += b
            z["grenzAbstand"] += wert(si, IVHB.grenzAbstand, x["ga"], baukoerper=str(k["nr"]), seite=str(int(x["nr"])))
            z["grenzAbstandLotrecht"] += wert(si, IVHB.grenzAbstandLotrecht, x.get("gl"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # U.4f
            z["gebaeudeAbstand"] += wert(si, IVHB.gebaeudeAbstand, gabst.get(x["s"]), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # GA.1
            z["dachaufbautenAnteil"] += wert(si, IVHB.dachaufbautenAnteil, x.get("da"), einheit=UNIT.UNITLESS, baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # DA.1
            z["dachaufbautenBreite"] += wert(si, IVHBA.dachaufbautenBreite, x.get("db"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # DA.1
            z["vorsprung"] += wert(si, IVHBA.vorsprung, x.get("vor"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # ZA.4
            z["vorsprungBreite"] += wert(si, IVHBA.vorsprungBreite, x.get("vbr"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # ZA.4c
            z["baulinienAbstand"] += wert(si, IVHB.baulinienAbstand, x.get("bl"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # ZA.6
            z["strassenAbstand"] += wert(si, IVHB.strassenAbstand, x.get("sa"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # ZA.6 Teil 2
            z["waldabstandslinienAbstand"] += wert(si, IVHB.waldabstandslinienAbstand, x.get("wal"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # WA.1
            z["gewaesserabstandslinienAbstand"] += wert(si, IVHB.gewaesserabstandslinienAbstand, x.get("gwl"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # AL.1
            z["waldAbstand"] += wert(si, IVHB.waldAbstand, x.get("wab"), baukoerper=str(k["nr"]), seite=str(int(x["nr"])))  # AL.1 (Waldgrenze)
            if x["s"] in gzu:  # ZA.2a: zu welchem Gebäude; ZA.3: auch eigene Baukörper (nach der Schleife auf ihren Schlüssel)
                ziele.append((si, gzu[x["s"]]))
        schluessel[kiri] = s
        if kiri in knie:
            from shapely import wkt
            zb = wkt.loads(g3._ohne_crs(k["zb"]))
            kand = [(g3.f_maxZ(x["pw"]), x["p"].rsplit(":", 1)[1]) for x in r["platten"]["zeilen"]
                    if zb.contains(wkt.loads(g3._ohne_crs(g3.f_mitte2D(x["pw"]))))]
            p = max(c for c in kand if abs(c[0] - knie[kiri]["boden"]) < 1e-9)[1]
            gs = ue.get_container(f.by_guid(p))
            z["kniestockHoehe"] += wert(ifc(gs.GlobalId), IVHB.kniestockHoehe, knie[kiri]["h1mm"], platte=ifc(p), baukoerper=str(k["nr"]))
    for si, n in ziele:  # ZA.3: ein eigener Baukörper heisst im Graphen wie oben (Dachelement bzw. IfcBuilding)
        eigen = not n.startswith("urn:avgebaeude:")
        if eigen and n not in schluessel:
            z["ohne_schluessel"].append(n)
            continue
        g.add((si, IVHB.gebaeudeAbstandZu, schluessel[n] if eigen else URIRef(n)))
        z["abstandZuEigen" if eigen else "abstandZuAV"] += 1
    for x in r["gebaeudeabstand"]["zeilen"]:  # ZA.3d: Abstand je Ziel als Aussage über ivhb:gebaeudeAbstandZu (rdf:value); R0k nimmt das Minimum je Art
        eigen = not x["n"].startswith("urn:avgebaeude:")
        if eigen and x["n"] not in schluessel:
            continue
        a = BNode()
        for p, o in ((RDF.type, RDF.Statement), (RDF.subject, URIRef(x["s"])), (RDF.predicate, IVHB.gebaeudeAbstandZu),
                     (RDF.object, schluessel[x["n"]] if eigen else URIRef(x["n"])), (RDF.value, _dec(x["h"]))):
            g.add((a, p, o))
        z["abstandJeZiel"] += 1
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
    for x in r["anraum"]["zeilen"]:  # U.4k: Merkmal je Geschoss (gezählt: Geschosse mit anrechenbaren Räumen)
        g.add((URIRef(x["st"]), IVHB.hatAnrechenbareRaeume, Literal(x["w"] == "true", datatype=XSD.boolean)))
        z["hatAnrechenbareRaeume"] += x["w"] == "true"
    for x in r["raum"]["zeilen"]:  # FL.1: je Raum Fläche (Messung) und azAnrechenbar (Merkmal); ohne Geometrie keine Fläche, nicht 0
        s = URIRef(x["r"])
        g.add((URIRef(x["st"]), bot.hasSpace, s))
        z["raumflaeche"] += wert(s, IVHBA.raumflaeche, x.get("f"), einheit=UNIT.M2)
        z["raumOhneGeometrie"] += x.get("f") is None
        if x.get("an") is not None:
            g.add((s, IVHBA.azAnrechenbar, Literal(x["an"] == "true", datatype=XSD.boolean)))
            z["azAnrechenbar"] += 1
        rt, rk = x.get("rt"), x.get("rk")  # SIA.1: Pset vor Klassifikation; weichen beide ab, Hinweis am Raum
        if rt is not None and rk is not None and str(rt).strip().upper() != str(rk).strip().upper():
            g.add((s, IVHBA.hinweis, Literal(f"SIA 416: Pset «{rt}» und Klassifikation «{rk}» weichen ab; es gilt das Pset (CustomPset_SIA416.Raumtyp)")))
            z["sia416Abweichung"] += 1
        if rt is None and rk is not None:
            x["rt"] = rk
            z["sia416Klassifikation"] += 1
        for k, p in (("rt", IVHBA.raumtypSia416), ("nu", IVHBA.nutzungsangabe)):  # GW.2: Rohfakten, wie im Modell geschrieben
            if x.get(k) is not None:
                g.add((s, p, Literal(str(x[k]))))
                z[p.split("#")[-1]] += 1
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
    return g, z


def main(argv) -> int:
    if "--datei" in argv:  # TM.1: ein Zusatzmodell, eigene Ausgabe, die 30 bleiben unberührt
        p, basis = Path(argv[argv.index("--datei") + 1]), argv[argv.index("--basis") + 1]
        aus = REPO / "experiments" / "runs" / "messwerte-it2-erweitert"
        aus.mkdir(parents=True, exist_ok=True)
        g, z = schreibe_modell(p, basis)
        g.add((MS[f"lauf_sparql_{p.stem}"], MS.basisModell, Literal(basis)))
        g.serialize(aus / f"{p.stem}.ttl", format="turtle", encoding="utf-8")
        print(json.dumps(z, ensure_ascii=False), flush=True)
        return 0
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
