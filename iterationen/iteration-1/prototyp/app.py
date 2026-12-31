"""
Automated Compliance Checking - Proof of Concept
==================================================

Fuenfstufige Pipeline, die vollstaendig lokal laeuft. Die beiden Demo-Modelle
liegen als echte .ifc-Dateien im Ordner 'demo_modelle' (werden beim ersten
Start automatisch erzeugt); eigene Dateien koennen zusaetzlich hochgeladen
werden. Die eigentliche Verarbeitung (RDF-Uebersetzung, SHACL-Pruefung,
Visualisierung) erfolgt vollstaendig im Arbeitsspeicher.

1. IFC-Modell Generierung (IfcOpenShell, Schema IFC4X3)
2. Semantische Uebersetzung des Ist-Zustands nach RDF (rdflib)
3. Definition des Soll-Zustands als SHACL-Shape (JSON-LD)
4. Validierung des Ist- gegen den Soll-Zustand (pySHACL)
5. Interaktive Graph-Visualisierung (networkx + pyvis)

Start:
    streamlit run app.py
"""

import json
from pathlib import Path

import ifcopenshell
import ifcopenshell.api
import ifcopenshell.api.aggregate
import ifcopenshell.api.context
import ifcopenshell.api.geometry
import ifcopenshell.api.root
import ifcopenshell.api.spatial
import ifcopenshell.api.unit
import ifcopenshell.geom
import networkx as nx
import pyshacl
import streamlit as st
from pyvis.network import Network
from rdflib import RDF, Graph, Literal, Namespace, URIRef
from rdflib.namespace import XSD
from streamlit.components.v1 import html as st_html

# ---------------------------------------------------------------------------
# Namespaces
# ---------------------------------------------------------------------------
BOT = Namespace("https://w3id.org/bot#")
IVHB = Namespace("http://example.org/ivhb#")
SH = Namespace("http://www.w3.org/ns/shacl#")
EX = Namespace("http://example.org/model#")

# Grundriss-Abmessungen der erzeugten Demo-Raeume (nur die Hoehe ist fuer die
# Pruefung relevant, Breite/Laenge sind willkuerlich gewaehlt)
RAUM_BREITE = 3.0
RAUM_LAENGE = 3.0

GEOM_SETTINGS = ifcopenshell.geom.settings()

# Testdaten fuer die drei Raeume: (Name, lichte Hoehe in Metern)
# Demo-Modell 1: ein Raum verletzt die IVHB-Anforderung (< 2.40 m)
RAUM_DATEN_NICHT_KONFORM = [
    ("Raum 1", 2.50),
    ("Raum 2", 2.40),
    ("Raum 3", 2.20),
]

# Demo-Modell 2: alle Raeume erfuellen die IVHB-Anforderung
RAUM_DATEN_KONFORM = [
    ("Raum 1", 2.50),
    ("Raum 2", 2.45),
    ("Raum 3", 2.60),
]

DEMO_ORDNER = Path(__file__).parent / "demo_modelle"

# Demo-Modelle liegen als echte .ifc-Dateien im Ordner "demo_modelle" und
# werden - genau wie eigene hochgeladene Projektdateien - von der Festplatte
# eingelesen. Falls die Dateien fehlen, werden sie beim ersten Start einmalig
# mit ifcopenshell.api erzeugt (siehe stelle_demo_dateien_sicher).
DEMO_MODELLE = {
    "Demo-Modell A - nicht konform (1 Raum zu niedrig)": {
        "pfad": DEMO_ORDNER / "demo_a_nicht_konform.ifc",
        "raum_daten": RAUM_DATEN_NICHT_KONFORM,
    },
    "Demo-Modell B - konform (alle Raeume erfuellen die Anforderung)": {
        "pfad": DEMO_ORDNER / "demo_b_konform.ifc",
        "raum_daten": RAUM_DATEN_KONFORM,
    },
}


