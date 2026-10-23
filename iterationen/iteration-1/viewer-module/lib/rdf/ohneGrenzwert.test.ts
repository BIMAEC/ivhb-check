/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOhneGrenzwert } from './ohneGrenzwert.js';

test('the three forms of reason are told apart', () => {
  const r = parseOhneGrenzwert(
    'Vollgeschosse: nicht geregelt (Art. 16 BZO); Gesamthöhe: anderer Begriff: Gebäudehöhe 7.5 m (Art. 4 BZO); Kniestockhöhe: nicht gefunden',
  );
  assert.equal(r.vollgeschossZahl?.art, 'nicht-geregelt');
  assert.equal(r.gesamtHoehe?.art, 'anderer-begriff');
  assert.match(r.gesamtHoehe?.text ?? '', /Gebäudehöhe 7\.5 m/);
  assert.equal(r.kniestockHoehe?.art, 'nicht-gefunden');
});

test('older wording without a form counts as "not regulated"', () => {
  assert.equal(parseOhneGrenzwert('Vollgeschosse: Art. 16 BZO frei')?.vollgeschossZahl?.art, 'nicht-geregelt');
});

test('one heading can name several quantities, density in general names both ziffern', () => {
  const r = parseOhneGrenzwert('Grenzabstände: nicht gefunden; Ausnützung: Art. 14 BZO nur Bestandesvolumen; Untergeschosse und Dachgeschosse: nicht geregelt');
  assert.equal(r.grenzAbstandHauptwohnseite?.art, 'nicht-gefunden');
  assert.equal(r.grenzAbstandAndereSeite?.art, 'nicht-gefunden');
  assert.ok(r.ausnuetzungsziffer && r.baumassenziffer);
  assert.ok(r.untergeschossZahl && r.dachgeschossZahl);
});

test('grosser and kleiner Grenzabstand are separate', () => {
  const r = parseOhneGrenzwert('grosser Grenzabstand: nicht geregelt; kleiner Grenzabstand: nicht gefunden');
  assert.equal(r.grenzAbstandHauptwohnseite?.art, 'nicht-geregelt');
  assert.equal(r.grenzAbstandAndereSeite?.art, 'nicht-gefunden');
});

test('empty, missing or unreadable text gives nothing and does not throw', () => {
  assert.deepEqual(parseOhneGrenzwert(undefined), {});
  assert.deepEqual(parseOhneGrenzwert(''), {});
  assert.deepEqual(parseOhneGrenzwert('irgendein Text ohne Doppelpunkt; Unbekannt: nicht geregelt'), {});
});

test('the first statement for a quantity stands', () => {
  assert.equal(parseOhneGrenzwert('Gesamthöhe: nicht geregelt; Gesamthöhe: nicht gefunden').gesamtHoehe?.art, 'nicht-geregelt');
});
