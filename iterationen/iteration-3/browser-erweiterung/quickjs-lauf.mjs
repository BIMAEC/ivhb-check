/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// EXT.1 (Machbarkeitsprobe, nur Messung): Läuft der Prüfkern in der Sandbox der ifc-lite-Erweiterungen?
// Dieselbe Sandbox wie im Viewer (@ifc-lite/sandbox, QuickJS über quickjs-emscripten), Grenzen DEFAULT_LIMITS (64 MB, 30 s, 512 KB Stack),
// alle bim-Namensräume aus (die Probe braucht kein Modell). Gemessen je Schritt: läuft ja/nein, Zeit, Speicher der QuickJS-Laufzeit.
//   1  WebAssembly in der Sandbox?
//   2  das ganze Bündel des Kerns (kern.iife.js) laden; danach oxigraph/ifc-lite init (WASM)
//   3  eine Regel: R2 Vergleichen (ivhb:R2_Vergleich aus ontologie/zielbild/regeln.ttl, SHACL Core) mit n3 + shacl-engine + rdf-ext
//      (regelteil.iife.js) auf den Prüfknoten der Fassadenhöhe von M0 Bassersdorf (Ist und Grenze aus dem CLI-Paket), dazu ein
//      Gegenprobe-Knoten über der Grenze; Vergleich «verletzt» mit der CLI.
// Aufruf: node tools/ext1/quickjs-lauf.mjs <bündel-ordner> <cli-paket.json> [--speicher-mb N]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LITE = process.env.IFCLITE_DIR ?? '<lokal>/worktrees/ts-kontext-kern';
const [ordner = '<lokal>/daten/tsi/ext1', paketDatei = '<lokal>/daten/tsi/ids2/m0-cli.json'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mb = Number(process.argv.find((a) => a.startsWith('--speicher-mb='))?.split('=')[1] ?? 64);
const { createSandbox } = await import(pathToFileURL(path.join(LITE, 'packages/sandbox/dist/index.js')).href);
const WURZEL = path.resolve(import.meta.dirname, '../..');
const ergebnis = { sandbox: '@ifc-lite/sandbox (dist aus ' + LITE + ')', grenzen: { memoryBytes: mb * 1024 * 1024, timeoutMs: 30000, maxStackBytes: 512 * 1024 } };
const AUS = { model: false, query: false, viewer: false, mutate: false, lens: false, export: false, files: false, store: false, schedule: false, clash: false };

async function neu() {
  return createSandbox({}, { permissions: AUS, limits: ergebnis.grenzen });
}
const speicher = (sb) => {
  const t = sb.runtime?.dumpMemoryUsage?.() ?? '';
  // Zeile «memory used  COUNT  SIZE» von JS_DumpMemoryUsage; SIZE in Bytes (ohne malloc_usable_size: Schätzung von QuickJS)
  const m = t.match(/memory used\s+\d+\s+(\d+)/);
  return m ? Number(m[1]) : null;
};
async function schritt(name, sb, code) {
  const t = performance.now();
  try {
    const r = await sb.eval(code, { filename: name, typescript: false });
    // ein Promise kommt als { type: 'fulfilled' | 'rejected', value } zurück
    const p = r.value && typeof r.value === 'object' && 'type' in r.value ? r.value : null;
    const wert = p ? (p.type === 'fulfilled' ? p.value : { abgelehnt: p.value ?? p.error }) : r.value;
    return { laeuft: !(p && p.type !== 'fulfilled'), ms: Math.round(performance.now() - t), speicher_bytes: speicher(sb), wert, logs: r.logs?.slice(0, 5).map((l) => `${l.level} ${l.args?.join?.(' ') ?? l.message ?? ''}`) };
  } catch (e) {
    return { laeuft: false, ms: Math.round(performance.now() - t), speicher_bytes: speicher(sb), fehler: String(e?.message ?? e).slice(0, 300) };
  }
}

// 1 WebAssembly
{
  const sb = await neu();
  ergebnis.webassembly = await schritt('wasm', sb, 'typeof WebAssembly');
  ergebnis.leer_speicher_bytes = speicher(sb);
  sb.dispose();
}
// 2 ganzer Kern
{
  const sb = await neu();
  const kern = fs.readFileSync(path.join(ordner, 'kern.iife.js'), 'utf8');
  ergebnis.kern_laden = await schritt('kern.iife.js', sb, kern + '\n;typeof Kern === "object" ? Object.keys(Kern).join(",") : typeof Kern');
  if (ergebnis.kern_laden.laeuft) ergebnis.kern_init = await schritt('init', sb, 'typeof WebAssembly === "undefined" ? "kein WebAssembly: oxigraph und @ifc-lite/wasm lassen sich nicht initialisieren" : "WebAssembly da"');
  sb.dispose();
}
// 3 eine Regel: R2 Vergleichen für fassadenHoehe
{
  const regeln = fs.readFileSync(path.join(WURZEL, 'ontologie/zielbild/regeln.ttl'), 'utf8').split(String.fromCharCode(13)).join('');
  const praefixe = regeln.split('\n').filter((z) => z.startsWith('@prefix')).join('\n');
  const form = regeln.match(/ivhb:R2_Vergleich a sh:NodeShape ;[\s\S]*?\.\n/)[0];
  const paket = JSON.parse(fs.readFileSync(paketDatei, 'utf8'));
  const urteile = paket.urteile.filter((u) => u.mass === 'fassadenHoehe');
  const knoten = [...urteile.map((u, i) => ({ id: `fh${i + 1}`, fokus: u.fokus, ist: u.ist, grenze: u.grenze, cli: u.verletzt })),
    { id: 'gegenprobe', fokus: 'erfunden', ist: '12.5', grenze: '12', cli: true }];
  const daten = knoten.map((k) => `<urn:ext1:${k.id}> a <http://example.org/ivhb#Pruefung> ; <http://example.org/ivhb#ist> ${Number(k.ist)} ; <http://example.org/ivhb#hoechstens> ${Number(k.grenze)} .`).join('\n');
  const formTtl = praefixe + '\n' + form;
  const sb = await neu();
  const teil = fs.readFileSync(path.join(ordner, 'regelteil.iife.js'), 'utf8');
  ergebnis.regelteil_laden = await schritt('regelteil.iife.js', sb, teil + '\n;Object.keys(Regelteil).join(",")');
  const code = `
    (async () => {
      const { n3, Validator, rdf } = Regelteil;
      const lies = (t) => { const ds = rdf.dataset(); for (const q of new n3.Parser().parse(t)) ds.add(rdf.quad(q.subject, q.predicate, q.object)); return ds; };
      const v = new Validator(lies(${JSON.stringify(formTtl)}), { factory: rdf });
      const b = await v.validate({ dataset: lies(${JSON.stringify(daten)}) });
      return JSON.stringify(b.results.map((r) => r.focusNode.term?.value ?? r.focusNode.value));
    })()`;
  ergebnis.regel = await schritt('R2_Vergleich', sb, code);
  const verletzt = new Set(ergebnis.regel.laeuft && typeof ergebnis.regel.wert === 'string' ? JSON.parse(ergebnis.regel.wert) : []);
  ergebnis.regel_vergleich = knoten.map((k) => ({ fokus: k.fokus, ist: k.ist, grenze: k.grenze, cli: k.cli, sandbox: verletzt.has(`urn:ext1:${k.id}`) }));
  // nur werten, wenn die Regel lief und eine Liste lieferte (sonst wäre «nicht verletzt» bloss das Fehlen eines Ergebnisses)
  ergebnis.regel_gleich = ergebnis.regel.laeuft && typeof ergebnis.regel.wert === 'string'
    ? `${ergebnis.regel_vergleich.filter((k) => k.cli === k.sandbox).length}/${ergebnis.regel_vergleich.length}` : 'nicht gelaufen';
  sb.dispose();
}
console.log(JSON.stringify(ergebnis, null, 1));
fs.writeFileSync(path.join(ordner, `quickjs-${mb}mb.json`), JSON.stringify(ergebnis, null, 1));
