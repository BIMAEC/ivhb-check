"""geo3d: 3D-Gegenstück zu GeoSPARQL für den Prüfweg (Erkundung 22.11.2026, Stufe 0).

Idee: Die Geometrie wird EINMAL als Standard-Tripel materialisiert (GeoSPARQL 1.1:
geo:hasGeometry/geo:asWKT mit "TIN Z" im CRS EPSG:2056), die Terrainproben als ein "TIN Z", die Materialschichten als
Tripel. Danach laufen die 3D-Fragen deklarativ als Funktionen in SPARQL; der Baukasten wird nicht mehr je Mass gerufen,
er steht hinter den Funktionen.

Funktionen (Namensraum geo3d:, Vorschlag; Argumente und Ergebnis sind WKT-Literale oder Zahlen, wie geof:):
  geo3d:maxZ(g)                      höchste z (GeoSPARQL 1.1 kennt geof:maxZ; Jena 6 und Oxigraph 0.5 haben es nicht)
  geo3d:mitAbzug(g, d)               TIN Z -> TIN ZM; M = Abzug d (m, senkrecht zur Oberseite) für jeden Eckpunkt
  geo3d:hoechsteOberseite(gc, a)     GEOMETRYCOLLECTION von TIN ZM -> MULTIPOINT Z: Probepunkte auf der Linie der höchsten
                                     Oberseite (Abstand a), je mit der gesenkten Höhe (bk.op_hoechste_linie_oberseite)
  geo3d:minZUnter(terrain, pts)      kleinste Terrainhöhe lotrecht unter den Punkten (linear im TIN, sonst nächster Punkt;
                                     wie bk.Terrain + bk.op_terrain_minimum)
Engines: rdflib (register_custom_function) und Oxigraph (pyoxigraph, custom_functions). Aufruf:
  python geo3d.py            materialisiert M0 Bassersdorf, rechnet die Gesamthöhe in beiden Engines, vergleicht mit 3.1
"""
from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

import ifcopenshell
import numpy as np
from rdflib import BNode, Graph, Literal, Namespace, RDF, URIRef
from rdflib.namespace import XSD
from scipy.spatial import Delaunay, cKDTree

import baukasten as bk
from fakten import BSDDP_IRI, IFCP_IRI, fakten, knoten

BSDDP_IS_EXTERNAL = URIRef(BSDDP_IRI + "IsExternal")

HIER = Path(__file__).resolve().parent
GEO = Namespace("http://www.opengis.net/ont/geosparql#")
#: Namensraum der geo3d-Funktionen und -Knoten (NS.1, Projektteam 23.11.; Namen nach ontologie/zielbild/geo3d.ttl).
GEO3D_IRI = "https://w3id.org/ivhb/geo3d#"
G3 = Namespace(GEO3D_IRI)
IFCM = Namespace("https://example.org/ifcm#")      # Materialschichten (Rohfakten)
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
CRS = "<http://www.opengis.net/def/crs/EPSG/0/2056> "
ZAHL = r"[-+0-9.eE]+"


# ---------------------------------------------------------------------------- WKT (TIN Z / TIN ZM / MULTIPOINT Z)

def tin_wkt(T: np.ndarray, M: np.ndarray | None = None) -> str:
    """Dreiecke (m, 3, 3) als 'TIN Z' (oder 'TIN ZM' mit M je Dreieck). Koordinaten mit repr (verlustfrei)."""
    teile = []
    for i, t in enumerate(T):
        p = [tuple(map(float, q)) for q in (t[0], t[1], t[2], t[0])]
        if M is None:
            teile.append("((" + ", ".join(f"{x!r} {y!r} {z!r}" for x, y, z in p) + "))")
        else:
            m = float(M[i])
            teile.append("((" + ", ".join(f"{x!r} {y!r} {z!r} {m!r}" for x, y, z in p) + "))")
    return CRS + ("TIN Z (" if M is None else "TIN ZM (") + ", ".join(teile) + ")"


def _ohne_crs(s: str) -> str:
    s = s.strip()
    return s[s.index(">") + 1:].strip() if s.startswith("<") else s


def lies_tins(s: str) -> list[tuple[np.ndarray, np.ndarray | None]]:
    """Liest TIN Z / TIN ZM (auch in einer GEOMETRYCOLLECTION). Gibt je TIN (Dreiecke (m,3,3), M je Dreieck oder None)."""
    s = _ohne_crs(s)
    out = []
    for m in re.finditer(r"TIN\s+(ZM|Z)\s*\(((?:\s*\(\([^()]*\)\)\s*,?)*)\)", s, re.I):
        zm = m.group(1).upper() == "ZM"
        tri, mm = [], []
        for ring in re.findall(r"\(\(([^()]*)\)\)", m.group(2)):
            pts = [list(map(float, p.split())) for p in ring.split(",")]
            tri.append([p[:3] for p in pts[:3]])
            if zm:
                mm.append(pts[0][3])
        out.append((np.array(tri, dtype=float).reshape(-1, 3, 3), np.array(mm) if zm else None))
    return out


def lies_punkte(s: str) -> np.ndarray:
    s = _ohne_crs(s)
    return np.array([list(map(float, p.split())) for p in re.findall(rf"({ZAHL}\s+{ZAHL}(?:\s+{ZAHL})?)", s)], dtype=float)


# ---------------------------------------------------------------------------- Funktionen (engine-neutral, auf Strings)

def f_maxZ(g: str) -> float:
    tins = lies_tins(g)
    if tins:
        return float(max(T[:, :, 2].max() for T, _ in tins))
    return float(lies_punkte(g)[:, 2].max())


def f_mitAbzug(g: str, d: float) -> str:
    T, _ = lies_tins(g)[0]
    return tin_wkt(T, np.full(len(T), d))