# ---------------------------------------------------------------------------
# SCHRITT 1: IFC-Modell Generierung (IfcOpenShell, IFC4X3)
# ---------------------------------------------------------------------------
def erstelle_ifc_modell(raum_daten):
    """Erstellt ein minimales IFC4X3-Modell mit einem Gebaeude und den
    uebergebenen IfcSpace-Elementen im Arbeitsspeicher (keine Datei wird
    geschrieben). Jeder Raum erhaelt eine einfache 3D-Box-Geometrie (extrudiertes
    Rechteckprofil), deren Hoehe der gewuenschten lichten Hoehe entspricht. Es
    wird bewusst kein Property-/Quantity-Set verwendet - die lichte Hoehe wird
    spaeter in Schritt 2 direkt aus dieser Geometrie ausgelesen."""

    modell = ifcopenshell.file(schema="IFC4X3")

    projekt = ifcopenshell.api.run(
        "root.create_entity", modell, ifc_class="IfcProject", name="Compliance Checking PoC"
    )
    ifcopenshell.api.run("unit.assign_unit", modell)
    modell_kontext = ifcopenshell.api.run("context.add_context", modell, context_type="Model")
    body_kontext = ifcopenshell.api.run(
        "context.add_context",
        modell,
        context_type="Model",
        context_identifier="Body",
        target_view="MODEL_VIEW",
        parent=modell_kontext,
    )

    standort = ifcopenshell.api.run("root.create_entity", modell, ifc_class="IfcSite", name="Standort")
    gebaeude = ifcopenshell.api.run("root.create_entity", modell, ifc_class="IfcBuilding", name="Gebaeude A")
    geschoss = ifcopenshell.api.run(
        "root.create_entity", modell, ifc_class="IfcBuildingStorey", name="Erdgeschoss"
    )

    ifcopenshell.api.run("aggregate.assign_object", modell, relating_object=projekt, products=[standort])
    ifcopenshell.api.run("aggregate.assign_object", modell, relating_object=standort, products=[gebaeude])
    ifcopenshell.api.run("aggregate.assign_object", modell, relating_object=gebaeude, products=[geschoss])

    raeume = []
    for name, lichte_hoehe in raum_daten:
        raum = ifcopenshell.api.run("root.create_entity", modell, ifc_class="IfcSpace", name=name)
        # IfcSpace wird - wie IfcBuildingStorey unter IfcBuilding - per Aggregation
        # (IfcRelAggregates) in die raeumliche Struktur eingehaengt, nicht per Containment.
        ifcopenshell.api.run("aggregate.assign_object", modell, relating_object=geschoss, products=[raum])

        ifcopenshell.api.run("geometry.edit_object_placement", modell, product=raum)

        grundriss = modell.create_entity(
            "IfcRectangleProfileDef",
            ProfileType="AREA",
            ProfileName="Raumgrundriss",
            XDim=RAUM_BREITE,
            YDim=RAUM_LAENGE,
        )
        box_darstellung = ifcopenshell.api.run(
            "geometry.add_profile_representation",
            modell,
            context=body_kontext,
            profile=grundriss,
            depth=lichte_hoehe,
        )
        ifcopenshell.api.run(
            "geometry.assign_representation", modell, product=raum, representation=box_darstellung
        )

        raeume.append(raum)

    return modell, raeume


def lese_lichte_hoehe_aus_geometrie(raum):
    """Berechnet die lichte Hoehe eines IfcSpace durch Auslesen der 3D-Geometrie:
    die Darstellung wird tesselliert und die Hoehe der resultierenden
    Bounding-Box (max. Z minus min. Z der Vertices) verwendet. Liefert None,
    wenn der Raum keine auswertbare Geometrie besitzt."""

    if not raum.Representation:
        return None

    try:
        shape = ifcopenshell.geom.create_shape(GEOM_SETTINGS, raum)
    except Exception:
        return None

    z_werte = shape.geometry.verts[2::3]
    if not z_werte:
        return None

    return round(max(z_werte) - min(z_werte), 3)


