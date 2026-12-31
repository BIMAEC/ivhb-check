/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechneFassadenflucht, bereinigeUmriss, grundrissDreiecke, grundrissPolygone } from './fassadenflucht';
import type { Pt } from './grenzabstand-geometry';

/** A wall footprint, counter-clockwise. */
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const flaeche = (ring: readonly Pt[]) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(a) / 2;
};
const drehe = (polys: Pt[][], grad: number): Pt[][] => {
  const c = Math.cos((grad * Math.PI) / 180);
  const s = Math.sin((grad * Math.PI) / 180);
  return polys.map((poly) => poly.map((p): Pt => [p[0] * c - p[1] * s + 100, p[0] * s + p[1] * c + 200]));
};

/** The four walls of a 12 x 8 m building, 0.3 m thick (outer size 12 x 8 = 96 m²). */
const HAUS: Pt[][] = [rect(0, 0, 12, 0.3), rect(0, 7.7, 12, 8), rect(0, 0, 0.3, 8), rect(11.7, 0, 12, 8)];
/** A bay of walls on the south facade: `breit` wide from x = 4, `tief` deep. */
const erker = (breit: number, tief: number): Pt[][] => [
  rect(4, -tief, 4 + breit, -tief + 0.3),
  rect(4, -tief, 4.3, 0),
  rect(4 + breit - 0.3, -tief, 4 + breit, 0),
];
/** The south facade with a notch `breit` wide and `tief` deep from x = 5. */
const einschnitt = (breit: number, tief: number): Pt[][] => [
  rect(0, 0, 5, 0.3),
  rect(5 + breit, 0, 12, 0.3),
  rect(5, 0, 5.3, tief),
  rect(5 + breit - 0.3, 0, 5 + breit, tief),
  rect(5, tief - 0.3, 5 + breit, tief),
  rect(0, 7.7, 12, 8),
  rect(0, 0, 0.3, 8),
  rect(11.7, 0, 12, 8),
];

test('the outline of four walls is their outer rectangle', () => {
  const r = berechneFassadenflucht(HAUS);
  assert.ok(r);
  assert.equal(r.ring.length, 4);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5, `area ${flaeche(r.ring)}`);
  assert.deepEqual([r.vorspruenge, r.ruecksprunge], [0, 0]);
});

test('a building turned by 30° gives the same outline', () => {
  const r = berechneFassadenflucht(drehe(HAUS, 30));
  assert.ok(r);
  assert.equal(r.ring.length, 4);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5);
});

test('a bay 3 m wide and 1.2 m deep is a Vorsprung (§ 6c ABV): the Fassadenflucht runs straight past it', () => {
  const r = berechneFassadenflucht([...HAUS, ...erker(3, 1.2)]);
  assert.ok(r);
  assert.equal(r.vorspruenge, 1);
  assert.equal(r.ring.length, 4);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5, `area ${flaeche(r.ring)}`);
});

test('a bay turned by 30° is found just the same', () => {
  const r = berechneFassadenflucht(drehe([...HAUS, ...erker(3, 1.2)], 30));
  assert.ok(r);
  assert.equal(r.vorspruenge, 1);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5);
});

test('a bay deeper than 2 m is no Vorsprung: it is part of the Baukörper', () => {
  const r = berechneFassadenflucht([...HAUS, ...erker(3, 3)]);
  assert.ok(r);
  assert.equal(r.vorspruenge, 0);
  assert.ok(Math.abs(flaeche(r.ring) - (96 + 9)) < 2, `area ${flaeche(r.ring)}`);
});

test('a bay wider than half of the facade is no Vorsprung', () => {
  const r = berechneFassadenflucht([...HAUS, ...erker(7, 1.5)]);
  assert.ok(r);
  assert.equal(r.vorspruenge, 0);
  assert.ok(Math.abs(flaeche(r.ring) - (96 + 7 * 1.5)) < 2);
});

test('a notch 2 m wide and 1.2 m deep is unbedeutend rückspringend (§ 6d ABV): filled', () => {
  const r = berechneFassadenflucht(einschnitt(2, 1.2));
  assert.ok(r);
  assert.equal(r.ruecksprunge, 1);
  assert.equal(r.ring.length, 4);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5, `area ${flaeche(r.ring)}`);
});

test('a notch wider than a fifth of the facade, or deeper than 1.5 m, counts', () => {
  const breit = berechneFassadenflucht(einschnitt(4, 1.2));
  assert.ok(breit);
  assert.equal(breit.ruecksprunge, 0);
  assert.ok(Math.abs(flaeche(breit.ring) - (96 - 4 * 1.2)) < 2);
  const tief = berechneFassadenflucht(einschnitt(2, 2.5));
  assert.ok(tief);
  assert.equal(tief.ruecksprunge, 0);
  assert.ok(Math.abs(flaeche(tief.ring) - (96 - 2 * 2.5)) < 2);
});

test('an L-shaped building keeps its notch of the plan', () => {
  const l: Pt[][] = [rect(0, 0, 12, 0.3), rect(0, 0, 0.3, 10), rect(0, 9.7, 5, 10), rect(4.7, 4, 5, 10), rect(4.7, 4, 12, 4.3), rect(11.7, 0, 12, 4.3)];
  const r = berechneFassadenflucht(l);
  assert.ok(r);
  assert.equal(r.ring.length, 6);
  assert.ok(Math.abs(flaeche(r.ring) - (12 * 4.3 + 5 * 5.7)) < 3, `area ${flaeche(r.ring)}`);
});

// ── Roof and other parts (the Dachvorsprung rule of § 6c ABV) ──

const dachUm = (x0: number, y0: number, x1: number, y1: number): { dach: Pt[][]; teile: Pt[][] } => ({ dach: [rect(x0, y0, x1, y1)], teile: [] });

