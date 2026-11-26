/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * @pruefung/baurecht (BT.1, Gerüst nach reports/drafts/zielarchitektur-ts.md Abschnitt 1): `pruefe(ifcBytes, kontext) → Prüfpaket`,
 * ohne DOM, ohne Netz und ohne fs. Terrain, Geodienst-Antworten, Sollwerte und Ontologie kommen im Kontext, die Bibliotheken
 * (ifc-lite, n3, Regelmotor, shacl-engine) werden übergeben. Integrator: TS.K, ab TS.I ts-regeln.
 * Regelmotor R0–R1: oxigraph 0.5.13 (oxigraphMotor, TS.G; Projektteam 26.11.: «Ja, oxigraph laden»), Rückfall Comunica
 * (cli/umgebung.mjs, PRUEF_MOTOR=comunica). SHACL immer shacl-engine.
 * Kette: Fakten (TS.F) → Messen → Prüfeingang (za-messwerte.mjs) → Regeln R0–R1 → SHACL R2/R3 → Prüfpaket.
 * Messen in TS ist noch nicht verdrahtet (materialisieren, Rezepte, Messwerte schreiben); bis dahin nimmt die Kette den Messgraphen
 * aus `kontext.messwerte` (Messwerte-Datei von messwerte_sparql.py) und führt «messen» unter `offen`.
 */
export { geo3d, GEOF_DISTANCE, UOM_METRE, type Funktion, type Wert } from './geo3d.ts';
export type { Wasm2D } from './ebene.ts';
export { lies, schreibe, literal } from './wkt.ts';

export { fakten, knoten, merkmal, ntZeile, IFCP, BSDDP, type Fakten, type Tripel, type Objekt } from './fakten/fakten.ts';
export { faktenGraph, faktenAusBytes, alsQuads, type Rdf, type FaktenGraph } from './fakten/graph.ts';
export type { Lite } from './fakten/lite.ts';
// TS.G (Regeln, SHACL)
export { ladeOntologie, pruefeRegeln, pruefeGraph, leseRegeln, wendeRegelnAn, liesSkolemisiert, zahlenKanonisch, kanonischeZahl,
  comunicaZahlenWieOxigraph, PRAEFIX, type Werkzeuge, type SparqlMotor, type N3Lib, type Ontologie, type Pruefung, type Regel,
  type Zeiten } from './regeln/index.ts';
export { oxigraphMotor, type OxigraphMotor, type OxigraphLib, type OxStore, type N3Text } from './regeln/oxigraph.ts';
export { pruefeShacl, type ShaclErgebnis, type ShaclWerkzeuge, type ShaclFabrik } from './shacl/index.ts';
// TS.R (Rezepte); Typen mit eigenem Namen, weil Regel, Store und Quad in src/regeln anders heissen
export { regelnAusOntologie, extensionFunctions, laufe, fehlerUngebunden, warnungenOhneBindungen, teilabfragenEigeneVariablen, existsMitBindungen, pyRepr, argument, ergebnis,
  type Regel as RezeptRegel, type Store as RezeptStore, type Engine as RezeptEngine, type Fabrik as RezeptFabrik,
  type Zaehler, type RegelErgebnis } from './rezepte/laeufer.ts';
export { doubleWieOxigraph, comunicaDoubleWieOxigraph, comunicaDoubleRechnen } from './rezepte/zahlen.ts';
// TS.K (Brücke Messgraph → Prüfeingang → Prüfpaket)
export { pruefEingang, lesePaket, URTEILS_MASSE, type Urteil, type R3, type Hinweis, type Zustand, type ParzellenWerte } from './pruefen/za.ts';

import { fakten as bildeFakten } from './fakten/fakten.ts';
import { alsQuads, type Rdf, type Store as FaktenStore } from './fakten/graph.ts';
import type { Lite, Store as LiteStore } from './fakten/lite.ts';
import { ladeOntologie, liesSkolemisiert, pruefeRegeln, type Ontologie, type Werkzeuge, type Store as RegelStore } from './regeln/index.ts';
import { lesePaket, pruefEingang, type Hinweis, type R3, type Urteil, type Zustand, type Fabrik as ZaFabrik, type MusterStore } from './pruefen/za.ts';

