/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGraphs,
  validateAgainstShapes,
  withStandardRaumhoehenShape,
  type BaurechtGraphInput,
} from './baurechtCompliance.js';
import { shapesFromJsonLd } from './shaclSerialize.js';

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

test('a custom Soll-Graph missing LichteHoeheShape does NOT silently stop checking Raumhöhen', async () => {
  const { data, shapes: generatedShapes } = buildGraphs(INPUT);
  const customShapes = shapesFromJsonLd(CUSTOM_SHAPES_WITHOUT_RAUMHOEHEN);

  // Without the fix: validating directly against customShapes would find
  // no LichteHoeheShape at all, so raumConformance would show BOTH rooms as
  // "conforming" (true) by default — silently missing the real violation.
  const naive = await validateAgainstShapes(data, customShapes);
  assert.equal(naive.raumConformance.get('a'), true, 'sanity check: without the merge, the violation is indeed invisible');

  const merged = withStandardRaumhoehenShape(customShapes, generatedShapes);
  const result = await validateAgainstShapes(data, merged);

  // The custom Vollgeschosszahl shape (max 3) must still apply.
  assert.equal(result.geschosszahlConforming, false);
  // Raumhöhen must ALSO still apply, even though the custom Soll-Graph never mentioned it.
  assert.equal(result.raumConformance.get('a'), false, '2.10 m room must fail the fixed 2.40 m minimum');
  assert.equal(result.raumConformance.get('b'), true, '2.50 m room must pass');
});

test('withStandardRaumhoehenShape leaves an explicit custom LichteHoeheShape untouched (advanced override)', async () => {
  const { shapes: generatedShapes } = buildGraphs(INPUT);
  const customWithOwnOverride = JSON.parse(CUSTOM_SHAPES_WITHOUT_RAUMHOEHEN);
  customWithOwnOverride['@graph'].push({
    '@id': 'ivhb:LichteHoeheShape',
    '@type': 'sh:NodeShape',
    'sh:targetClass': 'bot:Space',
    'sh:property': { 'sh:path': 'ivhb:lichteHoehe', 'sh:minInclusive': 2.0, 'sh:message': 'custom override' },
  });
  const customShapes = shapesFromJsonLd(JSON.stringify(customWithOwnOverride));

  const merged = withStandardRaumhoehenShape(customShapes, generatedShapes);
  assert.equal(merged, customShapes, 'must return the SAME dataset unchanged, not merge in the standard 2.40 m shape on top of it');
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
