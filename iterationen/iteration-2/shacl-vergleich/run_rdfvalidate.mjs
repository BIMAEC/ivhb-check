// Heutiger Viewer-Stand: rdf-validate-shacl (Version aus dem Viewer) mit den Kern-Shapes. SPARQL-Shapes kann es nicht (README: «does not support SHACL-SPARQL»);
// sie werden hier nur versucht, damit das Verhalten (Fehler oder stilles Ignorieren) belegt ist. Schreibt ergebnisse-rdfvalidate.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = path.resolve(here, '..', '..');
const viewer = path.join(root, 'core', 'ifc-lite', 'apps', 'viewer');
const req = createRequire(path.join(viewer, 'x.js'));
const imp = async (p) => (await import(pathToFileURL(req.resolve(p)).href)).default;
const SHACLValidator = await imp('rdf-validate-shacl');
const rdf = await imp('@zazuko/env/web.js');
const N3 = await import(pathToFileURL(req.resolve('n3')).href);
const version = JSON.parse(fs.readFileSync(path.join(path.dirname(req.resolve('rdf-validate-shacl/package.json')), 'package.json'), 'utf8')).version;
const laden = (datei) => rdf.dataset(new N3.Parser().parse(fs.readFileSync(datei, 'utf8')));
const SET = process.env.SET ?? '';
const spec = JSON.parse(fs.readFileSync(path.join(here, SET === 'echt' ? 'erwartet-echt.json' : 'erwartet.json'), 'utf8'));
const shapes = { sparql: laden(path.join(here, 'shapes', 'pilot-sparql.ttl')), ...(SET === 'echt' ? {} : { kern: laden(path.join(root, 'ontologie', 'ivhb-pruefregeln.ttl')) }) };
const out = { engine: 'rdf-validate-shacl', version, faelle: {} };
for (const f of spec.faelle) {
  const data = laden(path.join(here, SET === 'echt' ? 'fixtures-echt' : 'fixtures', (f.fixture ?? f.id) + '.ttl'));
  out.faelle[f.id] = {};
  for (const [modus, sg] of Object.entries(shapes)) {
    const t0 = performance.now();
    try {
      const report = await new SHACLValidator(sg, { factory: rdf }).validate(data);
      const res = report.results.map((r) => ({
        focus: r.focusNode?.value ?? '', shape: r.sourceShape?.value ?? '', severity: (r.severity?.value ?? '').split('#').pop(),
        path: r.path?.value ?? '', message: (r.message ?? []).map((m) => m.value).join(' '),
      }));
      out.faelle[f.id][modus] = { results: res, ms: +(performance.now() - t0).toFixed(2) };
    } catch (e) {
      out.faelle[f.id][modus] = { fehler: `${e.name}: ${e.message}` };
    }
  }
}
fs.writeFileSync(path.join(here, `ergebnisse-rdfvalidate${SET === 'echt' ? '-echt' : ''}.json`), JSON.stringify(out, null, 1));
console.log('rdf-validate-shacl', version, 'Fälle', spec.faelle.length);