def f_hoechsteOberseite(gc: str, abstand: float) -> str:
    netze, abzug = [], {}
    for i, (T, M) in enumerate(lies_tins(gc)):
        V = T.reshape(-1, 3)
        netze.append(bk.Netz(f"t{i}", "TIN", V, np.arange(len(V)).reshape(-1, 3)))
        abzug[f"t{i}"] = float(M[0]) if M is not None and len(M) else 0.0
    r = bk.op_hoechste_linie_oberseite(netze, abzug, abstand)
    if not r.get("ok"):
        return ""
    # Probepunkte mit ihrer Höhe (die gesenkte Oberseite an dieser Stelle), der höchste zuerst
    T = np.concatenate([n.T for n in netze]); nz = bk._nz(T)
    ab = np.concatenate([np.full(len(n.F), abzug[n.gid]) for n in netze])
    pts = [(float(e), float(n), float(bk._oberseite_hoehe(T, nz, ab, e, n))) for e, n in r["probepunkte"]]
    pts.sort(key=lambda p: -p[2])
    return CRS + "MULTIPOINT Z (" + ", ".join(f"({e!r} {n!r} {z!r})" for e, n, z in pts) + ")"


class _TerrainTIN:
    _cache: dict[int, "_TerrainTIN"] = {}

    def __init__(self, s: str):
        T, _ = lies_tins(s)[0]
        P, inv = np.unique(T.reshape(-1, 3), axis=0, return_inverse=True)
        self.P, self.T = P, T
        self.baum = cKDTree(P[:, :2])

    @classmethod
    def von(cls, s: str):
        k = hash(s)
        if k not in cls._cache:
            cls._cache[k] = cls(s)
        return cls._cache[k]

    def hoehe(self, e, n):
        z, _ = bk._baryz(self.T, e, n)
        if len(z):
            return float(z[0])
        return float(self.P[self.baum.query([e, n])[1], 2])


def f_minZUnter(terrain: str, pts: str) -> float:
    t = _TerrainTIN.von(terrain)
    return float(min(t.hoehe(e, n) for e, n, *_ in lies_punkte(pts)))


def f_minZ(g: str) -> float:
    tins = lies_tins(g)
    if tins:
        return float(min(T[:, :, 2].min() for T, _ in tins))
    return float(lies_punkte(g)[:, 2].min())


def f_anzahl(g: str) -> float:
    return float(len(lies_punkte(g))) if g.strip() and "EMPTY" not in g else 0.0


def f_mitte2D(g: str) -> str:
    """Mittel der (verschiedenen) Eckpunkte im Grundriss als POINT (wie Messdienst: Netz.V.mean)."""
    T, _ = lies_tins(g)[0]
    P = np.unique(T.reshape(-1, 3), axis=0)
    e, n = P[:, :2].mean(0)
    return CRS + f"POINT({float(e)!r} {float(n)!r})"


class _Flaeche:
    """Oberseite einer Sammlung von TIN ZM (M = Abzug), wie bk._oberseite_hoehe / Messdienst Dach.hoehe_an."""
    _cache: dict[int, "_Flaeche"] = {}

    def __init__(self, gc: str):
        tins = lies_tins(gc) if gc else []
        self.T = np.concatenate([T for T, _ in tins]) if tins else np.zeros((0, 3, 3))
        self.ab = np.concatenate([M if M is not None else np.zeros(len(T)) for T, M in tins]) if tins else np.zeros(0)
        self.nz = bk._nz(self.T) if len(self.T) else np.zeros(0)

    @classmethod
    def von(cls, gc: str):
        k = hash(gc)
        if k not in cls._cache:
            cls._cache[k] = cls(gc)
        return cls._cache[k]

    def hoehe(self, e, n):
        return bk._oberseite_hoehe(self.T, self.nz, self.ab, e, n) if len(self.T) else None


def _proben(x0, y0, x1, y1, abstand):
    L = float(np.hypot(x1 - x0, y1 - y0))
    k = max(2, int(np.ceil(round(L, 3) / abstand)) + 1)
    return [(x0 + t * (x1 - x0), y0 + t * (y1 - y0)) for t in np.linspace(0, 1, k)]


def _nach_innen(umriss, x0, y0, x1, y1, e, n, d):
    from shapely.geometry import Point
    L = float(np.hypot(x1 - x0, y1 - y0)) or 1.0
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    p = (e + d * nx, n + d * ny)
    return p if umriss.contains(Point(p)) else (e - d * nx, n - d * ny)


def f_oberkanteEntlang(dach: str, krone: str, seite: str, umriss: str, zurueck: str, abstand: float, hinten: float) -> str:
    """Probepunkte entlang einer Linie (beide Enden, höchstens `abstand`); je Punkt die Oberseite von `dach`, sonst `hinten`
    Meter dahinter (nicht in `zurueck`); liegt die Oberseite von `krone` knapp innen (0.05 m) höher, zählt sie.
    Ergebnis MULTIPOINT Z der Punkte mit einer Höhe. Geometrie ohne Recht; welche Flächen Dach und Krone sind, sagt die Abfrage."""
    import shapely
    from shapely.geometry import Point
    D, K = _Flaeche.von(dach), _Flaeche.von(krone)
    (x0, y0), (x1, y1) = lies_punkte(seite)[[0, -1], :2]
    u = shapely.from_wkt(_ohne_crs(umriss))
    zr = shapely.from_wkt(_ohne_crs(zurueck)) if zurueck and zurueck.strip() else None
    out = []
    for e, n in _proben(x0, y0, x1, y1, abstand):
        hd = D.hoehe(e, n)
        if hd is None and len(D.T):
            ei, ni = _nach_innen(u, x0, y0, x1, y1, e, n, hinten)
            if zr is None or not zr.contains(Point(ei, ni)):
                hd = D.hoehe(ei, ni)
        hw = K.hoehe(*_nach_innen(u, x0, y0, x1, y1, e, n, 0.05)) if (len(D.T) and len(K.T)) else None
        if hw is not None and (hd is None or hw > hd):
            hd = hw
        if hd is not None:
            out.append((float(e), float(n), float(hd)))
    return CRS + ("MULTIPOINT Z (" + ", ".join(f"({e!r} {n!r} {z!r})" for e, n, z in out) + ")" if out else "MULTIPOINT Z EMPTY")


