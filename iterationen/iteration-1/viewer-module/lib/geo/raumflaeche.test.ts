/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auszulassendeSammelraeume, istSammelraum } from './raumflaeche.js';

test('a GFA space is a total over the storey, a room is not', () => {
  assert.equal(istSammelraum('GFA'), true);
  assert.equal(istSammelraum('.GFA.'), true);
  assert.equal(istSammelraum('NOTDEFINED'), false);
  assert.equal(istSammelraum('INTERNAL'), false);
  assert.equal(istSammelraum(undefined), false);
});

test('the totals are left out when real rooms exist: 8 rooms and 2 «Geschossraum» leave the 2 out', () => {
  const typen = new Map<number, string | undefined>([
    [1, 'NOTDEFINED'], [2, 'NOTDEFINED'], [3, undefined], [4, 'INTERNAL'],
    [10, 'GFA'], [11, 'GFA'],
  ]);
  assert.deepEqual([...auszulassendeSammelraeume(typen)].sort(), [10, 11]);
});

test('a model with nothing but GFA spaces is measured with them, an empty model leaves out nothing', () => {
  assert.equal(auszulassendeSammelraeume(new Map([[1, 'GFA'], [2, 'GFA']])).size, 0);
  assert.equal(auszulassendeSammelraeume(new Map()).size, 0);
});

import { ausnutzbarLautModell } from './raumflaeche.js';

test('the model says itself whether a space is ausnutzbar (Pset_Ausnuetzung, yes/no in every spelling)', () => {
  const pset = (value: unknown, name = 'Ausnutzbare Geschossfläche') => [{ name: 'Pset_Ausnuetzung', properties: [{ name, value }] }];
  assert.equal(ausnutzbarLautModell(pset(true)), true);
  assert.equal(ausnutzbarLautModell(pset(false)), false);
  assert.equal(ausnutzbarLautModell(pset('.T.')), true);
  assert.equal(ausnutzbarLautModell(pset('.F.')), false);
  assert.equal(ausnutzbarLautModell(pset('Nein')), false);
  assert.equal(ausnutzbarLautModell(pset(1)), true);
  assert.equal(ausnutzbarLautModell(pset(0)), false);
  assert.equal(ausnutzbarLautModell(pset(true, 'AusnutzbareGeschossflaeche')), true);
});

test('no statement of the model: undefined, so that the other signals decide', () => {
  assert.equal(ausnutzbarLautModell([]), undefined);
  assert.equal(ausnutzbarLautModell([{ name: 'Pset_SpaceCommon', properties: [{ name: 'PubliclyAccessible', value: true }] }]), undefined);
  assert.equal(ausnutzbarLautModell([{ name: 'Pset_Ausnuetzung', properties: [{ name: 'Ausnutzbare Geschossfläche', value: 'vielleicht' }] }]), undefined);
});

import { istFlaechenEigenschaft } from './raumflaeche.js';

test('the yes/no «Ausnutzbare Geschossfläche» is not a floor area (it made every room 1 m²)', () => {
  assert.equal(istFlaechenEigenschaft('Ausnutzbare Geschossfläche', true), false);
  assert.equal(istFlaechenEigenschaft('AusnutzbareGeschossflaeche', 1), false);
  assert.equal(istFlaechenEigenschaft('Ausnutzbare Geschossfläche', 'TRUE'), false);
});

test('real area properties count, in either language, numbers or numeric text', () => {
  assert.equal(istFlaechenEigenschaft('Fläche', 20.1274), true);
  assert.equal(istFlaechenEigenschaft('NetFloorArea', 11.919), true);
  assert.equal(istFlaechenEigenschaft('Area', '33,8863'), true);
});

test('no area: wrong names, per-person figures, booleans, empty or non-numeric text', () => {
  assert.equal(istFlaechenEigenschaft('Höhe', 2.5), false);
  assert.equal(istFlaechenEigenschaft('Fläche pro Person', 12), false);
  assert.equal(istFlaechenEigenschaft('Area', true), false);
  assert.equal(istFlaechenEigenschaft('Area', ''), false);
  assert.equal(istFlaechenEigenschaft('Area', 'n/a'), false);
});
