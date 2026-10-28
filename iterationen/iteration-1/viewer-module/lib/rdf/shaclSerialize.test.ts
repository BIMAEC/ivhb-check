/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { shapesToTurtle, shapesFromTurtle, shapesToJsonLd, shapesFromJsonLd, parseShapesAutoDetect, extractAuxiliaryInputData, repairSurplusClosers, looksLikeSollGraph } from './shaclSerialize.js';

const SAMPLE_INPUT: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 8, soll: 6 },
  ausnuetzungsziffer: { ist: 0.31, soll: 0.5 },
  gesamtHoehe: { ist: 24, soll: 18 },
  raeume: [
    { guid: 'room-a', name: 'Wohnzimmer', heightMeters: 2.5 },
    { guid: 'room-b', name: 'Keller', heightMeters: 2.1 },
  ],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'nb-main', distance: 18.87 },
    andereSeiten: [
      { neighborId: 'nb-ok', distance: 7.14 },
      { neighborId: 'nb-fail', distance: 1.5 },
    ],
    grossSoll: 6,
    kleinSoll: 3,
  },
};

test('Turtle round-trip reproduces the same validation verdict', async () => {
  const { data, shapes } = buildGraphs(SAMPLE_INPUT);
  const before = await validateAgainstShapes(data, shapes);

  const turtle = await shapesToTurtle(shapes);
  assert.match(turtle, /VollgeschosszahlShape/);
  assert.match(turtle, /sh:NodeShape/);

  const reparsedShapes = shapesFromTurtle(turtle);
  const after = await validateAgainstShapes(data, reparsedShapes);

  assert.equal(after.geschosszahlConforming, before.geschosszahlConforming);
  assert.equal(after.ausnuetzungConforming, before.ausnuetzungConforming);
  assert.equal(after.gebaeudehoeheConforming, before.gebaeudehoeheConforming);
  assert.equal(after.grenzabstandConforming, before.grenzabstandConforming);
  assert.deepEqual([...after.raumConformance], [...before.raumConformance]);
  assert.deepEqual([...after.grenzabstandDetails], [...before.grenzabstandDetails]);
});

test('JSON-LD round-trip reproduces the same validation verdict', async () => {
  const { data, shapes } = buildGraphs(SAMPLE_INPUT);
  const before = await validateAgainstShapes(data, shapes);

  const jsonld = shapesToJsonLd(shapes);
  const parsed = JSON.parse(jsonld);
  assert.ok(Array.isArray(parsed['@graph']));
  assert.ok(parsed['@graph'].length >= 5); // Vollgeschosszahl/Ausnuetzung/GesamtHoehe/LichteHoehe/Haupt/AndereSeite

  const reparsedShapes = shapesFromJsonLd(jsonld);
  const after = await validateAgainstShapes(data, reparsedShapes);

  assert.equal(after.geschosszahlConforming, before.geschosszahlConforming);
  assert.equal(after.ausnuetzungConforming, before.ausnuetzungConforming);
  assert.equal(after.gebaeudehoeheConforming, before.gebaeudehoeheConforming);
  assert.equal(after.grenzabstandConforming, before.grenzabstandConforming);
  assert.deepEqual([...after.raumConformance], [...before.raumConformance]);
  assert.deepEqual([...after.grenzabstandDetails], [...before.grenzabstandDetails]);
});

test('editing a JSON-LD threshold changes the verdict on re-validation', async () => {
  const { data, shapes } = buildGraphs(SAMPLE_INPUT);
  const doc = JSON.parse(shapesToJsonLd(shapes));
  const gesamtHoeheShape = doc['@graph'].find((s: { '@id': string }) => s['@id'] === 'ivhb:GesamtHoeheShape');
  assert.ok(gesamtHoeheShape);
  gesamtHoeheShape['sh:property']['sh:maxInclusive'] = 30; // raise the ceiling above the ist value (24)

  const edited = shapesFromJsonLd(JSON.stringify(doc));
  const result = await validateAgainstShapes(data, edited);
  assert.equal(result.gebaeudehoeheConforming, true);
});

test('shapesFromTurtle throws a clear error on malformed Turtle', () => {
  assert.throws(() => shapesFromTurtle('this is not turtle @@@ <<<'));
});

test('shapesFromJsonLd throws a clear error on malformed JSON', () => {
  assert.throws(() => shapesFromJsonLd('{not json'), /Ungültiges JSON/);
});

test('shapesFromJsonLd throws a clear error on missing @graph', () => {
  assert.throws(() => shapesFromJsonLd('{}'), /@graph/);
});

