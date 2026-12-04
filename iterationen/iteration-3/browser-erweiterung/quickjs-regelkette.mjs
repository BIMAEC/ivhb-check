/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// EXT.1 (Machbarkeitsprobe, nur Messung): Regeln R0–R3 und Paket lesen in der QuickJS-Sandbox von ifc-lite, auf dem Regeleingang
// eines Modells (tools/ext1/regeleingang.mjs). Dasselbe Bündel (regelkette.iife.js, Comunica als Regelmotor) läuft zum Vergleich in
// Node (V8). Verglichen werden die Urteile (Mass, Fokus, Ist, Grenze, verletzt) mit dem CLI-Paket; gemessen Zeit und Speicher.
// Aufruf: node tools/ext1/quickjs-regelkette.mjs <ordner> <cli-paket.json> [--speicher-mb=N] [--zeit-s=N] [--nur-node]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LITE = process.env.IFCLITE_DIR ?? '<lokal>/worktrees/ts-kontext-kern';
const frei = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (n, v) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? v);
const [ordner = '<lokal>/daten/tsi/ext1', paketDatei = '<lokal>/daten/tsi/ids2/m0-cli.json'] = frei;
const mb = opt('speicher-mb', 64), zeitS = opt('zeit-s', 30);
const WURZEL = path.resolve(import.meta.dirname, '../..');
const { ONTO_DATEIEN } = await import(pathToFileURL(path.join(WURZEL, 'pakete/baurecht/cli/umgebung.mjs')).href);
const texte = ONTO_DATEIEN.map((n) => fs.readFileSync(path.join(WURZEL, 'ontologie/zielbild', n), 'utf8'));
const nt = fs.readFileSync(path.join(ordner, 'regeleingang.nt'), 'utf8');
const buendel = fs.readFileSync(path.join(ordner, 'regelkette.iife.js'), 'utf8');
const cli = JSON.parse(fs.readFileSync(paketDatei, 'utf8'));

// derselbe Ablauf wie pruefeStore nach dem Prüfeingang (src/index.ts): pruefeGraph auf dem Graphen, dann lesePaket
const ablauf = `
  (async () => {
    const R = Regelkette, w = R.werkzeuge(), t0 = Date.now();
    const onto = R.ladeOntologie(w, TEXTE);
    const t1 = Date.now();
    const g = new w.n3.Store(new w.n3.Parser({ format: 'N-Triples' }).parse(NT));
    const t2 = Date.now();
    const p = await R.pruefeGraph(w, g, onto.regeln, onto.formen);
    const t3 = Date.now();
    const e = R.lesePaket(w.n3.DataFactory, p.graph, p.ergebnisse.map((r) => r.fokus));
    return JSON.stringify({ urteile: e.urteile, hinweise: e.hinweise.length, shacl: { conforms: p.conforms, meldungen: p.ergebnisse.length },
      tripel: p.graph.size, ms: { ontologie: t1 - t0, eingang: t2 - t1, regeln_shacl: t3 - t2, paket: Date.now() - t3 } });
  })()`;
const zeile = (u) => [u.mass, u.fokus, u.ist, u.grenze, u.verletzt].join('|');
const vergleich = (r) => {
  const a = new Set(cli.urteile.map(zeile)), b = new Set(r.urteile.map(zeile));
  return { urteile: r.urteile.length, verletzt: r.urteile.filter((u) => u.verletzt).length, hinweise: r.hinweise, shacl: r.shacl, tripel: r.tripel,
    gleich_wie_cli: `${[...a].filter((x) => b.has(x)).length}/${a.size}`, nur_cli: [...a].filter((x) => !b.has(x)).slice(0, 5), nur_hier: [...b].filter((x) => !a.has(x)).slice(0, 5), ms: r.ms };
};
const ergebnis = { bundle_bytes: Buffer.byteLength(buendel), regeleingang_tripel: nt.split('\n').filter(Boolean).length,
  cli: { urteile: cli.urteile.length, verletzt: cli.urteile.filter((u) => u.verletzt).length, hinweise: cli.hinweise.length, shacl: cli.shacl } };

// Node (V8), dasselbe Bündel
{
  const t = performance.now();
  const Regelkette = new Function(buendel + '\n;return Regelkette;')();
  const r = JSON.parse(await new Function('Regelkette', 'TEXTE', 'NT', 'return (' + ablauf + ');')(Regelkette, texte, nt));
  ergebnis.node = { ...vergleich(r), gesamt_ms: Math.round(performance.now() - t), heap_mb: Math.round(process.memoryUsage().heapUsed / 1e6) };
}
if (!process.argv.includes('--nur-node')) {
  const { createSandbox } = await import(pathToFileURL(path.join(LITE, 'packages/sandbox/dist/index.js')).href);
  const AUS = { model: false, query: false, viewer: false, mutate: false, lens: false, export: false, files: false, store: false, schedule: false, clash: false };
  const grenzen = { memoryBytes: mb * 1024 * 1024, timeoutMs: zeitS * 1000, maxStackBytes: 512 * 1024 };
  const sb = await createSandbox({}, { permissions: AUS, limits: grenzen });
  const speicher = () => Number((sb.runtime.dumpMemoryUsage().match(/memory used\s+\d+\s+(\d+)/) ?? [])[1] ?? NaN);
  const q = { grenzen };
  let t = performance.now();
  try {
    await sb.eval(buendel + '\n;void 0', { typescript: false, filename: 'regelkette.iife.js' });
    q.laden_ms = Math.round(performance.now() - t); q.laden_speicher_bytes = speicher();
    t = performance.now();
    const r = await sb.eval(`var TEXTE = ${JSON.stringify(texte)}; var NT = ${JSON.stringify(nt)};\n` + ablauf, { typescript: false, filename: 'ablauf.js' });
    q.ablauf_ms = Math.round(performance.now() - t); q.speicher_bytes = speicher();
    const p = r.value;
    if (p && p.type === 'fulfilled') Object.assign(q, vergleich(JSON.parse(p.value)));
    else q.fehler = JSON.stringify(p ?? r).slice(0, 500);
  } catch (e) {
    q.ablauf_ms = Math.round(performance.now() - t); q.fehler = String(e?.message ?? e).slice(0, 500);
    try { q.speicher_bytes = speicher(); } catch {}
  }
  // nach Speicher- oder Zeitüberlauf in einem Promise-Job bricht QuickJS beim Freigeben ab (ifc-lite#1922): festhalten, nicht abstürzen
  try { sb.dispose(); } catch (e) { q.freigeben_fehler = String(e?.message ?? e).slice(0, 160); }
  ergebnis.quickjs = q;
}
console.log(JSON.stringify(ergebnis, null, 1));
fs.writeFileSync(path.join(ordner, `regelkette-${mb}mb-${zeitS}s.json`), JSON.stringify(ergebnis, null, 1));
