/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * @pruefung/baurecht (BT.1, Gerüst nach reports/drafts/zielarchitektur-ts.md Abschnitt 1): eine reine Funktion
 * `pruefe(ifcBytes, kontext) → Prüfpaket`, ohne DOM und ohne Netz; Terrain, Geodienst-Antworten und Sollwerte kommen im
 * Kontext, die ifc-lite-WASM wird übergeben. Verdrahtet sind die geo3d-Funktionen und (TS.F) die Fakten aus den IFC-Bytes in einen RDF/JS-Graphen.
 */
export { geo3d, GEOF_DISTANCE, UOM_METRE, type Funktion, type Wert } from './geo3d.ts';
export type { Wasm2D } from './ebene.ts';
export { lies, schreibe, literal } from './wkt.ts';

export { fakten, knoten, merkmal, ntZeile, IFCP, BSDDP, type Fakten, type Tripel, type Objekt } from './fakten/fakten.ts';
export { faktenGraph, faktenAusBytes, alsQuads, type Rdf, type FaktenGraph } from './fakten/graph.ts';
export type { Lite } from './fakten/lite.ts';
import { faktenGraph, type Rdf, type Store } from './fakten/graph.ts';
import type { Lite } from './fakten/lite.ts';

export interface Kontext {
  /** Funktionen aus @ifc-lite/parser und RelationshipType aus @ifc-lite/data (TS.F, src/fakten/lite.ts) */
  ifclite: Lite;
  /** RDF/JS: DataFactory und Store-Klasse (N3.DataFactory, N3.Store); der Graph geht an Rezepte und Regeln */
  rdf: Rdf;
  /** Terrain als TIN Z (EPSG:2056), z. B. aus swissALTI3D 0.5 m (TB.1) */
  terrain?: string;
  /** Antworten der Geodienste (WFS Nutzungsplanung, AV, Baulinien …) als WKT-Literale je Schlüssel */
  geodienste?: Record<string, string[]>;
  /** Sollwerte der Zone (Zonengraph oder Atlas-Antwort) als Turtle */
  zonen?: string;
  /** ifc-lite-WASM (initialisiert) */
  wasm: import('./ebene.ts').Wasm2D;
}

export interface Pruefpaket {
  kopf: { paket: '@pruefung/baurecht'; stand: string; messweg: 'ts' };
  urteile: unknown[];
  /** Zeit und Umfang je Schritt (fakten, später rezepte, regeln) */
  schritte: Record<string, { ms: number; tripel?: number }>;
  /** Schritte, die noch nicht verdrahtet sind */
  offen: string[];
}

/** Prüfung eines Modells. Verdrahtet: Fakten (TS.F) in einen Graphen. Offen: Rezepte (Messen), Regeln R0–R3 und SHACL. */
export async function pruefe(ifc: Uint8Array, kontext: Kontext): Promise<Pruefpaket> {
  const { graph, fakten: f, ms } = await pruefGraph(ifc, kontext);
  void graph;   // hier hängen Rezepte (src/rezepte) und Regeln (src/regeln) an, auf demselben Store
  return {
    kopf: { paket: '@pruefung/baurecht', stand: 'TS.F', messweg: 'ts' },
    urteile: [],
    schritte: { fakten: { ms: ms.parsen_fakten + ms.graph, tripel: f.tripel.size } },
    offen: ['rezepte', 'regeln', 'shacl'],
  };
}

/** Erster Schritt von pruefe: IFC-Bytes -> Fakten-Graph (Store aus kontext.rdf). Für Rezepte und Regeln als Einstieg. */
export function pruefGraph(ifc: Uint8Array, kontext: Pick<Kontext, 'ifclite' | 'rdf'>): ReturnType<typeof faktenGraph<Store>> {
  return faktenGraph(kontext.ifclite, kontext.rdf, ifc);
}
