/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// EXT.1 (Machbarkeitsprobe, nur Messung): Eingang der Regeln R0–R3 eines Modells aufzeichnen, für den Lauf in der QuickJS-Sandbox.
// Wie cli/pruefe.mjs mit --kontext (gleiche Werkzeuge, gleiche Netze, gleicher Kern); der Regelmotor wird nur umhüllt: beim ersten
// Aufruf schreibt die Hülle den Graphen (Ontologie + Prüfeingang, Zahlen kanonisch) als N-Triples. Danach läuft die Prüfung normal
// weiter; das Paket (Urteile) dient als Vergleich. Prüflogik unverändert.
// Aufruf (in pakete/baurecht): node ../../tools/ext1/regeleingang.mjs <ifc> <kontext.json> <aus-ordner> [--ifclite <viewer>]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = process.argv.slice(2);
const i = arg.indexOf('--ifclite');
const LITE = i >= 0 ? arg.splice(i, 2)[1] : process.env.IFCLITE_DIR ?? '<lokal>/worktrees/ts-kontext-kern';
const [ifc, kontextDatei, aus] = arg;
const KERN = path.resolve(import.meta.dirname, '../../pakete/baurecht');
const imp = (p) => import(pathToFileURL(p).href);
const kern = await imp(path.join(KERN, 'src/index.ts'));
const U = await imp(path.join(KERN, 'cli/umgebung.mjs'));
const P = await imp(path.join(LITE, 'packages/parser/dist/index.js'));
const D = await imp(path.join(LITE, 'packages/data/dist/index.js'));
const G = await imp(path.join(LITE, 'packages/geometry/dist/index.js'));
const W = await imp(path.join(LITE, 'packages/wasm/pkg/ifc-lite.js'));
W.initSync({ module: fs.readFileSync(path.join(LITE, 'packages/wasm/pkg/ifc-lite_bg.wasm')) });
const werkzeuge = await U.ladeWerkzeuge(kern);
const messen = await U.ladeMessen(kern);
const N3 = werkzeuge.n3;

// Hülle um den Regelmotor: den Graphen beim ersten Aufruf festhalten, die Abfragen der Regeln zählen
fs.mkdirSync(aus, { recursive: true });
const innen = werkzeuge.motor;
let erster = true, regeln = 0;
werkzeuge.motor = {
  ...innen,
  queryQuads: async (q, ctx) => {
    if (erster) {
      erster = false;
      const g = ctx.sources[0];
      const w = new N3.Writer({ format: 'N-Triples' });
      fs.writeFileSync(path.join(aus, 'regeleingang.nt'), w.quadsToString(g.getQuads(null, null, null, null)));
    }
    regeln++;
    return innen.queryQuads(q, ctx);
  },
  hinzu: innen.hinzu?.bind(innen),
  freigeben: innen.freigeben?.bind(innen),
};

const bytes = new Uint8Array(fs.readFileSync(ifc));
const { terrain: tin, quellen, ...rest } = JSON.parse(fs.readFileSync(kontextDatei, 'utf8'));
const kontext = {
  ...rest, ontologie: U.leseOntologie(), wasm: W, werkzeuge,
  messen: { engine: messen.engine, ox: messen.ox, geo3dTtl: messen.geo3dTtl,
    netze: async () => { const gp = new G.GeometryProcessor(); try { await gp.init(); const r = await gp.process(bytes); return { netze: r.meshes, koordinaten: r.coordinateInfo }; } finally { gp.dispose?.(); } } },
  terrain: async () => tin,
  ifclite: { ...P, RelationshipType: D.RelationshipType }, rdf: { fabrik: N3.DataFactory, Store: N3.Store },
};
const log = console.log; console.log = () => {};
const paket = await kern.pruefe(bytes, kontext, {});
console.log = log;
const { graph, ...json } = paket;
fs.writeFileSync(path.join(aus, 'paket-cli-weg.json'), JSON.stringify(json, null, 1));
const n = fs.readFileSync(path.join(aus, 'regeleingang.nt'), 'utf8').split('\n').filter(Boolean).length;
console.log(JSON.stringify({ regeleingang_tripel: n, regelaufrufe: regeln, urteile: paket.urteile.length,
  verletzt: paket.urteile.filter((u) => u.verletzt).length, hinweise: paket.hinweise.length, shacl: paket.shacl, schritte_regeln_shacl: paket.schritte.regeln_shacl }));
