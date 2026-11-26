/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.MG: Geometrie und Materialschichten in den Faktengraphen, wie geo3d.materialisiere (Tag python-referenz):
 *  - rezeptElemente: welche Elemente ein Rezept anfordert (alle ivhba:elemente der Ontologie ohne die Hinweise, je bot:Building als
 *    $this), dazu die Gruppen-Tripel (urn:gruppe:<Begriff>:<Gebäude> ivhba:gruppe/ivhba:von, Element ivhba:inGruppe);
 *  - netzeAusIfcLite: die Dreiecksnetze aus ifc-lite (float32 wie im Browser) in LV95, wie reports/drafts/ts3/netze.ts (TS.3:
 *    0 gekippte Urteile gegen ifcopenshell): Viewer-Position (Y oben) + originShift + RTC -> IFC (Z oben) -> IfcMapConversion;
 *  - schichten: die Materialschichten je IfcElement (ifcm:schicht mit vonOben, vonUnten, name, dicke) aus IfcRelAssociatesMaterial;
 *  - materialisiere: schreibt Geometrie (geo:hasGeometry/geo:asWKT, TIN Z mit Koordinaten wie Python repr), Schichten und Gruppen.
 * Ohne DOM, Netz und fs; Comunica, Store und ifc-lite werden übergeben.
 */
import { pyRepr, type Fabrik, type Store, type Term } from '../rezepte/laeufer.ts';
import type { Lite, Store as LiteStore } from '../fakten/lite.ts';
import type { MessEngine } from './messe.ts';
import { PFX } from './abfragen.ts';

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', XSD = 'http://www.w3.org/2001/XMLSchema#';
const GEO = 'http://www.opengis.net/ont/geosparql#', IVHBA = 'http://example.org/ivhb-ableitung#', BOT = 'https://w3id.org/bot#';
const IFCM = 'https://w3id.org/ivhb/ifcm#';
export const CRS = '<http://www.opengis.net/def/crs/EPSG/0/2056> ';

/** Ein Netz je Element in LV95 (Meter): Ecken (x, y, z hintereinander) und Dreiecke (Indizes) */
export interface Netz { gid: string; typ: string; V: Float64Array; F: Uint32Array }

/** GUID und Typ je Express-ID aus dem STEP-Text (#id=IFCXXX('GUID',...) */
export function guids(text: string): Map<number, { gid: string; typ: string }> {
  const m = new Map<number, { gid: string; typ: string }>();
  const re = /#(\d+)\s*=\s*(IFC[A-Z0-9_]+)\s*\(\s*'([0-9A-Za-z_$]{22})'/g;
  for (let x; (x = re.exec(text)); ) m.set(Number(x[1]), { gid: x[3], typ: x[2] });
  return m;
}

