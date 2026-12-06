/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// HISTORISCH (TST.7, Entscheid Projektteam 04.12.2026, vorläufig): Iteration 2, alter M0-Satz ohne SIA 416 (it2), Referenz Python
// (seit D67 nicht mehr gemessen). Nicht mehr Massstab; die Testgrundlage ist test/testmodelle.mjs (docs/tst7.md). Nicht umgestellt.
// TS.I10: ein Befehl für die Merge-Prüfung. Er rechnet V1 und V2 auf allen Modellen gegen Python (python-referenz):
// lauf.mjs (die CLI je Modell, V1 und V2 gleichzeitig), danach fokus.py (gekippt, fehlt, Hinweise; TS.MG8: gleich in der Schranke D12, Grenzfälle).
// Ausgabe: eine Zeile (V1 | V2 | OK). Exit 1, sobald ein Urteil kippt oder ein Lauf scheitert. Dauer rund 4 bis 5 min.
// Aufruf (aus pakete/baurecht): node test/kette/vergleich-30.mjs [aus-Ordner] [--vorhanden] [--b]
//   --b (TS.I15): dazu Variante B auf allen Modellen (test/soll/b-30.mjs, nur Replay der Atlas-Antworten), verglichen mit dem Stand
//       test/soll/b-30.json (Urteile, Zustände, Hash der Zonendatei je Modell); Exit 1, wenn ein Modell anders ist oder scheitert.
//   env REFERENZ (Vorgabe <lokal>/daten/py-d7-d4/referenz), TSR (<lokal>/daten/py-d7-d4/tsr), KONTEXTE (<lokal>/daten/tsk/kontext2),
//       IFCS (experiments/testmodelle/it2 im Projektablage-Checkout; im Worktree liegen die IFC nicht), PYTHON (<lokal>/werkzeuge/pruefarchitektur-venv/Scripts/python.exe)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const HIER = import.meta.dirname;
// TS.MG7: Vorgabe ist der Python-Korpus mit D4, D6, D7 (py-d7-d4 2b86947)
const REF = process.env.REFERENZ ?? '<lokal>/daten/py-d7-d4/referenz';
const TSR = process.env.TSR ?? '<lokal>/daten/py-d7-d4/tsr';
const KONTEXTE = process.env.KONTEXTE ?? '<lokal>/daten/tsk/kontext2';
const IFCS = process.env.IFCS ?? '<lokal>/pruefung/experiments/testmodelle/it2';
const PY = process.env.PYTHON ?? '<lokal>/werkzeuge/pruefarchitektur-venv/Scripts/python.exe';
const AUS = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? `<lokal>/daten/tsi/vergleich-30/${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
const M0 = 'EFH_M0_bassersdorf';
// TS.I17: die Ontologie (Rezepte, Regeln) kommt aus diesem Branch, nicht aus python-referenz (env ONTOLOGIE); Python-Urteile und
// Messgraphen bleiben aus REFERENZ. Bis TS.I17 waren beide gleich.
const ONTOLOGIE = process.env.ONTOLOGIE ?? path.resolve(HIER, '..', '..', '..', '..', 'ontologie', 'zielbild');

const lauf = (weg) => new Promise((ok) => {
  const aus = path.join(AUS, weg);
  const p = spawn(process.execPath, [path.join(HIER, 'lauf.mjs'), IFCS, KONTEXTE, aus], {
    env: { ...process.env, KETTE_MESSEN: weg, REFERENZ: REF, TSR, ONTOLOGIE }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; });
  p.on('close', (code) => { fs.mkdirSync(aus, { recursive: true }); fs.writeFileSync(path.join(aus, 'lauf.log'), log, 'utf8'); ok({ weg, aus, code }); });
});

const t0 = performance.now();
// --vorhanden: die Läufe in <aus-Ordner> nicht neu rechnen, nur vergleichen
const VORHANDEN = process.argv.includes('--vorhanden');
const B = process.argv.includes('--b');
const laufB = () => new Promise((ok) => {   // B gleichzeitig mit V1 und V2
  const p = spawn(process.execPath, [path.join(HIER, '..', 'soll', 'b-30.mjs'), path.join(AUS, 'b'), '--gegen', path.join(HIER, '..', 'soll', 'b-30.json')],
    { env: { ...process.env, REFERENZ: REF, KONTEXTE, IFCS, ONTOLOGIE }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; });
  p.on('close', (code) => {   // letzte Zeile von b-30.mjs ohne « | OK (… s, Ordner)»
    const l = log.trim().split(String.fromCharCode(10)).pop() ?? '';
    ok({ code, zeile: l.includes(' | ') ? l.slice(0, l.lastIndexOf(' | ')) : 'B FEHLER ' + l });
  });
});
const bLauf = B ? laufB() : undefined;
const laeufe = VORHANDEN ? ['v1', 'v2'].map((weg) => ({ weg, aus: path.join(AUS, weg), code: 0 })) : await Promise.all([lauf('v1'), lauf('v2')]);
let schlecht = false;
const zeilen = [];
for (const { weg, aus, code } of laeufe) {
  const l = JSON.parse(fs.readFileSync(path.join(aus, 'lauf.json'), 'utf8'));
  const n = Object.keys(l).length, ok = Object.values(l).filter((x) => x.ok).length;
  const f = path.join(aus, 'fokus.json');
  execFileSync(PY, ['-I', '-X', 'utf8', path.join(HIER, 'fokus.py'), REF, aus, f], { stdio: 'ignore' });
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const z = j.zugeordnet, g = j.gekippt.zugeordnet;
  const m0 = l[M0]?.zeiten?.pruefe;
  // Exit 1 nur, wenn ein Urteil kippt oder ein Lauf scheitert. «fehlend» und «mehr» werden gezeigt, aber
  // nicht gewertet: bekannt ist 1/1 in V2 (Kleinbaute M4 bassersdorf, Seite 2 statt 4, TS.I8; Mindestfläche als Stufe-2-Frage).
  if (code !== 0 || ok !== n || g > 0) schlecht = true;
  zeilen.push(`${weg.toUpperCase()} ${ok}/${n} Modelle: Urteile gleich ${z.zeichengleich}/${j.urteile_py}, in Schranke D12 ${z.gleich_schranke}/${j.urteile_py}, Grenzfall ${z.grenzfall_ts}, gekippt ${g}, fehlend ${z.fehlt}, mehr ${z.mehr},`
    + ` Hinweise ${z.hinweise_gleich}/${z.hinweise_py}, M0 ${m0 === undefined ? '-' : Math.round(m0) + ' ms'}`);
}
if (bLauf) { const b = await bLauf; zeilen.push(b.zeile); if (b.code !== 0) schlecht = true; }
console.log(`${zeilen.join(' | ')} | ${schlecht ? 'NICHT OK' : 'OK'} (${Math.round((performance.now() - t0) / 1000)} s, ${AUS})`);
process.exit(schlecht ? 1 : 0);
