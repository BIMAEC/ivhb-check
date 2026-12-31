/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGraphs,
  validateAgainstShapes,
  type BaurechtGraphInput,
} from './baurechtCompliance.js';
import { shapesFromJsonLd } from './shaclSerialize.js';
import rdf from '@zazuko/env/web.js';

// Mirrors the exact scenario reported: a custom Soll-Graph pasted into
// "Baurecht prüfen" that covers Vollgeschosszahl/Ausnützungsziffer/
// Grenzabstand but forgets LichteHoeheShape (Raumhöhen) — no bot prompt
// specifically asks for it, so it's easy to omit.
const CUSTOM_SHAPES_WITHOUT_RAUMHOEHEN = JSON.stringify({
  '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' },
  '@graph': [
    {
      '@id': 'ivhb:VollgeschosszahlShape',
      '@type': 'sh:NodeShape',
      'sh:targetClass': 'ivhb:Gebaeude',
      'sh:property': { 'sh:path': 'ivhb:vollgeschossZahl', 'sh:maxInclusive': 3, 'sh:message': '...' },
    },
  ],
});

const INPUT: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 8, soll: 20 }, // soll is irrelevant once customShapes replace it
  raeume: [
    { guid: 'a', name: 'Wohnzimmer', heightMeters: 2.1 }, // below the 2.40 m minimum -> should fail
    { guid: 'b', name: 'Bad', heightMeters: 2.5 },
  ],
};

test('a custom Soll-Graph without a Raumhöhen shape still checks every room (the rule is fixed in the ontology)', async () => {
  const { data } = buildGraphs(INPUT);
  const customShapes = shapesFromJsonLd(CUSTOM_SHAPES_WITHOUT_RAUMHOEHEN);
  const result = await validateAgainstShapes(data, customShapes);

  // The custom Vollgeschosszahl shape (max 3) applies.
  assert.equal(result.geschosszahlConforming, false);
  // Raumhöhen are checked although the custom Soll-Graph never mentioned them.
  assert.equal(result.raumConformance.get('a'), false, '2.10 m room must fail the fixed 2.40 m minimum');
  assert.equal(result.raumConformance.get('b'), true, '2.50 m room must pass');
});

test('an explicit custom LichteHoeheShape overrides the fixed 2.40 m minimum (advanced override)', async () => {
  const { data } = buildGraphs(INPUT);
  const customWithOwnOverride = JSON.parse(CUSTOM_SHAPES_WITHOUT_RAUMHOEHEN);
  customWithOwnOverride['@graph'].push({
    '@id': 'ivhb:LichteHoeheShape',
    '@type': 'sh:NodeShape',
    'sh:targetClass': 'bot:Space',
    'sh:property': { 'sh:path': 'ivhb:lichteHoehe', 'sh:minInclusive': 2.0, 'sh:message': 'custom override' },
  });
  const result = await validateAgainstShapes(data, shapesFromJsonLd(JSON.stringify(customWithOwnOverride)));
  assert.equal(result.raumConformance.get('a'), true, '2.10 m passes the overridden 2.00 m minimum');
});

// ---------------------------------------------------------------------------
// Fassadenhöhe (§ 278 PBG / IVHB 5.2).
// ---------------------------------------------------------------------------

test('Fassadenhöhe traufseitig: over the BZO limit fails, within the limit conforms', async () => {
  const over = buildGraphs({ ...INPUT, fassadenHoehe: { ist: 9.2, soll: 8.1 } });
  const resOver = await validateAgainstShapes(over.data, over.shapes);
  assert.equal(resOver.fassadenhoeheConforming, false);

  const ok = buildGraphs({ ...INPUT, fassadenHoehe: { ist: 7.9, soll: 8.1 } });
  const resOk = await validateAgainstShapes(ok.data, ok.shapes);
  assert.equal(resOk.fassadenhoeheConforming, true);
});

test('Fassadenhöhe is "not checked" (undefined) without a soll', async () => {
  const g = buildGraphs({ ...INPUT, fassadenHoehe: { ist: 9.2 } });
  const res = await validateAgainstShapes(g.data, g.shapes);
  assert.equal(res.fassadenhoeheConforming, undefined);
});

// ---------------------------------------------------------------------------
// Baumassenziffer (IVHB 8.3 / § 258 PBG)
// ---------------------------------------------------------------------------

test('Baumassenziffer: over the limit fails, within conforms, no soll means not checked', async () => {
  const over = buildGraphs({ ...INPUT, baumassenziffer: { ist: 3.4, soll: 3.0 } });
  assert.equal((await validateAgainstShapes(over.data, over.shapes)).baumassenzifferConforming, false);

  const ok = buildGraphs({ ...INPUT, baumassenziffer: { ist: 2.9, soll: 3.0 } });
  assert.equal((await validateAgainstShapes(ok.data, ok.shapes)).baumassenzifferConforming, true);

  const noSoll = buildGraphs({ ...INPUT, baumassenziffer: { ist: 2.9 } });
  assert.equal((await validateAgainstShapes(noSoll.data, noSoll.shapes)).baumassenzifferConforming, undefined);
});