interface Karte { e: number; n: number; h: number; ab: number; or: number; s: number }
/** erste IfcMapConversion (wie baukasten._kartenumrechnung); null bei Identität */
function karte(text: string): Karte | null {
  const x = /IFCMAPCONVERSION\s*\(\s*#\d+\s*,\s*#\d+\s*,([^)]*)\)/i.exec(text);
  if (!x) return null;
  const z = x[1].split(',').map((s) => s.trim());
  const f = (i: number, d: number) => (z[i] === undefined || z[i] === '$' ? d : Number(z[i]));
  const k = { e: f(0, 0), n: f(1, 0), h: f(2, 0), ab: f(3, 1), or: f(4, 0), s: f(5, 1) };
  return k.e === 0 && k.n === 0 && k.h === 0 && Math.abs(k.ab - 1) < 1e-12 && Math.abs(k.or) < 1e-12 && k.s === 1 ? null : k;
}

/** Ergebnis von GeometryProcessor.process (ifc-lite): meshes mit expressId, positions (float32, Y oben), indices, origin; coordinateInfo */
export interface IfcLiteGeometrie {
  meshes: Array<{ expressId: number; ifcType?: string; geometryClass?: number; origin?: number[]; positions: Float32Array; indices: Uint32Array }>;
  coordinateInfo?: { originShift?: { x: number; y: number; z: number }; wasmRtcOffset?: { x: number; y: number; z: number } };
}

/** Netze je GUID in LV95; mehrere Netze eines Elements (Farben, Teile) zusammengelegt wie ifcopenshell (ein Netz je Element) */
export function netzeAusIfcLite(res: IfcLiteGeometrie, text: string): Map<string, Netz> {
  const sh = res.coordinateInfo?.originShift ?? { x: 0, y: 0, z: 0 };
  const rtc = res.coordinateInfo?.wasmRtcOffset ?? { x: 0, y: 0, z: 0 };
  const kt = karte(text);
  const th = kt ? Math.atan2(kt.or, kt.ab) : 0;
  const ca = kt ? kt.s * Math.cos(th) : 1, sa = kt ? kt.s * Math.sin(th) : 0;
  const ids = guids(text);
  const teile = new Map<string, { typ: string; id: number; V: number[]; F: number[] }>();
  for (const m of res.meshes) {
    const id = ids.get(m.expressId);
    if (!id || (m.geometryClass ?? 0) === 2) continue;
    const og = m.origin ?? [0, 0, 0];
    const p = m.positions;
    let t = teile.get(id.gid);
    if (!t) teile.set(id.gid, (t = { typ: m.ifcType ?? id.typ, id: m.expressId, V: [], F: [] }));
    const o = t.V.length / 3;
    for (let i = 0; i < p.length; i += 3) {
      const wx = og[0] + p[i] + sh.x + rtc.x, wy = og[1] + p[i + 1] + sh.y + rtc.z, wz = og[2] + p[i + 2] + sh.z - rtc.y;
      const x = wx, y = -wz, z = wy;
      if (kt) t.V.push(ca * x - sa * y + kt.e, sa * x + ca * y + kt.n, kt.s * z + kt.h);
      else t.V.push(x, y, z);
    }
    for (let i = 0; i < m.indices.length; i++) t.F.push(m.indices[i] + o);
  }
  const netze = new Map<string, Netz>();
  for (const [gid, t] of [...teile].sort((a, b) => a[1].id - b[1].id)) {
    if (t.F.length) netze.set(gid, { gid, typ: t.typ, V: Float64Array.from(t.V), F: Uint32Array.from(t.F) });
  }
  return netze;
}

/** geo3d.tin_wkt: Dreiecke als TIN Z mit CRS, Koordinaten wie Python repr */
export function tinWkt(n: Netz): string {
  const V = n.V, teile: string[] = [];
  const pt = (i: number) => `${pyRepr(V[3 * i])} ${pyRepr(V[3 * i + 1])} ${pyRepr(V[3 * i + 2])}`;
  for (let k = 0; k < n.F.length; k += 3) {
    const a = pt(n.F[k]);
    teile.push(`((${a}, ${pt(n.F[k + 1])}, ${pt(n.F[k + 2])}, ${a}))`);
  }
  return CRS + 'TIN Z (' + teile.join(', ') + ')';
}

/** Materialschichten je Element: Reihenfolge von oben (nach DirectionSense), Name = Schicht + Material, Dicke */
export interface Schicht { name: string; dicke: number }
export function schichten(lite: Lite, store: LiteStore): Map<string, Schicht[]> {
  const ext = new lite.EntityExtractor(store.source);
  const roh = (id: number): unknown[] => ext.extractEntity(store.entityIndex.byId.get(id))?.attributes ?? [];
  const typ = (id: number) => store.entities.getTypeName(id).toUpperCase();
  const text = (v: unknown) => (typeof v === 'string' ? v.replace(/^'|'$/g, '') : '');
  const enumWert = (v: unknown) => (typeof v === 'string' ? v.replace(/^\.|\.$/g, '').toUpperCase() : '');
  const refs = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : []);
  // Element -> zuletzt genannte Zuordnung (Python: die letzte in HasAssociations)
  const zuordnung = new Map<number, number>();
  const rels = [...(store.entityIndex.byType.get('IFCRELASSOCIATESMATERIAL') ?? store.entityIndex.byType.get('IfcRelAssociatesMaterial') ?? [])].sort((a, b) => a - b);
  for (const r of rels) {
    const a = roh(r);
    const mat = a[5];
    if (typeof mat !== 'number') continue;
    for (const el of refs(a[4])) zuordnung.set(el, mat);
  }
  const out = new Map<string, Schicht[]>();
  for (const [el, usage] of zuordnung) {
    let ls: number | null = null, positiv = false;
    if (typ(usage) === 'IFCMATERIALLAYERSETUSAGE') {
      const u = roh(usage);
      ls = typeof u[0] === 'number' ? u[0] : null;
      positiv = enumWert(u[2]) === 'POSITIVE';
    } else if (typ(usage) === 'IFCMATERIALLAYERSET') ls = usage;
    if (ls === null) continue;
    const ebenen = refs(roh(ls)[0]);
    if (!ebenen.length) continue;
    const sch = ebenen.map((l) => {
      const a = roh(l);  // IfcMaterialLayer: Material, LayerThickness, IsVentilated, Name, ...
      const m = typeof a[0] === 'number' ? text(roh(a[0])[0]) : '';
      return { name: `${text(a[3])} ${m}`.trim(), dicke: typeof a[1] === 'number' ? a[1] : 0 };
    });
    if (positiv) sch.reverse();
    const gid = store.entities.getGlobalId(el);
    if (gid) out.set(gid, sch);
  }
  return out;
}

