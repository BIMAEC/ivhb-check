/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harmonisierungsHinweis, gemeindeHarmonisiert } from './zonenErkundenGemeinde';

test('Uster steht nicht in der Liste: Hinweis, ohne «sicher nicht» zu behaupten', () => {
  const h = harmonisierungsHinweis('Uster')!;
  assert.match(h, /^Uster steht nicht in der Liste der Gemeinden mit IVHB-harmonisierter BZO/);
  assert.match(h, /wahrscheinlich/);
  assert.match(h, /Atlas abfragen ist trotzdem möglich/);
});

test('Niederhasli und Elgg sind harmonisiert: kein Hinweis', () => {
  assert.equal(harmonisierungsHinweis('Niederhasli'), undefined);
  assert.equal(harmonisierungsHinweis('Elgg'), undefined);
  assert.equal(gemeindeHarmonisiert(' elgg '), true);
});

test('Inkraftsetzung erst in der Zukunft: noch kein harmonisierter Stand; ohne Namen kein Hinweis', () => {
  assert.equal(gemeindeHarmonisiert('Niederhasli', new Date('2025-01-01')), false);
  assert.equal(harmonisierungsHinweis(''), undefined);
});
