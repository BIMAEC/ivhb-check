/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * «Knapp»: a value within its measurement uncertainty of the limit cannot be judged with certainty.
 * The uncertainty belongs to the quantity (ontology: `ivhb:messunsicherheit`); the verdict of the
 * fixed rules stays what it is, «knapp» is a hint next to it.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, validateAgainstShapes } from './baurechtCompliance.js';
import { istKnapp, PRUEFGROESSEN } from './ivhbRegistry.js';

test('no quantity carries an uncertainty at the moment: every verdict is given without «knapp»', () => {
  for (const def of Object.values(PRUEFGROESSEN)) {
    assert.equal((def as { messunsicherheit?: number }).messunsicherheit, undefined, def.key);
  }
  assert.equal(istKnapp(PRUEFGROESSEN.gesamtHoehe, 12.1, 12), false);
  assert.equal(istKnapp(PRUEFGROESSEN.fassadenHoehe, 8.01, 8.1), false);
  assert.equal(istKnapp(PRUEFGROESSEN.kniestockHoehe, 1.01, 1), false);
  assert.equal(istKnapp(PRUEFGROESSEN.grenzAbstandHauptwohnseite, 8.1, 8), false);
  assert.equal(istKnapp(PRUEFGROESSEN.vollgeschossZahl, 3, 3), false, 'exact quantities are never knapp');
});

test('a quantity with an uncertainty is «knapp» within it, on either side (the mechanism stays)', () => {
  const mitUnsicherheit = { ...PRUEFGROESSEN.gesamtHoehe, messunsicherheit: 0.5 };
  assert.equal(istKnapp(mitUnsicherheit, 12.3, 12), true, '0.3 m over the limit');
  assert.equal(istKnapp(mitUnsicherheit, 11.6, 12), true, '0.4 m under the limit');
  assert.equal(istKnapp(mitUnsicherheit, 12.5, 12), true, 'exactly at the uncertainty');
  assert.equal(istKnapp(mitUnsicherheit, 13, 12), false, 'clearly over');
  assert.equal(istKnapp(mitUnsicherheit, 9, 12), false, 'clearly under');
});

const MIT_HOEHE = (ist: number) => ({ vollgeschossZahl: { ist: 3 }, raeume: [], gesamtHoehe: { ist, soll: 12 } });

test('the explanation carries no «knapp» hint; the verdict stays the rule’s', async () => {
  for (const [ist, verletzt, knapp] of [
    [12.3, true, false], // a little over: violated
    [11.6, false, false], // a little under: passes
    [14, true, false],
    [9, false, false],
  ] as const) {
    const { data, shapes } = buildGraphs(MIT_HOEHE(ist));
    const r = await validateAgainstShapes(data, shapes);
    const b = r.begruendungen.find((x) => x.grenze === 12);
    assert.ok(b, `no explanation for ${ist}`);
    assert.equal(b.verletzt, verletzt, `verdict for ${ist}`);
    assert.equal(b.knapp, knapp, `knapp for ${ist}`);
    assert.equal(b.unsicherheit, undefined);
  }
});

test('Raumhöhe has no uncertainty and is never knapp', async () => {
  const { data, shapes } = buildGraphs({
    vollgeschossZahl: { ist: 3 },
    raeume: [{ guid: 'r', name: 'Wohnen', heightMeters: 2.41 }],
  });
  const r = await validateAgainstShapes(data, shapes);
  const raum = r.begruendungen.find((b) => b.label.startsWith('Raumhöhe'));
  assert.ok(raum);
  assert.equal(raum.knapp, false);
});
