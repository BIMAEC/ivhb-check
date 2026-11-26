/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// TS.F: Faktenschicht IFC -> Rohgraph wie tools/dispatcher/fakten.py (python-referenz f2675e1), gleiche IRIs und Literale.
// Grundlage: Probe FL.1 (reports/drafts/fl1/fakten-ifclite.mjs). Dazu: der indirekte Container wie ue.get_container und
// die Höhe in Weltkoordinaten wie fakten._welthoehe mit baukasten._kartenumrechnung.
// Bewusst weggelassen (offener Stufe-2-Punkt): Merkmale aus IfcPreDefinedPropertySet (Panel, Lining) und Werte «.U.»
// (fakten.py schreibt «UNKNOWN»); ifc-lite liest beides nicht. Der Vergleich zählt sie getrennt.
// Je Block steht die Zeile in fakten.py, die er nachbildet.
import type { Lite, Merkmal, Roh, Store } from './lite.ts';

const BOT = 'https://w3id.org/bot#', BEO = 'https://pi.pauwel.be/voc/buildingelement#', IFC = 'https://example.org/ifc#';
export const IFCP = 'https://w3id.org/ivhb/ifcp/';
export const BSDDP = 'https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const BEO_KLASSE: Record<string, string> = { IfcRoof: 'Roof', IfcSlab: 'Slab', IfcWall: 'Wall', IfcWallStandardCase: 'Wall',
  IfcWindow: 'Window', IfcDoor: 'Door', IfcBeam: 'Beam', IfcColumn: 'Column', IfcCovering: 'Covering', IfcStair: 'Stair',
  IfcRailing: 'Railing', IfcMember: 'Member', IfcPlate: 'Plate', IfcCurtainWall: 'CurtainWall' };             // fakten.py:30
const BEO_TYP: Record<string, string[]> = { IfcSlab: ['FLOOR', 'ROOF', 'LANDING', 'BASESLAB'], IfcWall: ['PARAPET'],
  IfcWallStandardCase: ['PARAPET'] };                                                                         // :38
const QCOUNT = 3;   // QuantityType.Count (@ifc-lite/data types.d.ts)

/** Python quote(safe="!*'()") wie encodeURIComponent; ifcp: zusätzlich «.» frei (fakten.py:45). */
export const merkmal = (pset: string, name: string): string =>
  pset.startsWith('Pset_') ? BSDDP + encodeURIComponent(name) : IFCP + encodeURIComponent(`${pset}.${name}`).replace(/%2E/g, '.');
export const knoten = (gid: string): string => `urn:ifc:${gid}`;
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r');
/** Objekt eines Tripels: IRI oder Literal (ohne Datentyp: einfacher Text, xsd:string). */
export type Objekt = { art: 'iri'; wert: string } | { art: 'lit'; wert: string; typ?: string };
/** Ein Tripel; Subjekt und Prädikat sind immer IRIs (urn:ifc:<GlobalId>). */
export interface Tripel { s: string; p: string; o: Objekt }
/** N-Triples-Zeile eines Tripels. */
export function ntZeile(t: Tripel): string {
  const o = t.o.art === 'iri' ? `<${t.o.wert}>` : `"${esc(t.o.wert)}"${t.o.typ ? `^^<${t.o.typ}>` : ''}`;
  return `<${t.s}> <${t.p}> ${o} .`;
}
const iri = (x: string): Objekt => ({ art: 'iri', wert: x });
const text = (v: string): Objekt => ({ art: 'lit', wert: v });
const dbl = (v: number): Objekt => ({ art: 'lit', wert: String(v), typ: XSD + 'double' });
const ganz = (v: number): Objekt => ({ art: 'lit', wert: String(v), typ: XSD + 'integer' });
const bool = (v: boolean): Objekt => ({ art: 'lit', wert: String(v), typ: XSD + 'boolean' });

