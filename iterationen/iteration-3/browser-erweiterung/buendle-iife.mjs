/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// EXT.1 (Machbarkeitsprobe, nur Messung): Bündel für die QuickJS-Sandbox von ifc-lite. Einstiegsdateien einer Erweiterung kennen
// kein import/export, darum dasselbe Bündel wie test/browser/buendle.mjs (Eintrag pakete/baurecht/test/browser/eintrag.mjs),
// aber als IIFE mit globalName. Zweites Bündel «regelteil»: nur das reine JS ohne WASM (n3, shacl-engine, rdf-ext), für die eine Regel.
// Aufruf: node tools/ext1/buendle-iife.mjs <aus-ordner>   (IFCLITE_DIR, PRUEF_WERKZEUGE wie buendle.mjs)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const LITE = process.env.IFCLITE_DIR ?? '<lokal>/worktrees/ts-kontext-kern';
const WZ = process.env.PRUEF_WERKZEUGE ?? '<lokal>/werkzeuge';
const [aus = '<lokal>/daten/tsi/ext1'] = process.argv.slice(2);
const esbuild = await import(pathToFileURL(path.join(LITE, 'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/lib/main.js')).href);
const KERN = path.resolve(import.meta.dirname, '../../pakete/baurecht');
fs.mkdirSync(aus, { recursive: true });
const gemeinsam = {
  bundle: true, format: 'iife', platform: 'browser', target: 'es2020', minify: true, logLevel: 'silent', logLimit: 0,
  nodePaths: [path.join(WZ, 'shacl-npm/node_modules'), path.join(WZ, 'oxigraph-npm/node_modules')],
  alias: { ...Object.fromEntries(['parser', 'data', 'geometry', 'wasm'].map((p) => [`@ifc-lite/${p}`, path.join(LITE, 'packages', p)])),
    'traqula-algebra-cjs': path.join(WZ, 'shacl-npm/node_modules/@traqula/algebra-transformations-1-1/dist/cjs/lib/index.js') },
  loader: { '.wasm': 'file' }, external: ['laz-perf', 'laz-perf/*'],
  // Vorspann: was der Sandbox fehlt (tools/ext1/shims.js)
  banner: { js: fs.readFileSync(path.join(import.meta.dirname, 'shims.js'), 'utf8') },
};
const regelteil = path.join(aus, 'regelteil-eintrag.mjs');
fs.writeFileSync(regelteil, [
  "import n3m from 'n3';",
  "import { Validator } from 'shacl-engine';",
  "import rdf from 'rdf-ext';",
  'export const n3 = n3m.default ?? n3m;',
  'export { Validator, rdf };',
].join('\n'));
const ergebnis = {};
const GLOBAL = { kern: 'Kern', regelteil: 'Regelteil', regelkette: 'Regelkette' };
for (const [name, eintrag] of [['kern', path.join(KERN, 'test/browser/eintrag.mjs')], ['regelteil', regelteil], ['regelkette', path.join(import.meta.dirname, 'regelkette-eintrag.mjs')]]) {
  const datei = path.join(aus, `${name}.iife.js`);
  const r = await esbuild.build({ ...gemeinsam, entryPoints: [eintrag], outfile: datei, globalName: GLOBAL[name] })
    .catch((e) => ({ fehler: e.errors.map((f) => `${f.location?.file}:${f.location?.line} ${f.text}`) }));
  if (r.fehler) { ergebnis[name] = { fehler: r.fehler.slice(0, 10) }; continue; }
  const b = fs.readFileSync(datei);
  ergebnis[name] = { datei, bytes: b.length, gzip: zlib.gzipSync(b, { level: 9 }).length, warnungen: r.warnings.length };
}
ergebnis.esbuild = esbuild.version;
console.log(JSON.stringify(ergebnis, null, 1));
fs.writeFileSync(path.join(aus, 'buendel.json'), JSON.stringify(ergebnis, null, 1));