def f_enthaelt2D(a: str, b: str) -> bool:
    """Planares sfContains im CRS des Literals (Oxigraph 0.5.13 rechnet geof:sfContains mit EPSG:2056 nicht: ungebunden)."""
    import shapely
    return bool(shapely.from_wkt(_ohne_crs(a)).contains(shapely.from_wkt(_ohne_crs(b))))


def f_maxUeber(pts: str, terrain: str) -> float:
    """Grösste Höhe der Punkte über dem Terrain lotrecht darunter."""
    t = _TerrainTIN.von(terrain)
    return float(max(z - t.hoehe(e, n) for e, n, z in lies_punkte(pts)))


def f_aufTerrain(seite: str, terrain: str, abstand: float) -> str:
    """Fassadenlinie (Vorlage 008.2): die Linie `seite` auf das Terrain-TIN gelegt, als LINESTRING Z. Eckpunkte sind die Enden,
    jeder Schnitt mit einer Dreieckskante (dort knickt das TIN) und die Probepunkte im Abstand `abstand`: Ausserhalb des TIN gilt
    der nächste Terrainpunkt, und der ist zwischen den Kanten nicht linear. Höhe je Eckpunkt wie geo3d:minZUnter."""
    t = _TerrainTIN.von(terrain)
    (x0, y0), (x1, y1) = lies_punkte(seite)[[0, -1], :2]
    d = np.array([x1 - x0, y1 - y0])
    ts = {0.0, 1.0}
    L = float(np.hypot(*d))
    k = max(2, int(np.ceil(round(L, 3) / abstand)) + 1)
    ts |= set(np.linspace(0, 1, k).tolist())
    A = t.T[:, :, :2]
    for a_, b_ in ((0, 1), (1, 2), (2, 0)):
        p, q = A[:, a_], A[:, b_]
        e = q - p
        den = d[0] * e[:, 1] - d[1] * e[:, 0]
        ok = np.abs(den) > 1e-12
        w = p - np.array([x0, y0])
        s = np.where(ok, (w[:, 0] * e[:, 1] - w[:, 1] * e[:, 0]) / np.where(ok, den, 1), -1)
        u = np.where(ok, (w[:, 0] * d[1] - w[:, 1] * d[0]) / np.where(ok, den, 1), -1)
        sel = ok & (s > 0) & (s < 1) & (u >= 0) & (u <= 1)
        ts |= set(np.round(s[sel], 12).tolist())
    pts = []
    for s in sorted(ts):
        e_, n_ = x0 + s * d[0], y0 + s * d[1]
        pts.append(f"{float(e_)!r} {float(n_)!r} {t.hoehe(e_, n_)!r}")
    return CRS + "LINESTRING Z (" + ", ".join(pts) + ")"


def f_maxUeberLinie(pts: str, linie: str) -> float:
    """Grösste Höhe der Punkte über der Linie (LINESTRING Z) lotrecht darunter; Höhe der Linie linear zwischen ihren Eckpunkten,
    am Ort des Punkts, projiziert auf die Linie im Grundriss."""
    P = lies_punkte(linie)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
    a, d = P[0, :2], P[-1, :2] - P[0, :2]
    tot = float(np.hypot(*d)) or 1.0
    out = []
    for e, n, z in lies_punkte(pts):
        s = float(np.dot([e - a[0], n - a[1]], d) / tot)
        out.append(z - float(np.interp(s, L, P[:, 2])))
    return float(max(out))


FUNKTIONEN = {"aufTerrain": f_aufTerrain, "maxUeberLinie": f_maxUeberLinie, "maxZ": f_maxZ, "mitAbzug": f_mitAbzug, "hoechsteOberseite": f_hoechsteOberseite, "minZUnter": f_minZUnter,
              "minZ": f_minZ, "anzahl": f_anzahl, "mitte2D": f_mitte2D, "oberkanteEntlang": f_oberkanteEntlang,
              "maxUeber": f_maxUeber, "enthaelt2D": f_enthaelt2D}


def terrain_tin(punkte=None, konstant=None) -> str:
    """Terrain als TIN Z: Proben (Delaunay) oder eine konstante Höhe (zwei grosse Dreiecke um LV95)."""
    if punkte:
        P = np.asarray(punkte, dtype=float)
        return tin_wkt(P[Delaunay(P[:, :2]).simplices])
    a, b, c, d = (2.4e6, 1.0e6), (2.9e6, 1.0e6), (2.9e6, 1.4e6), (2.4e6, 1.4e6)
    h = float(konstant)
    return tin_wkt(np.array([[[*a, h], [*b, h], [*c, h]], [[*a, h], [*c, h], [*d, h]]]))


def fassadenflucht_rezept(O: Graph) -> dict:
    """Rezept der Fassadenflucht (Vorlage 008.1; geo3d.ttl, Zahlen als Messparameter in ivhb.ttl 9.M, 010.3):
    Operation, Elementgruppe, Parameter."""
    from dispatcher import zahl
    r = O.value(URIRef("http://example.org/ivhb#Fassadenflucht"), IVHBA.bestimmtDurch)
    if r is None:
        raise ValueError("Ontologie ohne Rezept für ivhb:Fassadenflucht")
    return {"operation": str(O.value(r, IVHBA.operation)).rsplit("#", 1)[1], "auf": O.value(r, IVHBA.auf),
            "schliessen": zahl(O, O.value(r, IVHBA.schliessen)), "vereinfachen": zahl(O, O.value(r, IVHBA.vereinfachen)),
            "mindestflaeche": zahl(O, O.value(r, IVHBA.mindestflaeche))}


