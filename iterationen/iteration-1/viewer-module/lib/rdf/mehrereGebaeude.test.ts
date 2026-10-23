/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGraphs,
  geltenderGrenzwert,
  seitenSchluessel,
  validateAgainstShapes,
  type BaurechtGraphGebaeude,
  type BaurechtGraphInput,
} from './baurechtCompliance.js';

// Two buildings on ONE parcel: each is a node of its own with its own storeys, heights and sides;
// the area ratio belongs to the parcel and is the sum over both.

const HAUS_A: BaurechtGraphGebaeude = {
  id: 'A',
  name: 'Haus A',
  vollgeschossZahl: { ist: 0, soll: 3 },
  geschosse: [
    { guid: 'a-eg', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'a-og', name: '1.OG', art: 'Vollgeschoss' },
  ],
  gesamtHoehe: { ist: 9, soll: 12 },
  gebaeudeLaengeBreite: { laenge: 14, breite: 9 },
  raeume: [{ guid: 'ra', name: 'Wohnen A', heightMeters: 2.6, geschossGuid: 'a-eg' }],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'n1', distance: 9 },
    andereSeiten: [{ neighborId: 'n2', distance: 6 }],
    grossSoll: 8,
    kleinSoll: 4,
    innerhalb: true,
  },
};

const HAUS_B: BaurechtGraphGebaeude = {
  id: 'B',
  name: 'Haus B',
  vollgeschossZahl: { ist: 0, soll: 3 },
  geschosse: [
    { guid: 'b-eg', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'b-1', name: '1.OG', art: 'Vollgeschoss' },
    { guid: 'b-2', name: '2.OG', art: 'Vollgeschoss' },
    { guid: 'b-3', name: '3.OG', art: 'Vollgeschoss' },
  ],
  gesamtHoehe: { ist: 14, soll: 12 },
  gebaeudeLaengeBreite: { laenge: 20, breite: 12 },
  raeume: [{ guid: 'rb', name: 'Wohnen B', heightMeters: 2.3, geschossGuid: 'b-eg' }],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'n1', distance: 3 },
    andereSeiten: [],
    grossSoll: 8,
    kleinSoll: 4,
    innerhalb: true,
  },
};

const ZWEI: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 0 }, // ignored: the buildings carry their own
  raeume: [],
  gebaeude: [HAUS_A, HAUS_B],
  ausnuetzungsziffer: { ist: 0.5, soll: 0.4 },
};

const kurz = (q: { subject: { value: string }; predicate: { value: string }; object: { value: string } }) =>
  `${q.subject.value.split('#').pop()} ${q.predicate.value.split('#').pop()} ${q.object.value.split('#').pop()}`;

test('each building is a node of its own and stands on the parcel', () => {
  const { data } = buildGraphs(ZWEI);
  const t = [...data].map(kurz);
  assert.ok(t.includes('Gebaeude_A stehtAuf GeprueftesGrundstueck'));
  assert.ok(t.includes('Gebaeude_B stehtAuf GeprueftesGrundstueck'));
  assert.ok(!t.some((x) => x.startsWith('GeprueftesGebaeude ')), 'the fixed single node is not used');
  assert.ok(t.includes('Gebaeude_B hasStorey Geschoss_b-3'));
  assert.ok(!t.includes('Gebaeude_A hasStorey Geschoss_b-3'), 'a storey belongs to one building only');
});

test('the Vollgeschosse are counted per building, not summed over the parcel', () => {
  const { data } = buildGraphs(ZWEI);
  const zahl = (id: string) =>
    [...data].find((q) => q.subject.value.endsWith(`Gebaeude_${id}`) && q.predicate.value.endsWith('#vollgeschossZahl'))?.object.value;
  assert.equal(zahl('A'), '2');
  assert.equal(zahl('B'), '4');
});

test('one shape per quantity however many buildings carry the value; the parcel value is written once', () => {
  const { data, shapes } = buildGraphs(ZWEI);
  const shapeIds = [...shapes].filter((q) => q.predicate.value.endsWith('#targetClass')).map((q) => q.subject.value);
  assert.equal(new Set(shapeIds).size, shapeIds.length, 'no shape twice');
  const az = [...data].filter((q) => q.predicate.value.endsWith('#Ausnuetzungsziffer'));
  assert.equal(az.length, 1);
});

