// Kandidat für den Browser: shacl-engine (npm), in Node. Gleiche Fixtures und Shapes wie run_pyshacl.py. Schreibt ergebnisse-shaclengine.json.
// Das Paket liegt ausserhalb von Git und Projektablage: SHACL_NPM_DIR (Standard <lokal>/werkzeuge\shacl-npm).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const npmDir = process.env.SHACL_NPM_DIR ?? '<lokal>/werkzeuge/shacl-npm';
// lade.mjs liegt im SHACL_NPM_DIR (Einrichtung: tools/shacl-sparql/README.md), damit die Pakete von dort aufgelöst werden.
const { Validator, sparql, rdf, ParserN3 } = await import(pathToFileURL(path.join(npmDir, 'lade.mjs')).href);
const { Readable } = await import('node:stream');
const version = JSON.parse(fs.readFileSync(path.join(npmDir, 'node_modules/shacl-engine/package.json'), 'utf8')).version;

const here = fileURLToPath(new URL('.', import.meta.url));
const root = path.resolve(here, '..', '..');
async function laden(datei) {
  const ds = rdf.dataset();
  const parser = new ParserN3({ factory: rdf });
  const quads = parser.import(Readable.from([fs.readFileSync(datei, 'utf8')]));
  for await (const q of quads) ds.add(q);
  return ds;
}
const SET = process.env.SET ?? '';
const spec = JSON.parse(fs.readFileSync(path.join(here, SET === 'echt' ? 'erwartet-echt.json' : 'erwartet.json'), 'utf8'));
const shapes = {
  sparql: await laden(path.join(here, 'shapes', 'pilot-sparql.ttl')),
  ...(SET === 'echt' ? {} : { kern: await laden(path.join(root, 'ontologie', 'ivhb-pruefregeln.ttl')) }),
};
const out = { engine: 'shacl-engine', version, faelle: {} };
for (const f of spec.faelle) {
  const data = await laden(path.join(here, SET === 'echt' ? 'fixtures-echt' : 'fixtures', (f.fixture ?? f.id) + '.ttl'));
  out.faelle[f.id] = {};
  for (const [modus, sg] of Object.entries(shapes)) {
    const t0 = performance.now();
    try {
      const v = new Validator(sg, { factory: rdf, ...(modus === 'sparql' ? { validations: sparql.validations, targetResolvers: sparql.targetResolvers } : {}) });
      const report = await v.validate({ dataset: data });
      const res = report.results.map((r) => ({
        focus: r.focusNode?.term?.value ?? '',
        shape: r.shape?.ptr?.term?.value ?? r.shape?.term?.value ?? '',
        severity: (r.severity?.value ?? '').split('#').pop(),
        path: r.path?.[0]?.predicates?.[0]?.value ?? '',
        message: (r.message ?? []).map((m) => m.value).join(' '),
      }));
      out.faelle[f.id][modus] = { results: res, ms: +(performance.now() - t0).toFixed(2) };
    } catch (e) {
      out.faelle[f.id][modus] = { fehler: `${e.name}: ${e.message}` };
    }
  }
}
fs.writeFileSync(path.join(here, `ergebnisse-shaclengine${SET === 'echt' ? '-echt' : ''}.json`), JSON.stringify(out, null, 1));
console.log('shacl-engine', version, 'Fälle', spec.faelle.length);
