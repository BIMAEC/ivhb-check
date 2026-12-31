// Vergleichsskript (Zahlen nur hieraus). Liest erwartet.json und die drei ergebnisse-*.json, schreibt vergleich-ausgabe.md.
// Urteil je Fall und Regel: Violation = verletzt, Warning = nicht_pruefbar, sonst erfuellt; Engine-Fehler = fehler.
// Kern-Shapes (ivhb-pruefregeln.ttl) kennen kein «nicht prüfbar»: fehlt ein Wert, gibt es dort keine Verletzung (= erfuellt).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = fileURLToPath(new URL('.', import.meta.url));
const lies = (n) => JSON.parse(fs.readFileSync(path.join(here, n), 'utf8'));
const ECHT = process.env.SET === 'echt';
const S = ECHT ? '-echt' : '';
const spec = lies(ECHT ? 'erwartet-echt.json' : 'erwartet.json');
const E = { 'pySHACL': lies(`ergebnisse-pyshacl${S}.json`), 'shacl-engine': lies(`ergebnisse-shaclengine${S}.json`), ...(ECHT ? {} : { 'rdf-validate-shacl': lies('ergebnisse-rdfvalidate.json') }) };
const SHAPE = { fassadenhoehe: /Fassadenhoehe/, baumasse: /Baumassenziffer/ };
const PFAD = { fassadenhoehe: /fassadenHoehe$/, baumasse: /baumassenziffer$/ };
function urteil(modus, regel, m) {
  if (!m || m.fehler) return 'fehler';
  const rs = m.results.filter((r) => (modus === 'sparql' ? SHAPE[regel].test(r.shape) : PFAD[regel].test(r.path)));
  if (rs.some((r) => r.severity === 'Violation')) return 'verletzt';
  if (rs.some((r) => r.severity === 'Warning')) return 'nicht_pruefbar';
  return 'erfuellt';
}
const zeilen = [];
const stat = {};
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
for (const f of spec.faelle) {
  const z = { id: f.id, regel: f.regel, erwartet: f.erwartet, beschreibung: f.beschreibung };
  for (const [name, d] of Object.entries(E)) {
    for (const modus of ECHT ? ['sparql'] : ['sparql', 'kern']) {
      const m = d.faelle[f.id][modus];
      z[`${name}/${modus}`] = urteil(modus, f.regel, m);
      (stat[`${name}/${modus}`] ??= { ms: [], fehler: 0 }).ms.push(m?.ms ?? NaN);
      if (m?.fehler) stat[`${name}/${modus}`].fehler++;
    }
  }
  zeilen.push(z);
}
const n = zeilen.length;
const NL = '\n';
const L = [];
L.push('# Vergleich SHACL-SPARQL-Pilot' + (ECHT ? ' auf echten Ist-Graphen' : '') + ' (erzeugt von vergleich.mjs)' + NL);
L.push('Engines: ' + Object.entries(E).map(([k, v]) => k + ' ' + v.version).join(', ') + '. Fälle: ' + n + ' (Fassadenhöhe ' + zeilen.filter((z) => z.regel === 'fassadenhoehe').length + ', Baumasse ' + zeilen.filter((z) => z.regel === 'baumasse').length + ').' + NL);
L.push(ECHT ? '## Weg (b) gegen das Urteil des Viewers heute (Weg a), je Lauf und Regel' + NL : '## Weg (b): SHACL-SPARQL gegen das Soll von Hand (erwartet.json)' + NL);
L.push('| Engine | stimmt mit ' + (ECHT ? 'Viewer heute' : 'Soll') + ' | Engine-Fehler | Laufzeit je Fall, Median ms (Spanne) |' + NL + '|---|---|---|---|');
for (const name of Object.keys(E)) {
  const k = name + '/sparql';
  const ok = zeilen.filter((z) => z[k] === z.erwartet).length;
  const ms = stat[k].ms.filter((x) => !Number.isNaN(x));
  L.push('| ' + name + ' | ' + ok + ' von ' + n + ' | ' + stat[k].fehler + ' | ' + med(ms) + ' (' + (ms.length ? Math.min(...ms) : '-') + '–' + (ms.length ? Math.max(...ms) : '-') + ') |');
}
if (!ECHT) {
  L.push(NL + '## Kern-Shapes (heutiger Weg a: geltende Grenze vorgerechnet, sh:lessThanOrEquals)' + NL);
  L.push('| Engine | gleiches Urteil wie rdf-validate-shacl | Laufzeit Median ms |' + NL + '|---|---|---|');
  for (const name of Object.keys(E)) {
    const k = name + '/kern';
    const gl = zeilen.filter((z) => z[k] === z['rdf-validate-shacl/kern']).length;
    L.push('| ' + name + ' | ' + gl + ' von ' + n + ' | ' + med(stat[k].ms.filter((x) => !Number.isNaN(x))) + ' |');
  }
  const kernVsSoll = zeilen.filter((z) => z['rdf-validate-shacl/kern'] === z.erwartet).length;
  L.push(NL + 'Kern (rdf-validate-shacl) gegen Soll von Hand: ' + kernVsSoll + ' von ' + n + '.' + NL);
}
const cols = Object.keys(E);
const abw = zeilen.filter((z) => cols.some((k) => z[k + '/sparql'] !== z.erwartet));
L.push(ECHT ? NL + '## Abweichungen (' + abw.length + ' von ' + n + ')' + NL : '## Je Fall' + NL);
const kernCols = ECHT ? [] : ['pySHACL', 'shacl-engine', 'rdf-validate-shacl'];
L.push('| Fall | ' + (ECHT ? 'Viewer heute' : 'Soll') + ' | ' + cols.map((c) => c + ' SPARQL').concat(kernCols.map((c) => c + ' Kern')).join(' | ') + ' | Beschreibung |');
L.push('|' + '---|'.repeat(3 + cols.length + kernCols.length));
for (const z of ECHT ? abw : zeilen) {
  const mark = (v) => (v === z.erwartet ? v : '**' + v + '**');
  L.push('| ' + z.id + ' | ' + z.erwartet + ' | ' + cols.map((c) => mark(z[c + '/sparql'])).concat(kernCols.map((c) => mark(z[c + '/kern']))).join(' | ') + ' | ' + z.beschreibung + ' |');
}
L.push(NL + 'Fett = weicht vom Soll ab.');
const text = L.join(NL) + NL;
fs.writeFileSync(path.join(here, 'vergleich-ausgabe' + S + '.md'), text);
console.log(text);