def stelle_demo_dateien_sicher():
    """Erzeugt die beiden Demo-IFC-Dateien im Ordner 'demo_modelle', falls sie
    dort noch nicht vorhanden sind. So liegen die Demo-Modelle als echte,
    inspizierbare .ifc-Dateien im Projektordner statt nur im Arbeitsspeicher."""

    DEMO_ORDNER.mkdir(exist_ok=True)

    for angaben in DEMO_MODELLE.values():
        pfad = angaben["pfad"]
        if not pfad.exists():
            modell, _ = erstelle_ifc_modell(angaben["raum_daten"])
            pfad.write_text(modell.to_string(), encoding="utf-8")


def lade_ifc_aus_datei(pfad: Path):
    """Laedt ein IFC-Modell von der Festplatte und liefert das Modell sowie
    alle darin enthaltenen IfcSpace-Elemente."""

    modell = ifcopenshell.open(str(pfad))
    raeume = modell.by_type("IfcSpace")
    return modell, raeume


def lade_ifc_aus_bytes(daten: bytes):
    """Laedt ein hochgeladenes IFC-SPF-Dokument direkt aus dem Arbeitsspeicher
    (ohne Zwischenspeicherung auf der Festplatte) und liefert das Modell
    sowie alle darin enthaltenen IfcSpace-Elemente."""

    try:
        text = daten.decode("utf-8")
    except UnicodeDecodeError:
        text = daten.decode("latin-1")

    modell = ifcopenshell.file.from_string(text)
    raeume = modell.by_type("IfcSpace")
    return modell, raeume


# ---------------------------------------------------------------------------
# SCHRITT 2: Semantische Uebersetzung (Ist-Zustand) nach RDF
# ---------------------------------------------------------------------------
def erstelle_ist_graph(raeume):
    """Liest die IfcSpace-Elemente aus und uebersetzt sie in einen RDF-Graphen
    nach bot:/ivhb:-Vokabular. Die lichte Hoehe wird dabei nicht aus einem
    Property- oder Quantity-Set gelesen, sondern direkt aus der 3D-Geometrie
    des Raumes berechnet (siehe lese_lichte_hoehe_aus_geometrie). Raeume ohne
    auswertbare Geometrie (z. B. bei hochgeladenen Fremdmodellen) werden als
    bot:Space aufgenommen, aber ohne ivhb:lichteHoehe-Triple; sie werden als
    Warnung zurueckgegeben."""

    graph = Graph()
    graph.bind("bot", BOT)
    graph.bind("ivhb", IVHB)
    graph.bind("ex", EX)

    warnungen = []

    for raum in raeume:
        lichte_hoehe = lese_lichte_hoehe_aus_geometrie(raum)

        raum_uri = URIRef(EX[f"Raum_{raum.GlobalId}"])

        graph.add((raum_uri, RDF.type, BOT.Space))
        graph.add((raum_uri, IVHB.raumName, Literal(raum.Name or raum.GlobalId)))

        if lichte_hoehe is None:
            warnungen.append(
                f"Raum '{raum.Name or raum.GlobalId}' besitzt keine auswertbare 3D-Geometrie; "
                "die lichte Hoehe konnte nicht ausgelesen werden."
            )
        else:
            graph.add((raum_uri, IVHB.lichteHoehe, Literal(lichte_hoehe, datatype=XSD.decimal)))

    return graph, warnungen