def baukoerper_tripel(F: Graph, netze: dict, onto: Graph | None = None, quelle: str = "baukasten", ifc: str | None = None) -> dict:
    """Baukörper mit Fassadenflucht (g3:umriss), Zonen und Seiten als Tripel.
    quelle "baukasten" (Vorlage 008.1, Projektteam 23.11.): bk.op_fassadenflucht auf den Netzen der Elementgruppe, die das Rezept
    nennt (ivhba:Aussenwaende), Zahlen aus dem Rezept. quelle "messdienst": wie bis 22.11. (nur noch zum Vergleich)."""
    import shapely
    if quelle == "messdienst":
        sys.path.insert(0, r"<lokal>/FHNW\P-Masterarbeit_DMLK_M365 - General\06_Design_Science\pruefung\tools\messdienst-ios")
        from messdienst.geometrie import baukoerper_umrisse, innere_ringe, lade
        m = lade(ifc)
        umr, innen, n_w = baukoerper_umrisse(m), innere_ringe(m), None
    else:
        from dispatcher import binde, prefixe
        O = onto if onto is not None else ableitung_graph()
        rz = fassadenflucht_rezept(O)
        q = prefixe(O) + str(O.value(rz["auf"], IVHBA.elemente))
        gids = set()
        for b in F.subjects(RDF.type, URIRef("https://w3id.org/bot#Building")):
            gids |= {str(r[0]).rsplit(":", 1)[1] for r in F.query(binde(q, b))}
        w = [netze[g] for g in sorted(gids) if g in netze]
        r = bk.OPERATIONEN[rz["operation"]](w, rz["schliessen"], rz["vereinfachen"], rz["mindestflaeche"])
        umr, innen, n_w = r["aussen"], r["innen"], len(w)
    for nr, u in enumerate(umr, start=1):
        k = URIRef(f"urn:baukoerper:{nr}")
        F.add((k, RDF.type, G3.Baukoerper))
        F.add((k, G3.nr, Literal(nr)))
        F.add((k, G3.umriss, Literal(CRS + u.wkt, datatype=GEO.wktLiteral)))
        F.add((k, G3.zone, Literal(CRS + u.buffer(3.0).wkt, datatype=GEO.wktLiteral)))
        F.add((k, G3.zoneBoden, Literal(CRS + u.buffer(0.5).wkt, datatype=GEO.wktLiteral)))  # Kniestock: Böden
        zr = [r.convex_hull.buffer(0.1) for r in innen if u.buffer(0.01).contains(r)]
        F.add((k, G3.zurueck, Literal(CRS + (shapely.union_all(zr).wkt if zr else "POLYGON EMPTY"), datatype=GEO.wktLiteral)))
        for i, s in enumerate(bk.seiten(u), start=1):
            b = URIRef(f"urn:baukoerper:{nr}:seite:{i}")
            F.add((k, G3.seite, b))
            F.add((b, G3.nr, Literal(i)))
            F.add((b, G3.laenge, Literal(float(s.length), datatype=XSD.double)))
            F.add((b, GEO.asWKT, Literal(CRS + s.wkt, datatype=GEO.wktLiteral)))
    return {"anzahl": len(umr), "quelle": quelle, "aussenwaende": n_w, "umrisse": [u.wkt for u in umr]}


# ---------------------------------------------------------------------------- Materialisieren (einmal je Modell)

#: Quelle: ivhb.ttl Abschnitt 9.M (Elementmengen, Messparameter; seit 010.1, vorher ableitung.ttl) und geo3d.ttl (Rezept
#: der Fassadenflucht). Vor 001.R Entwurf docs/entwuerfe/ableitung-muster-2026-11-21.ttl.
ZIELBILD = HIER.parents[1] / "ontologie" / "zielbild"
ABLEITUNG = ZIELBILD / "ivhb.ttl"


def ableitung_graph() -> Graph:
    return Graph().parse(ABLEITUNG).parse(ZIELBILD / "geo3d.ttl")


def rezept_elemente(F: Graph, onto: Graph | None = None) -> set[str]:
    """GUIDs der Elemente, die ein Rezept anfordert: alle ivhba:elemente der Ontologie (ohne die Abfragen der Hinweise),
    je bot:Building als $this. So folgt die Auswahl aus der Ontologie und nicht aus dem Code (DECISIONS 49, Vorlage 002 Teilfrage 2)."""
    from dispatcher import binde, prefixe
    O = onto if onto is not None else ableitung_graph()
    pf = prefixe(O)
    out = set()
    hinweise = set(O.objects(None, IVHBA.hinweis))
    for s, q in O.subject_objects(IVHBA.elemente):
        if s in hinweise:
            continue
        for b in F.subjects(RDF.type, URIRef("https://w3id.org/bot#Building")):
            out |= {str(r[0]).rsplit(":", 1)[1] for r in F.query(pf + binde(str(q), b))}
    return out


