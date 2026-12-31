/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, type BaurechtGraphInput } from './baurechtCompliance.js';
import { checkIstPlausibilitaet } from './istPlausibilitaet.js';

const BASIS: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 3, soll: 3 },
  gesamtHoehe: { ist: 11.2 },
  fassadenHoehe: { ist: 10.4 },
  ausnuetzungsziffer: { ist: 0.52 },
  gebaeudeLaengeBreite: { laenge: 18, breite: 11 },
  raeume: [{ guid: 'r1', name: 'Wohnen', heightMeters: 2.6 }],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'a', distance: 9.4 },
    andereSeiten: [{ neighborId: 'b', distance: 5.1 }],
    grossSoll: 8,
    kleinSoll: 5,
  },
};

async function messages(patch: Partial<BaurechtGraphInput>): Promise<string[]> {
  const { data } = buildGraphs({ ...BASIS, ...patch });
  return (await checkIstPlausibilitaet(data)).map((f) => f.message);
}

test('a plausible Ist-Graph produces no findings', async () => {
  assert.deepEqual(await messages({}), []);
});

test('a Fassadenhöhe above the Gesamthöhe points to a measuring error', async () => {
  const m = await messages({ gesamtHoehe: { ist: 9 }, fassadenHoehe: { ist: 10.4 } });
  assert.ok(m.some((x) => /Fassadenhöhe ist grösser als die Gesamthöhe/.test(x)), m.join(' | '));
});

test('a unit mistake (heights in millimetres) is flagged', async () => {
  const m = await messages({ gesamtHoehe: { ist: 11200 }, fassadenHoehe: { ist: 10400 } });
  assert.ok(m.some((x) => /Gesamthöhe liegt ausserhalb von 0 bis 300 m/.test(x)), m.join(' | '));
});

test('an absurd Ausnützungsziffer, Baumassenziffer, Raumhöhe and Grenzabstand are flagged', async () => {
  const m = await messages({
    ausnuetzungsziffer: { ist: 9 },
    baumassenziffer: { ist: 80 },
    raeume: [{ guid: 'r1', name: 'Halle', heightMeters: 40 }],
    grenzabstand: { hauptwohnseite: { neighborId: 'a', distance: 4000 }, andereSeiten: [], grossSoll: 8, kleinSoll: 5 },
  });
  assert.ok(m.some((x) => /Ausnützungsziffer liegt ausserhalb/.test(x)));
  assert.ok(m.some((x) => /Baumassenziffer liegt ausserhalb/.test(x)));
  assert.ok(m.some((x) => /Raumhöhe liegt ausserhalb/.test(x)));
  assert.ok(m.some((x) => /Grenzabstand liegt ausserhalb/.test(x)));
});

test('a coarse terrain model (90 m grid) is flagged, a 2 m model is not', async () => {
  const fein = await messages({ terrain: { quelle: 'swissALTI3D', rasterweiteM: 2, punkte: 40, hoeheMin: 548, hoeheMax: 552 } });
  assert.deepEqual(fein, []);
  const grob = await messages({ terrain: { quelle: 'Open-Meteo', rasterweiteM: 90, punkte: 1, hoeheMin: 550, hoeheMax: 550 } });
  assert.ok(grob.some((x) => /grob aufgelösten Höhenmodell/.test(x)), grob.join(' | '));
});

test('a model zero level far above or below the terrain is flagged (wrong height in the georeference)', async () => {
  const terrain = { quelle: 'swissALTI3D', rasterweiteM: 2, punkte: 30, hoeheMin: 513, hoeheMax: 513.9 };
  assert.deepEqual(await messages({ terrain: { ...terrain, modellNullUeberTerrainM: 0.8 } }), []);
  const hoch = await messages({ terrain: { ...terrain, modellNullUeberTerrainM: 3.5 } });
  assert.ok(hoch.some((x) => /Modell-Nullpunkt .* mehr als 2\.5 m über oder unter dem Gelände/.test(x)), hoch.join(' | '));
  const tief = await messages({ terrain: { ...terrain, modellNullUeberTerrainM: -6 } });
  assert.ok(tief.length > 0);
});

test('a finding carries the rule that fired, so Ist hints can be told from the cross-check of the zone', async () => {
  const { data } = buildGraphs({ ...BASIS, gesamtHoehe: { ist: 9 }, fassadenHoehe: { ist: 10.4 } });
  const { pruefeMitRegeln } = await import('./sollPlausibilitaet.js');
  const findings = await pruefeMitRegeln(data);
  assert.ok(findings.length > 0);
  assert.ok(findings.every((f) => f.regel?.startsWith('Ist')), findings.map((f) => f.regel).join(', '));
});