/** Die Schlüssel der Geodienste. */
export type GeodienstSchluessel = 'parzelle' | 'avGebaeude' | 'verkehrsbaulinien' | 'waldabstandslinien' | 'waldgrenzen'
  | 'gewaesserabstandslinien' | 'strassengebiet' | 'bodenflaechen';
/** Ein Eintrag eines Geodienstes: Geometrie (WKT, EPSG:2056) und Merkmale. */
export interface Geodienst {
  wkt: string;
  merkmale?: { label?: string; bodenArt?: string; quelle?: string; strassenname?: string };
}

export interface Kontext {
  /** Funktionen aus @ifc-lite/parser und RelationshipType aus @ifc-lite/data (TS.F, src/fakten/lite.ts) */
  ifclite: Lite;
  /** RDF/JS: DataFactory und Store-Klasse (N3.DataFactory, N3.Store) für den Fakten-Graphen */
  rdf: Rdf;
  /** n3, Regelmotor (oxigraphMotor oder Comunica), shacl-engine für Regeln und SHACL (TS.G, TS.I). Ohne sie bleiben «regeln» und «shacl» offen. Mit Comunica ruft die Hülle vorher
   *  comunicaZahlenWieOxigraph(DecimalLiteral) und comunicaDoubleWieOxigraph(DoubleLiteral) auf. */
  werkzeuge?: Werkzeuge;
  /** Ontologie als Text, in der Reihenfolge ivhb.ttl, sia416.ttl, regeln.ttl, ivhb-zh.ttl, recht-zh.ttl; die Hülle lädt die Dateien */
  ontologie?: Array<{ name: string; turtle: string }>;
  /** Massgebendes Terrain als TIN Z (EPSG:2056) um die Umrisse der Baukörper; der Kern ruft es nach dem Messen der Umrisse auf */
  terrain?: (umrisse: string[]) => Promise<string>;
  /** Antworten der Geodienste je Schlüssel */
  geodienste?: Partial<Record<GeodienstSchluessel, Geodienst[]>>;
  /** WA.1 / AL.1: Ebene da, keine Linie in Kraft */
  ohneWaldabstandslinie?: boolean;
  ohneGewaesserabstandslinie?: boolean;
  /** Grundstücksfläche (ivhb:katasterFlaeche) und Grünfläche der Parzelle als Dezimaltext */
  katasterFlaeche?: string;
  gruenflaeche?: string;
  /** Sollwerte der Zone (Zonengraph oder Atlas-Antwort) als Turtle */
  zonen?: string;
  /** Messgraph als Turtle (Messwerte-Datei von messwerte_sparql.py), solange Messen in TS fehlt; Name des Modells für die Parzelle */
  messwerte?: string;
  modell?: string;
  /** ifc-lite-WASM (initialisiert); erst für das Messen nötig */
  wasm?: import('./ebene.ts').Wasm2D;
}

export interface Optionen {
  /** true: das Ergebnis trägt die Graphen (Fakten, nach den Regeln); nicht als JSON gedacht */
  mitGraph?: boolean;
}

export interface Pruefpaket {
  kopf: { paket: '@pruefung/baurecht'; stand: string; messweg: 'ts'; messgraph: 'ts' | 'python' | 'keiner'; modell?: string; regelmotor?: string };
  urteile: Urteil[];
  r3: R3[];
  hinweise: Hinweis[];
  zustaende: Zustand[];
  /** SHACL R2/R3 (Anzahl Meldungen, conforms) */
  shacl?: { conforms: boolean; meldungen: number };
  /** Zeit und Umfang je Schritt */
  schritte: Record<string, { ms: number; tripel?: number }>;
  /** Schritte, die noch nicht verdrahtet sind oder denen eine Eingabe fehlte */
  offen: string[];
  graph?: { fakten: FaktenStore; regeln?: RegelStore };
}

const jetzt = (): number => (globalThis as unknown as { performance: { now(): number } }).performance.now();
const ontologieMerken = new WeakMap<object, Ontologie>();

