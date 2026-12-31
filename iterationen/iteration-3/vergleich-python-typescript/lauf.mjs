/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// TS.K: ruft die CLI (cli/pruefe.mjs) je Modell als eigenen Prozess auf, wie ein Klick: die Zeit «wand» misst vom Start des
// Prozesses bis zu seinem Ende (mit Node-Start), die CLI selbst schreibt die Zeit je Teil ins Paket. Danach vergleicht
// test/kette/vergleich.py mit Python.
// Aufruf: node test/kette/lauf.mjs <ifc-Ordner> <kontext-Ordner> <aus> [Filter]  -> <aus>/pakete/<m>.json, <aus>/fakten/<m>.nt, <aus>/lauf.json
//   env REFERENZ=<Checkout von python-referenz>: Ontologie (ontologie/zielbild) und Python-Messgraph (experiments/runs/messwerte/<m>.ttl) von dort
//   env KETTE_MESSEN (TS.I Schritt 3): «python» (Vorgabe) = Messgraph von Python; «v2» = Messen in TS mit ifc-lite-Netzen;
//       «v1» = Messen in TS mit Pythons ein.nt aus TSR=<Ordner der TS.R-Aufnahme>/<m>/ein.nt. Mit v1/v2 schreibt die CLI
//       den Messgraphen nach <aus>/messgraph/<m>.nt
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [ifcs, kontexte, aus, filter = ''] = process.argv.slice(2);
const REF = process.env.REFERENZ;
const CLI = path.join(import.meta.dirname, '..', '..', 'cli', 'pruefe.mjs');
const MESSEN = process.env.KETTE_MESSEN ?? 'python';
for (const d of ['pakete', 'fakten', 'messgraph']) fs.mkdirSync(path.join(aus, d), { recursive: true });
const lauf = {};
for (const f of fs.readdirSync(ifcs).filter((d) => /^EFH_M\d_.*\.ifc$/.test(d) && d.includes(filter)).sort()) {
  const m = f.replace(/\.ifc$/, '');
  const t = performance.now();
  let ok = true, text = '';
  try {
    text = execFileSync(process.execPath, [CLI, path.join(ifcs, f), '--kontext', path.join(kontexte, m + '.json'),
      '--aus', path.join(aus, 'pakete', m + '.json'), '--fakten', path.join(aus, 'fakten', m + '.nt'),
      ...(process.env.ONTOLOGIE ? ['--ontologie', process.env.ONTOLOGIE] : REF ? ['--ontologie', path.join(REF, 'ontologie', 'zielbild')] : []),   // TS.I17: env ONTOLOGIE vor REFERENZ
      ...(REF && MESSEN === 'python' ? ['--messwerte', path.join(REF, 'experiments', 'runs', 'messwerte', m + '.ttl')] : []),
      ...(MESSEN !== 'python' ? ['--messgraph', path.join(aus, 'messgraph', m + '.nt')] : []),
      ...(MESSEN === 'v1' ? ['--eingang', path.join(process.env.TSR ?? '<lokal>/daten/tsr', m, 'ein.nt')] : [])], { encoding: 'utf8', maxBuffer: 1 << 26 });
  } catch (e) { ok = false; text = String(e.stdout ?? '') + String(e.stderr ?? e); }
  const wand = performance.now() - t;
  const p = ok ? JSON.parse(fs.readFileSync(path.join(aus, 'pakete', m + '.json'), 'utf8')) : null;
  lauf[m] = { ok, wand_ms: Math.round(wand), zeiten: p?.zeiten, offen: p?.offen };
  process.stdout.write(`${text.trim()} | wand ${Math.round(wand)} ms\n`);
}
fs.writeFileSync(path.join(aus, 'lauf.json'), JSON.stringify(lauf, null, 1), 'utf8');
