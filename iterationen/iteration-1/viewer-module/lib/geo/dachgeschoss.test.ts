/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geltendesKniestockMass, geneigteDachBereiche, hatGeneigteDachflaeche, kniestockMeldung } from './dachgeschoss';
import { klassiereGeschosse } from './gebaeudeMessung';
import type { DachMeshLike } from './dachform';

/** Saddle roof, eaves at y0, ridge at y0 + rise (45° at rise 5 over half-width 5): exact pitched range [y0, y0 + rise]. */
const sattel = (y0: number, rise: number): DachMeshLike => ({
  ifcType: 'IfcRoof',
  positions: [0, y0, 0, 10, y0, 0, 10, y0 + rise, 5, 0, y0 + rise, 5, 0, y0, 10, 10, y0, 10],
  indices: [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4],
});
const flach = (y: number): DachMeshLike => ({ ifcType: 'IfcRoof', positions: [0, y, 0, 10, y, 0, 10, y, 10, 0, y, 10], indices: [0, 1, 2, 0, 2, 3] });

test('the height range of a saddle roof is exactly eaves to ridge; a flat roof has none', () => {
  assert.deepEqual(geneigteDachBereiche([sattel(6, 3)], 0), [{ von: 6, bis: 9 }]);
  assert.deepEqual(geneigteDachBereiche([flach(9)], 0), []);
});

test('pitched surface against storey: whole, partial, none; flat roof never', () => {
  const b = geneigteDachBereiche([sattel(6, 3)], 0); // 6..9
  assert.equal(hatGeneigteDachflaeche(b, 6, undefined), true, 'topmost storey from 6 m');
  assert.equal(hatGeneigteDachflaeche(b, 3, 6), false, 'storey below ends where the roof begins (no overlap)');
  assert.equal(hatGeneigteDachflaeche(b, 3, 7), true, 'partial cover: the roof reaches 1 m into the storey');
  assert.equal(hatGeneigteDachflaeche(b, 3, 6.03), false, 'under the 0.05 m noise tolerance');
  assert.equal(hatGeneigteDachflaeche(geneigteDachBereiche([flach(9)], 0), 6, undefined), false, 'flat roof: no candidate');
});

test('two Dachgeschosse: a roof from 3 m to 9 m is in both upper storeys', () => {
  const b = geneigteDachBereiche([sattel(3, 6)], 0);
  assert.equal(hatGeneigteDachflaeche(b, 0, 3), false, 'Erdgeschoss');
  assert.equal(hatGeneigteDachflaeche(b, 3, 6), true, '1. Dachgeschoss');
  assert.equal(hatGeneigteDachflaeche(b, 6, undefined), true, '2. Dachgeschoss');
});

test('a floor slab (IfcSlab) lying below the storey floor is no roof; a pitched IfcSlab above it is', () => {
  const rampe = { ...sattel(0, 2), ifcType: 'IfcSlab' };
  assert.deepEqual(geneigteDachBereiche([rampe], 3), [], 'starts below bauteileAbY + 0.3');
  assert.equal(geneigteDachBereiche([{ ...sattel(6, 2), ifcType: 'IfcSlab' }], 3).length, 1);
});

// --- Umstufung über den Kniestock, mit Meldung ----------------------------------------------------------
const wand = (top: number) => ({ ifcType: 'IfcWall', expressId: 1, positions: [0, 6, 0, 0, top, 0, 5, 6, 0, 5, top, 0, 10, 6, 0, 10, top, 0] });
const storeys = [{ name: 'Erdgeschoss', elevation: 0 }, { name: '1. Obergeschoss', elevation: 3 }, { name: '2. Obergeschoss', elevation: 6 }];
const klassiere = (top: number, soll: number) =>
  klassiereGeschosse({
    storeys,
    nullpunktUeberTerrain: undefined,
    groundRenderY: 0,
    kniestockSoll: soll,
    waende: (s) => (s.elevation === 6 ? { aussen: [], alle: [wand(top) as never] } : undefined),
    // roof from 6 m up: only the storey at 6 m and above is a candidate
    geneigteDachflaeche: ({ geschoss, decke }) => hatGeneigteDachflaeche([{ von: 6, bis: 9 }], geschoss.elevation, decke),
  });

test('a pitched roof makes a storey named «2. Obergeschoss» a Dachgeschoss; Kniestock 1.20 m ≤ 1.50 m stays one', () => {
  const r = klassiere(7.2, 1.5);
  assert.equal(r[2].art, 'Dachgeschoss');
  assert.equal(r[1].art, 'Vollgeschoss');
  assert.equal(r[0].art, 'Vollgeschoss');
  assert.equal(r[2].umgestuftNachKniestock, false);
});

test('Kniestock 1.80 m > 1.50 m: counts as Vollgeschoss, with the message text of the task', () => {
  const dg = klassiere(7.8, 1.5)[2];
  assert.equal(dg.art, 'Vollgeschoss');
  assert.equal(dg.umgestuftNachKniestock, true);
  assert.ok(dg.umstufung);
  assert.ok(Math.abs(dg.umstufung.kniestockHoehe - 1.8) < 1e-6 && dg.umstufung.mass === 1.5);
  assert.equal(
    kniestockMeldung(dg.name, dg.umstufung.kniestockHoehe, dg.umstufung.mass),
    'Geschoss 2. Obergeschoss: Kniestock 1.80 m über 1.50 m (§ 275 Abs. 2 PBG) → als Vollgeschoss gezählt',
  );
});

test('the same 1.00 m Kniestock: Dachgeschoss at 1.5 m (harmonised), Vollgeschoss at 0.9 m (not harmonised)', () => {
  assert.equal(klassiere(7.0, 1.5)[2].art, 'Dachgeschoss');
  assert.equal(klassiere(7.0, 0.9)[2].art, 'Vollgeschoss');
});

// --- geltendes Mass ---------------------------------------------------------------------------------------
const HEUTE = new Date('2026-10-30');
test('applicable Kniestock measure: Atlas first, else 1.5 m (harmonised) or 0.9 m (not harmonised)', () => {
  assert.deepEqual(geltendesKniestockMass({ atlas: 1.2, bfs: 1, datum: HEUTE }), { wert: 1.2, quelle: 'Atlas' });
  assert.equal(geltendesKniestockMass({ atlas: undefined, bfs: 2, datum: HEUTE })?.wert, 1.5);
  const alt = geltendesKniestockMass({ atlas: undefined, bfs: 261, datum: HEUTE });
  assert.equal(alt?.wert, 0.9);
  assert.equal(alt?.quelle, 'Kanton (bisheriges Recht)');
  assert.match(alt?.hinweis ?? '', /0\.4 m hinter der Fassade/);
  assert.equal(geltendesKniestockMass({ atlas: undefined, bfs: undefined }), undefined, 'unknown municipality: no norm');
  assert.equal(geltendesKniestockMass({ atlas: undefined, bfs: 2, datum: new Date('2020-01-01') })?.wert, 0.9, 'before the BZO came into force');
});

test('the message carries the note on the old measuring rule', () => {
  assert.match(kniestockMeldung('DG', 1.1, 0.9, 'bisheriges Recht misst 0.4 m hinter der Fassade, die App an der Fassadenflucht'), /\(bisheriges Recht misst 0\.4 m/);
});
