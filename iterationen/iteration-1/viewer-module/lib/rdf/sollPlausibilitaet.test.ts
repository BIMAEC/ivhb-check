/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildGraphs, type BaurechtGraphInput } from './baurechtCompliance.js';
import { SOLL_REGELN_TTL, checkSollPlausibilitaet } from './sollPlausibilitaet.js';

interface Soll {
  vg?: number;
  gh?: number;
  fh?: number;
  az?: number;
  bmz?: number;
  gross?: number;
  klein?: number;
}

/** A Soll-Graph with the given limits (Ist values are irrelevant here). */
function shapesOf(s: Soll) {
  const input: BaurechtGraphInput = {
    vollgeschossZahl: { ist: 1, soll: s.vg ?? 3 },
    raeume: [],
    ...(s.gh !== undefined ? { gesamtHoehe: { ist: 1, soll: s.gh } } : {}),
    ...(s.fh !== undefined ? { fassadenHoehe: { ist: 1, soll: s.fh } } : {}),
    ...(s.az !== undefined ? { ausnuetzungsziffer: { ist: 0.1, soll: s.az } } : {}),
    ...(s.bmz !== undefined ? { baumassenziffer: { ist: 0.1, soll: s.bmz } } : {}),
    ...(s.gross !== undefined && s.klein !== undefined
      ? {
          grenzabstand: {
            hauptwohnseite: { neighborId: 'a', distance: 1 },
            andereSeiten: [{ neighborId: 'b', distance: 1 }],
            grossSoll: s.gross,
            kleinSoll: s.klein,
          },
        }
      : {}),
  };
  return buildGraphs(input).shapes;
}

const messages = async (s: Soll, aux = {}) => (await checkSollPlausibilitaet(shapesOf(s), aux)).map((f) => f.message);

test('a plausible Soll-Graph (Elgg) produces no findings', async () => {
  assert.deepEqual(await messages({ vg: 3, fh: 11.4, az: 0.55, gross: 12, klein: 6 }, { grundstuecksflaeche: 2776, untergeschossAngerechnet: false }), []);
});

test('Fassadenhöhe larger than Gesamthöhe is flagged (terms swapped)', async () => {
  const m = await messages({ fh: 12, gh: 7.5 });
  assert.ok(m.some((x) => /Fassadenhöhe ist grösser als die Gesamthöhe/.test(x)), m.join(' | '));
});

test('kleiner Grenzabstand larger than grosser is flagged', async () => {
  const m = await messages({ gross: 4, klein: 8 });
  assert.ok(m.some((x) => /kleine Grenzabstand ist grösser/.test(x)), m.join(' | '));
});

test('an Ausnützungsziffer given in percent is flagged', async () => {
  const m = await messages({ az: 55 });
  assert.ok(m.some((x) => /Prozentwert/.test(x)), m.join(' | '));
});

test('Ausnützungsziffer together with Baumassenziffer is flagged, either alone is fine', async () => {
  assert.ok((await messages({ az: 0.5, bmz: 3 })).some((x) => /nur eine von beiden/.test(x)));
  assert.deepEqual(await messages({ az: 0.5 }), []);
  assert.deepEqual(await messages({ bmz: 3 }), []);
});

test('absurd magnitudes and a missing plot area are flagged', async () => {
  const m = await messages({ vg: 20, fh: 90, bmz: 80 }, { grundstuecksflaeche: 0 });
  assert.ok(m.some((x) => /Vollgeschosszahl/.test(x)));
  assert.ok(m.some((x) => /Fassadenhöhe liegt ausserhalb/.test(x)));
  assert.ok(m.some((x) => /Baumassenziffer liegt ausserhalb/.test(x)));
  assert.ok(m.some((x) => /Grundstücksfläche/.test(x)));
});

test('Untergeschosse counted as Vollgeschosse is an info, not a warning', async () => {
  const f = await checkSollPlausibilitaet(shapesOf({ vg: 3 }), { untergeschossAngerechnet: true });
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, 'info');
});

test(
  'the embedded rules are identical to ontologie/ivhb-regeln.ttl',
  { skip: !existsSync(fileURLToPath(new URL('../../../../../../ontologie/ivhb-regeln.ttl', import.meta.url))) && 'ontology files not next to the repository' },
  () => {
    const file = readFileSync(fileURLToPath(new URL('../../../../../../ontologie/ivhb-regeln.ttl', import.meta.url)), 'utf8');
    assert.equal(file.replace(/\r\n/g, '\n'), SOLL_REGELN_TTL);
  },
);