def materialisiere(ifc: str, terrainpunkte: list | None, konstant: float | None = None,
                   mit_baukoerper: bool = False, auswahl: str = "rezept", baukoerper_quelle: str = "baukasten") -> tuple[Graph, dict]:
    """auswahl "rezept": nur die Elemente aus rezept_elemente (Standard seit DECISIONS 49); "alle": jedes Element mit Geometrie."""
    t0 = time.time()
    F, f = fakten(ifc)
    t_fakten = time.time() - t0
    gids = {p.GlobalId for p in f.by_type("IfcProduct") if getattr(p, "Representation", None) is not None
            and not p.is_a("IfcSpatialStructureElement") and not p.is_a("IfcOpeningElement")}
    n_alle = len(gids)
    if auswahl == "rezept":
        gids &= rezept_elemente(F)
    t1 = time.time()
    netze = bk.lade_netze(f, gids)
    t_netze = time.time() - t1
    t2 = time.time()
    n_dreiecke = 0
    for gid, nz in netze.items():
        g = BNode()
        F.add((knoten(gid), GEO.hasGeometry, g))
        F.add((g, GEO.asWKT, Literal(tin_wkt(nz.T), datatype=GEO.wktLiteral)))
        n_dreiecke += len(nz.F)
    # Materialschichten: Reihenfolge von oben (nach DirectionSense) und von unten, Name = Schicht + Material
    for el in f.by_type("IfcElement"):
        usage = None
        for r in getattr(el, "HasAssociations", []) or []:
            if r.is_a("IfcRelAssociatesMaterial"):
                usage = r.RelatingMaterial
        ls = (usage.ForLayerSet if usage is not None and usage.is_a("IfcMaterialLayerSetUsage")
              else usage if usage is not None and usage.is_a("IfcMaterialLayerSet") else None)
        if ls is None or not ls.MaterialLayers:
            continue
        sch = list(ls.MaterialLayers)
        if usage.is_a("IfcMaterialLayerSetUsage") and usage.DirectionSense == "POSITIVE":
            sch = sch[::-1]
        for i, s in enumerate(sch):
            b = BNode()
            F.add((knoten(el.GlobalId), IFCM.schicht, b))
            F.add((b, IFCM.vonOben, Literal(i + 1)))
            F.add((b, IFCM.vonUnten, Literal(len(sch) - i)))
            F.add((b, IFCM.name, Literal(((getattr(s, "Name", None) or "") + " " + ((s.Material.Name if s.Material else "") or "")).strip())))
            F.add((b, IFCM.dicke, Literal(float(s.LayerThickness or 0), datatype=XSD.double)))
    # Terrain: Proben als TIN Z (Delaunay wie scipy LinearNDInterpolator) oder konstant
    tw = terrain_tin(terrainpunkte, konstant)
    ter = URIRef("urn:terrain:proben")
    gt = BNode()
    F.add((ter, RDF.type, IVHBA.Terrainquelle))
    F.add((ter, GEO.hasGeometry, gt))
    F.add((gt, GEO.asWKT, Literal(tw, datatype=GEO.wktLiteral)))
    t_mat = time.time() - t2
    t3 = time.time()
    bkr = baukoerper_tripel(F, netze, quelle=baukoerper_quelle, ifc=ifc) if mit_baukoerper else None
    n_bk = bkr["anzahl"] if bkr else None
    return F, {"auswahl": auswahl, "elemente_mit_repraesentation": n_alle, "elemente_mit_geometrie": len(netze), "dreiecke": n_dreiecke, "terrain_dreiecke": tw.count("(("),
               "baukoerper": n_bk, "tripel": len(F), "sek_fakten": round(t_fakten, 2), "sek_netze": round(t_netze, 2),
               "sek_tripel": round(t_mat, 2), "sek_baukoerper": round(time.time() - t3, 2),
               "baukoerper_quelle": bkr and bkr["quelle"], "aussenwaende": bkr and bkr["aussenwaende"],
               "umrisse": bkr and bkr["umrisse"]}


# ---------------------------------------------------------------------------- Abfrage Gesamthöhe (deklarativ)

PFX = """PREFIX bot: <https://w3id.org/bot#> PREFIX beo: <https://pi.pauwel.be/voc/buildingelement#>
PREFIX ifc: <https://example.org/ifc#> PREFIX ifcp: <""" + IFCP_IRI + """> PREFIX bsddp: <""" + BSDDP_IRI + """> PREFIX ifcm: <https://example.org/ifcm#>
PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geo3d: <""" + GEO3D_IRI + """>
PREFIX ivhb: <http://example.org/ivhb#> PREFIX ivhba: <http://example.org/ivhb-ableitung#>
"""

# Elemente der Dachkonstruktion wie ivhb:Dachkonstruktion ivhba:elemente (Muster 21.11.); Abzug = Dicke der obersten Schichten,
# die ein Muster aus ivhba:Eindeckungsschichten enthalten (sonst das andere Ende), wie bk.op_schichtdicke_oben;
# Lage und Höhe über geo3d:; Terrain lotrecht darunter; Runden auf 1 mm in SPARQL (ROUND, Hälfte nach oben).
GESAMTHOEHE = PFX + """
SELECT ?b ?zo ?zu ?h ?n ?lbfalsch WHERE {
  { SELECT ?b (geo3d:hoechsteOberseite(CONCAT("GEOMETRYCOLLECTION Z (", GROUP_CONCAT(STR(?wa); separator=", "), ")"), 0.5) AS ?lage)
           (COUNT(?e) AS ?n) (SUM(?lbf) AS ?lbfalsch) WHERE {
      ?b a bot:Building ; bot:hasStorey/bot:containsElement ?d .
      { ?d a beo:Roof } UNION { ?d a beo:Slab-ROOF }
      OPTIONAL { ?d bot:hasSubElement ?t }
      BIND(COALESCE(?t, ?d) AS ?e)
#LB#      ?e geo:hasGeometry/geo:asWKT ?w .
      OPTIONAL { SELECT ?e (SUM(?d1) AS ?abO) WHERE {
        ?e ifcm:schicht ?s . ?s ifcm:vonOben ?k ; ifcm:dicke ?d1 .
        FILTER NOT EXISTS { ?e ifcm:schicht ?s2 . ?s2 ifcm:vonOben ?k2 ; ifcm:name ?n2 . FILTER(?k2 <= ?k)
          FILTER NOT EXISTS { ivhba:Eindeckungsschichten ivhb:parameter ?p2 . FILTER(CONTAINS(LCASE(?n2), LCASE(STR(?p2)))) } }
      } GROUP BY ?e }
      OPTIONAL { SELECT ?e (SUM(?d2) AS ?abU) WHERE {
        ?e ifcm:schicht ?s . ?s ifcm:vonUnten ?k ; ifcm:dicke ?d2 .
        FILTER NOT EXISTS { ?e ifcm:schicht ?s2 . ?s2 ifcm:vonUnten ?k2 ; ifcm:name ?n2 . FILTER(?k2 <= ?k)
          FILTER NOT EXISTS { ivhba:Eindeckungsschichten ivhb:parameter ?p2 . FILTER(CONTAINS(LCASE(?n2), LCASE(STR(?p2)))) } }
      } GROUP BY ?e }
      BIND(IF(COALESCE(?abO, 0) > 0, ?abO, COALESCE(?abU, 0.0)) AS ?ab)
      BIND(geo3d:mitAbzug(?w, ?ab) AS ?wa)
    } GROUP BY ?b }
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  BIND(geo3d:maxZ(?lage) AS ?zo)
  BIND(geo3d:minZUnter(?tw, ?lage) AS ?zu)
  BIND(ROUND((?zo - ?zu) * 1000) / 1000 AS ?h)
}"""


