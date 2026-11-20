/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { laengeBreiteLinien } from './masslinien';

describe('laengeBreiteLinien', () => {
  it('nimmt die lange Seite als Länge, die kurze als Breite', () => {
    const l = laengeBreiteLinien([[0, 0], [14, 0], [14, 9], [0, 9]], 1.5);
    assert.ok(l);
    assert.ok(Math.abs(l.laenge.mass - 14) < 1e-9);
    assert.ok(Math.abs(l.breite.mass - 9) < 1e-9);
    assert.equal(l.laenge.von.y, 1.5);
  });
  it('findet das gedrehte Rechteck', () => {
    const w = Math.PI / 6, c = Math.cos(w), s = Math.sin(w);
    const pts = [[0, 0], [12, 0], [12, 5], [0, 5]].map(([x, z]) => [x * c - z * s, x * s + z * c] as [number, number]);
    const l = laengeBreiteLinien(pts, 0);
    assert.ok(l && Math.abs(l.laenge.mass - 12) < 1e-9 && Math.abs(l.breite.mass - 5) < 1e-9);
  });
  it('gibt null ohne Grundriss', () => {
    assert.equal(laengeBreiteLinien([[0, 0], [1, 1]], 0), null);
  });
});

describe('fassadenfluchtRing', () => {
  it('nimmt ohne Wände die konvexe Hülle der Punkte', async () => {
    const { fassadenfluchtRing } = await import('./masslinien');
    const ring = fassadenfluchtRing([], 0, 3, [[0, 0], [4, 0], [4, 3], [0, 3], [2, 1]]);
    assert.equal(ring.length, 4);
  });
});
