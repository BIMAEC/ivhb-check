/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// TS.K: Handshake mit dem ifc-lite-MCP (stdio, --read-only) wie in der Skill ifc-lite-start, dann pruefe_baurecht und
// pruefpaket_lesen auf einem Modell. Der Server lädt @pruefung/baurecht über PRUEF_BAURECHT (src/index.ts dieses Pakets).
// Aufruf: node test/kette/mcp_handshake.mjs <viewer-checkout> <ifc> <kontext.json> [<messwerte.ttl>]
//   messwerte: Messgraph von Python (solange Messen in TS fehlt); wird nach tmp kopiert, weil der Server nur dort und im Arbeitsordner liest
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [viewer, ifc, kontext, messwerte] = process.argv.slice(2);
let messKopie;
if (messwerte) { messKopie = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tsk-mess-')), path.basename(messwerte)); fs.copyFileSync(messwerte, messKopie); }
const kern = path.resolve(import.meta.dirname, '..', '..', 'src', 'index.ts');
const t0 = performance.now();
// Ohne --allow: ifc-lite prüft --allow in loader.ts mit '/' als Trenner und lehnt unter Windows jedes Modell ab. Ohne --allow gelten
// Modellordner, Arbeitsordner und tmp als Wurzeln; darum läuft der Server im Ordner der Kontext-Datei.
const server = spawn(process.execPath, [path.join(viewer, 'packages/mcp/dist/cli.js'), path.resolve(ifc), '--read-only'],
  { cwd: path.dirname(path.resolve(kontext)), env: { ...process.env, PRUEF_BAURECHT: kern }, stdio: ['pipe', 'pipe', 'pipe'] });
let puffer = '';
const warte = new Map();
server.stdout.on('data', (d) => {
  puffer += d;
  let i;
  while ((i = puffer.indexOf('\n')) >= 0) {
    const zeile = puffer.slice(0, i).trim(); puffer = puffer.slice(i + 1);
    if (!zeile) continue;
    const msg = JSON.parse(zeile);
    if (msg.id !== undefined && warte.has(msg.id)) { warte.get(msg.id)(msg); warte.delete(msg.id); }
  }
});
let stderr = '';
server.stderr.on('data', (d) => { stderr += d; });
let nr = 0;
server.on('exit', (c) => { if (warte.size) { console.log('Server beendet, Code', c, '\n' + stderr.slice(-2000)); process.exit(1); } });
const rufe = (method, params) => new Promise((ok) => {
  const id = ++nr; warte.set(id, ok);
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
let fehler = 0;
const pruef = (ok, text) => { console.log(ok ? 'ok  ' : 'FEHL', text); if (!ok) fehler++; };

const init = await rufe('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ts-k-handshake', version: '1' } });
pruef(!!init.result?.serverInfo, `initialize: ${init.result?.serverInfo?.name} ${init.result?.serverInfo?.version}, ${Math.round(performance.now() - t0)} ms ab Start`);
server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
const liste = await rufe('tools/list', {});
const namen = (liste.result?.tools ?? []).map((t) => t.name);
pruef(namen.includes('pruefe_baurecht') && namen.includes('pruefpaket_lesen'), `tools/list: ${namen.length} Werkzeuge, pruefe_baurecht und pruefpaket_lesen dabei`);
pruef(!namen.some((n) => /^entity_(create|delete|update)|^mutate/.test(n)), 'read-only: keine ändernden Werkzeuge in der Liste');
const info = await rufe('tools/call', { name: 'model_info', arguments: {} });
pruef(!info.result?.isError, `model_info: ${info.result?.content?.[0]?.text}`);

let t = performance.now();
const p = await rufe('tools/call', { name: 'pruefe_baurecht', arguments: { kontext_pfad: path.resolve(kontext), ...(messKopie ? { messwerte_pfad: messKopie } : {}) } });
const msP = performance.now() - t;
pruef(!p.result?.isError, `pruefe_baurecht: ${p.result?.content?.[0]?.text} | Aufruf ${msP.toFixed(0)} ms`);
t = performance.now();
const l = await rufe('tools/call', { name: 'pruefpaket_lesen', arguments: { art: 'urteile', nur_verletzt: true } });
pruef(!l.result?.isError, `pruefpaket_lesen: ${l.result?.content?.[0]?.text} | ${(performance.now() - t).toFixed(0)} ms`);
const ohne = await rufe('tools/call', { name: 'pruefpaket_lesen', arguments: { art: 'unsinn' } });
pruef(ohne.result?.isError === true, `pruefpaket_lesen mit falscher art: Fehler wie erwartet`);
const z = p.result?.structuredContent ?? {};
console.log('Paket:', JSON.stringify({ urteile: z.urteile, verletzt: z.verletzt, r3: z.r3, hinweise: z.hinweise, zustaende: z.zustaende, shacl: z.shacl, offen: z.offen }));
console.log('Zusammenfassung:', JSON.stringify(p.result?.structuredContent?.kontext), JSON.stringify(p.result?.structuredContent?.schritte));
server.kill();
if (fehler) console.log('stderr des Servers:\n' + stderr.slice(-2000));
process.exit(fehler ? 1 : 0);