# ---------------------------------------------------------------------------
# SCHRITT 3: SHACL-Shape (Soll-Zustand) als JSON-LD
# ---------------------------------------------------------------------------
def erstelle_shacl_graph():
    """Definiert die SHACL-Shape als JSON-LD-Dictionary und laedt sie in
    einen eigenstaendigen rdflib-Graphen."""

    shacl_jsonld = {
        "@context": {
            "sh": "http://www.w3.org/ns/shacl#",
            "bot": "https://w3id.org/bot#",
            "ivhb": "http://example.org/ivhb#",
            "xsd": "http://www.w3.org/2001/XMLSchema#",
            "targetClass": {"@id": "sh:targetClass", "@type": "@id"},
            "path": {"@id": "sh:path", "@type": "@id"},
            "property": {"@id": "sh:property"},
            "minInclusive": {"@id": "sh:minInclusive", "@type": "xsd:decimal"},
            "message": "sh:message",
        },
        "@id": "ivhb:LichteHoeheShape",
        "@type": "sh:NodeShape",
        "targetClass": "bot:Space",
        "property": {
            "path": "ivhb:lichteHoehe",
            "minInclusive": 2.40,
            "message": (
                "Die lichte Hoehe muss gemaess IVHB mindestens 2.40 m betragen."
            ),
        },
    }

    graph = Graph()
    graph.parse(data=json.dumps(shacl_jsonld), format="json-ld")
    return graph, shacl_jsonld


# ---------------------------------------------------------------------------
# SCHRITT 4: pySHACL Validierung
# ---------------------------------------------------------------------------
def validiere(ist_graph, shacl_graph):
    konform, ergebnis_graph, ergebnis_text = pyshacl.validate(
        data_graph=ist_graph,
        shacl_graph=shacl_graph,
        inference="none",
        abort_on_first=False,
        meta_shacl=False,
        advanced=False,
    )
    return konform, ergebnis_graph, ergebnis_text


# ---------------------------------------------------------------------------
# SCHRITT 5: Interaktive Graph-Visualisierung (networkx + pyvis)
# ---------------------------------------------------------------------------
def kuerze_uri(graph, term):
    """Wandelt einen rdflib-Term in eine kompakte, lesbare Praefix-Notation um."""
    if isinstance(term, Literal):
        return str(term)
    try:
        return graph.namespace_manager.qname(term)
    except Exception:
        return str(term)


def erstelle_pyvis_html(ist_graph):
    """Baut aus dem RDF-Ist-Graphen einen networkx-Graphen und rendert diesen
    als interaktives HTML-Netzwerk (in-memory, ohne Datei auf Platte)."""

    nx_graph = nx.DiGraph()

    for subjekt, praedikat, objekt in ist_graph:
        s_label = kuerze_uri(ist_graph, subjekt)
        o_label = kuerze_uri(ist_graph, objekt)
        p_label = kuerze_uri(ist_graph, praedikat)

        ist_literal = isinstance(objekt, Literal)
        objekt_farbe = "#F2A541" if ist_literal else "#2E86AB"
        objekt_form = "box" if ist_literal else "dot"

        nx_graph.add_node(s_label, color="#2E86AB", shape="dot")
        nx_graph.add_node(o_label, color=objekt_farbe, shape=objekt_form)
        nx_graph.add_edge(s_label, o_label, label=p_label)

    netz = Network(
        height="500px",
        width="100%",
        directed=True,
        cdn_resources="in_line",
        bgcolor="#ffffff",
        font_color="#222222",
    )
    netz.from_nx(nx_graph)
    netz.repulsion(node_distance=180, spring_length=150)

    return netz.generate_html()


