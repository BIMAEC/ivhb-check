/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The cross-check of the Baurechtsbot zone against the land-use plan works on
 * relations: Grundstueck -massgebendeZone-> zone of the bot, Grundstueck
 * -liegtInZone-> zone of the plan, bot zone -entsprichtZone-> plan zone.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFacts, buildGraphs, type BaurechtGraphInput } from './baurechtCompliance.js';
import { pruefeMitRegeln } from './sollPlausibilitaet.js';
import { shapesFromJsonLd } from './shaclSerialize.js';

const PLAN: BaurechtGraphInput['gis'] = {
  katasterFlaeche: 466,
  zonen: [{ code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 100, vollgeschosse: 2, ausnuetzungsziffer: 0.4, fassadenHoeheTraufseitig: 8.1 }],
};

/** A Soll-Graph of the bot (flat shapes) with the given limits and Eingabedaten. */
function bot(over: { vg?: number; az?: number; fh?: number; flaeche?: number; zone?: string }) {
  const graph: object[] = [];
  const shape = (id: string, cls: string, path: string, kind: 'sh:maxInclusive' | 'sh:minInclusive', v: number) =>
    graph.push({ '@id': `ivhb:${id}`, '@type': 'sh:NodeShape', 'sh:targetClass': cls, 'sh:property': { 'sh:path': path, [kind]: v } });
  if (over.vg !== undefined) shape('VollgeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:vollgeschossZahl', 'sh:maxInclusive', over.vg);
  if (over.fh !== undefined) shape('FassadenHoeheShape', 'ivhb:Gebaeude', 'ivhb:fassadenHoehe', 'sh:maxInclusive', over.fh);
  if (over.az !== undefined) shape('AusnuetzungszifferShape', 'ivhb:Grundstueck', 'ivhb:Ausnuetzungsziffer', 'sh:maxInclusive', over.az);
  graph.push({
    '@id': 'ivhb:Eingabedaten',
    '@type': 'ivhb:Eingabedaten',
    'ivhb:adresse': 'Im Boden 3',
    ...(over.flaeche !== undefined ? { 'ivhb:grundstuecksflaeche': over.flaeche } : {}),
    ...(over.zone !== undefined ? { 'ivhb:zone': over.zone } : {}),
  });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

async function hinweise(over: Parameters<typeof bot>[0], gis: BaurechtGraphInput['gis'] | null = PLAN): Promise<string[]> {
  const { data } = buildGraphs({ vollgeschossZahl: { ist: 2, soll: 2 }, raeume: [], gis: gis ?? undefined });
  const facts = assembleFacts(data, bot(over));
  return (await pruefeMitRegeln(facts)).filter((f) => !f.regel?.startsWith('Ist')).map((f) => f.message);
}

test('a bot zone that agrees with the plan in every limit, the area and the name produces no finding', async () => {
  assert.deepEqual(await hinweise({ vg: 2, az: 0.4, fh: 8.1, flaeche: 466, zone: 'Wohnzone W 40 (W40)' }), []);
});

test('the facts graph connects Grundstück, the zone of the bot and the zone of the plan by relations', () => {
  const { data } = buildGraphs({ vollgeschossZahl: { ist: 2, soll: 2 }, raeume: [], gis: PLAN });
  const facts = assembleFacts(data, bot({ vg: 2, zone: 'W40' }));
  const t = [...facts].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('GeprueftesGebaeude stehtAuf GeprueftesGrundstueck'));
  assert.ok(t.includes('GeprueftesGrundstueck massgebendeZone Zone_Bot'));
  assert.ok(t.includes('GeprueftesGrundstueck liegtInZone Zone_1'));
  assert.ok(t.includes('Zone_Bot entsprichtZone Zone_1'));
});

test('limits that differ from the plan are flagged, one finding per limit', async () => {
  const m = await hinweise({ vg: 3, az: 0.55, fh: 9, flaeche: 466, zone: 'W40' });
  assert.ok(m.some((x) => /Vollgeschosszahl der Bot-Antwort weicht von der Nutzungsplanung/.test(x)), m.join(' | '));
  assert.ok(m.some((x) => /Ausnützungsziffer der Bot-Antwort weicht von der Nutzungsplanung/.test(x)));
  assert.ok(m.some((x) => /Fassadenhöhe der Bot-Antwort weicht von der Nutzungsplanung/.test(x)));
});

test('a limit the plan does not carry is not compared', async () => {
  const ohne = { ...PLAN!, zonen: [{ code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 100 }] };
  assert.deepEqual(await hinweise({ vg: 3, az: 0.9, fh: 20, flaeche: 466, zone: 'W40' }, ohne), []);
});

test('a plot area more than 5 % off the cadastre area is flagged', async () => {
  const m = await hinweise({ vg: 2, flaeche: 600, zone: 'W40' });
  assert.ok(m.some((x) => /Grundstücksfläche der Bot-Antwort weicht um mehr als 5 %/.test(x)), m.join(' | '));
  assert.deepEqual(await hinweise({ vg: 2, flaeche: 470, zone: 'W40' }), []);
});

test('a bot zone that is not the zone of the plan is flagged; a bot that found nothing is not compared', async () => {
  const m = await hinweise({ vg: 2, zone: 'Kernzone K2' });
  assert.ok(m.some((x) => /Zone der Bot-Antwort passt nicht zur Zone der Nutzungsplanung/.test(x)), m.join(' | '));
  assert.deepEqual(await hinweise({ zone: 'Adresse nicht gefunden' }), []);
});

test('without plan data (outside the canton, service down) nothing is compared', async () => {
  assert.deepEqual(await hinweise({ vg: 3, fh: 12, az: 0.9, flaeche: 100, zone: 'W40' }, null), []);
});

test('on a parcel in two zones the plan zone with the larger share is the one compared', async () => {
  const zwei = {
    katasterFlaeche: 466,
    zonen: [
      { code: 'K1', bezeichnung: 'Kernzone K1', anteilProzent: 40, vollgeschosse: 3 },
      { code: 'WG3', bezeichnung: 'Wohnzone WG3', anteilProzent: 60, vollgeschosse: 2 },
    ],
  };
  assert.deepEqual(await hinweise({ vg: 2, zone: 'WG3' }, zwei), []);
  const m = await hinweise({ vg: 3, zone: 'K1' }, zwei);
  assert.ok(m.some((x) => /Zone der Bot-Antwort passt nicht/.test(x)), 'the minor zone K1 is not the deciding one');
});
