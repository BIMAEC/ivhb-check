/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Überbauungsziffer (IVHB 8.4, § 256 PBG): the area inside the projizierte Fassadenlinie divided by the plot area, a
 * limit of the parcel like the Ausnützungs- and Baumassenziffer; checked where the BZO names one.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { shapesFromJsonLd, extractShapeThreshold } from './shaclSerialize.js';
import { PRUEFGROESSEN } from './ivhbRegistry.js';
import { parseOhneGrenzwert } from './ohneGrenzwert.js';
import { checkSollPlausibilitaet } from './sollPlausibilitaet.js';

function bot(limit?: number) {
  const graph: object[] = [];
  if (limit !== undefined) {
    graph.push({
      '@id': 'ivhb:UeberbauungszifferShape',
      '@type': 'sh:NodeShape',
      'sh:targetClass': 'ivhb:Grundstueck',
      'sh:property': { 'sh:path': 'ivhb:ueberbauungsziffer', 'sh:maxInclusive': limit },
    });
  }
  graph.push({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': 'Im Boden 3' });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const INPUT = (ist: number): BaurechtGraphInput => ({
  vollgeschossZahl: { ist: 2 },
  raeume: [],
  ueberbauungsziffer: { ist },
});

async function pruefe(ist: number, limit?: number) {
  const { data } = buildGraphs(INPUT(ist));
  return validateAgainstShapes(data, bot(limit));
}

test('the quantity is registered with its shape, its label and its limit property of the zone', () => {
  const d = PRUEFGROESSEN.ueberbauungsziffer;
  assert.equal(d.shapeName, 'UeberbauungszifferShape');
  assert.equal(d.anzeigeLabel, 'Überbauungsziffer');
  assert.equal(d.vergleich, 'max');
});

test('the shape is read like every other limit', () => {
  assert.equal(extractShapeThreshold(bot(0.3), 'UeberbauungszifferShape'), 0.3);
});

test('within the limit it conforms, over it it is violated, and the explanation says by how much it was measured', async () => {
  assert.equal((await pruefe(0.28, 0.3)).grenzen.ueberbauungsziffer, true);
  const ueber = await pruefe(0.34, 0.3);
  assert.equal(ueber.grenzen.ueberbauungsziffer, false);
  assert.equal(ueber.ueberbauungszifferConforming, false);
  const b = ueber.begruendungen.find((x) => x.label.startsWith('Überbauungsziffer'));
  assert.ok(b, 'the explanation names the Überbauungsziffer');
  assert.equal(b.verletzt, true);
  assert.equal(b.grenze, 0.3);
});

test('no limit named: measured only, no verdict', async () => {
  const r = await pruefe(0.4);
  assert.equal(r.grenzen.ueberbauungsziffer, undefined);
  assert.equal(r.ueberbauungszifferConforming, undefined);
});

test('a limit given as a percentage (30 instead of 0.3) is flagged as implausible in the Soll-Graph', async () => {
  const funde = await checkSollPlausibilitaet(bot(30));
  assert.ok(funde.some((f) => /Überbauungsziffer/.test(f.message)), 'a finding names the Überbauungsziffer');
  assert.equal((await checkSollPlausibilitaet(bot(0.3))).length, 0, 'a usual limit gives no finding');
});

test('the omit reason of the bot is attributed to the Überbauungsziffer', () => {
  const auslassungen = parseOhneGrenzwert('Überbauungsziffer: anderer Begriff: Grünflächenziffer 0.3 (Art. 12)');
  assert.ok(auslassungen.ueberbauungsziffer, 'the heading «Überbauungsziffer» names the quantity');
  assert.equal(auslassungen.ueberbauungsziffer?.art, 'anderer-begriff');
});
