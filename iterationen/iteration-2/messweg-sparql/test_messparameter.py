"""MP.1: Messparameter nur aus der Ontologie.

Prüft vier Dinge:
  1. Dispatcher: keine Zahl wird mehr in eine SPARQL-Abfrage geklebt («\"\"\" + str(»), die entfernten Konstanten
     FR1_HANG und FR1_EINDEUTIG gibt es nicht mehr, und jeder ivhba:MP_* / ivhb:ZH_MP_*, den Code oder Ontologie-Abfragen
     nennen, ist ein ivhb:Messparameter mit Wert.
  2. Rückfälle im Code (geo3d._rueckfall, Vorgaben von baukasten.op_hoechste_linie_oberseite) = Wert der Ontologie.
  3. Messdienst (tools/messdienst-ios): die Konstanten, die die Ontologie als Quelle nennt, = Wert der Ontologie.
  4. Viewer (core/ifc-lite, nur gelesen, nicht geändert): dito; fehlt das Submodul im Worktree, wird PRUEF_HAUPT gelesen,
     sonst übersprungen.
Ein Unterschied ist ein FEHLER (nicht angleichen, melden: Stufe 2).
Aufruf (im Ordner tools/dispatcher): python test_messparameter.py
"""
import inspect
import os
import re
from pathlib import Path

from rdflib import Graph, Namespace
from rdflib.namespace import RDF

HIER = Path(__file__).resolve().parent
REPO = HIER.parents[1]
IVHB = Namespace("http://example.org/ivhb#")
IVHBA = Namespace("http://example.org/ivhb-ableitung#")
MESSDIENST = REPO / "tools" / "messdienst-ios" / "messdienst"

#: Ontologie-Parameter -> (Datei im Messdienst, Konstante)
SPIEGEL_MESSDIENST = {
    "MP_Fassadenflucht_Schliessen": ("geometrie.py", "UMRISS_SCHLIESSEN_M"),
    "MP_Fassadenflucht_Vereinfachen": ("geometrie.py", "UMRISS_VEREINFACHUNG_M"),
    "MP_Baukoerper_Mindestflaeche": ("geometrie.py", "MIN_BAUKOERPER_M2"),
    "MP_Seite_Mindestlaenge": ("geometrie.py", "MIN_SEITE_M"),
    "MP_Giebel_Mindestanstieg": ("geometrie.py", "GIEBEL_MIN_ANSTIEG_M"),
    "MP_Nebenbau_Traeger_Toleranz": ("geometrie.py", "TRAG_TOLERANZ_M"),
    "MP_Kniestock_Mindestabstand": ("messung.py", "KNIESTOCK_MIN_ABSTAND_M"),
    "MP_Oberkante_Abstand": ("messung.py", "DACH_HINTER_FLUCHT_M"),
    "MP_First_Kantentoleranz": ("messung.py", "FIRST_TOLERANZ_M"),
    "MP_Flachdach_Neigung_Max": ("messung.py", "FLACHDACH_MAX_NEIGUNG_GRAD"),
    "LH_Raster": ("lichte_hoehe.py", "RASTER_M"),
    "LH_Rand": ("lichte_hoehe.py", "EINZUG_RAUMRAND_M"),
    "LH_BodenUnten": ("lichte_hoehe.py", "BODEN_UNTEN_M"),
    "LH_BodenOben": ("lichte_hoehe.py", "BODEN_OBEN_M"),
    "LH_DeckeUeberRaum": ("lichte_hoehe.py", "DECKE_UEBER_RAUM_M"),
}
#: Ontologie-Parameter -> (Datei im Viewer unter apps/viewer/src/lib, Muster mit einer Gruppe für die Zahl)
SPIEGEL_VIEWER = {
    "MP_Dach_Neigung_Min": ("geo/dachform.ts", r"const DACH_NEIGUNG_MIN_GRAD = ([-0-9.]+)"),
    "MP_Dach_Neigung_Max": ("geo/dachform.ts", r"const DACH_NEIGUNG_MAX_GRAD = ([-0-9.]+)"),
    "MP_Schraegdach_Anteil": ("geo/dachform.ts", r"const DACH_GENEIGT_ANTEIL_MIN = ([-0-9.]+)"),
    "MP_Dach_UeberGeschoss_Puffer": ("geo/dachform.ts", r"const ENTHALTEN_TOLERANZ_M = ([-0-9.]+)"),
    "MP_Traufseite_Eindeutig": ("geo/dachform.ts", r"const TRAUFSEITE_EINDEUTIG = ([-0-9.]+)"),
    "MP_Untergeschoss_Probeabstand": ("geo/gebaeudeMessung.ts", r"const FASSADENLINIE_SCHRITT_M = ([-0-9.]+)"),
    "MP_Grenzabstand_Streifentiefe": ("messweise/pufferband.ts", r"const BEREICH_M = ([-0-9.]+)"),
    "MP_Gebaeudeabstand_GleichesGebaeude": ("geo/av-bodenbedeckung.ts", r"eigenerAnteil > ([-0-9.]+)"),
    "MP_OffeneTeile_Hoechstanteil": ("geo/bauvolumen.ts", r"const MAX_OFFENER_ANTEIL = ([-0-9.]+)"),
    "MP_Bauvolumen_Zellen_Max": ("geo/bauvolumen.ts", r"options\.maxCellsPerAxis \?\? ([-0-9.]+)"),
    "MP_Bauvolumen_Zelle_Min": ("geo/bauvolumen.ts", r"const minCell = options\.minCellSize \?\? ([-0-9.]+);"),
    "MP_Bauvolumen_Zelle_Max": ("geo/bauvolumen.ts", r"options\.maxCellSize \?\? ([-0-9.]+)"),
}
#: Vorgaben von baukasten.op_hoechste_linie_oberseite -> Ontologie-Parameter (die Gesamthöhe gibt alle drei mit)
BK_VORGABEN = {"abstand": "MP_Oberkante_Abstand", "kante_toleranz": "MP_First_Kantentoleranz",
               "flach_grad": "MP_Flachdach_Neigung_Max"}