test('Baumassenziffer is independent of the Ausnützungsziffer on the same Grundstück', async () => {
  const g = buildGraphs({
    ...INPUT,
    ausnuetzungsziffer: { ist: 0.9, soll: 0.5 },
    baumassenziffer: { ist: 2.0, soll: 3.0 },
  });
  const res = await validateAgainstShapes(g.data, g.shapes);
  assert.equal(res.ausnuetzungConforming, false);
  assert.equal(res.baumassenzifferConforming, true);
});

// ── Geschosse als Knoten im Ist-Graphen ─────────────────────────────────────

import { checkBaurechtCompliance, zaehleVollgeschosseImGraph } from './baurechtCompliance.js';

const GESCHOSSE: NonNullable<BaurechtGraphInput['geschosse']> = [
  { guid: 'g-ug', name: 'UG', art: 'Untergeschoss' },
  { guid: 'g-eg', name: 'EG', art: 'Vollgeschoss' },
  { guid: 'g-og', name: '1.OG', art: 'Vollgeschoss' },
  { guid: 'g-dg', name: 'DG', art: 'Dachgeschoss' },
];

test('every storey is a typed node of the Ist-Graph, linked to the building and to its IFC element', () => {
  const { data } = buildGraphs({ vollgeschossZahl: { ist: 99, soll: 2 }, geschosse: GESCHOSSE, raeume: [] });
  const triples = [...data].map((q) => `${q.subject.value} ${q.predicate.value} ${q.object.value}`);
  assert.ok(triples.includes('http://example.org/model#Geschoss_g-ug http://www.w3.org/1999/02/22-rdf-syntax-ns#type http://example.org/ivhb#Untergeschoss'));
  assert.ok(triples.includes('http://example.org/model#Geschoss_g-dg http://www.w3.org/1999/02/22-rdf-syntax-ns#type http://example.org/ivhb#Dachgeschoss'));
  assert.ok(triples.includes('http://example.org/model#GeprueftesGebaeude https://w3id.org/bot#hasStorey http://example.org/model#Geschoss_g-eg'));
  assert.ok(triples.includes('http://example.org/model#Geschoss_g-og http://www.w3.org/ns/prov#wasDerivedFrom urn:ifc:g-og'));
});

test('the Vollgeschosszahl is counted in the graph, not taken from the caller', () => {
  const ohne = buildGraphs({ vollgeschossZahl: { ist: 99, soll: 2 }, geschosse: GESCHOSSE, raeume: [] });
  assert.equal(zaehleVollgeschosseImGraph(ohne.data, false), 2, 'UG and DG do not count');
  const mit = buildGraphs({ vollgeschossZahl: { ist: 99, soll: 2 }, geschosse: GESCHOSSE, untergeschossAngerechnet: true, raeume: [] });
  assert.equal(zaehleVollgeschosseImGraph(mit.data, true), 3, 'UG counts when the BZO says so');
  const literal = (d: typeof ohne.data) =>
    [...d].find((q) => q.predicate.value === 'http://example.org/ivhb#vollgeschossZahl')?.object.value;
  assert.equal(literal(ohne.data), '2');
  assert.equal(literal(mit.data), '3');
});

test('with a limit of 2, three counted Vollgeschosse violate the shape (verdict from the counted graph)', async () => {
  const result = await checkBaurechtCompliance({
    vollgeschossZahl: { ist: 0, soll: 2 },
    geschosse: GESCHOSSE,
    untergeschossAngerechnet: true,
    raeume: [],
  });
  assert.equal(result.geschosszahlConforming, false);
});

test('GIS facts: the zones and the cadastre area are nodes of the Ist-Graph', () => {
  const { data } = buildGraphs({
    vollgeschossZahl: { ist: 2, soll: 2 },
    raeume: [],
    gis: { katasterFlaeche: 466.2, zonen: [{ code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 100, vollgeschosse: 2, ausnuetzungsziffer: 0.4 }] },
  });
  const t = [...data].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1] ?? q.predicate.value} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('GeprueftesGrundstueck katasterFlaeche 466.20'));
  assert.ok(t.includes('GeprueftesGrundstueck liegtInZone Zone_1'));
  assert.ok(t.includes('Zone_1 zonenCode W40'));
  assert.ok(t.includes('Zone_1 zonenAusnuetzungszifferMax 0.40'));
});

// ── Beziehungen: das Recht ist ein Ding im Graphen ──────────────────────────

import { assembleFacts } from './baurechtCompliance.js';

const MIT_GRENZE: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 3, soll: 2 },
  gesamtHoehe: { ist: 9, soll: 12 },
  raeume: [],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'n1', distance: 5 },
    andereSeiten: [{ neighborId: 'n2', distance: 7 }],
    grossSoll: 8,
    kleinSoll: 4,
  },
};

