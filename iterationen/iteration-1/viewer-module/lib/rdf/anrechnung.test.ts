/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anrechnung, normalgeschossflaeche } from './anrechnung.js';

const nah = (a: number | undefined, b: number) => assert.ok(a !== undefined && Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('the Normalgeschossfläche is the permitted utilisation spread evenly over the permitted Vollgeschosse', () => {
  // Oberrieden W3 55: 1262 m² x 0.55 / 3 storeys
  nah(normalgeschossflaeche(1262, 0.55, 3), (1262 * 0.55) / 3);
});

test('without one of the three values there is no Normalgeschossfläche', () => {
  assert.equal(normalgeschossflaeche(undefined, 0.55, 3), undefined);
  assert.equal(normalgeschossflaeche(1262, undefined, 3), undefined);
  assert.equal(normalgeschossflaeche(1262, 0.55, undefined), undefined);
  assert.equal(normalgeschossflaeche(1262, 0.55, 0), undefined);
});

test('Vollgeschosse count in full; Dach-, Attika- and Untergeschosse only above the Normalgeschossfläche (§ 255 Abs. 3 PBG)', () => {
  const normal = 231; // m²
  const r = anrechnung(
    [
      { art: 'Vollgeschoss', flaeche: 240 },
      { art: 'Dachgeschoss', flaeche: 200 }, // below the Normalgeschossfläche: nothing counts
      { art: 'Untergeschoss', flaeche: 281 }, // 50 m² above: 50 count
    ],
    normal,
  );
  nah(r.flaeche, 240 + 0 + 50);
  nah(r.gekuerzt, 200 + 231);
});

test('the anrechenbare Untergeschosszahl is the Untergeschoss area in Normalgeschossflächen (1/2 = 0.5)', () => {
  const normal = 200;
  nah(anrechnung([{ art: 'Untergeschoss', flaeche: 100 }], normal).untergeschosse, 0.5);
  nah(anrechnung([{ art: 'Untergeschoss', flaeche: 100 }, { art: 'Untergeschoss', flaeche: 300 }], normal).untergeschosse, 2);
});

test('without a Normalgeschossfläche everything counts as before and the Untergeschosszahl is not evaluated', () => {
  const r = anrechnung([{ art: 'Vollgeschoss', flaeche: 100 }, { art: 'Untergeschoss', flaeche: 80 }, { art: 'Dachgeschoss', flaeche: 60 }], undefined);
  nah(r.flaeche, 240);
  nah(r.gekuerzt, 0);
  assert.equal(r.untergeschosse, undefined);
});

test('Untergeschosse the BZO counts as Vollgeschosse count in full', () => {
  const r = anrechnung([{ art: 'Untergeschoss', flaeche: 100 }], 200, true);
  nah(r.flaeche, 100);
  nah(r.gekuerzt, 0);
});

test('a building without Untergeschoss carries no Untergeschosszahl', () => {
  assert.equal(anrechnung([{ art: 'Vollgeschoss', flaeche: 100 }], 200).untergeschosse, undefined);
});
