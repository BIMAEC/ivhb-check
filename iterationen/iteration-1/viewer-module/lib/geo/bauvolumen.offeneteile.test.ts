/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeEnvelopeVolume, type VolumeMeshLike } from './bauvolumen.js';

/** Axis-aligned box as a closed 12-triangle mesh; Y is up. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, ifcType: string): VolumeMeshLike {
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

const WAENDE: ReadonlySet<string> = new Set(['IfcWall', 'IfcWallStandardCase', 'IfcCurtainWall', 'IfcDoor', 'IfcWindow']);
const NONE: ReadonlySet<string> = new Set();
const within = (actual: number, expected: number, pct: number) =>
  assert.ok(Math.abs(actual - expected) <= expected * pct, `${actual} not within ${pct * 100}% of ${expected}`);

/** A closed house 10 x 10 m, walls 0.3 m thick up to 3 m, a roof slab on top of them. */
const haus = (): VolumeMeshLike[] => [
  box(0, 0, 0, 10, 3, 0.3, 'IfcWall'),
  box(0, 0, 9.7, 10, 3, 10, 'IfcWall'),
  box(0, 0, 0.3, 0.3, 3, 9.7, 'IfcWall'),
  box(9.7, 0, 0.3, 10, 3, 9.7, 'IfcWall'),
  box(0, 3, 0, 10, 3.3, 10, 'IfcSlab'),
];

describe('Bauvolumen: offene Gebäudeteile (§ 258 Abs. 3 PBG)', () => {
  it('a closed house keeps its whole volume', () => {
    const r = computeEnvelopeVolume(haus(), NONE, 0, { umschliessendeTypen: WAENDE });
    assert.ok(r);
    within(r.volume, 10 * 10 * 3.3, 0.06);
    assert.equal(r.offeneTeile, undefined);
    assert.equal(r.offeneTeileVerworfen, undefined);
  });

  it('a canopy on columns beside the house is not counted', () => {
    const mit = [
      ...haus(),
      box(10, 0, 0, 13, 3, 0.4, 'IfcColumn'),
      box(10, 3, 0, 13, 3.3, 10, 'IfcSlab'), // canopy slab, 3 x 10 m, borders the house wall on one of its sides
      box(12.6, 0, 9.6, 13, 3, 10, 'IfcColumn'),
    ];
    const ohne = computeEnvelopeVolume(mit, NONE, 0);
    const mitRegel = computeEnvelopeVolume(mit, WAENDE, 0, { umschliessendeTypen: WAENDE });
    assert.ok(ohne && mitRegel);
    assert.ok(mitRegel.offeneTeile, 'the canopy is an open part');
    assert.equal(mitRegel.offeneTeile.anzahl, 1);
    within(mitRegel.volume, 10 * 10 * 3.3, 0.08);
    assert.ok(ohne.volume > mitRegel.volume + 80, `without the rule ${ohne.volume}, with ${mitRegel.volume}`);
  });

  it('a covered area enclosed by walls on most of its outline is part of the building', () => {
    // a porch 3 x 4 m open on one side only, its three other sides walled
    const mit = [
      ...haus(),
      box(10, 0, 0, 13, 3, 0.3, 'IfcWall'),
      box(10, 0, 3.7, 13, 3, 4, 'IfcWall'),
      box(12.7, 0, 0.3, 13, 3, 3.7, 'IfcWall'),
      box(10, 3, 0, 13, 3.3, 4, 'IfcSlab'),
    ];
    const r = computeEnvelopeVolume(mit, WAENDE, 0, { umschliessendeTypen: WAENDE });
    assert.ok(r);
    assert.equal(r.offeneTeile, undefined);
    within(r.volume, 10 * 10 * 3.3 + 3 * 4 * 3.3, 0.1);
  });

  it('a model without any wall keeps the full volume: the rule cannot be told', () => {
    const nurPlatten = [box(0, 0, 0, 10, 3.3, 10, 'IfcBuildingElementProxy')];
    const r = computeEnvelopeVolume(nurPlatten, NONE, 0, { umschliessendeTypen: WAENDE });
    assert.ok(r);
    within(r.volume, 330, 0.06);
    assert.equal(r.offeneTeile, undefined);
  });

  it('open parts that make up most of the volume point at missing walls: the rule is dropped', () => {
    // one short wall piece, a big roof on it
    const mit = [box(0, 0, 0, 2, 3, 0.3, 'IfcWall'), box(0, 3, 0, 20, 3.3, 20, 'IfcSlab')];
    const r = computeEnvelopeVolume(mit, WAENDE, 0, { umschliessendeTypen: WAENDE });
    assert.ok(r);
    assert.equal(r.offeneTeileVerworfen, true);
    assert.equal(r.offeneTeile, undefined);
    within(r.volume, 20 * 20 * 3.3, 0.06);
  });

  it('without the option the volume is what it was', () => {
    const r = computeEnvelopeVolume(haus(), NONE, 0);
    assert.ok(r);
    assert.equal(r.offeneTeile, undefined);
    within(r.volume, 330, 0.06);
  });
});
