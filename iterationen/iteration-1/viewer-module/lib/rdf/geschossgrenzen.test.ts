/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dach-, Attika- und Untergeschosse as limits, and the Kniestockhöhe of each
 * Dachgeschoss: counted / measured in the graph, the limit travels along the
 * relations (Geschoss -> Gebäude -> Grundstück -> Zone), fixed rules decide.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFacts, buildGraphs, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { shapesFromJsonLd } from './shaclSerialize.js';

type Limits = { dg?: number; ag?: number; ug?: number; kniestock?: number };

function bot(limits: Limits) {
  const graph: object[] = [];
  const shape = (id: string, cls: string, path: string, v: number) =>
    graph.push({ '@id': `ivhb:${id}`, '@type': 'sh:NodeShape', 'sh:targetClass': cls, 'sh:property': { 'sh:path': path, 'sh:maxInclusive': v } });
  if (limits.dg !== undefined) shape('DachgeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:dachgeschossZahl', limits.dg);
  if (limits.ag !== undefined) shape('AttikageschosszahlShape', 'ivhb:Gebaeude', 'ivhb:attikageschossZahl', limits.ag);
  if (limits.ug !== undefined) shape('UntergeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:untergeschossZahl', limits.ug);
  if (limits.kniestock !== undefined) shape('KniestockHoeheShape', 'ivhb:Dachgeschoss', 'ivhb:kniestockHoehe', limits.kniestock);
  graph.push({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': 'Im Boden 3' });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const INPUT: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 0 },
  // The Untergeschoss area in Normalgeschossflächen (0.4 of one normal storey).
  anrechenbareUntergeschosse: 0.4,
  raeume: [],
  geschosse: [
    { guid: 'ug', name: 'UG', art: 'Untergeschoss' },
    { guid: 'eg', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'dg1', name: 'DG', art: 'Dachgeschoss', kniestockHoehe: 1.2 },
    { guid: 'dg2', name: 'DG 2', art: 'Dachgeschoss', kniestockHoehe: 1.8 },
    { guid: 'ag', name: 'Attika', art: 'Attikageschoss' },
  ],
};

const kurz = (q: { subject: { value: string }; predicate: { value: string }; object: { value: string } }) =>
  `${q.subject.value.split('#').pop()} ${q.predicate.value.split('#').pop()} ${q.object.value.split('#').pop()}`;

test('the storeys of each kind are counted in the graph; a kind without storeys carries no count', () => {
  const { data } = buildGraphs({ ...INPUT, geschosse: INPUT.geschosse?.filter((g) => g.art !== 'Attikageschoss') });
  const t = [...data].map(kurz);
  assert.ok(t.includes('GeprueftesGebaeude dachgeschossZahl 2'));
  assert.ok(t.includes('GeprueftesGebaeude untergeschossZahl 0.40'), 'the Untergeschoss value is the area in Normalgeschossflächen, not a count');
  assert.ok(!t.some((x) => x.startsWith('GeprueftesGebaeude attikageschossZahl')), 'no Attikageschoss, no count');
});

test('every storey knows its building (Geschoss von), the relation the limits travel along', () => {
  const { data } = buildGraphs(INPUT);
  assert.ok([...data].map(kurz).includes('Geschoss_dg1 geschossVon GeprueftesGebaeude'));
});

test('the Kniestockhöhe hangs on its Dachgeschoss only', () => {
  const { data } = buildGraphs({
    ...INPUT,
    geschosse: [...(INPUT.geschosse ?? []), { guid: 'vg2', name: '1.OG', art: 'Vollgeschoss', kniestockHoehe: 2.0 }],
  });
  const t = [...data].map(kurz);
  assert.ok(t.includes('Geschoss_dg1 kniestockHoehe 1.20'));
  assert.ok(t.includes('Geschoss_dg2 kniestockHoehe 1.80'));
  assert.ok(!t.some((x) => x.startsWith('Geschoss_vg2 kniestockHoehe')), 'a Vollgeschoss has no Kniestockhöhe');
});

test('the limit reaches the building and each Dachgeschoss along the relations', () => {
  const { data } = buildGraphs(INPUT);
  const facts = assembleFacts(data, bot({ dg: 1, ag: 1, ug: 0.5, kniestock: 1.5 }));
  const t = [...facts].map(kurz);
  assert.ok(t.includes('GeprueftesGebaeude geltendeDachgeschosseMax 1'));
  assert.ok(t.includes('GeprueftesGebaeude geltendeAttikageschosseMax 1'));
  assert.ok(t.includes('GeprueftesGebaeude geltendeUntergeschosseMax 0.50'), 'a fraction (1/2) is a valid limit');
  assert.ok(t.includes('Geschoss_dg1 geltendeKniestockhoeheMax 1.50'), 'Geschoss -> Gebäude -> Grundstück -> Zone');
  assert.ok(t.includes('Geschoss_dg2 geltendeKniestockhoeheMax 1.50'));
});

test('verdicts: two Dachgeschosse against a limit of one, and the one Dachgeschoss over the Kniestock limit', async () => {
  const { data } = buildGraphs(INPUT);
  const r = await validateAgainstShapes(data, bot({ dg: 1, ag: 1, ug: 0.5, kniestock: 1.5 }));
  assert.equal(r.grenzen.dachgeschossZahl, false, '2 > 1');
  assert.equal(r.grenzen.attikageschossZahl, true, '1 <= 1');
  assert.equal(r.grenzen.untergeschossZahl, true, '0.4 <= 0.5 Normalgeschossflächen');
  const eng = await validateAgainstShapes(data, bot({ ug: 0.25 }));
  assert.equal(eng.grenzen.untergeschossZahl, false, '0.4 > 0.25: more Untergeschoss area than the BZO allows');
  assert.equal(r.grenzen.kniestockHoehe, false, 'DG 2 has 1.80 m > 1.50 m');
  assert.equal(r.gebaeude[0].grenzen.kniestockHoehe, false);
  const kniestock = r.begruendungen.filter((b) => b.label.startsWith('Kniestockhöhe'));
  assert.equal(kniestock.length, 2, 'one explanation per Dachgeschoss');
  const dg2 = kniestock.find((b) => b.label.includes('DG 2'));
  assert.ok(dg2);
  assert.equal(dg2.verletzt, true);
  assert.equal(dg2.kette[0].ding, 'Dachgeschoss', 'the chain starts at the storey');
  assert.deepEqual(
    dg2.kette.slice(1).map((k) => k.beziehung),
    ['Geschoss von', 'steht auf', 'massgebende Zone'],
  );
  assert.equal(kniestock.find((b) => b.label.includes('· DG') && !b.label.includes('DG 2'))?.verletzt, false);
});

test('without a limit nothing is evaluated (the plan knows none of these limits)', async () => {
  const { data } = buildGraphs(INPUT);
  const r = await validateAgainstShapes(data, bot({}));
  for (const key of ['dachgeschossZahl', 'attikageschossZahl', 'untergeschossZahl', 'kniestockHoehe'] as const) {
    assert.equal(r.grenzen[key], undefined, key);
  }
});

test('with plan zones only the plan stands in for the limits it knows, not for these', async () => {
  const { data } = buildGraphs({
    ...INPUT,
    gis: { katasterFlaeche: 500, zonen: [{ code: 'W2', bezeichnung: 'Wohnzone W2', anteilProzent: 100, vollgeschosse: 2 }] },
  });
  const r = await validateAgainstShapes(data, bot({}));
  assert.equal(r.grenzen.dachgeschossZahl, undefined);
  assert.equal(r.grenzen.kniestockHoehe, undefined);
});
