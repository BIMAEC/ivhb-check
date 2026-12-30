/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// Schreibt die Lizenztexte aller Pakete, die der Viewer zur Laufzeit braucht, in eine Textdatei für die Webseite.
// Aufruf im Ordner von ifc-lite, nach pnpm install: node tools/pages/drittlizenzen.mjs <Zieldatei>
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ziel = process.argv[2];
if (!ziel) throw new Error('Zieldatei fehlt');
const lies = (f) => JSON.parse(readFileSync(f, 'utf8'));
const pakete = new Map();

function finde(ordner, name) {
  for (let o = ordner; ; o = path.dirname(o)) {
    const f = path.join(o, 'node_modules', name, 'package.json');
    if (existsSync(f)) return path.dirname(realpathSync(f));
    if (o === path.dirname(o)) return null;
  }
}
const fehlt = new Set();
function gehe(ordner, namen, optional) {
  for (const name of namen) {
    const o = finde(ordner, name);
    if (!o) { if (!optional) fehlt.add(name); continue; }
    if (pakete.has(o)) continue;
    const j = lies(path.join(o, 'package.json'));
    pakete.set(o, j);
    gehe(o, Object.keys(j.dependencies ?? {}), false);
    gehe(o, Object.keys(j.optionalDependencies ?? {}), true);
  }
}
gehe(path.resolve('apps/viewer'), Object.keys(lies('apps/viewer/package.json').dependencies), false);
if (fehlt.size) throw new Error('Nicht installiert: ' + [...fehlt].join(', '));

const lizenz = (j) => (typeof j.license === 'object' ? j.license?.type : j.license) ?? (j.licenses ?? []).map((l) => l.type).join(' OR ');
const texte = (o) => readdirSync(o).filter((n) => /^(licen[cs]e|copying|notice|ofl)/i.test(n) && !/\.(js|ts|json)$/i.test(n)).sort()
  .map((n) => { try { return readFileSync(path.join(o, n), 'utf8').replaceAll('\r\n', '\n').trim(); } catch { return ''; } }).filter(Boolean);
const autor = (j) => (typeof j.author === 'object' ? j.author?.name : j.author) ?? '';
const quelle = (j) => ((typeof j.repository === 'object' ? j.repository?.url : j.repository) ?? j.homepage ?? '').replace(/^git\+/, '');

// Eigene Pakete von ifc-lite stehen unter MPL-2.0 (LICENSE-MPL-2.0.txt daneben)
const dritte = [...pakete].filter(([, j]) => !j.name.startsWith('@ifc-lite/')).sort(([, a], [, b]) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const standard = (l) => 'Das Paket enthält keinen eigenen Lizenztext.' + (/\bMIT\b/.test(l) ? ` Standardtext der MIT-Lizenz:\n\n${MIT}`
  : ` Standardtext: https://spdx.org/licenses/${{ FreeBSD: 'BSD-2-Clause-FreeBSD' }[l] ?? (l || '')}`);
const linie = '='.repeat(80);
const teile = [`IVHB-Check: Lizenzen der Drittpakete
Beim Bauen erzeugt. Aufgeführt sind alle Pakete, die der Viewer zur Laufzeit braucht oder mitbringt.
IVHB-Check und ifc-lite (LTplus AG und Mitwirkende) stehen unter der Mozilla Public License 2.0, siehe LICENSE-MPL-2.0.txt.
Quellcode: https://github.com/BIMAEC/ivhb-check und https://github.com/LTplus-AG/ifc-lite

Teil 1: npm-Pakete (${dritte.length})
Teil 2: Schriften
Teil 3: Bestandteile der WebAssembly-Module (Rust und C++)`];
const ohneText = [];
for (const [o, j] of dritte) {
  const t = texte(o);
  if (!t.length) ohneText.push(`${j.name}@${j.version} (${lizenz(j) || 'keine Angabe'})`);
  teile.push([linie, `${j.name} ${j.version}`, `Lizenz: ${lizenz(j) || 'keine Angabe im Paket'}`, autor(j) && `Autor: ${autor(j)}`, quelle(j) && `Quelle: ${quelle(j)}`, '',
    t.length ? t.join('\n\n') : standard(lizenz(j))].filter((z) => z !== false && z !== undefined).join('\n'));
}
const schriften = 'apps/viewer/public/richtlinie/3d/vendor/ifclite-brand/fonts';
for (const n of readdirSync(schriften).filter((x) => x.startsWith('OFL'))) teile.push(`${linie}\nSchrift: ${n.slice(4, -4)}\n\n${readFileSync(path.join(schriften, n), 'utf8').trim()}`);
teile.push(`${linie}\n${readFileSync('licenses/retained/THIRD_PARTY_NOTICES.txt', 'utf8').trim()}`);
writeFileSync(ziel, teile.join('\n\n') + '\n');
console.log(`${dritte.length} Pakete, ${ohneText.length} ohne eigenen Lizenztext: ${ohneText.join(', ')}`);
