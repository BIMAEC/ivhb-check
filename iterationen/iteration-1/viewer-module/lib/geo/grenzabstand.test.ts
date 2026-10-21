/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGrenzabstand, clipNeighborHull, type NeighborParcel } from './grenzabstand.js';
import type { Pt } from './grenzabstand-geometry.js';

// Own parcel: a 20x20 square. Building hull: a smaller square well inside it,
// 5m from every own-parcel edge.
const ownRing: Pt[] = [[0, 0], [20, 0], [20, 20], [0, 20], [0, 0]];
const buildingHull: Pt[] = [[5, 5], [15, 5], [15, 15], [5, 15]];

// Neighbors that each border exactly one side of the own parcel, so each
// wins the "nearest neighbor to this segment" contest for that segment.
const neighborBottom: NeighborParcel = { id: 'bottom', ring: [[0, -10], [20, -10], [20, -1], [0, -1], [0, -10]] };
const neighborRight: NeighborParcel = { id: 'right', ring: [[21, 0], [30, 0], [30, 20], [21, 20], [21, 0]] };
const neighborTop: NeighborParcel = { id: 'top', ring: [[0, 21], [20, 21], [20, 30], [0, 30], [0, 21]] };
const neighborLeft: NeighborParcel = { id: 'left', ring: [[-10, 0], [-1, 0], [-1, 20], [-10, 20], [-10, 0]] };

// A parcel far away (e.g. across a road) that never wins any own-parcel
// segment's "nearest neighbor" contest, since the four parcels above are
// always closer to every one of the own parcel's four segments.
const neighborFar: NeighborParcel = {
  id: 'far-across-road',
  ring: [[100, 100], [110, 100], [110, 110], [100, 110], [100, 100]],
};

test('computeGrenzabstand reports a real distance for a non-adjacent (never-nearest) neighbor, not 0', () => {
  const result = computeGrenzabstand(
    buildingHull,
    ownRing,
    [neighborBottom, neighborRight, neighborTop, neighborLeft, neighborFar],
    /* grossSoll */ 3,
  );

  const far = result.andereSeiten.find((s) => s.neighborId === 'far-across-road')
    ?? (result.hauptwohnseite?.neighborId === 'far-across-road' ? result.hauptwohnseite : undefined);
  assert.ok(far, 'far-across-road neighbor must appear in the result');
  // The real gap between the building hull and the far parcel is roughly
  // sqrt(85^2 + 85^2) ~= 120m — nowhere near 0. The bug produced exactly 0.
  assert.ok(far.distance > 50, `expected a large real distance, got ${far.distance}`);
});

test('computeGrenzabstand still reports the correct small distance for a genuinely adjacent neighbor', () => {
  const result = computeGrenzabstand(buildingHull, ownRing, [neighborRight], 3);
  // The distance is measured from the building hull to the OWN parcel's
  // boundary segment (attributed to whichever neighbor is nearest to that
  // segment) — building hull's right edge is at x=15, own boundary at
  // x=20 -> gap = 5.
  const right = result.hauptwohnseite?.neighborId === 'right'
    ? result.hauptwohnseite
    : result.andereSeiten.find((s) => s.neighborId === 'right');
  assert.ok(right);
  assert.ok(Math.abs(right.distance - 5) < 0.01, `expected ~5m, got ${right.distance}`);
});

test('clipNeighborHull falls back to nearest points instead of vanishing for a far parcel', () => {
  const hull = clipNeighborHull(neighborFar.ring, ownRing, 20);
  assert.ok(hull.length >= 2, 'a far parcel must still produce a representative hull, not an empty one');
});
