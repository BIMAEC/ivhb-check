"""Faktenschicht: IFC → Rohgraph (BOT/BEO + alle Pset/Qto-Werte), ohne Baurecht und ohne Geometrie.

Jeder Knoten ist <urn:ifc:GUID> (wie raumGraph.ts prov:wasDerivedFrom urn:ifc:GUID). Merkmale stehen unter
ifcp:<Pset>.<Name> (prozentkodiert), damit die Ontologie (Stufe A, Datenqualität) sie direkt ansprechen kann.
Keine Auswahl nach Prüfgrösse: was im Modell steht, steht im Graphen.
"""
from __future__ import annotations

from urllib.parse import quote

import ifcopenshell
import ifcopenshell.util.element as ue
import ifcopenshell.util.placement as up
import ifcopenshell.util.unit
from rdflib import BNode, Graph, Literal, Namespace, RDF, URIRef
from rdflib.namespace import RDFS, XSD

BOT = Namespace("https://w3id.org/bot#")
BEO = Namespace("https://pi.pauwel.be/voc/buildingelement#")
IFC = Namespace("https://example.org/ifc#")      # Klasse, Höhe des Geschosses (Rohfakten)
#: Namen der Merkmale nach DECISIONS 53, einzige Stelle im Code:
#: Standard-Psets (Pset_…) als bSDD-URI ohne Pset im Namen (bsddp:IsExternal), eigene Psets, Qto und Attribute als
#: ifcp:<Pset>.<Name> unter der Projekt-IRI (Nr. 56: nur als Name, nicht registriert). Das Muster (Turtle) nennt beide IRIs
#: in seinem @prefix; geo3d_30.py prüft, dass sie gleich sind.
IFCP_IRI = "https://w3id.org/ivhb/ifcp/"
BSDDP_IRI = "https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/"
IFCP = Namespace(IFCP_IRI)    # eigene Psets, Qto, Attribute
BSDDP = Namespace(BSDDP_IRI)  # Merkmale aus Standard-Psets

BEO_KLASSE = {"IfcRoof": "Roof", "IfcSlab": "Slab", "IfcWall": "Wall", "IfcWallStandardCase": "Wall", "IfcWindow": "Window",
              "IfcDoor": "Door", "IfcBeam": "Beam", "IfcColumn": "Column", "IfcCovering": "Covering", "IfcStair": "Stair",
              "IfcRailing": "Railing", "IfcMember": "Member", "IfcPlate": "Plate", "IfcCurtainWall": "CurtainWall"}


#: Typ eines Bauteils als BEO-Klasse (DECISIONS 53, merkmale.ttl: «Bauteile tragen den Typ in der BEO-Klasse
#: (beo:Slab-ROOF)», Unterklasse von beo:Slab wie IFCtoLBD). Nur Typen mit BEO-Klasse; die Oberklasse bleibt geschrieben.
#: BR.1 (AB.7): IfcWall PARAPET als beo:Wall-PARAPET (Absturzsicherung, R0f0); IfcRailing ist schon beo:Railing (BEO_KLASSE).
BEO_TYP = {"IfcSlab": {"FLOOR", "ROOF", "LANDING", "BASESLAB"}, "IfcWall": {"PARAPET"}, "IfcWallStandardCase": {"PARAPET"}}


def knoten(gid: str) -> URIRef:
    return URIRef(f"urn:ifc:{gid}")


def merkmal(pset: str, name: str) -> URIRef:
    """Standard-Pset (Name beginnt mit «Pset_») -> bsddp:<Name>; sonst ifcp:<Pset>.<Name>, prozentkodiert (DECISIONS 53).
    [O] merkmale.ttl nennt nur Psets der offiziellen IFC4X3-ADD2-Veröffentlichung; «Pset_» ist die Näherung dafür."""
    if pset.startswith("Pset_"):
        return BSDDP[quote(name, safe="!*'()")]  # QR.3 (N8): wie encodeURIComponent im Viewer (merkmale.ts)
    return IFCP[quote(f"{pset}.{name}", safe=".!*'()")]


def _lit(v):
    if isinstance(v, bool):
        return Literal(v)
    if isinstance(v, int):
        return Literal(v, datatype=XSD.integer)
    if isinstance(v, float):
        return Literal(v, datatype=XSD.double)
    return Literal(str(v))


def _welthoehe(f, el) -> float:
    """Höhe der Platzierung von el in Weltkoordinaten, nach IfcMapConversion wie die Geometrie (baukasten.lade_netze)."""
    from ifcopenshell.util import geolocation as geoloc
    import baukasten as bk
    M = up.get_local_placement(el.ObjectPlacement)
    mc = bk._kartenumrechnung(f)
    x, y, z = float(M[0][3]), float(M[1][3]), float(M[2][3])
    return float(geoloc.xyz2enh(x, y, z, **mc)[2]) if mc else z


