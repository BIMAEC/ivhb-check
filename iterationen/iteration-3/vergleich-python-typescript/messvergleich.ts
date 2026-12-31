/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// TS.I Schritt 3: Messgraph der Kette (<lauf>/messgraph/<m>.nt) gegen experiments/runs/messwerte/<m>.ttl (python-referenz).
// Vergleich wie test/messen/v1.ts (TS.MG): Blank Nodes (ms:Messung, rdf:Statement) über ihre Eigenschaften, Zahlen nach Wert,
// Lauf-Angaben (ms:lauf_*) und prov:wasGeneratedBy weg. «Messwerte» = die ms:messung-Tripel, «Tripel» = alles.
// Aufruf: node test/kette/messvergleich.ts <python-referenz-Checkout> <lauf-aus> [aus.json]
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ref, lauf, ausDatei] = process.argv.slice(2);
const npm = (process.env.PRUEF_WERKZEUGE ?? '<lokal>/werkzeuge') + '/shacl-npm';
const n3m: any = await import(pathToFileURL(join(npm, 'node_modules/n3/lib/index.js')).href);
const N3 = n3m.default ?? n3m;
type T = { termType: string; value: string; datatype?: { value: string } };
type Q = { subject: T; predicate: T; object: T };
const MS = 'http://example.org/messdienst#';
const ZAHL = /XMLSchema#(double|decimal|integer|float)$/;
const lit = (t: T) => t.termType !== 'Literal' ? `<${t.value}>` : ZAHL.test(t.datatype?.value ?? '') ? `${Number(t.value)}^^zahl`
  : `"${t.value}"^^${t.datatype?.value ?? ''}`;
function kanonisch(qs: Q[]) {
  const aus = new Map<string, Q[]>();
  for (const q of qs) if (q.subject.termType === 'BlankNode') (aus.get(q.subject.value) ?? aus.set(q.subject.value, []).get(q.subject.value)!).push(q);
  const sig = (b: string) => '[' + (aus.get(b) ?? []).filter((q) => q.predicate.value !== 'http://www.w3.org/ns/prov#wasGeneratedBy')
    .map((q) => `${q.predicate.value.split(/[#/]/).pop()}=${lit(q.object)}`).sort().join(' ') + ']';
  const tripel = new Map<string, number>(), messungen = new Map<string, number>();
  const zaehl = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const q of qs) {
    if (q.subject.value.startsWith(MS + 'lauf_') || q.subject.termType === 'BlankNode') continue;
    const o = q.object.termType === 'BlankNode' ? sig(q.object.value) : lit(q.object);
    const k = `<${q.subject.value}> <${q.predicate.value}> ${o}`;
    zaehl(tripel, k);
    if (q.predicate.value === MS + 'messung') zaehl(messungen, k);
  }
  const verwiesen = new Set(qs.filter((q) => q.object.termType === 'BlankNode').map((q) => q.object.value));
  for (const b of aus.keys()) if (!verwiesen.has(b)) zaehl(tripel, 'Aussage ' + sig(b));
  return { tripel, messungen };
}
function vergleiche(a: Map<string, number>, b: Map<string, number>) {
  let gleich = 0, nurPy = 0, nurTs = 0; const bsp: string[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(k) ?? 0, y = b.get(k) ?? 0;
    gleich += Math.min(x, y); nurPy += Math.max(0, x - y); nurTs += Math.max(0, y - x);
    if (x !== y && bsp.length < 8) bsp.push(`${x > y ? 'nur py' : 'nur ts'} ${k.slice(0, 220)}`);
  }
  return { py: [...a.values()].reduce((s, x) => s + x, 0), gleich, nurPy, nurTs, bsp };
}
const summe = { messwerte: { py: 0, gleich: 0, nurPy: 0, nurTs: 0 }, tripel: { py: 0, gleich: 0, nurPy: 0, nurTs: 0 }, modelle_ganz_gleich: 0 };
const je: Record<string, unknown> = {};
for (const f of readdirSync(join(lauf, 'messgraph')).filter((d) => d.endsWith('.nt')).sort()) {
  const m = f.replace(/\.nt$/, '');
  const pfad = join(ref, 'experiments', 'runs', 'messwerte', m + '.ttl');
  if (!existsSync(pfad)) continue;
  const a = kanonisch(new N3.Parser().parse(readFileSync(pfad, 'utf8')));
  const b = kanonisch(new N3.Parser({ format: 'N-Triples' }).parse(readFileSync(join(lauf, 'messgraph', f), 'utf8')));
  const vm = vergleiche(a.messungen, b.messungen), vt = vergleiche(a.tripel, b.tripel);
  for (const [s, v] of [[summe.messwerte, vm], [summe.tripel, vt]] as const) { s.py += v.py; s.gleich += v.gleich; s.nurPy += v.nurPy; s.nurTs += v.nurTs; }
  if (vt.nurPy === 0 && vt.nurTs === 0) summe.modelle_ganz_gleich++;
  je[m] = { messwerte: vm, tripel: vt };
}
if (ausDatei) writeFileSync(ausDatei, JSON.stringify({ summe, je_modell: je }, null, 1), 'utf8');
console.log(JSON.stringify({ modelle: Object.keys(je).length, ...summe }));
