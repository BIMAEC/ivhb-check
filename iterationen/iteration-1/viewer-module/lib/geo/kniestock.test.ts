/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeKniestockHoehe } from './kniestock.js';

/** A wall along X at depth `z`, from x 0 to `length`, standing on y = `foot`, flat top at `top`. */
function flatWall(z: number, foot: number, top: number, length = 10) {
  const xs = [0, length / 2, length];
  const positions: number[] = [];
  for (const x of xs) positions.push(x, foot, z, x, top, z);
  return { ifcType: 'IfcWall', positions };
}

/** A gable wall: the upper edge rises from `eave` at both ends to `ridge` in the middle. */
function gableWall(z: number, foot: number, eave: number, ridge: number, length = 8) {
  const positions: number[] = [];
  const profile: Array<[number, number]> = [[0, eave], [length / 4, (eave + ridge) / 2], [length / 2, ridge], [(3 * length) / 4, (eave + ridge) / 2], [length, eave]];
  for (const [x, top] of profile) positions.push(x, foot, z, x, top, z);
  return { ifcType: 'IfcWall', positions };
}

test('the Kniestockhöhe is the eaves wall top minus the Dachgeschoss floor', () => {
  // Floor at 6.00 m, eaves walls end at 7.20 m: Kniestock 1.20 m.
  const walls = [flatWall(0, 6, 7.2), flatWall(8, 6, 7.2)];
  assert.ok(Math.abs((computeKniestockHoehe(walls, 6) ?? NaN) - 1.2) < 1e-9);
});

test('gable walls do not count: they have no single intersection line with the roof', () => {
  const walls = [flatWall(0, 6, 7.2), gableWall(0, 6, 7.2, 9.6)];
  assert.ok(Math.abs((computeKniestockHoehe(walls, 6) ?? NaN) - 1.2) < 1e-9, 'the ridge height of the gable is not the Kniestock');
});

test('the highest eaves wall decides (the less favourable side)', () => {
  const walls = [flatWall(0, 6, 7.0), flatWall(8, 6, 7.6)];
  assert.ok(Math.abs((computeKniestockHoehe(walls, 6) ?? NaN) - 1.6) < 1e-9);
});

test('no eaves wall (only gables) or no wall: no value instead of a guess', () => {
  assert.equal(computeKniestockHoehe([gableWall(0, 6, 7.2, 9.6)], 6), undefined);
  assert.equal(computeKniestockHoehe([], 6), undefined);
});

test('a wall that ends below the floor gives no value', () => {
  assert.equal(computeKniestockHoehe([flatWall(0, 4, 5.5)], 6), undefined);
});