test('the verdict is given per building: Haus A passes, Haus B violates', async () => {
  const { data, shapes } = buildGraphs(ZWEI);
  const r = await validateAgainstShapes(data, shapes);
  const a = r.gebaeude.find((g) => g.id === 'A');
  const b = r.gebaeude.find((g) => g.id === 'B');
  assert.ok(a && b);
  assert.deepEqual(
    [a.geschosszahlConforming, a.gebaeudehoeheConforming, a.grenzabstandConforming],
    [true, true, true],
  );
  assert.deepEqual(
    [b.geschosszahlConforming, b.gebaeudehoeheConforming, b.grenzabstandConforming],
    [false, false, false],
  );
  // The overall flags are the conjunction over all buildings.
  assert.equal(r.geschosszahlConforming, false);
  assert.equal(r.gebaeudehoeheConforming, false);
  assert.equal(r.grenzabstandConforming, false);
  assert.equal(r.ausnuetzungConforming, false, 'the sum of both buildings is over the parcel limit');
});

test('each building has its own sides towards the same neighbor', async () => {
  const { data, shapes } = buildGraphs(ZWEI);
  const r = await validateAgainstShapes(data, shapes);
  assert.equal(r.grenzabstandDetails.get(seitenSchluessel('n1', 'A')), true, '9 m >= 8 m');
  assert.equal(r.grenzabstandDetails.get(seitenSchluessel('n1', 'B')), false, '3 m < 8 m');
  assert.equal(r.grenzabstandDetails.get(seitenSchluessel('n2', 'A')), true, '6 m >= 4 m');
});

test('the explanation names the building and follows its own chain of relations', async () => {
  const { data, shapes } = buildGraphs(ZWEI);
  const r = await validateAgainstShapes(data, shapes);
  // The Gesamthöhe is the only value with the limit 12 m.
  const hoehe = r.begruendungen.filter((b) => b.grenze === 12);
  const a = hoehe.find((b) => b.label.includes('Haus A'));
  const b = hoehe.find((b) => b.label.includes('Haus B'));
  assert.ok(a && b, `labels: ${r.begruendungen.map((x) => x.label).join(' | ')}`);
  assert.equal(a.verletzt, false);
  assert.equal(b.verletzt, true);
  assert.ok(b.kette[0].ding.includes('Haus B'), 'the chain starts at the building');
  assert.ok(b.kette.some((s) => s.beziehung === 'steht auf'));
});

test('the limit reaches every building along stehtAuf / massgebendeZone', async () => {
  const { data, shapes } = buildGraphs(ZWEI);
  const r = await validateAgainstShapes(data, shapes);
  const t = [...r.facts].map(kurz);
  assert.ok(t.includes('Gebaeude_A geltendeGesamthoeheMax 12.00'));
  assert.ok(t.includes('Gebaeude_B geltendeGesamthoeheMax 12.00'));
  assert.equal(geltenderGrenzwert(r.facts, 'gesamtHoehe'), 12);
});

test('the land-use plan stands in for every building when the bot names no limit', async () => {
  const ohneLimit = (g: BaurechtGraphGebaeude): BaurechtGraphGebaeude => ({ ...g, vollgeschossZahl: { ist: 0 }, gesamtHoehe: undefined });
  const { data, shapes } = buildGraphs({
    vollgeschossZahl: { ist: 0 },
    raeume: [],
    gebaeude: [ohneLimit(HAUS_A), ohneLimit(HAUS_B)],
    gis: { katasterFlaeche: 900, zonen: [{ code: 'W3', bezeichnung: 'Wohnzone W3', anteilProzent: 100, vollgeschosse: 3 }] },
  });
  const r = await validateAgainstShapes(data, shapes);
  assert.equal(r.gebaeude.find((g) => g.id === 'A')?.geschosszahlConforming, true);
  assert.equal(r.gebaeude.find((g) => g.id === 'B')?.geschosszahlConforming, false);
  assert.ok(r.begruendungen.some((b) => b.ersatz && b.label.includes('Haus B') && b.verletzt));
});

test('a single building keeps the fixed node (graph and labels as before)', async () => {
  const { data } = buildGraphs({ vollgeschossZahl: { ist: 2, soll: 3 }, raeume: [], gebaeude: [HAUS_A] });
  const t = [...data].map(kurz);
  assert.ok(t.includes('GeprueftesGebaeude stehtAuf GeprueftesGrundstueck'));
  assert.ok(!t.some((x) => x.startsWith('Gebaeude_A')));
});