# ---------------------------------------------------------------------------
# Streamlit UI
# ---------------------------------------------------------------------------
def main():
    st.set_page_config(page_title="Automated Compliance Checking - PoC", layout="wide")
    stelle_demo_dateien_sicher()

    st.title("Automated Compliance Checking - Proof of Concept")
    st.caption(
        "IfcOpenShell (IFC4X3) -> rdflib (bot/ivhb) -> SHACL-Shape -> pySHACL -> "
        "Graph-Visualisierung. Alles laeuft lokal und im Arbeitsspeicher."
    )

    st.subheader("Datenquelle")
    optionen = list(DEMO_MODELLE.keys()) + ["Eigene IFC-Datei hochladen"]
    quelle = st.radio("Womit soll der PoC ausgefuehrt werden?", optionen)

    hochgeladene_datei = None
    if quelle == "Eigene IFC-Datei hochladen":
        hochgeladene_datei = st.file_uploader(
            "IFC-Datei auswaehlen (.ifc)",
            type=["ifc"],
            help=(
                "Die Datei wird direkt im Arbeitsspeicher geladen. Bei enthaltenen "
                "IfcSpace-Elementen wird die lichte Hoehe aus der 3D-Geometrie "
                "ausgelesen (Bounding-Box-Hoehe); Raeume ohne auswertbare Geometrie "
                "werden ohne diesen Wert uebersetzt."
            ),
        )

    if st.button("PoC Ausfuehren", type="primary"):
        if quelle in DEMO_MODELLE:
            with st.spinner("Pipeline wird ausgefuehrt..."):
                modell, raeume = lade_ifc_aus_datei(DEMO_MODELLE[quelle]["pfad"])
        else:
            if hochgeladene_datei is None:
                st.warning("Bitte zuerst eine IFC-Datei hochladen.")
                st.stop()
            with st.spinner("Pipeline wird ausgefuehrt..."):
                modell, raeume = lade_ifc_aus_bytes(hochgeladene_datei.getvalue())
            if not raeume:
                st.error("In der hochgeladenen Datei wurden keine IfcSpace-Elemente gefunden.")
                st.stop()

        with st.spinner("Pipeline wird ausgefuehrt..."):
            ist_graph, warnungen = erstelle_ist_graph(raeume)
            shacl_graph, shacl_jsonld = erstelle_shacl_graph()
            konform, ergebnis_graph, ergebnis_text = validiere(ist_graph, shacl_graph)
            pyvis_html = erstelle_pyvis_html(ist_graph)

        st.session_state["ergebnisse"] = {
            "ist_graph_ttl": ist_graph.serialize(format="turtle"),
            "shacl_jsonld": shacl_jsonld,
            "konform": konform,
            "ergebnis_text": ergebnis_text,
            "pyvis_html": pyvis_html,
            "anzahl_raeume": len(raeume),
            "warnungen": warnungen,
            "quelle": quelle,
        }

    if "ergebnisse" not in st.session_state:
        st.info("Datenquelle waehlen und auf 'PoC Ausfuehren' klicken, um die Pipeline zu starten.")
        return

    ergebnisse = st.session_state["ergebnisse"]

    st.divider()
    st.caption(f"Datenquelle: {ergebnisse['quelle']}")

    st.header("1 + 2 - IFC-Modell und Ist-Zustand (RDF)")
    st.write(
        f"Es wurden {ergebnisse['anzahl_raeume']} IfcSpace-Elemente eingelesen und nach "
        f"RDF uebersetzt. Die lichte Hoehe wurde dabei direkt aus der 3D-Geometrie "
        f"jedes Raumes berechnet (Bounding-Box-Hoehe der tessellierten Darstellung), "
        f"nicht aus einem Property- oder Quantity-Set."
    )
    if ergebnisse["warnungen"]:
        for warnung in ergebnisse["warnungen"]:
            st.warning(warnung)
    st.code(ergebnisse["ist_graph_ttl"], language="turtle")

    st.header("3 - SHACL-Shape (Soll-Zustand)")
    with st.expander("SHACL-Shape als JSON-LD anzeigen"):
        st.json(ergebnisse["shacl_jsonld"])

    st.header("4 - Validierungsergebnis")
    if ergebnisse["konform"]:
        st.success("Konform: True - Alle Raeume erfuellen die Anforderung.")
    else:
        st.error("Konform: False - Mindestens ein Raum erfuellt die Anforderung nicht.")

    with st.expander("Detaillierter pySHACL-Report", expanded=True):
        st.text(ergebnisse["ergebnis_text"])

    st.header("5 - Interaktive Graph-Visualisierung")
    st.write("Blaue Knoten = Raum-Instanzen, orange Knoten = Literalwerte (z. B. lichte Hoehe).")
    st_html(ergebnisse["pyvis_html"], height=520, scrolling=True)


if __name__ == "__main__":
    main()
