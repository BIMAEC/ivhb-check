/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import { computeFacadeTops, type FacadeMeshLike } from './fassadenhoehe.js';

/** Vertices of a wall along X from x0..x1 at depth z (thickness 0.3), bottom y0, flat top yTop. */
function flatWall(x0: number, x1: number, z: number, y0: number, yTop: number): FacadeMeshLike {
  const pts: number[] = [];
  for (const zz of [z, z + 0.3]) {
    for (const x of [x0, x1]) {
      pts.push(x, y0, zz, x, yTop, zz);
    }
  }
  return { ifcType: 'IfcWall', positions: pts };
}

/** Gable wall: rectangle up to yEave, triangle apex yRidge in the middle. */
function gableWall(x0: number, x1: number, z: number, y0: number, yEave: number, yRidge: number): FacadeMeshLike {
  const mid = (x0 + x1) / 2;
  const pts: number[] = [];
  for (const zz of [z, z + 0.3]) {
    pts.push(x0, y0, zz, x1, y0, zz, x0, yEave, zz, x1, yEave, zz, mid, yRidge, zz);
    // dense points along the sloped edges so each profile bin has a top vertex
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const x = x0 + (x1 - x0) * t;
      const y = t <= 0.5 ? yEave + (yRidge - yEave) * (t / 0.5) : yEave + (yRidge - yEave) * ((1 - t) / 0.5);
      pts.push(x, y, zz);
    }
  }
  return { ifcType: 'IfcWall', positions: pts };
}

describe('computeFacadeTops', () => {
  it('flat-topped walls are traufseitig and give the top edge', () => {
    const r = computeFacadeTops([flatWall(0, 10, 0, 0, 6.2), flatWall(0, 10, 8, 0, 6.2)]);
    assert.ok(r.traufseitigTopY !== undefined);
    assert.ok(Math.abs((r.traufseitigTopY as number) - 6.2) < 1e-9);
    assert.strictEqual(r.giebelseitig, undefined);
    assert.strictEqual(r.facades.every((f) => !f.sloped), true);
  });

  it('a gable wall is classified giebelseitig with ridge height and span', () => {
    const r = computeFacadeTops([flatWall(0, 12, 0, 0, 6.0), gableWall(0, 8, 0, 0, 6.0, 10.0)]);
    assert.ok(Math.abs((r.traufseitigTopY as number) - 6.0) < 1e-9);
    assert.ok(r.giebelseitig);
    assert.ok(Math.abs((r.giebelseitig as { topY: number }).topY - 10.0) < 1e-9);
    assert.ok(Math.abs((r.giebelseitig as { span: number }).span - 8) < 0.5);
  });

  it('a railing within 1 m of a flat-roof facade raises it; one set back 1.5 m does not', () => {
    const wall = flatWall(0, 10, 0, 0, 6.0);
    const near: FacadeMeshLike = { ifcType: 'IfcRailing', positions: [0, 6, 0.5, 10, 7.0, 0.5, 0, 7.0, 0.8, 10, 6, 0.8] };
    const far: FacadeMeshLike = { ifcType: 'IfcRailing', positions: [0, 6, 2.6, 10, 7.0, 2.6, 0, 7.0, 2.9, 10, 6, 2.9] };
    const withNear = computeFacadeTops([wall, near]);
    assert.ok(Math.abs((withNear.traufseitigTopY as number) - 7.0) < 1e-9);
    assert.strictEqual(withNear.parapetsApplied, 1);
    const withFar = computeFacadeTops([wall, far]);
    assert.ok(Math.abs((withFar.traufseitigTopY as number) - 6.0) < 1e-9);
    assert.strictEqual(withFar.parapetsApplied, 0);
  });

  it('applies the mesh origin and ignores non-wall classes', () => {
    const w = flatWall(0, 10, 0, 0, 5);
    const shifted: FacadeMeshLike = { ...w, origin: [100, 2, 50] };
    const roof: FacadeMeshLike = { ifcType: 'IfcRoof', positions: [0, 9, 0, 5, 9, 0, 5, 9, 5] };
    const r = computeFacadeTops([shifted, roof]);
    assert.ok(Math.abs((r.traufseitigTopY as number) - 7) < 1e-9);
    assert.strictEqual(r.facades.length, 1);
  });

  it('returns no facades for an empty model', () => {
    const r = computeFacadeTops([]);
    assert.strictEqual(r.facades.length, 0);
    assert.strictEqual(r.traufseitigTopY, undefined);
  });
});