/** geo3d.rezept_elemente: GUIDs, die ein Rezept anfordert, und die Gruppen-Tripel (als Liste; der Aufrufer schreibt sie) */
export async function rezeptElemente(o: { engine: MessEngine; store: Store; df: Fabrik; onto: Store; praefixe: Record<string, string> })
  : Promise<{ gids: Set<string>; tripel: Array<[Term, Term, Term]> }> {
  const { df } = o;
  const N = (v: string) => df.namedNode(v);
  const PF = Object.entries({ ...o.praefixe, ...PFX }).map(([p, n]) => `PREFIX ${p}: <${n}>\n`).join('');
  const hinweise = new Set([...o.onto.match(null, N(IVHBA + 'hinweis'), null)].map((q) => q.object.value));
  const gebaeude = [...o.store.match(null, N(RDF + 'type'), N(BOT + 'Building'))].map((q) => q.subject.value);
  const gids = new Set<string>(), tripel: Array<[Term, Term, Term]> = [];
  for (const q of o.onto.match(null, N(IVHBA + 'elemente'), null)) {
    if (hinweise.has(q.subject.value)) continue;
    for (const b of gebaeude) {
      const text = PF + q.object.value.split('$this').join('?this') + `\nVALUES ?this { <${b}> }`;
      const rows = await (await o.engine.queryBindings(text, { sources: [o.store] })).toArray();
      const erste = text.slice(text.search(/\bSELECT\b/i)).match(/\?(\w+)/)![1];
      const es = rows.map((r) => r.get(erste)).filter((t): t is Term => !!t && t.termType === 'NamedNode');
      for (const e of es) gids.add(e.value.slice(e.value.lastIndexOf(':') + 1));
      if (q.subject.termType === 'NamedNode') {
        const gk = N(`urn:gruppe:${q.subject.value.slice(q.subject.value.lastIndexOf('#') + 1)}:${b.slice(b.lastIndexOf(':') + 1)}`);
        tripel.push([gk, N(IVHBA + 'gruppe'), q.subject], [gk, N(IVHBA + 'von'), N(b)]);
        for (const e of es) tripel.push([e, N(IVHBA + 'inGruppe'), gk]);
      }
    }
  }
  return { gids, tripel };
}

/** Schreibt Gruppen, Geometrie (nur angeforderte Elemente mit Netz) und Schichten in den Store; gibt Zahlen zurück */
export async function materialisiere(o: {
  engine: MessEngine; store: Store; df: Fabrik; onto: Store; praefixe: Record<string, string>;
  netze: Map<string, Netz>; schichten?: Map<string, Schicht[]>;
}): Promise<{ elemente: number; mitGeometrie: number; dreiecke: number; ms: number }> {
  const t0 = performance.now();
  const { df, store } = o;
  const N = (v: string) => df.namedNode(v);
  const { gids, tripel } = await rezeptElemente(o);
  for (const [s, p, x] of tripel) store.addQuad(df.quad(s, p, x));
  let mit = 0, dreiecke = 0;
  for (const [gid, n] of o.netze) {
    if (!gids.has(gid)) continue;
    const g = N(`urn:skolem:geometrie:${gid}`);
    store.addQuad(df.quad(N('urn:ifc:' + gid), N(GEO + 'hasGeometry'), g));
    store.addQuad(df.quad(g, N(GEO + 'asWKT'), df.literal(tinWkt(n), N(GEO + 'wktLiteral'))));
    mit++; dreiecke += n.F.length / 3;
  }
  for (const [gid, sch] of o.schichten ?? []) {
    sch.forEach((s, i) => {
      const b = N(`urn:skolem:schicht:${gid}:${i + 1}`);
      store.addQuad(df.quad(N('urn:ifc:' + gid), N(IFCM + 'schicht'), b));
      store.addQuad(df.quad(b, N(IFCM + 'vonOben'), df.literal(String(i + 1), N(XSD + 'integer'))));
      store.addQuad(df.quad(b, N(IFCM + 'vonUnten'), df.literal(String(sch.length - i), N(XSD + 'integer'))));
      store.addQuad(df.quad(b, N(IFCM + 'name'), df.literal(s.name)));
      store.addQuad(df.quad(b, N(IFCM + 'dicke'), df.literal(pyRepr(s.dicke), N(XSD + 'double'))));
    });
  }
  return { elemente: gids.size, mitGeometrie: mit, dreiecke, ms: performance.now() - t0 };
}
