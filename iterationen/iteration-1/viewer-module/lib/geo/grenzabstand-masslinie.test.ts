/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGrenzabstand } from './grenzabstand';
import { berechneMasslinien } from './grenzabstand-masslinie';
import type { Pt } from './grenzabstand-geometry';

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

// Own parcel 0..30 x 0..40 with a neighbour on every side; the building 6..16 x 3..33.
// (A boundary segment belongs to the NEAREST neighbour: without a neighbour south, the south edge would go to the east one.)
const OWN = rect(0, 0, 30, 40);
const NACHBARN = [
  { id: 'ost', ring: rect(30, 0, 60, 40) },
  { id: 'nord', ring: rect(0, 40, 30, 70) },
  { id: 'sued', ring: rect(0, -30, 30, 0) },
  { id: 'west', ring: rect(-30, 0, 0, 40) },
];
const HAUS = rect(6, 3, 16, 33);

test('the line runs from the building to the boundary, as long as the computed distance', () => {
  const rechnung = computeGrenzabstand(HAUS, OWN, NACHBARN, 8);
  const linien = berechneMasslinien(HAUS, OWN, NACHBARN);
  const ost = linien.find((l) => l.neighborId === 'ost');
  const nord = linien.find((l) => l.neighborId === 'nord');
  assert.ok(ost && nord);
  const distanz = (id: string) =>
    [rechnung.hauptwohnseite, ...rechnung.andereSeiten].find((s) => s?.neighborId === id)?.distance;
  for (const l of linien) assert.ok(Math.abs(l.laenge - distanz(l.neighborId)!) < 1e-9, `${l.neighborId}: ${l.laenge} vs ${distanz(l.neighborId)}`);
  assert.equal(ost.laenge, 14, 'building edge x = 16 to the east boundary x = 30');
  assert.equal(nord.laenge, 7, 'building edge y = 33 to the north boundary y = 40');
  assert.equal(linien.find((l) => l.neighborId === 'sued')?.laenge, 3);
  assert.equal(linien.find((l) => l.neighborId === 'west')?.laenge, 6);
});

test('both ends of the line lie where they should: on the building and on the boundary of the own parcel', () => {
  const ost = berechneMasslinien(HAUS, OWN, NACHBARN).find((l) => l.neighborId === 'ost')!;
  assert.equal(ost.von[0], 16, 'on the east edge of the building');
  assert.equal(ost.nach[0], 30, 'on the east boundary');
  assert.equal(ost.von[1], ost.nach[1], 'perpendicular to the boundary');
});

test('a neighbour that touches no boundary segment gets the shortest gap between the hulls', () => {
  const fern = [{ id: 'fern', ring: rect(100, 100, 110, 110) }];
  const linien = berechneMasslinien(HAUS, OWN, [...NACHBARN, ...fern]);
  assert.ok(linien.find((l) => l.neighborId === 'fern'), 'drawn, though far away');
});

test('no neighbours, no lines', () => {
  assert.deepEqual(berechneMasslinien(HAUS, OWN, []), []);
});