#: Abzug der Eindeckung je Element ?e (wie in GESAMTHOEHE), als Baustein für weitere Abfragen
ABZUG = GESAMTHOEHE[GESAMTHOEHE.index("      OPTIONAL { SELECT ?e (SUM(?d1)"):GESAMTHOEHE.index("      BIND(geo3d:mitAbzug(?w, ?ab) AS ?wa)")]

# LoadBearing je Dachelement ?e des Gebäudes ?b. ?lbf = 1, wenn LoadBearing = falsch (Hinweisspalte ?lbfalsch = Zahl dieser
# Elemente, die gezählt werden). Drei Fassungen:
#   "C"      DECISIONS 47: eine Platte mit LoadBearing = falsch fällt nur weg, wenn dasselbe Gebäude noch ein
#            anderes Dachelement hat, das nicht «falsch» ist; sonst zählt sie, mit Hinweis. Wie ivhb:Dachkonstruktion im Muster.
#   "streng" jede Platte mit LoadBearing = falsch fällt weg (Muster bis 22.11.)
#   "ohne"   LoadBearing wird nicht beachtet (wie der Messdienst)
# Die Zahl je Gebäude steht in einer Unterabfrage mit GROUP BY (kein verschachteltes EXISTS: rdflib, Bericht 8.4).
LBF = "      BIND(IF(EXISTS { ?e bsddp:LoadBearing false }, 1, 0) AS ?lbf)\n"
TRAGEND = """      OPTIONAL { SELECT ?b (COUNT(DISTINCT ?x) AS ?tragend) WHERE {
          ?b bot:hasStorey/bot:containsElement ?d2 .
          { ?d2 a beo:Roof } UNION { ?d2 a beo:Slab-ROOF }
          OPTIONAL { ?d2 bot:hasSubElement ?t2 }
          BIND(COALESCE(?t2, ?d2) AS ?x)
          FILTER NOT EXISTS { ?x bsddp:LoadBearing false } } GROUP BY ?b }
"""
LOADBEARING = {"C": LBF + TRAGEND + "      FILTER(COALESCE(?tragend, 0) = 0 || ?lbf = 0)\n",
               "streng": LBF + "      FILTER(?lbf = 0)\n",
               "ohne": LBF}

# Fassadenhöhe (IVHB 5.2, Messweise wie Messdienst 21.11.): je Baukörper und Seite die Oberkante der Dachkonstruktion (ohne
# Eindeckung) an der Fassadenflucht, wo die Krone einer Aussenwand höher liegt diese; Höhe über dem Terrain lotrecht darunter.
# Seite giebelseitig, wenn die Oberkante entlang der Seite um >= 0.75 m ansteigt (Messdienst GIEBEL_MIN_ANSTIEG_M);
# Seiten < 1.0 m und mit weniger als 2 Punkten zählen nicht (MIN_SEITE_M). Fassadenhöhe = grösste traufseitige Seite.
# Zuordnung der Elemente zum Baukörper: Mittelpunkt im Grundriss in der Zone (Umriss + 3 m). geof:sfContains wäre der Standard,
# Oxigraph 0.5.13 rechnet es mit EPSG:2056 aber nicht (ungebunden, belegt 22.11.); darum geo3d:enthaelt2D (planar).
FASSADENHOEHE = PFX + """PREFIX geof: <http://www.opengis.net/def/function/geosparql/> PREFIX g3: <""" + GEO3D_IRI + """>
SELECT ?k ?art (MAX(?hs) AS ?h) (ROUND(MAX(?hs) * 1000) / 1000 AS ?h1mm) (COUNT(?s) AS ?seiten) (MAX(?nlbf) AS ?lbfalsch) WHERE {
  { SELECT ?k (CONCAT("GEOMETRYCOLLECTION Z (", GROUP_CONCAT(STR(?wa); separator=", "), ")") AS ?dach) (SUM(?lbf) AS ?nlbf) WHERE {
      ?k a g3:Baukoerper ; g3:zone ?z .
      { ?d a beo:Roof } UNION { ?d a beo:Slab-ROOF }
      OPTIONAL { ?d bot:hasSubElement ?t }
      BIND(COALESCE(?t, ?d) AS ?e)
#LBF#      ?e geo:hasGeometry/geo:asWKT ?w .
      FILTER(geo3d:enthaelt2D(?z, geo3d:mitte2D(?w)))
""" + "#ABZUG#" + """      BIND(geo3d:mitAbzug(?w, ?ab) AS ?wa)
    } GROUP BY ?k }
  OPTIONAL { SELECT ?k (CONCAT("GEOMETRYCOLLECTION Z (", GROUP_CONCAT(STR(geo3d:mitAbzug(?ww, 0.0)); separator=", "), ")") AS ?krone) WHERE {
      ?k a g3:Baukoerper ; g3:zone ?z .
      ?wand a beo:Wall ; bsddp:IsExternal true ; geo:hasGeometry/geo:asWKT ?ww .
      FILTER(geo3d:enthaelt2D(?z, geo3d:mitte2D(?ww)))
    } GROUP BY ?k }
  ?k g3:umriss ?u ; g3:zurueck ?zr ; g3:seite ?s . ?s geo:asWKT ?sw ; g3:laenge ?len .
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  BIND(geo3d:oberkanteEntlang(?dach, COALESCE(?krone, ""), ?sw, ?u, ?zr, 0.5, 0.5) AS ?ok)
  BIND(geo3d:anzahl(?ok) AS ?np)
  FILTER(?len >= 1.0 && ?np >= 2)
  BIND(IF(geo3d:maxZ(?ok) - geo3d:minZ(?ok) >= 0.75, "giebelseitig", "traufseitig") AS ?art)
  BIND(geo3d:aufTerrain(?sw, ?tw, 0.5) AS ?fl)
  BIND(geo3d:maxUeberLinie(?ok, ?fl) AS ?hs)
} GROUP BY ?k ?art ORDER BY ?k ?art"""

