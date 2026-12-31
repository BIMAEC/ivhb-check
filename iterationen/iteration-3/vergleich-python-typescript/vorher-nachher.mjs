/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// MAP.1: zwei Läufe von vergleich-30.mjs (--b) vergleichen, Paket für Paket: Urteile (mass, fokus, ist, grenze, verletzt), R3, Hinweise,
// Zustände, offen; dazu je Modell der Hash der Fakten (fakten/*.nt, Zeilen sortiert). Wege v1, v2 und b (b/pakete).
// Aufruf: node test/kette/vorher-nachher.mjs <vorher-Ordner> <nachher-Ordner> [--md <datei>]
// Exit 1, sobald ein Urteil, R3, Hinweis, Zustand oder offen verschieden ist.
import fs from 'node:fs';
import path from 'node:path';
import { ntHash as hash, ntZeilen } from '../nt-zeilen.mjs';   // CODE.1 M9

const [VOR, NACH] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mdI = process.argv.indexOf('--md');
const kanon = (x) => JSON.stringify(x, Object.keys(x ?? {}).sort());
const multimenge = (liste) => (liste ?? []).map((u) => (typeof u === 'object' && u ? JSON.stringify(Object.fromEntries(Object.entries(u).sort())) : JSON.stringify(u))).sort();
const TEILE = ['urteile', 'r3', 'hinweise', 'zustaende', 'offen'];
const zeilen = [];
let schlecht = false;
const summe = {};
for (const weg of ['v1', 'v2', 'b']) {
  const dv = path.join(VOR, weg, 'pakete'), dn = path.join(NACH, weg, 'pakete');
  if (!fs.existsSync(dv)) continue;
  const s = (summe[weg] = { modelle: 0, gleich: 0, urteile: 0, urteileGleich: 0, fehlt: [] });
  for (const f of fs.readdirSync(dv).filter((x) => x.endsWith('.json')).sort()) {
    s.modelle++;
    if (!fs.existsSync(path.join(dn, f))) { s.fehlt.push(f); schlecht = true; continue; }
    const a = JSON.parse(fs.readFileSync(path.join(dv, f), 'utf8')), b = JSON.parse(fs.readFileSync(path.join(dn, f), 'utf8'));
    const ua = multimenge(a.urteile), ub = multimenge(b.urteile);
    s.urteile += ua.length;
    const rest = [...ub];
    for (const u of ua) { const i = rest.indexOf(u); if (i >= 0) { rest.splice(i, 1); s.urteileGleich++; } }
    const anders = TEILE.filter((t) => kanon(multimenge(a[t])) !== kanon(multimenge(b[t])));
    if (anders.length) { schlecht = true; zeilen.push(`${weg} ${f}: anders ${anders.join(', ')}`); } else s.gleich++;
  }
}
// Fakten-Hashes (V2: fakten/*.nt aus fakten.ts)
const fh = [];
const fv = path.join(VOR, 'v2', 'fakten'), fn = path.join(NACH, 'v2', 'fakten');
if (fs.existsSync(fv)) for (const f of fs.readdirSync(fv).filter((x) => x.endsWith('.nt')).sort()) {
  const n = (p) => ntZeilen(p).length;
  const nach = fs.existsSync(path.join(fn, f));
  fh.push(`| ${f.replace(/\.nt$/, '')} | ${hash(path.join(fv, f))} | ${nach ? hash(path.join(fn, f)) : '–'} | ${n(path.join(fv, f))} | ${nach ? n(path.join(fn, f)) : '–'} |`);
}
const kurz = Object.entries(summe).map(([w, s]) => `${w}: Pakete gleich ${s.gleich}/${s.modelle}, Urteile gleich ${s.urteileGleich}/${s.urteile}${s.fehlt.length ? `, fehlt ${s.fehlt.length}` : ''}`).join(' | ');
console.log(zeilen.join('\n'));
console.log(kurz + (schlecht ? ' | NICHT GLEICH' : ' | GLEICH'));
if (mdI >= 0) fs.writeFileSync(process.argv[mdI + 1], `# MAP.1 vorher/nachher (${VOR} -> ${NACH})\n\n${kurz}\n\n${zeilen.map((z) => '- ' + z).join('\n')}\n\n`
  + `## Fakten V2 je Modell (sha256 der sortierten N-Triples-Zeilen, 12 Zeichen; Anzahl Tripel)\n\n| Modell | Hash vorher | Hash nachher | Tripel vorher | Tripel nachher |\n|---|---|---|---:|---:|\n${fh.join('\n')}\n`, 'utf8');
process.exit(schlecht ? 1 : 0);