def fakten(pfad: str, datei: ifcopenshell.file | None = None) -> tuple[Graph, ifcopenshell.file]:
    """datei (PF.2 P4): die schon geöffnete IFC-Datei zu pfad (nur gelesen), sonst wird pfad geöffnet."""
    f = datei if datei is not None else ifcopenshell.open(pfad)
    skala = ifcopenshell.util.unit.calculate_unit_scale(f)
    g = Graph()
    g.bind("bot", BOT); g.bind("beo", BEO); g.bind("ifc", IFC); g.bind("ifcp", IFCP); g.bind("bsddp", BSDDP)

    def merkmale(el, s):
        for pset, werte in ue.get_psets(el).items():
            # PY.D9: ohne IfcPreDefinedPropertySet (Door/WindowPanelProperties u. a.) und ohne
            # logisch unbekannt (.U.); kein Prüfschritt liest sie (reports/drafts/fl1-fakten-ifclite.md)
            ps = f.by_id(werte["id"]) if "id" in werte else None
            if ps is not None and ps.is_a("IfcPreDefinedPropertySet"):
                continue
            unbekannt = {p.Name for p in (getattr(ps, "HasProperties", None) or ()) if p.is_a("IfcPropertySingleValue")
                         and p.NominalValue is not None and p.NominalValue.is_a("IfcLogical") and p.NominalValue.wrappedValue == "UNKNOWN"}
            for name, v in werte.items():
                if name == "id" or v is None or isinstance(v, (list, tuple, dict)) or name in unbekannt:
                    continue
                g.add((s, merkmal(pset, name), _lit(v)))

    def grund(el, s):
        g.add((s, IFC.klasse, Literal(el.is_a())))
        if getattr(el, "Name", None):
            g.add((s, RDFS.label, Literal(el.Name)))
        pt = getattr(el, "PredefinedType", None)
        if pt and not el.is_a("IfcElement"):   # Räume, Geschosse: ifcp:PredefinedType (DECISIONS 53)
            g.add((s, IFCP.PredefinedType, Literal(pt)))
        elif pt in BEO_TYP.get(el.is_a(), ()):  # Bauteile: Typ in der BEO-Klasse
            g.add((s, RDF.type, BEO[f"{BEO_KLASSE[el.is_a()]}-{pt}"]))
        merkmale(el, s)
        klassifikationen(el, s)

    def klassifikationen(el, s):
        """SIA.1: IfcClassificationReference als Rohfakt
        ifcp:Klassifikation.<System> = Identification (sonst Name), z. B. ifcp:Klassifikation.SIA%20416 "HNF"."""
        for r in getattr(el, "HasAssociations", None) or ():
            if not r.is_a("IfcRelAssociatesClassification") or not r.RelatingClassification.is_a("IfcClassificationReference"):
                continue
            k = r.RelatingClassification
            wert = getattr(k, "Identification", None) or getattr(k, "ItemReference", None) or k.Name
            quelle = k.ReferencedSource
            while quelle is not None and quelle.is_a("IfcClassificationReference"):
                quelle = quelle.ReferencedSource
            if wert and quelle is not None and quelle.Name:
                g.add((s, merkmal("Klassifikation", quelle.Name), Literal(str(wert))))

    for b in f.by_type("IfcBuilding"):
        s = knoten(b.GlobalId); g.add((s, RDF.type, BOT.Building)); grund(b, s)
        for st in ue.get_decomposition(b):
            if st.is_a("IfcBuildingStorey"):
                g.add((s, BOT.hasStorey, knoten(st.GlobalId)))
    for st in f.by_type("IfcBuildingStorey"):
        s = knoten(st.GlobalId); g.add((s, RDF.type, BOT.Storey)); grund(st, s)
        if st.Elevation is not None:
            g.add((s, IFC.elevation, _lit(float(st.Elevation))))
        if st.ObjectPlacement is not None:  # U.4 Geschossarten: Höhe des Geschosses in Weltkoordinaten (LN02 wie das Terrain)
            g.add((s, IFC.hoehe, _lit(_welthoehe(f, st))))
    for sp in f.by_type("IfcSpace"):
        s = knoten(sp.GlobalId); g.add((s, RDF.type, BOT.Space)); grund(sp, s)
        if sp.LongName:
            g.add((s, IFC.longName, Literal(sp.LongName)))
        c = ue.get_aggregate(sp) or ue.get_container(sp)
        if c is not None and c.is_a("IfcBuildingStorey"):
            g.add((knoten(c.GlobalId), BOT.hasSpace, s))
    for el in f.by_type("IfcElement"):
        k = BEO_KLASSE.get(el.is_a())
        s = knoten(el.GlobalId)
        g.add((s, RDF.type, BEO[k] if k else BOT.Element)); grund(el, s)
        c = ue.get_container(el)
        if c is not None:
            g.add((knoten(c.GlobalId), BOT.containsElement, s))
        agg = ue.get_aggregate(el)
        if agg is not None and agg.is_a("IfcElement"):
            g.add((knoten(agg.GlobalId), BOT.hasSubElement, s))
        for r in getattr(el, "FillsVoids", None) or ():  # U.4 Fenster: die Wand trägt das Element (IfcRelFillsElement, IfcRelVoidsElement)
            for v in r.RelatingOpeningElement.VoidsElements or ():
                g.add((knoten(v.RelatingBuildingElement.GlobalId), BOT.hostsElement, s))
        if el.is_a("IfcWindow") or el.is_a("IfcDoor"):  # U.4 Fenster: Attribute Breite und Höhe, in m
            for a in ("OverallWidth", "OverallHeight"):
                if getattr(el, a, None):
                    g.add((s, IFCP[a], _lit(float(getattr(el, a)) * skala)))
    return g, f