/** Prüfung eines Modells aus den IFC-Bytes: lesen mit ifc-lite, dann pruefeStore. */
export async function pruefe(ifc: Uint8Array, kontext: Kontext, optionen: Optionen = {}): Promise<Pruefpaket> {
  const t = jetzt();
  const ab = ifc.buffer.slice(ifc.byteOffset, ifc.byteOffset + ifc.byteLength) as ArrayBuffer;
  const store = await new kontext.ifclite.IfcParser().parseColumnar(ab, { disableWorkerScan: true });
  const ms = jetzt() - t;
  const p = await pruefeStore(store, kontext, optionen);
  p.schritte = { parsen: { ms }, ...p.schritte };
  return p;
}

/** Prüfung eines schon geparsten Modells (IfcDataStore von ifc-lite, z. B. das im MCP geladene). */
export async function pruefeStore(store: LiteStore, kontext: Kontext, optionen: Optionen = {}): Promise<Pruefpaket> {
  const schritte: Pruefpaket['schritte'] = {};
  const offen: string[] = [];
  let t = jetzt();
  const schritt = (name: string, tripel?: number) => { const n = jetzt(); schritte[name] = { ms: n - t, ...(tripel === undefined ? {} : { tripel }) }; t = n; };

  // 1. Fakten
  const f = bildeFakten(kontext.ifclite, store);
  const faktenGraph = new kontext.rdf.Store(alsQuads(kontext.rdf.fabrik, f.liste));
  schritt('fakten', f.tripel.size);

  // 2. Messen: in TS noch nicht verdrahtet; Messgraph aus Python, wenn im Kontext
  offen.push('messen');
  const w = kontext.werkzeuge;
  let mess: MusterStore | undefined;
  if (kontext.messwerte !== undefined && w) {
    mess = new w.n3.Store(liesSkolemisiert(w.n3, kontext.messwerte, 'mess')) as unknown as MusterStore;
    schritt('messgraph_lesen', (mess as unknown as { size: number }).size);
  }

  // 3. Prüfeingang, Regeln, SHACL
  const paket: Pruefpaket = {
    kopf: { paket: '@pruefung/baurecht', stand: 'TS.I', messweg: 'ts', messgraph: mess ? 'python' : 'keiner', modell: kontext.modell, ...(w?.motorName ? { regelmotor: w.motorName } : {}) },
    urteile: [], r3: [], hinweise: [], zustaende: [], schritte, offen,
  };
  if (!w || !kontext.ontologie || !kontext.zonen || !mess) {
    offen.push('regeln', 'shacl');
  } else {
    let onto = ontologieMerken.get(kontext.ontologie);
    if (!onto) { onto = ladeOntologie(w, kontext.ontologie.map((o) => o.turtle)); ontologieMerken.set(kontext.ontologie, onto); }
    schritt('ontologie');
    const df = w.n3.DataFactory as unknown as ZaFabrik;
    const zonen = liesSkolemisiert(w.n3, kontext.zonen, 'zonen');
    const daten = pruefEingang(df, mess, zonen as never, kontext.modell ?? 'modell', {
      katasterFlaeche: kontext.katasterFlaeche, gruenflaeche: kontext.gruenflaeche,
      ohneWaldabstandslinie: kontext.ohneWaldabstandslinie, ohneGewaesserabstandslinie: kontext.ohneGewaesserabstandslinie,
    });
    schritt('pruefeingang', daten.length);
    const p = await pruefeRegeln(w, onto, daten as never);
    schritt('regeln_shacl', p.graph.size);
    const e = lesePaket(df, p.graph as unknown as MusterStore, p.ergebnisse.map((r) => r.fokus));
    Object.assign(paket, e, { shacl: { conforms: p.conforms, meldungen: p.ergebnisse.length } });
    schritt('paket_lesen');
    if (optionen.mitGraph) paket.graph = { fakten: faktenGraph, regeln: p.graph };
  }
  if (optionen.mitGraph && !paket.graph) paket.graph = { fakten: faktenGraph };
  return paket;
}

/** Fakten-Graph aus den IFC-Bytes (TS.F); bleibt für Vergleiche, pruefe(…, {mitGraph: true}) gibt ihn auch heraus. */
export async function pruefGraph(ifc: Uint8Array, kontext: Pick<Kontext, 'ifclite' | 'rdf'>) {
  const { faktenGraph } = await import('./fakten/graph.ts');
  return faktenGraph(kontext.ifclite, kontext.rdf, ifc);
}
