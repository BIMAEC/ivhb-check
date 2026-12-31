/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Gebäudelänge and Gebäudebreite (IVHB 4.1/4.2): measured on the footprint, checked against a limit where the BZO
 * names one; without a limit they stay plain measurements (no verdict).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, pruefumfang, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { shapesFromJsonLd, extractShapeThreshold } from './shaclSerialize.js';

function bot(limits: { laenge?: number; breite?: number }) {
  const graph: object[] = [];
  const shape = (id: string, path: string, v: number) =>
    graph.push({ '@id': `ivhb:${id}`, '@type': 'sh:NodeShape', 'sh:targetClass': 'ivhb:Gebaeude', 'sh:property': { 'sh:path': path, 'sh:maxInclusive': v } });
  if (limits.laenge !== undefined) shape('GebaeudeLaengeShape', 'ivhb:gebaeudeLaenge', limits.laenge);
  if (limits.breite !== undefined) shape('GebaeudeBreiteShape', 'ivhb:gebaeudeBreite', limits.breite);
  graph.push({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': 'Im Boden 3' });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const INPUT = (laenge: number, breite: number): BaurechtGraphInput => ({
  vollgeschossZahl: { ist: 2 },
  raeume: [],
  gebaeudeLaengeBreite: { laenge, breite },
});

async function pruefe(laenge: number, breite: number, limits: { laenge?: number; breite?: number }) {
  const { data } = buildGraphs(INPUT(laenge, breite));
  return validateAgainstShapes(data, bot(limits));
}

test('the shapes of Länge and Breite are read like every other limit', () => {
  assert.equal(extractShapeThreshold(bot({ laenge: 25, breite: 12 }), 'GebaeudeLaengeShape'), 25);
  assert.equal(extractShapeThreshold(bot({ laenge: 25, breite: 12 }), 'GebaeudeBreiteShape'), 12);
});

test('within the limits: both conform', async () => {
  const r = await pruefe(24.5, 11.2, { laenge: 25, breite: 12 });
  assert.equal(r.grenzen.gebaeudeLaenge, true);
  assert.equal(r.grenzen.gebaeudeBreite, true);
});

test('over the limit: only the exceeded one is violated', async () => {
  const r = await pruefe(26, 11, { laenge: 25, breite: 12 });
  assert.equal(r.grenzen.gebaeudeLaenge, false);
  assert.equal(r.grenzen.gebaeudeBreite, true);
  const b = r.begruendungen.find((x) => x.label.startsWith('Gebäudelänge'));
  assert.ok(b, 'the explanation names the Gebäudelänge');
  assert.equal(b.verletzt, true);
  assert.equal(b.grenze, 25);
  assert.equal(b.knapp, false);
});

test('no limit named by the BZO: measured only, no verdict, and the scope says why', async () => {
  const r = await pruefe(40, 15, {});
  assert.equal(r.grenzen.gebaeudeLaenge, undefined);
  assert.equal(r.grenzen.gebaeudeBreite, undefined);
  assert.ok(!r.begruendungen.some((x) => x.label.startsWith('Gebäude') && (x.label.includes('länge') || x.label.includes('breite'))));
});

test('a single limit (only the Länge) leaves the Breite without a verdict', async () => {
  const r = await pruefe(30, 40, { laenge: 35 });
  assert.equal(r.grenzen.gebaeudeLaenge, true);
  assert.equal(r.grenzen.gebaeudeBreite, undefined);
});

test('the scope lists both quantities, with and without a limit', async () => {
  const mit = await pruefe(20, 10, { laenge: 25, breite: 12 });
  const ohne = await pruefe(20, 10, {});
  const eintrag = (r: typeof mit, key: 'gebaeudeLaenge' | 'gebaeudeBreite') => pruefumfang(r.facts, r.begruendungen).find((e) => e.key === key);
  assert.ok(eintrag(mit, 'gebaeudeLaenge'), 'Länge is listed');
  assert.ok(eintrag(ohne, 'gebaeudeBreite'), 'Breite is listed even without a limit');
  assert.notEqual(eintrag(mit, 'gebaeudeLaenge')?.status, eintrag(ohne, 'gebaeudeLaenge')?.status, 'a limit changes the status');
});
