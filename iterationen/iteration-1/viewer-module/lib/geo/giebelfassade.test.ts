/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { giebelUrteil, giebelZuschlag, massgebendeGiebelwand } from './giebelfassade';

describe('Giebelseitige Fassadenhöhe (§ 280 Abs. 1 PBG)', () => {
  it('the raise is half the width of the wall (45°) and at most 7 m', () => {
    assert.equal(giebelZuschlag(8), 4);
    assert.equal(giebelZuschlag(12), 6);
    assert.equal(giebelZuschlag(14), 7);
    assert.equal(giebelZuschlag(30), 7);
  });

  it('a ridge up to Fassadenhöhe plus the raise conforms, above it does not', () => {
    // BZO: 7.5 m, gable wall 10 m wide: up to 7.5 + 5 = 12.5 m
    assert.deepEqual(giebelUrteil({ ist: 12.5, breiteM: 10 }, 7.5), { ist: 12.5, soll: 12.5, zuschlag: 5, breiteM: 10, conforming: true });
    assert.equal(giebelUrteil({ ist: 12.6, breiteM: 10 }, 7.5).conforming, false);
    assert.equal(giebelUrteil({ ist: 10, breiteM: 10 }, 7.5).conforming, true);
  });

  it('a wide wall is limited to the 7 m raise', () => {
    const u = giebelUrteil({ ist: 15, breiteM: 20 }, 7.5);
    assert.equal(u.soll, 14.5);
    assert.equal(u.conforming, false);
  });

  it('the wall that is worst off decides', () => {
    const u = massgebendeGiebelwand(
      [
        { ist: 11, breiteM: 10 }, // 6.5 below its 12.5
        { ist: 9, breiteM: 4 }, // limit 9.5, 0.5 below
        { ist: 12, breiteM: 8 }, // limit 11.5, 0.5 over
      ],
      7.5,
    );
    assert.equal(u?.ist, 12);
    assert.equal(u?.conforming, false);
  });

  it('without gable walls or without a Fassadenhöhe of the BZO there is no verdict', () => {
    assert.equal(massgebendeGiebelwand([], 7.5), undefined);
    assert.equal(massgebendeGiebelwand([{ ist: 11, breiteM: 10 }], undefined), undefined);
  });
});