test('the limits of the bot travel along Gebäude -> Grundstück -> Zone and are stored at the checked thing', () => {
  const { data, shapes } = buildGraphs(MIT_GRENZE);
  const facts = assembleFacts(data, shapes);
  const t = [...facts].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('GeprueftesGebaeude stehtAuf GeprueftesGrundstueck'));
  assert.ok(t.includes('GeprueftesGrundstueck massgebendeZone Zone_Bot'));
  assert.ok(t.includes('Zone_Bot zonenVollgeschosseMax 2'));
  assert.ok(t.includes('GeprueftesGebaeude geltendeVollgeschosseMax 2'), 'derived along stehtAuf / massgebendeZone');
  assert.ok(t.includes('GeprueftesGebaeude geltendeGesamthoeheMax 12.00'));
  // The Grenzabstand limit differs per kind of side: large for the Hauptwohnseite, small for the others.
  assert.ok(t.includes('Nachbar_n1 geltendeGrenzabstandMin 8.00'), 'Hauptwohnseite: seiteVon / stehtAuf / massgebendeZone -> gross');
  assert.ok(t.includes('Nachbar_n2 geltendeGrenzabstandMin 4.00'), 'andere Seite: -> klein');
  assert.ok(t.includes('Nachbar_n1 grenztAn Parzelle_n1'));
});

test('the verdict follows the relations: the same value passes under one zone limit and fails under another', async () => {
  for (const [limit, expected] of [[3, true], [2, false]] as const) {
    const { data, shapes } = buildGraphs({ ...MIT_GRENZE, vollgeschossZahl: { ist: 3, soll: limit } });
    assert.equal((await validateAgainstShapes(data, shapes)).geschosszahlConforming, expected, `limit ${limit}`);
  }
});

test('Grenzabstand: the Hauptwohnseite is measured against the large limit, the other sides against the small one', async () => {
  const { data, shapes } = buildGraphs(MIT_GRENZE);
  const r = await validateAgainstShapes(data, shapes);
  assert.equal(r.grenzabstandDetails.get('n1'), false, '5 m < 8 m');
  assert.equal(r.grenzabstandDetails.get('n2'), true, '7 m >= 4 m');
  assert.equal(r.grenzabstandConforming, false);
});

test('cut the relation and the limit no longer reaches the building: nothing is evaluated instead of a wrong verdict', async () => {
  const { data, shapes } = buildGraphs({ ...MIT_GRENZE, gesamtHoehe: { ist: 30, soll: 12 } });
  // Remove the stehtAuf edge (building no longer stands on the parcel).
  const cut = rdf.dataset([...data].filter((q) => q.predicate.value !== 'http://example.org/ivhb#stehtAuf'));
  const r = await validateAgainstShapes(cut, shapes);
  assert.equal(r.gebaeudehoeheConforming, undefined, 'height is not evaluated without the relation');
  const whole = await validateAgainstShapes(data, shapes);
  assert.equal(whole.gebaeudehoeheConforming, false, 'with the relation the 30 m building violates 12 m');
});

test('a room is linked to its storey (bot:hasSpace) when the storey is a node of the graph', () => {
  const { data } = buildGraphs({
    vollgeschossZahl: { ist: 2, soll: 3 },
    geschosse: [{ guid: 'g-eg', name: 'EG', art: 'Vollgeschoss' }],
    raeume: [
      { guid: 'r1', name: 'Wohnen', heightMeters: 2.6, geschossGuid: 'g-eg' },
      { guid: 'r2', name: 'Keller', heightMeters: 2.4, geschossGuid: 'g-unbekannt' },
      { guid: 'r3', name: 'Flur', heightMeters: 2.5 },
    ],
  });
  const links = [...data].filter((q) => q.predicate.value === 'https://w3id.org/bot#hasSpace').map((q) => `${q.subject.value.split('#')[1]} ${q.object.value.split('#')[1]}`);
  assert.deepEqual(links, ['Geschoss_g-eg Raum_r1'], 'no dangling link to a storey that is not in the graph, none without a storey');
});

test('the law view shows the zones with their limits and how the parcel connects to them', async () => {
  const { data, shapes } = buildGraphs({
    ...MIT_GRENZE,
    gis: { katasterFlaeche: 466, zonen: [{ code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 100, vollgeschosse: 2 }] },
  });
  const r = await validateAgainstShapes(data, shapes);
  const labels = r.rechtGraph.nodes.map((n) => n.label);
  assert.ok(labels.some((l) => /Zone_Bot/.test(l)), labels.join(', '));
  assert.ok(labels.some((l) => /Zone_1/.test(l)));
  const edges = r.rechtGraph.edges.map((e) => e.label);
  assert.ok(edges.includes('ivhb:massgebendeZone') && edges.includes('ivhb:liegtInZone') && edges.includes('ivhb:zonenVollgeschosseMax'));
  assert.ok(!edges.some((l) => /geltende|plan[A-Z]/.test(l)), 'derived limits are not part of the view');
});