# Fassadenlinie (Vorlage 008.2, IVHB 3.3: Schnittlinie von Fassadenflucht und massgebendem Terrain) je Seite, für den Ist-Graphen
# (ivhb:Fassadenlinie, Lage als LINESTRING Z). Dieselbe Funktion und dieselben Argumente wie in der Fassadenhöhe.
FASSADENLINIE = PFX + """PREFIX g3: <""" + GEO3D_IRI + """>
SELECT ?k ?s ?nr ?fl WHERE {
  ?k a g3:Baukoerper ; g3:seite ?s . ?s g3:nr ?nr ; geo:asWKT ?sw .
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  BIND(geo3d:aufTerrain(?sw, ?tw, 0.5) AS ?fl)
} ORDER BY ?k ?nr"""
FASSADENLINIE_TRIPEL = PFX + """PREFIX g3: <""" + GEO3D_IRI + """>
CONSTRUCT { ?s g3:fassadenlinie ?l . ?l a ivhb:Fassadenlinie ; geo:asWKT ?fl . } WHERE {
  ?k a g3:Baukoerper ; g3:seite ?s . ?s geo:asWKT ?sw .
  ?ter a ivhba:Terrainquelle ; geo:hasGeometry/geo:asWKT ?tw .
  BIND(IRI(CONCAT(STR(?s), ":fassadenlinie")) AS ?l)
  BIND(geo3d:aufTerrain(?sw, ?tw, 0.5) AS ?fl)
}"""


# Kniestock (IVHB 5.3, Messweise wie Messdienst 21.11.): nur bei Steildach (der Baukörper hat eine giebelseitige Seite).
# Oben = höchster Punkt der Oberkante der Dachkonstruktion (ohne Eindeckung, Krone wo höher) über den traufseitigen Seiten,
# dieselben Seiten und Punkte wie in FASSADENHOEHE. Unten = höchste Oberseite einer Geschossplatte (beo:Slab ausser
# beo:Slab-ROOF und beo:Slab-LANDING, wie ivhba:Geschossboeden; DECISIONS 53), Mittelpunkt im Umriss + 0.5 m (g3:zoneBoden), mindestens 0.3 m unter
# oben (Messdienst KNIESTOCK_MIN_ABSTAND_M). Kniestock = oben − unten; Runden auf 1 mm in SPARQL.
_SEITEN = FASSADENHOEHE[FASSADENHOEHE.index("WHERE {\n") + len("WHERE {\n"):FASSADENHOEHE.index("  BIND(geo3d:aufTerrain")]
KNIESTOCK = PFX + """PREFIX geof: <http://www.opengis.net/def/function/geosparql/> PREFIX g3: <""" + GEO3D_IRI + """>
SELECT ?k ?oben (MAX(?top) AS ?boden) (?oben - MAX(?top) AS ?h) (ROUND((?oben - MAX(?top)) * 1000) / 1000 AS ?h1mm)
       (COUNT(DISTINCT ?p) AS ?boeden) (MAX(?lbf_k) AS ?lbfalsch) WHERE {
  { SELECT ?k (MAX(?zt) AS ?oben) (SUM(?giebel) AS ?ngiebel) (MAX(?nlbf) AS ?lbf_k) WHERE {
""" + _SEITEN + """      BIND(IF(?art = "traufseitig", geo3d:maxZ(?ok), -1.0e9) AS ?zt)
      BIND(IF(?art = "giebelseitig", 1, 0) AS ?giebel)
    } GROUP BY ?k }
  FILTER(?ngiebel > 0 && ?oben > -1.0e8)
  ?k g3:zoneBoden ?zb .
  ?p a beo:Slab ; geo:hasGeometry/geo:asWKT ?pw .
  FILTER NOT EXISTS { ?p a beo:Slab-ROOF } FILTER NOT EXISTS { ?p a beo:Slab-LANDING }
  FILTER(geo3d:enthaelt2D(?zb, geo3d:mitte2D(?pw)))
  BIND(geo3d:maxZ(?pw) AS ?top)
  FILTER(?top <= ?oben - 0.3)
} GROUP BY ?k ?oben ORDER BY ?k"""


def _lb(q: str, loadbearing: str) -> str:
    lb = LOADBEARING[loadbearing]
    if loadbearing == "C":
        lb = "      ?b a bot:Building ; bot:hasStorey/bot:containsElement ?d .\n" + lb
    return q.replace("#LBF#", lb).replace("#ABZUG#", ABZUG)


def kniestock_abfrage(loadbearing: str = "C") -> str:
    return _lb(KNIESTOCK, loadbearing)


def fassadenhoehe_abfrage(loadbearing: str = "C") -> str:
    """Fassadenhöhe; Dachelemente je Gebäude ?b (für Regel C), Zuordnung zum Baukörper über die Zone."""
    lb = LOADBEARING[loadbearing]
    if loadbearing == "C":
        lb = "      ?b a bot:Building ; bot:hasStorey/bot:containsElement ?d .\n" + lb
    return FASSADENHOEHE.replace("#LBF#", lb).replace("#ABZUG#", ABZUG)