test('shapesFromJsonLd parses a non-NodeShape @graph entry generically and extractAuxiliaryInputData reads it back', () => {
  const doc = JSON.stringify({
    '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' },
    '@graph': [
      {
        '@id': 'ivhb:VollgeschosszahlShape',
        '@type': 'sh:NodeShape',
        'sh:targetClass': 'ivhb:Gebaeude',
        'sh:property': { 'sh:path': 'ivhb:vollgeschossZahl', 'sh:maxInclusive': 3, 'sh:message': '...' },
      },
      {
        '@id': 'ivhb:Eingabedaten',
        '@type': 'ivhb:Eingabedaten',
        'ivhb:adresse': 'Musterstrasse 1, 8000 Zürich',
        'ivhb:grundstuecksflaeche': 2776,
        'ivhb:untergeschossAngerechnet': false,
      },
    ],
  });
  const graph = shapesFromJsonLd(doc);
  const aux = extractAuxiliaryInputData(graph);
  assert.equal(aux.adresse, 'Musterstrasse 1, 8000 Zürich');
  assert.equal(aux.grundstuecksflaeche, 2776);
  assert.equal(aux.untergeschossAngerechnet, false);
});

test('extractAuxiliaryInputData works from Turtle too (the same parsed DatasetCore, no shape-specific handling)', () => {
  const turtle = `@prefix ivhb: <http://example.org/ivhb#>.
ivhb:Eingabedaten a ivhb:Eingabedaten;
    ivhb:adresse "Teststrasse 1";
    ivhb:grundstuecksflaeche 450;
    ivhb:untergeschossAngerechnet true.`;
  const aux = extractAuxiliaryInputData(shapesFromTurtle(turtle));
  assert.equal(aux.adresse, 'Teststrasse 1');
  assert.equal(aux.grundstuecksflaeche, 450);
  assert.equal(aux.untergeschossAngerechnet, true);
});

test('extractAuxiliaryInputData still reads the former name kellergeschossAngerechnet (sent by the Atlas API)', () => {
  const turtle = `@prefix ivhb: <http://example.org/ivhb#>.
ivhb:Eingabedaten a ivhb:Eingabedaten;
    ivhb:adresse "Teststrasse 1";
    ivhb:kellergeschossAngerechnet false.`;
  const aux = extractAuxiliaryInputData(shapesFromTurtle(turtle));
  assert.equal(aux.untergeschossAngerechnet, false);
});

test('extractAuxiliaryInputData returns all-undefined when no Eingabedaten node is present', () => {
  const { shapes } = buildGraphs(SAMPLE_INPUT);
  const aux = extractAuxiliaryInputData(shapes);
  assert.deepEqual(aux, {});
});

test('parseShapesAutoDetect picks JSON-LD for JSON input and Turtle for everything else', async () => {
  const { shapes } = buildGraphs(SAMPLE_INPUT);
  const jsonld = shapesToJsonLd(shapes);
  const turtle = await shapesToTurtle(shapes);

  assert.equal(parseShapesAutoDetect(jsonld).size, shapes.size);
  assert.equal(parseShapesAutoDetect(turtle).size, shapes.size);
});

test('parseShapesAutoDetect surfaces the JSON-LD-specific error for JSON that just has the wrong shape, instead of a confusing Turtle error', () => {
  assert.throws(() => parseShapesAutoDetect('{"foo": "bar"}'), /@graph/);
});

test('an answer with one closing brace too many (as the Baurechtsbot sometimes ends it) is read; other broken JSON still fails', () => {
  const head = '{"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#"},"@graph":[{"@id":"ivhb:VollgeschosszahlShape","@type":"sh:NodeShape","sh:targetClass":"ivhb:Gebaeude","sh:property":{"sh:path":"ivhb:vollgeschossZahl","sh:maxInclusive":3}},{"@id":"ivhb:Eingabedaten","@type":"ivhb:Eingabedaten","ivhb:adresse":"x","ivhb:ohneGrenzwert":"Gesamthöhe: nicht festgelegt; Text mit } und ] im String"';
  const ok = `${head}} ]}`;
  assert.deepEqual(extractAuxiliaryInputData(parseShapesAutoDetect(ok)).ohneGrenzwert, 'Gesamthöhe: nicht festgelegt; Text mit } und ] im String');
  const zuviel = `${head}}}]}`;
  const aux = extractAuxiliaryInputData(parseShapesAutoDetect(zuviel));
  assert.equal(aux.ohneGrenzwert, 'Gesamthöhe: nicht festgelegt; Text mit } und ] im String', 'brackets inside strings are kept');
  assert.equal(repairSurplusClosers(ok), undefined, 'a valid document needs no repair');
  assert.throws(() => parseShapesAutoDetect(`${head}} `), /Ungültiges JSON/, 'a missing bracket is not guessed');
});

test('an ivhb: answer is recognised as a Soll-Graph, the classic baurecht: JSON-LD is not (also with a broken bracket)', () => {
  const soll = '{"@context":{"sh":"http://www.w3.org/ns/shacl#"},"@graph":[{"@id":"ivhb:Eingabedaten","@type":"ivhb:Eingabedaten"}]}';
  assert.equal(looksLikeSollGraph(soll), true);
  assert.equal(looksLikeSollGraph(`${soll}}`), true);
  assert.equal(looksLikeSollGraph('@prefix sh: <http://www.w3.org/ns/shacl#>.\nivhb:X a sh:NodeShape.'), true);
  assert.equal(looksLikeSollGraph('{"@type":"bot:Building","baurecht:adresse":"x","baurecht:zulaessigeVollgeschosse":3}'), false);
  assert.equal(looksLikeSollGraph(''), false);
});