test('a roof overhang of 1.2 m all round is a Vorsprung: the Fassadenflucht stays that of the walls', () => {
  const r = berechneFassadenflucht(HAUS, dachUm(-1.2, -1.2, 13.2, 9.2));
  assert.ok(r);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5, `area ${flaeche(r.ring)}`);
  assert.equal(r.dachvorspruenge, 1);
  assert.equal(r.bauteileEingerechnet, 0);
});

test('a roof reaching 3 m out on one side belongs to the Baukörper there, the 1 m overhang elsewhere does not', () => {
  const r = berechneFassadenflucht(HAUS, dachUm(-1, -3, 13, 9));
  assert.ok(r);
  assert.equal(r.bauteileEingerechnet, 1);
  // The walls (96) plus at least the 3 m strip along the south facade (12 x 3), but not the whole roof (14 x 12 = 168).
  const a = flaeche(r.ring);
  assert.ok(a >= 96 + 12 * 3 - 3 && a < 168 - 6, `area ${a}`);
});

test('a roof over a terrace of walls-free columns, 4 m deep, counts', () => {
  const r = berechneFassadenflucht(HAUS, dachUm(0, -4, 12, 8));
  assert.ok(r);
  assert.ok(Math.abs(flaeche(r.ring) - (96 + 12 * 4)) < 3, `area ${flaeche(r.ring)}`);
});

test('the strict reading counts every overhang', () => {
  const r = berechneFassadenflucht(HAUS, dachUm(-1.2, -1.2, 13.2, 9.2), { streng: true });
  assert.ok(r);
  assert.equal(r.streng, true);
  assert.ok(Math.abs(flaeche(r.ring) - 14.4 * 10.4) < 3, `area ${flaeche(r.ring)}`);
});

test('a balcony 1.5 m deep and 3 m wide is a Vorsprung, one wider than half of the facade or deeper than 2 m is not', () => {
  const schmal = berechneFassadenflucht(HAUS, { dach: [], teile: [rect(4, -1.5, 7, 0)] });
  assert.ok(schmal);
  assert.ok(Math.abs(flaeche(schmal.ring) - 96) < 1.5);
  assert.equal(schmal.teileAusgenommen, 1);
  const breit = berechneFassadenflucht(HAUS, { dach: [], teile: [rect(1, -1.5, 11, 0)] });
  assert.ok(breit);
  assert.ok(Math.abs(flaeche(breit.ring) - (96 + 15)) < 3, `area ${flaeche(breit.ring)}`);
  const tief = berechneFassadenflucht(HAUS, { dach: [], teile: [rect(4, -3, 7, 0)] });
  assert.ok(tief);
  assert.ok(Math.abs(flaeche(tief.ring) - (96 + 9)) < 3);
});

test('a free-standing roof beside the building is no part of it', () => {
  const r = berechneFassadenflucht(HAUS, { dach: [rect(20, 0, 25, 5)], teile: [] });
  assert.ok(r);
  assert.ok(Math.abs(flaeche(r.ring) - 96) < 1.5);
});

test('plan triangles of a mesh: the ones with a vertex below the ground and flat ones are left out', () => {
  const roof = { ifcType: 'IfcRoof', positions: [0, 3, 0, 10, 3, 0, 10, 3, 10, 0, 3, 10, 0, -1, 0], indices: [0, 1, 2, 0, 2, 3, 0, 4, 1] };
  const dreiecke = grundrissDreiecke([roof], 0);
  assert.equal(dreiecke.length, 2, 'the third triangle has a vertex below ground');
  assert.ok(Math.abs(flaeche(dreiecke[0]) - 50) < 1e-9);
});

test('separate buildings give no single outline', () => {
  assert.equal(berechneFassadenflucht([...HAUS, ...HAUS.map((p) => p.map(([x, y]): Pt => [x + 30, y]))]), null);
});

test('no walls, no outline', () => {
  assert.equal(berechneFassadenflucht([]), null);
});

test('bumps and notches are taken out of a given outline, in a run of facade only', () => {
  // 12 x 8 with a bump of 3 x 1 at the south facade (counter-clockwise).
  const mitErker: Pt[] = [[0, 0], [4, 0], [4, -1], [7, -1], [7, 0], [12, 0], [12, 8], [0, 8]];
  const r = bereinigeUmriss(mitErker);
  assert.equal(r.vorspruenge, 1);
  assert.equal(r.ring.length, 4);
  // A bump of 7 m on a facade of 12 m is wider than the half: it stays.
  const zuBreit: Pt[] = [[0, 0], [1, 0], [1, -1], [8, -1], [8, 0], [12, 0], [12, 8], [0, 8]];
  assert.equal(bereinigeUmriss(zuBreit).vorspruenge, 0);
  // A notch of 1 m on 12 m is filled, one that starts at the corner of the building is no notch of a run.
  const einschnittUmriss: Pt[] = [[0, 0], [5, 0], [5, 1], [7, 1], [7, 0], [12, 0], [12, 8], [0, 8]];
  assert.equal(bereinigeUmriss(einschnittUmriss).ruecksprunge, 1);
});

test('footprints of wall meshes: above the given height, convex hull of the plan points', () => {
  const wand = { ifcType: 'IfcWall', positions: [0, -3, 0, 10, -3, 0, 10, 3, 0.3, 0, 3, 0.3, 0, 0, 0.3, 10, 0, 0] };
  const [poly] = grundrissPolygone([wand], 0);
  assert.ok(poly && poly.length >= 3);
  assert.equal(grundrissPolygone([{ positions: [0, -3, 0, 1, -3, 0, 1, -3, 1] }], 0).length, 0, 'wholly below the ground');
});
