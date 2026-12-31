/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  facadeSamplePoints,
  fitTerrainPlane,
  heightOverTerrain,
  type ProjectFn,
  type TerrainFn,
} from './hoehe-ueber-terrain.js';
import { computeEnvelopeVolume, computeRoofColumns, type VolumeMeshLike } from './bauvolumen.js';

/** Render space -> LV95: x east, z south, y up; model ±0.00 = 400 m a.s.l. */
const project: ProjectFn = async ({ x, y, z }) => ({ e: 2_600_000 + x, n: 1_200_000 - z, h: 400 + y });

/** Site rising 0.2 m per metre towards +x (a 20 % slope), 400 m at x = 0. */
const slope = (rise: number): TerrainFn => async (pts) => pts.map((p) => 400 + rise * (p.e - 2_600_000));

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): VolumeMeshLike {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
    [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
  ];
  const f = [
    [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
    [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
    [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0],
  ];
  return { ifcType: 'IfcWall', positions: new Float32Array(v.flat()), indices: new Uint32Array(f.flat()) };
}

describe('heightOverTerrain', () => {
  it('on flat ground the height is roof minus terrain', async () => {
    const r = await heightOverTerrain([{ x: 0, y: 9, z: 0 }, { x: 10, y: 9, z: 0 }], project, slope(0));
    assert.ok(r);
    assert.equal(r.value, 9);
  });

  it('on a slope the largest height is on the DOWNHILL side, not under the highest point', async () => {
    // Flat roof at 10 m over x = 0 … 10, terrain rising 2 m over those 10 m.
    // The ridge-free roof is equally high everywhere; the downhill edge (x = 0)
    // is 10 m above terrain, the uphill edge only 8 m.
    const pts = [0, 5, 10].map((x) => ({ x, y: 10, z: 0 }));
    const r = await heightOverTerrain(pts, project, slope(0.2));
    assert.ok(r);
    assert.equal(r.value, 10);
    assert.equal(r.at.x, 0);
    assert.ok(Math.abs(r.terrainMax - r.terrainMin - 2) < 1e-9);
  });

  it('a higher but uphill point can be LOWER above its terrain than a lower downhill point', async () => {
    const r = await heightOverTerrain(
      [
        { x: 10, y: 11, z: 0 }, // highest point, uphill: terrain 402 -> 9 m
        { x: 0, y: 9.5, z: 0 }, // lower point, downhill: terrain 400 -> 9.5 m
      ],
      project,
      slope(0.2),
    );
    assert.ok(r);
    assert.equal(r.value, 9.5);
  });

  it('returns null when too few terrain heights are known', async () => {
    const terrain: TerrainFn = async (pts) => pts.map((_, i) => (i === 0 ? 400 : null));
    assert.equal(await heightOverTerrain([{ x: 0, y: 5, z: 0 }, { x: 1, y: 5, z: 0 }, { x: 2, y: 5, z: 0 }], project, terrain), null);
  });
});

describe('fitTerrainPlane', () => {
  it('recovers a plane', () => {
    const plane = (x: number, z: number) => 3 + 0.2 * x - 0.05 * z;
    const samples = [[0, 0], [10, 0], [0, 10], [10, 10], [5, 5]].map(([x, z]) => ({ x, z, terrainY: plane(x, z) }));
    const f = fitTerrainPlane(samples);
    assert.ok(Math.abs(f(7, 3) - plane(7, 3)) < 1e-6);
  });

  it('falls back to the mean for collinear or too few points', () => {
    const f = fitTerrainPlane([{ x: 0, z: 0, terrainY: 4 }, { x: 5, z: 0, terrainY: 6 }]);
    assert.equal(f(100, 100), 5);
  });
});

describe('volume and roof columns on a slope', () => {
  const house = [box(0, -3, 0, 10, 10, 10)]; // 10 x 10 plan, top at 10 m (render Y)

  it('the volume above a sloping ground is smaller than above the level ground at its low edge', () => {
    const level = computeEnvelopeVolume(house, new Set(), 0);
    const sloped = computeEnvelopeVolume(house, new Set(), (x: number) => 0.2 * x);
    assert.ok(level && sloped);
    // plane rises 2 m over 10 m: mean terrain 1 m -> 10 m x 10 m x 9 m
    assert.ok(Math.abs(level.volume - 1000) < 60, String(level.volume));
    assert.ok(Math.abs(sloped.volume - 900) < 60, String(sloped.volume));
  });

  it('roof columns carry the top of the building per plan cell', () => {
    const r = computeRoofColumns(house, new Set(), 0);
    assert.ok(r);
    assert.ok(r.columns.length >= 16 && r.columns.length <= 150, String(r.columns.length));
    assert.ok(r.columns.every((c) => Math.abs(c.topY - 10) < 1e-3));
    assert.ok(r.cellSize >= 2);
  });
});

describe('facadeSamplePoints', () => {
  it('samples both ends, the middle and a point at least every 3 m of every facade at its top edge', () => {
    const kurz = facadeSamplePoints([{ topY: 9, ends: [[0, 0], [4, 0]] }]);
    assert.deepEqual(kurz, [
      { x: 0, y: 9, z: 0 },
      { x: 2, y: 9, z: 0 },
      { x: 4, y: 9, z: 0 },
    ]);
    const lang = facadeSamplePoints([{ topY: 9, ends: [[0, 0], [24, 0]] }]);
    assert.equal(lang.length, 9, '24 m: eight steps of 3 m');
    assert.deepEqual(lang[0], { x: 0, y: 9, z: 0 });
    assert.deepEqual(lang[4], { x: 12, y: 9, z: 0 });
    assert.deepEqual(lang[8], { x: 24, y: 9, z: 0 });
    for (let i = 1; i < lang.length; i++) assert.ok(lang[i].x - lang[i - 1].x <= 3 + 1e-9);
  });

  it('finds the largest height on a slope between the old three places', async () => {
    // A 30 m facade, top edge 100 m; terrain 99 m except a hollow of 90 m at x = 7.5 (between the end and the middle).
    const projekt = async (p: { x: number; y: number; z: number }) => ({ e: p.x, n: p.z, h: p.y });
    const gelaende = async (pts: ReadonlyArray<{ e: number; n: number }>) => pts.map((p) => (Math.abs(p.e - 7.5) < 1.6 ? 90 : 99));
    const alt = [0, 15, 30].map((x) => ({ x, y: 100, z: 0 }));
    const dicht = facadeSamplePoints([{ topY: 100, ends: [[0, 0], [30, 0]] }]);
    const mitAlt = await heightOverTerrain(alt, projekt, gelaende);
    const mitDicht = await heightOverTerrain(dicht, projekt, gelaende);
    assert.equal(mitAlt?.value, 1);
    assert.equal(mitDicht?.value, 10, 'the hollow shows only with the denser sampling');
  });
});
