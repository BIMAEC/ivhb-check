/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.I Schritt 3: Messen in der Kette, wie messwerte_sparql.schreibe_modell (Tag python-referenz):
 *   Eingang = Fakten (TS.F) + materialisiere (src/geometrie) + kontextAlsRdf (src/kontext) + Ontologie (ivhb.ttl, recht-zh.ttl
 *   als N-Triples, wie g3.ontologie_nt) → messe (src/messen, TS.MG) → Messgraph.
 * V1: statt des TS-Eingangs Pythons ein.nt (TS.R-Aufnahme: dieselben Tripel, die Oxigraph in schreibe_modell lädt).
 * Blank Nodes im Eingang werden zu IRIs (Comunica benennt Blank Nodes der Quelle in jeder Abfrage neu).
 */
import { geo3d, vorbelege, leereZwischenspeicher } from '../geo3d.ts';
import type { Wasm2D } from '../ebene.ts';
import { messe, type MessEngine, type MessFabrik, type Messgraph } from '../messen/messe.ts';
import type { Store as RezeptStore } from '../rezepte/laeufer.ts';
import { materialisiere, rezeptElemente, gebaeudeIris, type Quad, type MusterStore } from '../geometrie/index.ts';
import { netzeAusLite, schichtenAusLite, karteAusLite, type LiteNetz, type LiteKoordinaten, type Karte } from '../geometrie/lite.ts';
import { oxigraphAuswahl, type OxAuswahlLib } from '../geometrie/auswahl.ts';
import { kontextAlsRdf, type KontextEingabe, type KontextEintrag } from '../kontext/index.ts';
import { ZUORDNUNG_VORGABE, zuordnungAusQuads } from '../kontext/zuordnung.ts';
import type { Lite, Store as LiteStore } from '../fakten/lite.ts';
import { beoNachIfc43 } from '../fakten/beo-ifc43.ts';
import { begriffe } from '../fakten/begriffe.ts';

/** Was die Hülle für das Messen mitgibt */
export interface MessWerkzeuge {
  /** Comunica mit den Angleichungen (cli/umgebung.mjs ladeComunica) für Regeln und Abfragen der Rezepte */
  engine: MessEngine;
  /** oxigraph für die Auswahl der Elemente (rezept_elemente) */
  ox: OxAuswahlLib;
  /** geo3d.ttl (zu ivhb.ttl, messung.ttl, ivhb-zh.ttl die Ontologie der Rezepte) */
  geo3dTtl: string;
  /** V2: Netze der Elemente von @ifc-lite/geometry (GeometryProcessor.process), Weltrahmen über coordinateInfo */
  netze?: () => Promise<{ netze: LiteNetz[]; koordinaten: LiteKoordinaten; karte?: Karte }>;
  /** V1: Pythons Eingang (ein.nt) statt Fakten + Geometrie + Kontext + Ontologie aus TS */
  eingang?: string;
  /** Tests: vorbelege prüft jede Geometrie gegen lies(text) und wirft bei einem Unterschied (TS.M4, pruefen = true) */
  vorbelegenPruefen?: boolean;
}

/** n3 (Teil): Parser, Store, Writer, DataFactory */
export interface N3Messen {
  DataFactory: MessFabrik & { quad(s: unknown, p: unknown, o: unknown): Quad };
  Parser: new (o?: { format?: string; baseIRI?: string }) => { parse(text: string, cb?: null, pf?: (p: string, n: { value: string }) => void): Quad[] };
  Store: new (qs?: Quad[]) => RezeptStore & MusterStore & { size: number };
  Writer: new (o?: { format?: string }) => { quadsToString(qs: Quad[]): string };
}

export interface MessAufruf {
  n3: N3Messen;
  lite: Lite;
  store: LiteStore;
  fakten: Quad[];
  kontext: KontextEingabe;
  ontologie: Array<{ name: string; turtle: string }>;
  werkzeuge: MessWerkzeuge;
  wasm: Wasm2D;
  terrain?: (umrisse: string[]) => Promise<string | { tin: string; hoehenbezug?: string[] }>;
  /** Nachbargebäude zu den Umrissen der Baukörper (Kontext.nachbarn, K1b); ersetzt kontext.geodienste.avGebaeude */
  nachbarn?: (umrisse: string[]) => Promise<{ avGebaeude: KontextEintrag[]; leer?: boolean; grund?: string }>;
  modell: string;
}

