/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { klassiereGeschoss, klassiereGeschossMitGrund, stufeNachKniestock, zaehleVollgeschosse, zaehltZurVollgeschosszahl } from './geschoss.js';

test('the storey name decides the kind, using the word field of the ontology', () => {
  assert.equal(klassiereGeschoss('UG 1', -3), 'Untergeschoss');
  assert.equal(klassiereGeschoss('Kellergeschoss', 0), 'Untergeschoss');
  assert.equal(klassiereGeschoss('Dachgeschoss', 12), 'Dachgeschoss');
  assert.equal(klassiereGeschoss('DG', 12), 'Dachgeschoss');
  assert.equal(klassiereGeschoss('Attika', 15), 'Attikageschoss');
  assert.equal(klassiereGeschoss('Attikageschoss', 15), 'Attikageschoss');
  assert.equal(klassiereGeschoss('1.OG', 3), 'Vollgeschoss');
  assert.equal(klassiereGeschoss('Erdgeschoss', 0), 'Vollgeschoss');
});

test('without a telling name, the position decides: below the ground-floor reference is a Untergeschoss', () => {
  assert.equal(klassiereGeschoss('Level 0', -2.8), 'Untergeschoss');
  assert.equal(klassiereGeschoss('Level 1', 0), 'Vollgeschoss');
  assert.equal(klassiereGeschoss('IfcBuildingStorey', 6.2), 'Vollgeschoss');
});

test('the name wins over the position (an EG slightly below ±0.00 is still a Vollgeschoss)', () => {
  assert.equal(klassiereGeschoss('EG', -0.3), 'Vollgeschoss');
});

test('only whole words count: "Bogen" is no "OG", "Dachterrasse" is no "Dach"', () => {
  assert.equal(klassiereGeschoss('Bogen', 4), 'Vollgeschoss');
  assert.equal(klassiereGeschoss('Dachterrasse', 9), 'Vollgeschoss');
});

test('counting rule from the ontology: Vollgeschosse always, Untergeschosse only when angerechnet, Dach/Attika never', () => {
  const arten = ['Untergeschoss', 'Vollgeschoss', 'Vollgeschoss', 'Dachgeschoss', 'Attikageschoss'] as const;
  assert.equal(zaehleVollgeschosse(arten, false), 2);
  assert.equal(zaehleVollgeschosse(arten, true), 3);
  assert.equal(zaehltZurVollgeschosszahl('Dachgeschoss', true), false);
  assert.equal(zaehltZurVollgeschosszahl('Untergeschoss', true), true);
});

test('the relation to the terrain decides where it is clear: floor in the ground is a Untergeschoss, floor high above it is none', () => {
  // A storey named like a Vollgeschoss whose floor is 1.2 m below the terrain is a Untergeschoss.
  const u = klassiereGeschossMitGrund('EG', 0, -1.2);
  assert.equal(u.art, 'Untergeschoss');
  assert.match(u.grund, /Terrain: Boden 1\.2 m unter dem Gelände/);
  // A storey named UG with its floor 3 m above the terrain is no Untergeschoss.
  const v = klassiereGeschossMitGrund('UG', -3, 3);
  assert.equal(v.art, 'Vollgeschoss');
  assert.match(v.grund, /kein Untergeschoss/);
});

test('between the certain bounds the terrain does not decide: name, then position, and the reason says so', () => {
  const a = klassiereGeschossMitGrund('UG', -1, 1.5);
  assert.equal(a.art, 'Untergeschoss');
  assert.match(a.grund, /Name «UG».*Terrain entscheidet hier nicht/);
  const b = klassiereGeschossMitGrund('Level 1', 0, 1.0);
  assert.equal(b.art, 'Vollgeschoss');
  assert.match(b.grund, /Lage/);
});

test('Dach and Attika come from the name, whatever the terrain says', () => {
  assert.equal(klassiereGeschossMitGrund('Dachgeschoss', 15, 12).art, 'Dachgeschoss');
  assert.equal(klassiereGeschossMitGrund('Attika', 18, 15).art, 'Attikageschoss');
});

test('without a terrain value the classification is the old one', () => {
  assert.equal(klassiereGeschoss('Level 0', -2.8), 'Untergeschoss');
  assert.equal(klassiereGeschossMitGrund('Level 1', 3).grund.startsWith('Lage'), true);
});

// ── IVHB 6.3: Dachgeschoss only while the Kniestockhöhe stays within the measure ──

test('a Dachgeschoss over the permitted Kniestockhöhe counts as a Vollgeschoss, with the reason', () => {
  const dg = klassiereGeschossMitGrund('6.OG - Dachgeschoss', 18);
  assert.equal(dg.art, 'Dachgeschoss');
  const r = stufeNachKniestock(dg, 1.8, 1.5);
  assert.equal(r.art, 'Vollgeschoss');
  assert.match(r.grund, /1\.80 m über dem zulässigen Mass 1\.50 m/);
  assert.match(r.grund, /Name «6\.OG - Dachgeschoss»/, 'the earlier reason is kept');
});

test('within the measure (or within the tolerance) the Dachgeschoss stays', () => {
  const dg = klassiereGeschossMitGrund('DG', 18);
  assert.equal(stufeNachKniestock(dg, 1.5, 1.5).art, 'Dachgeschoss');
  assert.equal(stufeNachKniestock(dg, 1.51, 1.5).art, 'Dachgeschoss', '1 cm is modelling noise');
});

test('nothing changes without a measure or without a measured value, or for other kinds', () => {
  const dg = klassiereGeschossMitGrund('DG', 18);
  assert.equal(stufeNachKniestock(dg, 2.5, undefined).art, 'Dachgeschoss', 'the plan knows no Kniestock measure: no guess');
  assert.equal(stufeNachKniestock(dg, undefined, 1.5).art, 'Dachgeschoss');
  const og = klassiereGeschossMitGrund('1.OG', 3);
  assert.equal(stufeNachKniestock(og, 9, 1.5).art, 'Vollgeschoss');
});

test('an «Estrich» is a Dachgeschoss, also high above the terrain where the terrain rule alone would say Vollgeschoss', () => {
  for (const name of ['Estrich', 'Dachstock', 'Dachraum', 'Spitzboden', 'DG']) {
    assert.equal(klassiereGeschoss(name, 6, 6.2), 'Dachgeschoss', name);
  }
  assert.equal(zaehltZurVollgeschosszahl('Dachgeschoss', true), false);
});
