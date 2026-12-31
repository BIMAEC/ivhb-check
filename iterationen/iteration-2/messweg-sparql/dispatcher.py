"""Schlanker Dispatcher: liest die Ableitungen aus der Ontologie, misst nur, was verlangt ist, schreibt Tripel zurück.

Ablauf (docs/bestandsaufnahme-d/pruefarchitektur-ontologiegesteuert.md, Abschnitt 3):
  1. Fakten: IFC → Rohgraph (fakten.py); GIS-Eingaben (Terrainproben, Grundstücksfläche) aus einem Viewerlauf.
  2. Plan: verlangte Masse + ivhba:benoetigt → Reihenfolge.
  3. Datenqualität: alle ivhba:vorbedingung-Formen einmal mit Jena SHACL über den Rohgraphen.
  4. Je Mass, je Fokus (ivhb:gemessenAn): erste Ableitung, deren Vorbedingung erfüllt ist.
     Stufe A: SPARQL-Regel (sh:construct). Stufe B: generisches Verfahren + Baukasten.
  5. Ist-Graph schreiben (gerundet nach ivhba:aufloesung), Herleitung je Wert.
  6. Prüfung: Standard-SHACL (Jena) über Ist-Graph + Ontologie + Grenzwerte → Validation Report.
Kein Paragraf, keine Zahl des Rechts in dieser Datei.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import json
import subprocess
import sys
import time
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from rdflib import BNode, Graph, Literal, Namespace, RDF, URIRef
from rdflib.graph import ReadOnlyGraphAggregate
from rdflib.namespace import PROV, RDFS, XSD

import baukasten as bk
from fakten import BOT, IFC, IFCP, fakten

IVHB = Namespace("http://example.org/ivhb#")
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
BKN = Namespace("http://example.org/baukasten#")
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
SH = Namespace("http://www.w3.org/ns/shacl#")
RD = Namespace("http://example.org/regeldatei#")
CRS = "<http://www.opengis.net/def/crs/EPSG/0/2056> "

HIER = Path(__file__).resolve().parent
#: Quelle der Ableitungen (Messweise): seit 010.1 ivhb.ttl Abschnitt 9.M; bis dahin ableitung.ttl (001.R),
#: davor der Entwurf in docs/entwuerfe.
ZIELBILD = HIER.parents[1] / "ontologie" / "zielbild"
ABLEITUNG = ZIELBILD / "ivhb.ttl"
WERKZEUGE = Path(os.environ.get("PRUEF_WERKZEUGE", r"<lokal>/werkzeuge"))
JAVA = WERKZEUGE / "jdk21" / "bin" / "java.exe"
JENA_CP = f"{WERKZEUGE / 'geosparql' / 'lib2'}\\*;{WERKZEUGE / 'm2/repository/org/apache/jena/jena-shacl/6.0.0/jena-shacl-6.0.0.jar'}"


def jena(*args: str) -> str:
    r = subprocess.run([str(JAVA), "-cp", JENA_CP, str(HIER / "jena" / "Lauf.java"), *args],
                       capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-2000:])
    return r.stdout


def ist_wert(x: float, aufl: float | None) -> Literal:
    if aufl is None:
        return Literal(Decimal(repr(x)), datatype=XSD.decimal)
    q = Decimal(repr(aufl))
    return Literal(Decimal(repr(x)).quantize(q, rounding=ROUND_HALF_UP), datatype=XSD.decimal)


def binde(abfrage: str, fokus) -> str:
    """$this (SHACL) an den Fokus binden: als ?this mit VALUES am Ende (gilt auch in Unterabfragen mit GROUP BY)."""
    return abfrage.replace("$this", "?this") + f"\nVALUES ?this {{ <{fokus}> }}"


def prefixe(g: Graph) -> str:
    return "".join(f"PREFIX {p}: <{n}>\n" for p, n in g.namespaces() if p)


def zahl(O: Graph, x, vorgabe: float | None = None) -> float | None:
    """Zahl eines Rezepts: Literal, oder ivhb:Messparameter mit ivhb:wert (010.3, Projektteam 23.11.)."""
    if x is None:
        return vorgabe
    if isinstance(x, Literal):
        return float(x)
    w = O.value(x, IVHB.wert)
    if w is None:
        raise ValueError(f"Messparameter {x} ohne ivhb:wert")
    return float(w)


# ---------------------------------------------------------------------------- Eingaben

def gis_aus_lauf(pfad: str, variante: str = "A-G1"):
    """Terrainproben und Parzellenfläche aus einem Viewerlauf (Format ab Fork 209ff458, wie messdienst/laufterrain.py)."""
    d = json.load(open(pfad, encoding="utf-8"))
    teil = d["laeufe"][variante] if "laeufe" in d else d
    punkte, gesehen, flaeche, hmin = [], set(), None, None

    def walk(o):
        nonlocal flaeche, hmin
        if isinstance(o, dict):
            if isinstance(o.get("proben"), list):
                for p in o["proben"]:
                    k = (round(float(p["e"]), 2), round(float(p["n"]), 2))
                    if k not in gesehen:
                        gesehen.add(k); punkte.append([float(p["e"]), float(p["n"]), float(p["h"])])
            if isinstance(o.get("terrain"), dict) and o["terrain"].get("hoeheMin") is not None and hmin is None:
                hmin = float(o["terrain"]["hoeheMin"])
            if "parzellenFlaecheM2" in o and flaeche is None:
                flaeche = float(o["parzellenFlaecheM2"])
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(teil)
    return punkte, flaeche, hmin


# ---------------------------------------------------------------------------- Dispatcher

class Dispatcher:
    def __init__(self, ifc: str, ontologie: list[str], ableitung: str, lauf: str | None, aus: Path, nur_stufe: str | None,
                 dq: str = "jena"):
        """ableitung: Datei mit den Ableitungen und ihren Vorbedingungen (ontologie/zielbild/ivhb.ttl, Abschnitt 9.M); die
        Formen der Datenqualität baut formen_mit_ziel() daraus. Steht sie schon in ontologie, wird sie nicht zweimal gelesen."""
        self.aus = aus; aus.mkdir(parents=True, exist_ok=True)
        self.dq = dq  # "jena" (Java, Prozess) oder "pyshacl" (Python, im Prozess)
        self.terrain_art = None
        self.nur_stufe = nur_stufe
        self.ifc_pfad = ifc
        t = time.time()
        self.F, self.ifc = fakten(ifc)
        self.t_fakten = time.time() - t
        self.O = Graph()
        for p in ontologie:
            self.O.parse(p)
        if Path(ableitung).resolve() not in {Path(p).resolve() for p in ontologie}:
            self.O.parse(ableitung)
        self.ableitung = str(ableitung)
        self.ontologie = list(dict.fromkeys(list(ontologie) + [self.ableitung]))
        self.I = Graph()  # Ist-Graph (abgeleitete Werte + Herleitung)
        for p, n in [("ivhb", IVHB), ("ivhba", IVHBA), ("bot", BOT), ("geo", GEO), ("prov", PROV), ("bk", BKN), ("rd", RD)]:
            self.I.bind(p, n); self.F.bind(p, n)
        if lauf:
            # Aus dem Viewerlauf nur noch die Fläche der Parzelle (Rohfakt); was sie bedeutet, sagt die Regel
            # ivhba:Grundstueck_aus_AV_R. Das Terrain ist das massgebende, vereinfacht durch swissALTI3D 0.5 m (B.U3).
            _, flaeche, _ = gis_aus_lauf(lauf)
            if flaeche:
                self.F.add((RD.Grundstueck_aus_AV, RDF.type, IVHBA.AVParzelle))
                self.F.add((RD.Grundstueck_aus_AV, IVHBA.flaeche, ist_wert(flaeche, 0.001)))
            self.faktregeln()
        self.netze: dict[str, bk.Netz] = {}
        self.protokoll: list[dict] = []
        self.pfx = prefixe(self.O)

    def faktregeln(self):
        """CONSTRUCT-Regeln der Ontologie auf den Fakten: jede ivhba:regel mit sh:construct, die weder eine Ableitung eines
        Masses ist (die wendet lauf je Fokus an) noch eine geo3d-Regel (ivhba:verfahren ivhba:Geo3dAbfrage braucht die
        geo3d-Funktionen in Oxigraph). Heute nur ivhba:Grundstueck_aus_AV_R. Ergebnis in die Fakten."""
        SH = Namespace("http://www.w3.org/ns/shacl#")
        pf = prefixe(self.O)
        for r in sorted(set(self.O.subjects(IVHBA.regel, None))):
            if (r, IVHBA.verfahren, IVHBA.Geo3dAbfrage) in self.O or (r, RDF.type, IVHBA.Ableitung) in self.O                     or (None, IVHBA.ableitung, r) in self.O:
                continue
            for rg in self.O.objects(r, IVHBA.regel):
                for c in self.O.objects(rg, SH.construct):
                    for t in list(self.F.query(pf + str(c))):
                        self.F.add(t)

    # -- Hilfen
    def G(self):
        """Fakten und Ist-Graph zusammen, ohne Kopie."""
        return ReadOnlyGraphAggregate([self.F, self.I])

    def sel(self, abfrage: str, fokus: URIRef) -> list:
        q = self.pfx + binde(abfrage, fokus)
        return [r for r in self.G().query(q)]

    def lade(self, gids: set[str]) -> list[bk.Netz]:
        neu = {g for g in gids if g not in self.netze}
        if neu:
            self.netze.update(bk.lade_netze(self.ifc, neu))
        return [self.netze[g] for g in gids if g in self.netze]

    @staticmethod
    def gid(u) -> str:
        return str(u).removeprefix("urn:ifc:")

    # -- Plan
    def reihenfolge(self, masse: list[URIRef]) -> list[URIRef]:
        out, besucht = [], set()

        def tief(m):
            if m in besucht:
                return
            besucht.add(m)
            for v in self.O.objects(m, IVHBA.benoetigt):
                tief(v)
            out.append(m)
        for m in masse:
            tief(m)
        return out

    def ableitungen(self, mass: URIRef) -> list[URIRef]:
        abl = list(self.O.objects(mass, IVHBA.ableitung))
        return sorted(abl, key=lambda a: float(self.O.value(a, IVHBA.stufe) or 9))

    def foki(self, mass: URIRef) -> list[URIRef]:
        klassen = list(self.O.objects(mass, IVHB.gemessenAn))
        filt = " ".join(str(x) for x in self.O.objects(mass, IVHBA.fokusFilter))
        out = []
        for k in klassen:
            q = self.pfx + f"SELECT DISTINCT ?this WHERE {{ ?this a <{k}> . {filt} }}"
            out += [r[0] for r in self.G().query(q)]
        return sorted(set(out))

    # -- Datenqualität (einmal, Jena SHACL)
    def datenqualitaet(self, ableitungen: list[URIRef]):
        formen = {s for a in ableitungen for s in self.O.objects(a, IVHBA.vorbedingung)}
        self.dq_fehler: dict[tuple, list[str]] = {}
        self.dq_formen = self.formen_mit_ziel(formen)
        if not formen:
            return
        t = time.time()
        if self.dq == "pyshacl":
            import pyshacl
            _, R, _ = pyshacl.validate(self.F, shacl_graph=self.dq_formen, advanced=True, inference="none", allow_warnings=True)
        else:
            daten = self.aus / "fakten.ttl"
            self.F.serialize(daten, format="turtle")
            fd = self.aus / "dq-formen.ttl"
            self.dq_formen.serialize(fd, format="turtle")
            bericht = self.aus / "dq-bericht.ttl"
            jena("shacl", str(bericht), str(fd), str(daten))
            R = Graph().parse(bericht)
        self.t_dq = time.time() - t
        pfad_zu_form = {}
        for f in formen:
            for ps in self.O.objects(f, SH.property):
                pfad_zu_form[(self.O.value(ps, SH.path))] = f
        for r in R.subjects(RDF.type, SH.ValidationResult):
            fokus, quelle, pfad = R.value(r, SH.focusNode), R.value(r, SH.sourceShape), R.value(r, SH.resultPath)
            form = quelle if quelle in formen else pfad_zu_form.get(pfad)
            if form is None:
                continue
            self.dq_fehler.setdefault((form, fokus), []).append(str(R.value(r, SH.resultMessage)))

    def formen_mit_ziel(self, formen: set) -> Graph:
        """Formen-Graph der Datenqualität: je Vorbedingung ihre Beschreibung aus der Ontologie (mit Blank Nodes) und als Ziel
        die Klassen aus ivhb:gemessenAn der Masse, deren Ableitung sie nennt. Die Vorbedingungen tragen seit 010.1 kein
        sh:targetClass (sonst meldeten sie sich in R0–R3); ohne Ziel hätte SHACL keine Fokusknoten und die Fehler fielen still weg."""
        S = Graph()
        for p, n in self.O.namespaces():
            S.bind(p, n)
        for f in formen:
            S += self.O.cbd(f)
            for ab in self.O.subjects(IVHBA.vorbedingung, f):
                for m in self.O.subjects(IVHBA.ableitung, ab):
                    for k in self.O.objects(m, IVHB.gemessenAn):
                        S.add((f, SH.targetClass, k))
            if (f, SH.targetClass, None) not in S:
                raise ValueError(f"Vorbedingung {f} ohne Ziel: kein Mass mit ivhb:gemessenAn nennt sie")
        return S

    def dq_ok(self, ab: URIRef, fokus: URIRef) -> tuple[bool, list[str]]:
        gruende = []
        for f in self.O.objects(ab, IVHBA.vorbedingung):
            gruende += [f"{f.split('#')[-1]}: {m}" for m in self.dq_fehler.get((f, fokus), [])]
        return not gruende, gruende

    # -- Stufe A
    def ox(self):
        """U.4 Schritt 3: Oxigraph-Spiegel von Fakten und Ist-Graph (self.G()); neue Tripel werden vor jeder Abfrage
        nachgetragen (beide Graphen wachsen nur)."""
        import pyoxigraph as ox
        if not hasattr(self, "_ox"):
            self._ox, self._ox_drin = ox.Store(), set()

        def term(t):
            if isinstance(t, URIRef):
                return ox.NamedNode(str(t))
            if isinstance(t, BNode):
                return ox.BlankNode(str(t))
            if t.datatype is not None:
                return ox.Literal(str(t), datatype=ox.NamedNode(str(t.datatype)))
            return ox.Literal(str(t), language=t.language) if t.language else ox.Literal(str(t))
        neu = [t for g in (self.F, self.I) for t in g if t not in self._ox_drin]
        if neu:
            self._ox.extend([ox.Quad(term(x), term(y), term(z)) for x, y, z in neu])
            self._ox_drin.update(neu)
        return self._ox

    @staticmethod
    def rdf_term(t):
        import pyoxigraph as ox
        if isinstance(t, ox.NamedNode):
            return URIRef(t.value)
        if isinstance(t, ox.BlankNode):
            return BNode(t.value)
        if t.language:
            return Literal(t.value, lang=t.language)
        return Literal(t.value, datatype=URIRef(t.datatype.value))

    def abfrage(self, mass, ab, fokus) -> dict | None:
        """Stufe A (Merkmal) und Berechnung: die CONSTRUCT-Regel der Ableitung, an den Fokus gebunden, in Oxigraph (U.4
        Schritt 3, vorher rdflib)."""
        regel = self.O.value(ab, IVHBA.regel)
        q = self.pfx + binde(str(self.O.value(regel, SH.construct)), fokus)
        neu = [tuple(self.rdf_term(x) for x in (t.subject, t.predicate, t.object)) for t in self.ox().query(q)]
        if not neu:
            return None
        aufl = self.O.value(mass, IVHBA.aufloesung)
        werte = []
        for s, p, o in neu:
            if aufl is not None and isinstance(o, Literal) and o.datatype in (XSD.double, XSD.decimal, XSD.float):
                o = ist_wert(float(o), float(aufl))
            self.I.add((s, p, o)); werte.append(o)
        return {"wert": werte[0]}

    def hinweise(self, traeger: URIRef, fokus: URIRef, nur: set[str] | None = None) -> list[str]:
        """ivhba:hinweis [ rdfs:label; ivhba:elemente ] am Mass oder an einer Elementmenge: je gefundenes Element
        «GUID: Text». nur: nur Elemente, die tatsächlich gezählt werden. Bindet die Abfrage ?e nicht, gilt der Fokus."""
        out = set()
        for h in self.O.objects(traeger, IVHBA.hinweis):
            txt = str(self.O.value(h, RDFS.label))
            for r in self.sel(str(self.O.value(h, IVHBA.elemente)), fokus):
                e = self.gid(r[0] if r[0] is not None else fokus)
                if nur is None or e in nur:
                    out.add(f"{e}: {txt}")
        return sorted(out)

    # -- Stufe B
    def geo3d(self, mass, ab, fokus) -> dict | None:
        """U.4 Schritt 2: das Mass aus seiner Regel in der Ontologie (ivhb:<mass> ivhba:geo3d, sh:select), in Oxigraph mit den
        geo3d-Bausteinen, wie die Messwerte-Datei (messwerte_sparql.py). Einmal je Modell materialisieren, einmal je Mass
        abfragen. Fokus bot:Building: der Baukörper mit der kleinsten Nummer, dessen Dachelemente (geo3d:dach) in diesem
        IfcBuilding stehen (Zuordnung nur über die IFC-Hierarchie, kein Messen)."""
        import geo3d as g3
        name = str(mass).split("#")[-1]
        if not hasattr(self, "_g3"):
            F, _ = g3.materialisiere(self.ifc_pfad)
            F.parse(g3.ABLEITUNG)
            F.parse(g3.RECHT_ZH)  # Z6
            nt = self.aus / "geo3d.nt"
            F.serialize(nt, format="nt", encoding="utf-8")
            self._g3 = {"nt": nt}
        if name not in self._g3:
            tq = []
            koerper = g3._praefixe(self.O) + "SELECT ?k ?nr ?e WHERE { ?k a geo3d:Baukoerper ; geo3d:nr ?nr ; geo3d:dach ?e }"
            try:
                r = g3.oxigraph_lauf(self._g3["nt"], {"mass": g3.onto_abfrage(name, self.O), "koerper": koerper},
                                     masse=[name], nach_regeln=g3.terrain_alti05(tq))
            except ValueError as e:  # «kein Terrain: …»
                self._g3[name] = {"fehler": str(e)}
            else:
                self.terrain_art = tq[0] if tq else self.terrain_art
                import ifcopenshell.util.element as ue

                def gebaeude_von(gid):
                    x = self.ifc.by_guid(gid)
                    while x is not None and not x.is_a("IfcBuilding"):
                        x = ue.get_container(x) or ue.get_aggregate(x)
                    return x.GlobalId if x is not None else None
                nr, geb = {}, {}
                for x in r["koerper"]["zeilen"]:
                    nr[x["k"]] = int(x["nr"])
                    b = gebaeude_von(self.gid(x["e"]))
                    if b is not None:
                        geb[b] = min(geb.get(b, 10**6), int(x["nr"]))
                self._g3[name] = {"zeilen": {nr.get(x.get("k")): x for x in r["mass"]["zeilen"]}, "gebaeude": geb,
                                  # U.4 Schritt 5: Regel mit Spalte ?b misst je Gebäude (bot:Building), ohne Baukörper-Zuordnung
                                  "je_gebaeude": {self.gid(x["b"]): x for x in r["mass"]["zeilen"] if x.get("b")}}
        e = self._g3[name]
        if "fehler" in e:
            return {"fehler": e["fehler"]}
        if e["je_gebaeude"]:
            x = e["je_gebaeude"].get(self.gid(fokus))
            if x is None or x.get("h") is None:
                return {"fehler": "Regel ergab keinen Wert für dieses Gebäude"}
            w = ist_wert(x["h"], float(self.O.value(mass, IVHBA.aufloesung) or 0.001))
            self.I.add((fokus, mass, w))
            return {"wert": w, "operationen": ["Geo3dAbfrage"], "regel": "ivhba:" + str(self.O.value(IVHB[name], IVHBA.geo3d)).split("#")[-1], "hinweise": []}
        k = e["gebaeude"].get(self.gid(fokus))
        if k is None:
            return {"fehler": "kein Baukörper mit Dach in diesem Gebäude"}
        x = e["zeilen"].get(k)
        if x is None or x.get("h") is None:
            return {"fehler": "Regel ergab keinen Wert"}
        w = ist_wert(x["h"], float(self.O.value(mass, IVHBA.aufloesung) or 0.001))
        self.I.add((fokus, mass, w))
        return {"wert": w, "operationen": ["Geo3dAbfrage"], "regel": "ivhba:" + str(self.O.value(IVHB[name], IVHBA.geo3d)).split("#")[-1], "baukoerper": k, "hinweise": []}

    def grundriss(self, mass, ab, fokus) -> dict | None:
        raum = self.lade({self.gid(fokus)})
        if not raum:
            return {"fehler": "keine Geometrie"}
        mh = self.O.value(ab, IVHBA.mindesthoehe)
        if mh is not None:
            h = zahl(self.O, mh)
            darueber = self.lade({self.gid(r[0]) for r in self.sel(str(self.O.value(ab, IVHBA.darueber)), fokus)})
            ras = zahl(self.O, self.O.value(ab, IVHBA.raster))
            if ras is None:  # MP.1: Rückfall mit Warnung (heute nennt kein Rezept ivhba:mindesthoehe, der Weg läuft nicht)
                ras = 0.25
                print(f"WARNUNG grundriss: Rezept {ab} ohne ivhba:raster, Rückfall {ras} m aus dem Code (MP.1)", file=sys.stderr)
            r = bk.op_flaeche_mit_mindesthoehe(raum[0], darueber, h, ras)
            ops = ["FlaecheMitMindesthoehe", "Grundrissprojektion"]
        else:
            r = bk.op_grundrissprojektion(raum)
            ops = ["Grundrissprojektion"]
        if not r.get("ok"):
            return {"fehler": r.get("grund")}
        w = ist_wert(r["flaeche"], float(self.O.value(mass, IVHBA.aufloesung) or 0.001))
        self.I.add((fokus, mass, w))
        geom = URIRef(f"{fokus}/grundriss")
        self.I.add((fokus, GEO.hasGeometry, geom))
        self.I.add((geom, GEO.asWKT, Literal(CRS + r["wkt"], datatype=GEO.wktLiteral)))
        out = {"wert": w, "operationen": ops, "grundflaeche": r.get("grundflaeche", r["flaeche"])}
        if mh is not None:
            out.update(mindesthoehe=h, flaeche_unter=r["flaeche_unter"], flaeche_ohne_decke=r["flaeche_ohne_decke"])
        return out

    # -- Hauptschleife
    def lauf(self, masse: list[URIRef], regeln: str = "dispatcher"):
        """regeln = "dispatcher": Stufe A führt der Dispatcher aus (rdflib, je Fokus; Varianten V1, V2).
        regeln = "shacl-af": Stufe A als echte SHACL-AF-Regeln mit sh:condition, ausgeführt von pyshacl, je Mass (V3)."""
        plan = self.reihenfolge(masse)
        alle_ab = [a for m in plan for a in self.ableitungen(m)]
        self.datenqualitaet(alle_ab)
        self.t_regeln = 0.0
        if regeln == "dispatcher":
            self.lauf_masse(plan)
            return
        for mass in plan:  # je Mass: erst Regeln, dann Rückfall B; sonst friert eine Summe mit unvollständigen Eingängen ein
            self.regeln_shacl_af(mass)
            self.lauf_masse([mass], erlaubt={"B"})

    def formen_shacl_af(self, mass: URIRef) -> Graph:
        """Aus den Ableitungen der Stufe A eines Masses echte SHACL-AF-Formen erzeugen: Ziel = ivhb:gemessenAn,
        sh:rule = die Regel, sh:condition = die Vorbedingungen, sh:order = Stufe; Wächter «Mass noch leer» für die Kaskade."""
        S = Graph() + self.dq_formen  # Formen der Vorbedingungen (sh:condition), mit Ziel aus datenqualitaet()
        filt = " ".join(str(x) for x in self.O.objects(mass, IVHBA.fokusFilter))
        n = 0
        for ab in self.ableitungen(mass):
            if self.O.value(ab, IVHBA.regel) is None:  # Verfahren mit Regel (ivhba:Merkmal, ivhba:Berechnung)
                continue
            q = str(self.O.value(self.O.value(ab, IVHBA.regel), SH.construct))
            i = q.rstrip().rfind("}")
            q = self.pfx + q[:i] + f" FILTER NOT EXISTS {{ $this <{mass}> ?schon_da }} {filt} " + q[i:]
            for k in self.O.objects(mass, IVHB.gemessenAn):
                ns, r = BNode(), BNode()
                S.add((ns, RDF.type, SH.NodeShape)); S.add((ns, SH.targetClass, k)); S.add((ns, SH.rule, r))
                S.add((r, RDF.type, SH.SPARQLRule)); S.add((r, SH.construct, Literal(q)))
                S.add((r, SH.order, Literal(float(self.O.value(ab, IVHBA.stufe)))))
                for f in self.O.objects(ab, IVHBA.vorbedingung):
                    S.add((r, SH.condition, f))
                n += 1
        return S if n else None

    def regeln_shacl_af(self, mass: URIRef):
        import pyshacl
        S = self.formen_shacl_af(mass)
        if S is None:
            return
        D = Graph()
        for t in self.F:
            D.add(t)
        for t in self.I:
            D.add(t)
        t = time.time()
        pyshacl.shacl_rules(D, shacl_graph=S, advanced=True, iterate_rules=True, inplace=True)
        self.t_regeln += time.time() - t
        aufl = self.O.value(mass, IVHBA.aufloesung)
        for s, p, o in D.triples((None, mass, None)):
            if (s, p, None) in self.F or (s, p, None) in self.I:
                continue
            if aufl is not None and isinstance(o, Literal) and o.datatype in (XSD.double, XSD.decimal, XSD.float):
                o = ist_wert(float(o), float(aufl))  # Runden ist kein SHACL: Nachschritt im Dispatcher
            self.I.add((s, p, o))

    def lauf_masse(self, plan: list[URIRef], erlaubt: set[str] | None = None):
        for mass in plan:
            for fokus in self.foki(mass):
                if (fokus, mass, None) in self.I:
                    if erlaubt and not (URIRef(f"urn:herleitung:{mass.split('#')[-1]}:{self.gid(fokus)}"), None, None) in self.I:
                        st = min(float(self.O.value(a, IVHBA.stufe)) for a in self.ableitungen(mass)
                                 if self.O.value(a, IVHBA.regel) is not None)
                        self.herleitung(mass, fokus, {"stufe": "A" if st < 2 else "B", "ableitung": BNode(), "verfahren": "SHACL-AF (pyshacl)",
                                                      "wert": self.I.value(fokus, mass)}, [])
                    continue
                gruende, eintrag = [], None
                stufen = {"A" if float(self.O.value(a, IVHBA.stufe)) < 2 else "B" for a in self.ableitungen(mass)}
                for ab in self.ableitungen(mass):
                    stufe = float(self.O.value(ab, IVHBA.stufe))
                    st = "A" if stufe < 2 else "B"
                    if erlaubt and st not in erlaubt:
                        continue
                    # --nur-stufe erzwingt eine Stufe nur dort, wo das Mass sie hat (Gegenprobe Geometrie gegen Qto)
                    if self.nur_stufe and st != self.nur_stufe and self.nur_stufe in stufen:
                        continue
                    ok, g = self.dq_ok(ab, fokus)
                    if not ok:
                        gruende += g
                        continue
                    verf = str(self.O.value(ab, IVHBA.verfahren)).split("#")[-1]
                    # Mit ivhba:regel (Merkmal, Berechnung): die Regel ausführen; sonst ein Verfahren des Baukastens
                    f = self.abfrage if self.O.value(ab, IVHBA.regel) is not None else \
                        {"Grundrissflaeche": self.grundriss, "Geo3dAbfrage": self.geo3d}.get(verf)
                    if f is None:
                        gruende.append(f"{ab.split('#')[-1] if '#' in ab else 'Ableitung'}: Verfahren {verf} im Dispatcher nicht umgesetzt")
                        continue
                    t = time.time()
                    r = f(mass, ab, fokus)
                    if r is None or "fehler" in r:
                        gruende.append(f"{ab.split('#')[-1] if '#' in ab else 'Regel'}: {r.get('fehler') if r else 'Regel ergab keinen Wert'}")
                        continue
                    eintrag = {"stufe": st, "ableitung": ab, "verfahren": verf, "sekunden": round(time.time() - t, 3), **r}
                    break
                self.herleitung(mass, fokus, eintrag, gruende)

    def herleitung(self, mass, fokus, e, gruende):
        h = URIRef(f"urn:herleitung:{mass.split('#')[-1]}:{self.gid(fokus)}")
        self.I.add((h, RDF.type, IVHBA.Herleitung))
        self.I.add((h, IVHBA.fokus, fokus)); self.I.add((h, IVHBA.mass, mass))
        gruende = list(dict.fromkeys(gruende))
        for g in gruende:
            self.I.add((h, IVHBA.grund, Literal(g)))
        name = self.F.value(fokus, RDFS.label)
        z = {"mass": mass.split("#")[-1], "fokus": str(fokus), "name": str(name) if name else None, "gruende": gruende}
        if e is None:
            self.I.add((h, IVHBA.stufe, Literal("keine")))
            z["stufe"] = None
        else:
            e = {**e, "hinweise": sorted(set(e.get("hinweise", [])) | set(self.hinweise(mass, fokus)))}  # Hinweise am Mass
            self.I.add((h, IVHBA.stufe, Literal(e["stufe"])))
            if not isinstance(e["ableitung"], BNode):
                self.I.add((h, IVHBA.ableitung, URIRef(e["ableitung"])))
            for op in e.get("operationen", []):
                self.I.add((h, IVHBA.operation, BKN[op]))
            for g in e.get("elemente", []):
                self.I.add((h, PROV.wasDerivedFrom, URIRef(f"urn:ifc:{g}")))
            for x in e.get("hinweise", []):
                self.I.add((h, IVHBA.hinweis, Literal(x)))
            if "lage_wkt" in e:
                self.I.add((h, IVHBA.lage, Literal(CRS + e["lage_wkt"], datatype=GEO.wktLiteral)))
                po, pu = e["punkt_oben"], e["punkt_unten"]
                self.I.add((h, IVHBA.punktOben, Literal(f"{CRS}POINT Z ({po[0]:.3f} {po[1]:.3f} {po[2]:.4f})", datatype=GEO.wktLiteral)))
                self.I.add((h, IVHBA.punktUnten, Literal(f"{CRS}POINT Z ({pu[0]:.3f} {pu[1]:.3f} {pu[2]:.4f})", datatype=GEO.wktLiteral)))
            z.update({k: (str(v) if isinstance(v, Literal) else v) for k, v in e.items()
                      if k not in ("probepunkte",)})
        self.protokoll.append(z)

    def schreibe(self):
        self.I.serialize(self.aus / "ist.ttl", format="turtle")
        self.F.serialize(self.aus / "fakten.ttl", format="turtle")
        her = {"ontologie": {p: hashlib.sha256(Path(p).read_bytes()).hexdigest()[:12] for p in self.ontologie},
               "ifc": self.ifc_pfad, "ifc_sha256": hashlib.sha256(Path(self.ifc_pfad).read_bytes()).hexdigest()[:12]}
        json.dump({"herkunft": her, "nur_stufe": self.nur_stufe, "sek_fakten": round(self.t_fakten, 2),
                   "sek_dq_jena": round(getattr(self, "t_dq", 0), 2), "protokoll": self.protokoll},
                  open(self.aus / "protokoll.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=str)

    def pruefe(self, grenzwerte: list[str], formen: str) -> tuple[bool, str]:
        # Nur Begriffe (gemessenAn, Operator-Voreinstellung, Zeichen), keine Grenzwerte des Kantons: die gelten erst mit R0–R3.
        begriffe = [p for p in self.ontologie if Path(p).name in ("ivhb.ttl", "ivhb-zh.ttl")]
        out = jena("shacl", str(self.aus / "pruefbericht.ttl"), formen,
                   str(self.aus / "ist.ttl"), str(self.aus / "fakten.ttl"), *begriffe, *grenzwerte)
        return "conforms=true" in out, out.strip()


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("ifc")
    ap.add_argument("--lauf", help="Viewerlauf (JSON) mit Terrainproben und Parzellenfläche")
    ap.add_argument("--ontologie", default=str(ZIELBILD))
    ap.add_argument("--ableitung", default=str(ABLEITUNG))
    ap.add_argument("--mass", nargs="*", default=["gesamtHoehe", "Ausnuetzungsziffer"])
    ap.add_argument("--nur-stufe", choices=["A", "B"])
    ap.add_argument("--grenzwerte", nargs="*", default=[])
    ap.add_argument("--formen", default=str(HIER.parents[1] / "docs" / "entwuerfe" / "pruefung-kurz-2026-11-21.ttl"))
    ap.add_argument("--aus", default=str(HIER / "aus"))
    a = ap.parse_args(argv)
    onto = sorted(str(p) for p in Path(a.ontologie).glob("*.ttl") if p.name != "regeln.ttl")
    t = time.time()
    d = Dispatcher(a.ifc, onto, a.ableitung, a.lauf, Path(a.aus), a.nur_stufe)
    d.lauf([IVHB[m] if not m.startswith("ivhba:") else IVHBA[m[6:]] for m in a.mass])
    d.schreibe()
    for z in d.protokoll:
        print(f"{z['mass']:<22} {str(z.get('name') or z['fokus'])[:28]:<28} Stufe {z['stufe'] or '-'}  {z.get('wert', '')!s:>10}"
              + (f"   ({'; '.join(z['gruende'])})" if z['gruende'] else ""))
    if a.grenzwerte:
        ok, txt = d.pruefe(a.grenzwerte, a.formen)
        print("Prüfung:", txt)
    print(f"Laufzeit {time.time() - t:.1f} s, Netze trianguliert: {len(d.netze)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
