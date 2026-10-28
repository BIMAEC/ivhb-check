/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dachNeigung,
  erkenneDachform,
  fassadenRuecksprung,
  geschossGrundriss,
  polygonFlaeche,
  traufseitenRuecksprung,
  type DachMeshLike,
} from './dachform';
import type { Pt } from './grenzabstand-geometry';

const rect = (x0: number, z0: number, x1: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A flat roof slab: two triangles at height y over x 0..10, z 0..10 (Y is up). */
const flachesDach = (y: number, ifcType = 'IfcRoof'): DachMeshLike => ({
  ifcType,
  positions: [0, y, 0, 10, y, 0, 10, y, 10, 0, y, 10],
  indices: [0, 1, 2, 0, 2, 3],
});

/** A saddle roof: two sloped planes (eaves at y0, ridge at y0 + rise), 45° at rise = 5. */
const satteldach = (y0: number, rise: number): DachMeshLike => ({
  ifcType: 'IfcRoof',
  positions: [0, y0, 0, 10, y0, 0, 10, y0 + rise, 5, 0, y0 + rise, 5, 0, y0, 10, 10, y0, 10],
  indices: [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4],
});

const SATTEL = dachNeigung([satteldach(6, 3)], 3);
const FLACH = dachNeigung([flachesDach(9)], 6);

test('a flat roof has no pitched surface, a saddle roof does', () => {
  const flach = dachNeigung([flachesDach(6)], 3);
  assert.ok(flach.geneigtM2 === 0 && flach.flachM2 > 0);
  assert.ok(SATTEL.flachM2 === 0 && SATTEL.geneigtM2 > 0);
});

test('the floor slab of the storey is no roof, a slab above it is', () => {
  assert.equal(dachNeigung([flachesDach(3, 'IfcSlab')], 3).flachM2, 0);
  assert.ok(dachNeigung([flachesDach(6, 'IfcSlab')], 3).flachM2 > 0);
});

// ── IVHB 6.3 Dachgeschoss: the Kniestockhöhe does not exceed the permitted measure ──

test('Dachgeschoss: Kniestockhöhe up to the permitted measure, whatever the roof form', () => {
  const unterSchraegdach = erkenneDachform({ neigung: SATTEL, kniestockHoehe: 1.2, kniestockSoll: 1.5 });
  assert.equal(unterSchraegdach.art, 'Dachgeschoss');
  assert.match(unterSchraegdach.grund, /6\.3.*1\.20 m ≤ zulässig 1\.50 m/);
  assert.equal(erkenneDachform({ neigung: FLACH, kniestockHoehe: 1.5, kniestockSoll: 1.5 }).art, 'Dachgeschoss', 'at the measure');
});

test('over the permitted measure it is no Dachgeschoss, and the reason says so', () => {
  const befund = erkenneDachform({ neigung: SATTEL, kniestockHoehe: 1.8, kniestockSoll: 1.5 });
  assert.equal(befund.art, undefined);
  assert.match(befund.grund, /1\.80 m über dem zulässigen Mass 1\.50 m/);
});

test('without the permitted measure the roof form stands in, with the walls up to 2 m', () => {
  const dg = erkenneDachform({ neigung: SATTEL, kniestockHoehe: 1.2 });
  assert.equal(dg.art, 'Dachgeschoss');
  assert.match(dg.grund, /zulässiges Mass unbekannt/);
  assert.equal(erkenneDachform({ neigung: SATTEL, kniestockHoehe: 2.6 }).art, undefined, 'full-height walls under a pitched roof');
  assert.equal(erkenneDachform({ neigung: FLACH, kniestockHoehe: 1.2 }).art, undefined, 'a flat roof does not make a Dachgeschoss without the measure');
});

test('a pitched roof without measurable eaves walls: left undecided, and says so', () => {
  const befund = erkenneDachform({ neigung: SATTEL });
  assert.equal(befund.art, undefined);
  assert.match(befund.grund, /nicht messbar/);
});

// ── IVHB 6.4 Attikageschoss: on a flat roof, one whole facade stands back by the measure ──

test('Attikageschoss: a flat roof and a storey standing back on all sides', () => {
  const befund = erkenneDachform({ neigung: FLACH, oben: rect(2, 2, 8, 8), unten: rect(0, 0, 10, 10) });
  assert.equal(befund.art, 'Attikageschoss');
  assert.match(befund.grund, /6\.4.*36 %.*2\.00 m zurückversetzt.*≥ 1\.00 m/);
});

test('one whole facade standing back is enough, the others may be flush', () => {
  // Flush on the west, south and north; the east facade stands back 4 m.
  const befund = erkenneDachform({ neigung: FLACH, oben: rect(0, 0, 6, 10), unten: rect(0, 0, 10, 10) });
  assert.equal(befund.art, 'Attikageschoss');
});

test('a storey as large as the one below is no Attikageschoss, and the definition refutes the name', () => {
  const befund = erkenneDachform({ neigung: FLACH, oben: rect(0, 0, 10, 10), unten: rect(0, 0, 10, 10) });
  assert.equal(befund.art, undefined);
  assert.equal(befund.attikaWiderlegt, true);
  assert.match(befund.grund, /100 % des Geschosses darunter.*kein Attikageschoss/);
});

test('a setback smaller than the measure is no Attikageschoss; with a smaller measure it is', () => {
  const oben = rect(0.5, 0.5, 9.5, 9.5);
  assert.equal(erkenneDachform({ neigung: FLACH, oben, unten: rect(0, 0, 10, 10) }).art, undefined);
  assert.equal(erkenneDachform({ neigung: FLACH, oben, unten: rect(0, 0, 10, 10), ruecksprungMass: 0.4 }).art, 'Attikageschoss');
});

test('a facade that sticks out of the storey below does not count as set back', () => {
  const befund = erkenneDachform({ neigung: FLACH, oben: rect(2, 2, 14, 8), unten: rect(0, 0, 10, 10) });
  assert.equal(befund.art, 'Attikageschoss', 'the west facade stands back 2 m, whatever the east one does');
  assert.equal(fassadenRuecksprung(rect(-1, -1, 14, 14), rect(0, 0, 10, 10)), 0, 'all facades outside');
});

test('a pitched roof is no flat roof: no Attikageschoss under it', () => {
  const befund = erkenneDachform({ neigung: SATTEL, kniestockHoehe: 2.6, oben: rect(2, 2, 8, 8), unten: rect(0, 0, 10, 10) });
  assert.equal(befund.art, undefined);
  assert.notEqual(befund.attikaWiderlegt, true, 'the roof form decides here, not the footprint');
});

test('without footprints nothing is concluded, and the name is not refuted', () => {
  const befund = erkenneDachform({ neigung: FLACH });
  assert.equal(befund.art, undefined);
  assert.notEqual(befund.attikaWiderlegt, true);
  assert.match(befund.grund, /Grundriss nicht bestimmbar/);
});

test('no roof in the model: an Attika is still told by the footprint, and a Dachgeschoss needs its measure', () => {
  const keins = { geneigtM2: 0, flachM2: 0 };
  const ohneAlles = erkenneDachform({ neigung: keins, kniestockHoehe: 1 });
  assert.equal(ohneAlles.art, undefined);
  assert.match(ohneAlles.grund, /kein Dach im Modell|Grundriss nicht bestimmbar/);
  assert.equal(erkenneDachform({ neigung: keins, oben: rect(2, 2, 8, 8), unten: rect(0, 0, 10, 10) }).art, 'Attikageschoss');
  assert.equal(erkenneDachform({ neigung: keins, kniestockHoehe: 1, kniestockSoll: 1.5 }).art, 'Dachgeschoss');
});

// ── § 275 Abs. 4 PBG ZH: the Attikageschoss stands back by half its height on the Traufseiten ──

test('ZH: both long facades set back by half the storey height make an Attikageschoss, the short ones may be flush', () => {
  // Lower storey 20 x 10; the upper one 20 x 6: 2 m back on both long facades (storey height 3.0 m: half = 1.5 m).
  const unten = rect(0, 0, 20, 10);
  const befund = erkenneDachform({ neigung: FLACH, oben: rect(0, 2, 20, 8), unten, attikaZH: { geschosshoehe: 3.0 } });
  assert.equal(befund.art, 'Attikageschoss');
  assert.match(befund.grund, /§ 275 Abs\. 4 PBG.*Traufseiten 2\.00 m.*1\.50 m/);
});

test('ZH: setting back one long facade only is not enough, and neither is less than half the height', () => {
  const unten = rect(0, 0, 20, 10);
  const einseitig = erkenneDachform({ neigung: FLACH, oben: rect(0, 0, 20, 6), unten, attikaZH: { geschosshoehe: 3.0 } });
  assert.equal(einseitig.art, undefined);
  assert.equal(einseitig.attikaWiderlegt, true);
  const zuWenig = erkenneDachform({ neigung: FLACH, oben: rect(0, 1, 20, 9), unten, attikaZH: { geschosshoehe: 3.0 } });
  assert.equal(zuWenig.art, undefined, '1 m < 1.5 m');
  assert.equal(erkenneDachform({ neigung: FLACH, oben: rect(0, 1, 20, 9), unten, attikaZH: { geschosshoehe: 2.0 } }).art, 'Attikageschoss', '1 m = half of 2 m');
});

test('ZH: set back on the short facades only is none (the long ones are the Traufseiten)', () => {
  const unten = rect(0, 0, 20, 10);
  assert.equal(erkenneDachform({ neigung: FLACH, oben: rect(4, 0, 16, 10), unten, attikaZH: { geschosshoehe: 3.0 } }).art, undefined);
});

test('ZH: of an almost square footprint either pair may be the Traufseiten', () => {
  const unten = rect(0, 0, 10, 10);
  // Set back 2 m on west and east only.
  assert.equal(erkenneDachform({ neigung: FLACH, oben: rect(2, 0, 8, 10), unten, attikaZH: { geschosshoehe: 3.0 } }).art, 'Attikageschoss');
  assert.equal(traufseitenRuecksprung(rect(0, 2, 10, 8), unten), 2);
});

test('footprint and setback of rectangles', () => {
  const huelle = geschossGrundriss([{ positions: [0, 0, 0, 10, 3, 0, 10, 0, 6, 0, 3, 6] }]);
  assert.ok(huelle);
  assert.ok(Math.abs(polygonFlaeche(huelle!) - 60) < 1e-9);
  assert.ok(Math.abs(fassadenRuecksprung(rect(2, 2, 8, 8), rect(0, 0, 10, 10)) - 2) < 1e-9);
  assert.equal(fassadenRuecksprung(rect(0, 0, 10, 10), rect(0, 0, 10, 10)), 0);
});