DISPATCHER_CODE = ("geo3d.py", "messwerte_sparql.py", "dispatcher.py", "fakten.py", "baukasten.py")

fehler = 0


def melde(ok: bool, text: str):
    global fehler
    fehler += not ok
    print(("ok     " if ok else "FEHLER ") + text)


def ontologie() -> tuple[Graph, dict[str, float]]:
    g = Graph()
    for f in sorted((REPO / "ontologie" / "zielbild").glob("*.ttl")):
        g.parse(f)
    werte = {}
    for mp in set(g.subjects(RDF.type, IVHB.Messparameter)):
        w = list(g.objects(mp, IVHB.wert))
        if len(w) == 1:
            try:
                werte[str(mp).rsplit("#", 1)[1]] = float(w[0])
            except ValueError:
                pass  # Textwert (z. B. ZH_MP_Mehrlaenge_Messung)
    return g, werte


def konstante_py(text: str, name: str) -> float | None:
    for zeile in text.splitlines():
        m = re.match(r"\s*([A-Z_0-9, ]+?)\s*=\s*([-+0-9.eE, ]+?)\s*(#.*)?$", zeile)
        if m:
            namen = [n.strip() for n in m.group(1).split(",")]
            zahlen = [z.strip() for z in m.group(2).split(",")]
            if name in namen and len(namen) == len(zahlen):
                return float(zahlen[namen.index(name)])
    return None


def viewer_lib() -> Path | None:
    for basis in (REPO, Path(os.environ.get("PRUEF_HAUPT", r"<lokal>/FHNW\P-Masterarbeit_DMLK_M365 - General\06_Design_Science\pruefung"))):
        p = basis / "core" / "ifc-lite" / "apps" / "viewer" / "src" / "lib"
        if (p / "geo" / "dachform.ts").exists():
            return p
    return None


def main() -> int:
    g, werte = ontologie()
    print(f"Ontologie: {len(set(g.subjects(RDF.type, IVHB.Messparameter)))} Messparameter, {len(werte)} mit Zahl")

    # 1. Dispatcher
    code = {n: (HIER / n).read_text(encoding="utf-8") for n in DISPATCHER_CODE}
    for n, t in code.items():
        k = len(re.findall(r'"""\s*\+\s*str\(', t))
        melde(k == 0, f"{n}: {k} Zahlen in SPARQL geklebt")
    for alt in ("FR1_HANG", "FR1_EINDEUTIG"):
        rest = [n for n, t in code.items() if re.search(rf"^\s*{alt}\s*=|\b{alt}\[|str\({alt}", t, re.M)]
        melde(not rest, f"{alt} nicht mehr im Code ({', '.join(rest) or 'keine Stelle'})")
    ttl = "\n".join(f.read_text(encoding="utf-8") for f in (REPO / "ontologie" / "zielbild").glob("*.ttl"))
    genannt = set(re.findall(r"ivhba?:((?:ZH_)?MP_\w+|LH_\w+)\s+ivhb:wert", ttl + "\n".join(code.values())))
    genannt |= set(re.findall(r"IVHBA\.(MP_\w+)", "\n".join(code.values())))
    ohne = sorted(n for n in genannt if n not in werte)
    melde(not ohne, f"{len(genannt)} gelesene Parameter haben einen Wert in der Ontologie" + (f" (ohne: {', '.join(ohne)})" if ohne else ""))

    # 2. Rückfälle im Code
    for fn, mp, w in re.findall(r'_rueckfall\("(\w+)", "(\w+)", ([-0-9.]+)\)', code["geo3d.py"]):
        melde(werte.get(mp) == float(w), f"Rückfall geo3d:{fn} {mp}: Code {float(w)} / Ontologie {werte.get(mp)}")
    import baukasten as bk
    sig = inspect.signature(bk.op_hoechste_linie_oberseite).parameters
    for arg, mp in BK_VORGABEN.items():
        v = sig[arg].default
        melde(werte.get(mp) == float(v), f"Vorgabe baukasten.op_hoechste_linie_oberseite {arg}: Code {v} / Ontologie {mp} {werte.get(mp)}")

    # 3. Messdienst
    for mp, (datei, name) in SPIEGEL_MESSDIENST.items():
        v = konstante_py((MESSDIENST / datei).read_text(encoding="utf-8"), name)
        melde(v is not None and werte.get(mp) == v, f"Messdienst {datei} {name} {v} / Ontologie {mp} {werte.get(mp)}")

    # 4. Viewer (nur lesen)
    lib = viewer_lib()
    if lib is None:
        print("übersprungen Viewer: core/ifc-lite nicht gefunden (Submodul leer, PRUEF_HAUPT setzen)")
    else:
        for mp, (datei, muster) in SPIEGEL_VIEWER.items():
            m = re.search(muster, (lib / datei).read_text(encoding="utf-8"))
            v = float(m.group(1)) if m else None
            melde(v is not None and werte.get(mp) == v, f"Viewer {datei}: {v} / Ontologie {mp} {werte.get(mp)}")

    print(f"{'alles gleich' if not fehler else str(fehler) + ' Unterschiede'}")
    return 1 if fehler else 0


if __name__ == "__main__":
    raise SystemExit(main())
