import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const npm = (process.env.PRUEF_WERKZEUGE ?? '<lokal>/werkzeuge') + '/shacl-npm';
const { QueryEngine } = await import(pathToFileURL(path.join(npm, 'node_modules/@comunica/query-sparql-rdfjs-lite/lib/index.js')).href);
const N3 = (await import(pathToFileURL(path.join(npm, 'node_modules/n3/lib/index.js')).href)).default;
const store = new N3.Store(new N3.Parser().parse(fs.readFileSync(process.argv[2], 'utf8')));
const rows = await (await new QueryEngine().queryBindings(fs.readFileSync(process.argv[3], 'utf8'), { sources: [store] })).toArray();
for (const b of rows) console.log([...b].map(([k, v]) => `${k.value}=${v.value}`).join(' '));