/** Python kennt den Datentyp aus dem IFC-Wert (IfcInteger -> int, sonst float); ifc-lite liefert number und dataType (:53 _lit). */
function wertLit(p: Merkmal): Objekt {
  const v = p.value;
  if (typeof v === 'number') return /INTEGER|COUNT/i.test(p.dataType ?? '') ? ganz(v) : dbl(v);
  if (typeof v === 'boolean') return bool(v);
  if (typeof v === 'string' && /^\.(T|F)\.$/.test(v)) return bool(v === '.T.');
  return text(String(v));
}

export interface Fakten {
  /** N-Triples-Zeilen, ohne Doppel. */
  tripel: Set<string>;
  /** Dieselben Tripel als Werte, in derselben Reihenfolge (für RDF/JS-Quads, src/fakten/graph.ts). */
  liste: Tripel[];
  schema: string;
  laengenmassstab: number;
  /** Gab es eine IfcMapConversion, die nicht die Identität ist (wie baukasten._kartenumrechnung)? */
  kartenumrechnung: boolean;
}

/** Rohgraph eines geparsten Modells (IfcParser.parseColumnar). lite: Funktionen aus @ifc-lite/parser und @ifc-lite/data. */
export function fakten(lite: Lite, store: Store): Fakten {
  const E = store.entities, R = store.relationships, T = lite.RelationshipType;
  const schema = store.schemaVersion;
  const zeilen = new Set<string>();
  const liste: Tripel[] = [];
  const add = (s: string, p: string, o: Objekt) => {
    const t: Tripel = { s, p, o }, z = ntZeile(t);
    if (!zeilen.has(z)) { zeilen.add(z); liste.push(t); }
  };

  const ketten = new Map<string, string[]>();
  const kette = (k: string) => { let c = ketten.get(k); if (!c) { c = (lite.getInheritanceChainAcrossSchemas(k, schema) ?? []).map((x) => x.toUpperCase()); ketten.set(k, c); } return c; };
  const istA = (id: number, klasse: string) => kette(E.getTypeName(id)).includes(klasse.toUpperCase());
  const alle = [...store.entityIndex.byType.values()].flat();
  const vom = (klasse: string) => alle.filter((id) => istA(id, klasse)).sort((a, b) => a - b);
  const attrs = (id: number) => new Map(lite.extractAllEntityAttributes(store, id).map((a) => [a.name, a.value]));
  const ext = new lite.EntityExtractor(store.source);
  const roh = (id: number): Roh[] => ext.extractEntity(store.entityIndex.byId.get(id))?.attributes ?? [];
  const gid = (id: number) => E.getGlobalId(id);
  const erstes = (id: number, typ: number) => R.getRelated(id, typ, 'inverse')[0];

  // ifcopenshell gibt is_a() in der Schreibweise des Schemas (IfcWallStandardCase); ifc-lite den Typnamen gross oder gemischt
  const SCHREIBWEISE = new Map(Object.keys(BEO_KLASSE).concat(['IfcBuilding', 'IfcBuildingStorey', 'IfcSpace']).map((k) => [k.toUpperCase(), k]));
  const normKlasse = (k: string) => SCHREIBWEISE.get(k.toUpperCase()) ?? k;

  // Psets und Qto, eigene und vom Typ geerbte (ue.get_psets, fakten.py:80). Listen und «id» fallen weg wie in Python.
  function merkmale(id: number, s: string) {
    const typ = lite.extractTypePropertiesOnDemand(store, id);
    for (const ps of lite.mergeInheritedPropertySets(lite.extractPropertiesOnDemand(store, id), typ?.properties ?? []))
      for (const p of ps.properties) {
        if (p.name === 'id' || p.value === null || p.value === undefined || Array.isArray(p.value)) continue;
        add(s, merkmal(ps.name, p.name), wertLit(p));
      }
    const tq = lite.extractTypeQuantitiesOnDemand(store, id);
    for (const qs of lite.mergeInheritedPropertySets(lite.extractQuantitiesOnDemand(store, id), tq?.quantities ?? []))
      for (const q of qs.quantities) {
        if (q.value === null || q.value === undefined) continue;
        add(s, merkmal(qs.name, q.name), Number.isInteger(q.value) && q.type === QCOUNT ? ganz(q.value) : dbl(q.value));
      }
  }

  function grund(id: number, s: string, a: Map<string, unknown>) {                                          // :87
    const klasse = normKlasse(E.getTypeName(id));
    add(s, IFC + 'klasse', text(klasse));
    const name = E.getName(id);
    if (name) add(s, LABEL, text(name));
    const pt = String(a.get('PredefinedType') ?? '').replace(/\./g, '').trim();
    if (pt && !istA(id, 'IfcElement')) add(s, IFCP + 'PredefinedType', text(pt));                        // Räume, Geschosse
    else if (pt && (BEO_TYP[klasse] ?? []).includes(pt)) add(s, RDF_TYPE, iri(`${BEO}${BEO_KLASSE[klasse]}-${pt}`));
    merkmale(id, s);
    for (const k of lite.extractClassificationsOnDemand(store, id)) {                                       // :99
      const wert = k.identification ?? k.name;
      if (wert && k.system) add(s, merkmal('Klassifikation', k.system), text(String(wert)));
    }
  }

  // ue.get_container: direkt enthalten, sonst über den Elternteil (Aggregat, Öffnung, die es füllt, Bauteil, das die Öffnung
  // schneidet) weiter nach oben. IfcRelNests (get_nest) kennt ifc-lite nicht als Beziehung [O: in den 30 Modellen 0 Mal].
  function container(id: number, tiefe = 0): number | undefined {
    const c = erstes(id, T.ContainsElements);
    if (c !== undefined || tiefe > 64) return c;
    const eltern = erstes(id, T.Aggregates) ?? erstes(id, T.FillsElement) ?? erstes(id, T.VoidsElement);
    return eltern === undefined ? undefined : container(eltern, tiefe + 1);
  }

  // baukasten._kartenumrechnung: erste IfcMapConversion, roh wie im IFC; die Identität zählt als keine.
  const karte = (() => {
    const mc = vom('IfcMapConversion')[0];
    if (mc === undefined) return undefined;
    const r = roh(mc);
    const zahl = (i: number, d: number) => (typeof r[i] === 'number' ? (r[i] as number) : d);
    const d = { e: zahl(2, 0), n: zahl(3, 0), oh: zahl(4, 0), xa: zahl(5, 1), xo: zahl(6, 0), m: zahl(7, 1) };
    const ident = d.e === 0 && d.n === 0 && d.oh === 0 && Math.abs(d.xa - 1) < 1e-12 && Math.abs(d.xo) < 1e-12 && d.m === 1;
    return ident ? undefined : d;
  })();

  // fakten._welthoehe: Höhe der Platzierung in Weltkoordinaten (ue.get_local_placement), dann xyz2enh: z * Scale + OrthogonalHeight.
  // ifc-lite hat dafür keine öffentliche Funktion [vgl. packages/export/src/lod0-generator.ts getPlacementMatrix, intern].
  function welthoehe(id: number): number | undefined {
    const pl = roh(id)[5];                                                                                     // IfcProduct.ObjectPlacement
    if (typeof pl !== 'number') return undefined;
    const z = matrix(pl, 0)[11];
    return karte ? z * karte.m + karte.oh : z;
  }
  function matrix(pl: number, tiefe: number): number[] {
    const [rel, achse3] = roh(pl);
    const lokal = typeof achse3 === 'number' ? achse(achse3) : EINS;
    return typeof rel === 'number' && tiefe < 64 ? mal(matrix(rel, tiefe + 1), lokal) : lokal;
  }
  function achse(a: number): number[] {
    const [loc, ax, ref] = roh(a);
    const p = vektor(typeof loc === 'number' ? roh(loc)[0] : undefined, [0, 0, 0]);
    const z = norm(vektor(typeof ax === 'number' ? roh(ax)[0] : undefined, [0, 0, 1]));
    let x = vektor(typeof ref === 'number' ? roh(ref)[0] : undefined, [1, 0, 0]);
    const d = x[0] * z[0] + x[1] * z[1] + x[2] * z[2];
    x = norm([x[0] - d * z[0], x[1] - d * z[1], x[2] - d * z[2]]);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return [x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2], 0, 0, 0, 1];
  }

  for (const b of vom('IfcBuilding')) {                                                                       // :113
    const s = knoten(gid(b)); add(s, RDF_TYPE, iri(BOT + 'Building')); grund(b, s, attrs(b));
    for (const st of R.getRelated(b, T.Aggregates, 'forward')) if (istA(st, 'IfcBuildingStorey')) add(s, BOT + 'hasStorey', iri(knoten(gid(st))));
  }
  const lscale = store.lengthUnitScale ?? 1;
  for (const st of vom('IfcBuildingStorey')) {                                                                // :118
    const a = attrs(st);
    const s = knoten(gid(st)); add(s, RDF_TYPE, iri(BOT + 'Storey')); grund(st, s, a);
    const el = a.get('Elevation');
    if (el !== undefined && el !== null && el !== '') add(s, IFC + 'elevation', dbl(Number(el)));
    const z = welthoehe(st);
    if (z !== undefined) add(s, IFC + 'hoehe', dbl(z));
  }
  for (const sp of vom('IfcSpace')) {                                                                         // :124
    const a = attrs(sp);
    const s = knoten(gid(sp)); add(s, RDF_TYPE, iri(BOT + 'Space')); grund(sp, s, a);
    const ln = a.get('LongName');
    if (ln) add(s, IFC + 'longName', text(String(ln)));
    const c = erstes(sp, T.Aggregates) ?? container(sp);                                                     // ue.get_aggregate or get_container
    if (c !== undefined && istA(c, 'IfcBuildingStorey')) add(knoten(gid(c)), BOT + 'hasSpace', iri(s));
  }
  for (const id of vom('IfcElement')) {                                                                       // :131
    const a = attrs(id);
    const k = BEO_KLASSE[normKlasse(E.getTypeName(id))];
    const s = knoten(gid(id));
    add(s, RDF_TYPE, iri(k ? BEO + k : BOT + 'Element')); grund(id, s, a);
    const c = container(id);
    if (c !== undefined) add(knoten(gid(c)), BOT + 'containsElement', iri(s));
    const agg = erstes(id, T.Aggregates);
    if (agg !== undefined && istA(agg, 'IfcElement')) add(knoten(gid(agg)), BOT + 'hasSubElement', iri(s));
    for (const o of R.getRelated(id, T.FillsElement, 'inverse'))                                              // :141 Öffnung -> Wand
      for (const w of R.getRelated(o, T.VoidsElement, 'inverse')) add(knoten(gid(w)), BOT + 'hostsElement', iri(s));
    if (istA(id, 'IfcWindow') || istA(id, 'IfcDoor')) for (const n of ['OverallWidth', 'OverallHeight']) {   // :144
      const v = Number(a.get(n));
      if (v) add(s, IFCP + n, dbl(v * lscale));
    }
  }
  return { tripel: zeilen, liste, schema, laengenmassstab: lscale, kartenumrechnung: karte !== undefined };
}

const EINS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function vektor(v: unknown, d: number[]): number[] {
  if (!Array.isArray(v)) return d;
  return [0, 1, 2].map((i) => (typeof v[i] === 'number' ? (v[i] as number) : 0));
}
function norm(v: number[]): number[] { const l = Math.hypot(...v); return v.map((c) => c / l); }
function mal(A: number[], B: number[]): number[] {
  return Array.from({ length: 16 }, (_, i) => { const r = i >> 2, c = i & 3; let s = 0; for (let k = 0; k < 4; k++) s += A[r * 4 + k] * B[k * 4 + c]; return s; });
}