const STANDARD: Record<string, string> = {
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', rdfs: 'http://www.w3.org/2000/01/rdf-schema#', xsd: 'http://www.w3.org/2001/XMLSchema#',
  owl: 'http://www.w3.org/2002/07/owl#', sh: 'http://www.w3.org/ns/shacl#', geo: 'http://www.opengis.net/ont/geosparql#',
};
const RDF_TYP = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', IVHB_NS = 'http://example.org/ivhb#';
const jetzt = (): number => (globalThis as unknown as { performance: { now(): number } }).performance.now();

/** Messgraph eines Modells; schritte: Zeit je Teil in ms */
export async function messeModell(a: MessAufruf): Promise<{ messgraph: Messgraph; eingang: number; schritte: Record<string, number>; weg: 'v1' | 'v2'; nachbarnLeer?: string }> {
  const { n3, werkzeuge: w } = a;
  const df = n3.DataFactory;
  const schritte: Record<string, number> = {};
  // eine geo3d-Instanz je Prüfung: materialisiere legt seine Geometrien vor (TS.M4), am Ende geleert
  const F = geo3d(a.wasm);
  let t = jetzt();
  const lap = (k: string) => { const n = jetzt(); schritte[k] = n - t; t = n; };
  const text = (name: string) => a.ontologie.find((o) => o.name === name)?.turtle ?? '';
  // ONT.1 b (Schichtung): gemessen wird mit den Schichten 1–3 ohne Regeln: Begriffe (ivhb.ttl), Rezepte (messung.ttl), Zürcher Masse und
  // ihre Rezepte (ivhb-zh.ttl). Ontologie der Rezepte: diese + geo3d.ttl, mit ihren Präfixen (wie geo3d._ableitung_lesen)
  const mess = ['ivhb.ttl', 'messung.ttl', 'ivhb-zh.ttl'].map(text);
  const praefixe: Record<string, string> = { ...STANDARD };
  const ontoQ: Quad[] = [];
  for (const t2 of [...mess, w.geo3dTtl]) ontoQ.push(...new n3.Parser().parse(t2, null, (p, n) => { praefixe[p] = n.value; }));
  const onto = new n3.Store(ontoQ);
  // GEO.1 Schritt 2: die Zuordnung Ebene -> Rohfakt aus kontext.ttl; ohne die Datei (Viewer bis zur Übernahme) die gleiche Vorgabe
  const kt = text('kontext.ttl');
  const zuordnung = kt ? zuordnungAusQuads(new n3.Parser().parse(kt)) : ZUORDNUNG_VORGABE;
  lap('ontologie_rezepte');

  let eingang: Quad[];
  const weg = w.eingang !== undefined ? 'v1' : 'v2';
  if (w.eingang !== undefined) {
    // TS.MG7: Messparameter (ivhb:Messparameter) aus der Ontologie dieses Stands, nicht aus der Aufnahme. Pythons ein.nt trägt
    // die Ontologie von python-referenz; ein neuer Parameter (D4 MP_Schnitt_Flaeche_Min, D7 MP_Lotrecht_Kante) fehlt dort, und
    // jedes Rezept, das ihn liest, liefert in V1 keine Zeile. Alle Tripel dieser Parameter kommen darum aus den Messdateien und recht-zh.ttl.
    // MAP.1: Pythons ein.nt trägt BEO-Klassen (D26); über die Gleichsetzungstabelle auf ifc43
    const roh = beoNachIfc43(new n3.Parser({ format: 'N-Triples' }).parse(w.eingang), df);
    const oq = [...mess, text('recht-zh.ttl')].flatMap((x) => new n3.Parser().parse(x));
    const mp = new Set(oq.filter((q) => q.predicate.value === RDF_TYP && q.object.value === IVHB_NS + 'Messparameter').map((q) => q.subject.value));
    const istMp = (q: Quad) => q.subject.termType === 'NamedNode' && mp.has(q.subject.value);
    // MAP.3: ebenso die Einstellungen der Rezepte (ivhba:aufloesung) aus dieser Ontologie; die Rezepte lesen sie
    // aus dem Eingang, und seit D33 a hängt die Auflösung des lotrechten Grenzabstands an ivhba:grenzAbstandLotrecht (Aufnahme: ivhb:)
    const AUFL = 'http://example.org/ivhb-ableitung#aufloesung';
    const istAufl = (q: Quad) => q.predicate.value === AUFL;
    // MAP.2c (D31): Begriffe der Erkennung als rdf:type (src/fakten/begriffe.ts)
    eingang = [...roh.filter((q) => !istMp(q) && !istAufl(q)), ...begriffe(roh, df as never) as Quad[], ...oq.filter((q) => istMp(q) || istAufl(q))];
    lap('eingang_v1');
  } else {
    if (!w.netze) throw new Error('messen: weder netze (V2) noch eingang (V1)');
    // MAP.2c (D31): Begriffe der Erkennung als rdf:type, vor der Auswahl (die Auswahlen fragen nach den Begriffen)
    const fakten = [...a.fakten, ...begriffe(a.fakten, df as never) as Quad[]];
    const fstore = new n3.Store(fakten);
    const praefix = Object.entries(praefixe).map(([p, n]) => `PREFIX ${p}: <${n}>\n`).join('');
    const auswahl = oxigraphAuswahl(w.ox, new n3.Writer({ format: 'N-Triples' }).quadsToString(fakten));
    const { gids, gruppen } = await rezeptElemente(df, onto, praefix, gebaeudeIris(fstore, df), auswahl);
    auswahl.freigeben();
    lap('auswahl');
    const r = await w.netze();
    lap('netze');
    // ifc-lite wendet IfcMapConversion nicht an (TS.I6, K1/K2): hier wie baukasten.lade_netze
    const netze = netzeAusLite(r.netze, r.koordinaten, (id) => a.store.entities.getGlobalId(id), r.karte ?? karteAusLite(a.lite, a.store));
    const m = materialisiere(df, { netze, gids, gruppen, schichten: schichtenAusLite(a.lite, a.store),
      vorbelegen: (s, x) => vorbelege(F, s, x, w.vorbelegenPruefen ?? false) });
    lap('materialisiere');
    const k = kontextAlsRdf(df, a.nachbarn ? { ...a.kontext, geodienste: { ...a.kontext.geodienste, avGebaeude: [] } } : a.kontext, zuordnung);
    // g3.ontologie_nt(ABLEITUNG, RECHT_ZH): die Messdateien (oben) und recht-zh.ttl an die Fakten
    const o = [...mess, text('recht-zh.ttl')].flatMap((x) => new n3.Parser().parse(x));
    eingang = [...fakten, ...m.quads, ...k, ...o];
    lap('kontext_ontologie');
  }
  const sk = (x: { termType: string; value: string }) => (x.termType === 'BlankNode' ? df.namedNode('urn:skolem:ein:' + x.value) : x);
  const store = new n3.Store(eingang.map((q) => df.quad(sk(q.subject), q.predicate, sk(q.object))));
  // IfcBuilding in der Reihenfolge der Datei (Python: f.by_type)
  const gebaeude = [...(a.store.entityIndex.byType.get('IFCBUILDING') ?? [])].sort((x, y) => x - y).map((id) => 'urn:ifc:' + a.store.entities.getGlobalId(id));
  const direkt = { mitte2D: F.mitte2D, maxZ: F.maxZ, enthaelt2D: F.enthaelt2D, buendigLaenge: F.buendigLaenge };
  lap('messeingang');
  let messgraph: Messgraph, nachbarnLeer: string | undefined;
  // K1b: die Nachbargebäude als ivhba:AVGebaeude wie kontextAlsRdf, nach dem Messen der Umrisse
  const nachbarn = a.nachbarn && (async (umrisse: string[]) => {
    const r = await (a.nachbarn as NonNullable<MessAufruf['nachbarn']>)(umrisse);
    nachbarnLeer = r.leer ? r.grund ?? 'Geodienst lieferte keine Bodenbedeckung' : undefined;
    return kontextAlsRdf(df, { geodienste: { avGebaeude: r.avGebaeude } }, zuordnung) as never[];   // n3-Quads (df.quad mit Standardgraph)
  });
  try {
    messgraph = await messe({ engine: w.engine, store, df, onto, praefixe, funktionen: F, direkt, terrain: a.terrain, nachbarn, gebaeude, modell: a.modell });
  } finally { leereZwischenspeicher(F); }
  lap('messe');
  return { messgraph, eingang: store.size, schritte, weg, ...(nachbarnLeer ? { nachbarnLeer } : {}) };
}
