/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeEnvelopeVolume, computeRoofColumns, type VolumeMeshLike } from './bauvolumen.js';

/** Axis-aligned box as a closed 12-triangle mesh; Y is up. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, ifcType = 'IfcWall'): VolumeMeshLike {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
    [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
  ];
  const f = [
    [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
    [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
    [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0],
  ];
  return { ifcType, positions: new Float32Array(v.flat()), indices: new Uint32Array(f.flat()) };
}

const NONE: ReadonlySet<string> = new Set();
const within = (actual: number, expected: number, pct: number) =>
  assert.ok(Math.abs(actual - expected) <= expected * pct, `${actual} not within ${pct * 100}% of ${expected}`);

describe('computeEnvelopeVolume', () => {
  it('measures a simple box', () => {
    const r = computeEnvelopeVolume([box(0, 0, 0, 10, 3, 10)], NONE, 0);
    assert.ok(r);
    within(r.volume, 300, 0.05);
    within(r.footprintArea, 100, 0.05);
  });

  it('counts only the part above the reference height', () => {
    const r = computeEnvelopeVolume([box(0, -2, 0, 10, 3, 10)], NONE, 0);
    assert.ok(r);
    within(r.volume, 300, 0.05);
  });

  it('does not double-count overlapping parts (wall standing on a slab)', () => {
    const slab = box(0, 0, 0, 10, 0.3, 10, 'IfcSlab');
    const wall = box(0, 0.3, 0, 10, 3, 0.3, 'IfcWall');
    const r = computeEnvelopeVolume([slab, wall], NONE, 0);
    assert.ok(r);
    // slab 10x10 at 0.3 m + wall strip 10 x 0.3 raised to 3 m instead of 0.3 m
    const expected = 10 * 10 * 0.3 + 10 * 0.3 * (3 - 0.3);
    within(r.volume, expected, 0.15);
  });

  it('ignores excluded IFC types', () => {
    const site = box(-50, 0, -50, 50, 0.1, 50, 'IfcSite');
    const r = computeEnvelopeVolume([site, box(0, 0, 0, 10, 3, 10)], new Set(['IfcSite']), 0);
    assert.ok(r);
    within(r.volume, 300, 0.05);
  });

  it('applies the mesh origin offset', () => {
    const m = box(0, 0, 0, 10, 3, 10);
    (m as { origin?: number[] }).origin = [1000, 0, 2000];
    const r = computeEnvelopeVolume([m], NONE, 0);
    assert.ok(r);
    within(r.volume, 300, 0.05);
  });

  it('returns zero volume when nothing reaches above the reference', () => {
    const r = computeEnvelopeVolume([box(0, -3, 0, 10, 0, 10)], NONE, 0);
    assert.ok(r);
    assert.strictEqual(r.volume, 0);
  });

  it('keeps a thin wall (0.25 m) from vanishing between raster cells', () => {
    const r = computeEnvelopeVolume([box(0, 0, 0, 10, 24, 0.25)], NONE, 0);
    assert.ok(r);
    // true volume 60 m3; cells are at least 0.1 m so the wall stays visible
    assert.ok(r.volume > 40 && r.volume < 120, `thin wall volume ${r.volume}`);
  });
});

describe('computeRoofColumns', () => {
  it('a column lies where the building is: never outside the footprint, even when the edge falls on a cell boundary', () => {
    // 10 x 8 m roof; the east edge x = 10 lies on the boundary of the 2 m cells, whose centre would be x = 11.
    const r = computeRoofColumns([box(0, 0, 0, 10, 9, 8)], NONE, 0);
    assert.ok(r);
    for (const c of r.columns) {
      assert.ok(c.x >= -1e-6 && c.x <= 10 + 1e-6 && c.z >= -1e-6 && c.z <= 8 + 1e-6, `column (${c.x}, ${c.z}) outside the building`);
    }
    assert.ok(r.columns.some((c) => Math.abs(c.x) < 1e-6), 'the west edge is sampled itself');
    assert.ok(r.columns.some((c) => Math.abs(c.x - 10) < 1e-6), 'the east edge is sampled itself');
  });
});