def gesamthoehe_abfrage(loadbearing: str = "C") -> str:
    return GESAMTHOEHE.replace("#LB#", LOADBEARING[loadbearing])


def oxigraph_lauf(nt: Path, abfragen: dict[str, str]) -> dict:
    """Lädt N-Triples in Oxigraph und führt die Abfragen mit den geo3d-Funktionen aus; Zeilen als Listen, Zeiten in s."""
    import pyoxigraph as ox
    s = ox.Store()
    t = time.time()
    s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    out = {"sek_laden": round(time.time() - t, 3)}
    cf = _oxigraph_funktionen()
    for name, q in abfragen.items():
        t = time.time()
        res = s.query(q, custom_functions=cf)
        vs = [v.value for v in res.variables]
        rows = []
        for r in res:
            rows.append({v: (None if r[v] is None else float(r[v].value) if isinstance(r[v], ox.Literal)
                             and r[v].datatype.value.endswith(("double", "decimal", "integer")) else r[v].value) for v in vs})
        out[name] = {"zeilen": rows, "sek": round(time.time() - t, 3)}
    return out


def _rdflib_registrieren():
    from rdflib.plugins.sparql.operators import register_custom_function
    for name, fn in FUNKTIONEN.items():
        def wrap(*args, _fn=fn):
            a = [float(x) if isinstance(x, Literal) and x.datatype in (XSD.double, XSD.decimal, XSD.integer, XSD.float)
                 else str(x) for x in args]
            r = _fn(*a)
            if isinstance(r, bool):
                return Literal(r)
            return Literal(r, datatype=XSD.double) if isinstance(r, float) else Literal(r, datatype=GEO.wktLiteral)
        try:
            register_custom_function(G3[name], wrap)
        except ValueError:
            pass


def _oxigraph_funktionen():
    import pyoxigraph as ox
    D = ox.NamedNode(str(XSD.double)); W = ox.NamedNode(str(GEO.wktLiteral))
    zahl = {str(XSD.double), str(XSD.decimal), str(XSD.integer), str(XSD.float)}
    out = {}
    for name, fn in FUNKTIONEN.items():
        def wrap(*args, _fn=fn):
            a = [float(x.value) if isinstance(x, ox.Literal) and x.datatype.value in zahl else x.value for x in args]
            try:
                r = _fn(*a)
            except Exception as e:  # Oxigraph verschluckt Fehler (ungebunden); hier melden
                print(f"geo3d:{_fn.__name__[2:]} Fehler: {e!r}; Argumente {[str(x)[:60] for x in a]}", file=sys.stderr)
                raise
            if isinstance(r, bool):
                return ox.Literal("true" if r else "false", datatype=ox.NamedNode(str(XSD.boolean)))
            return ox.Literal(repr(r), datatype=D) if isinstance(r, float) else ox.Literal(r, datatype=W)
        out[ox.NamedNode(str(G3[name]))] = wrap
    return out


def frage_rdflib(g: Graph):
    _rdflib_registrieren()
    t = time.time()
    rows = [[None if v is None else (float(v) if isinstance(v, Literal) and v.datatype in (XSD.double, XSD.decimal, XSD.integer) else str(v))
             for v in r] for r in g.query(gesamthoehe_abfrage())]
    return rows, time.time() - t


def frage_oxigraph(nt: Path):
    import pyoxigraph as ox
    s = ox.Store()
    t = time.time()
    s.load(path=str(nt), format=ox.RdfFormat.N_TRIPLES)
    t_laden = time.time() - t
    t = time.time()
    res = s.query(gesamthoehe_abfrage(), custom_functions=_oxigraph_funktionen())
    rows = []
    for r in res:
        rows.append([None if r[v] is None else (float(r[v].value) if isinstance(r[v], ox.Literal) and r[v].datatype.value.endswith(("double", "decimal", "integer")) else r[v].value)
                     for v in ("b", "zo", "zu", "h", "n")])
    return rows, time.time() - t, t_laden


def main():
    from dispatcher import gis_aus_lauf
    REPO = Path(r"<lokal>/FHNW\P-Masterarbeit_DMLK_M365 - General\06_Design_Science\pruefung")
    ifc = REPO / "experiments/testmodelle/it2/EFH_M0_bassersdorf.ifc"
    lauf = REPO / "experiments/runs/testmodelle-it2/EFH_M0_bassersdorf_20261120-095524_terrainproben.json"
    punkte, _, _ = gis_aus_lauf(str(lauf))
    g, info = materialisiere(str(ifc), punkte)
    g.parse(ABLEITUNG)
    aus = HIER / "aus" / "geo3d"; aus.mkdir(parents=True, exist_ok=True)
    nt = aus / "m0-geo3d.nt"
    g.serialize(nt, format="nt", encoding="utf-8")
    info["nt_mb"] = round(nt.stat().st_size / 1e6, 2)
    r1, t1 = frage_rdflib(g)
    r2, t2, tl = frage_oxigraph(nt)
    soll = json.load(open(HIER / "aus" / "nachweis-m0.json", encoding="utf-8"))["gesamthoehe"]
    erg = {"materialisierung": info, "rdflib": {"zeilen": r1, "sek": round(t1, 3)},
           "oxigraph": {"zeilen": r2, "sek": round(t2, 3), "sek_laden": round(tl, 2)},
           "soll_dispatcher_3_1": {"ist": soll["ist"], "z_oben": soll["z_oben"], "z_unten": soll["z_unten"]}}
    for k in ("rdflib", "oxigraph"):
        z = erg[k]["zeilen"]
        if z:
            erg[k]["gleich_auf_1mm"] = abs(z[0][3] - float(soll["ist"])) < 1e-9
            erg[k]["d_z_oben_mm"] = round((z[0][1] - soll["z_oben"]) * 1000, 4)
            erg[k]["d_z_unten_mm"] = round((z[0][2] - soll["z_unten"]) * 1000, 4)
    json.dump(erg, open(HIER / "aus" / "geo3d-m0.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(erg, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
