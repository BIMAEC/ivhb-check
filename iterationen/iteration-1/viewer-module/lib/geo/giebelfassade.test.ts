/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { giebelGrenzeText, giebelUrteil, giebelZuschlag, massgebendeGiebelwand } from './giebelfassade';

describe('Giebelseitige Fassadenhöhe (§ 280 Abs. 1 PBG)', () => {
  it('the raise is half the width of the wall (45°) and at most 7 m', () => {
    assert.equal(giebelZuschlag(8), 4);
    assert.equal(giebelZuschlag(12), 6);
    assert.equal(giebelZuschlag(14), 7);
    assert.equal(giebelZuschlag(30), 7);
  });

  it('a ridge up to Fassadenhöhe plus the raise conforms, above it does not', () => {
    // BZO: 7.5 m, gable wall 10 m wide: up to 7.5 + 5 = 12.5 m
    assert.deepEqual(giebelUrteil({ ist: 12.5, breiteM: 10 }, 7.5), { ist: 12.5, soll: 12.5, zuschlag: 5, breiteM: 10, conforming: true, quelle: 'PBG' });
    assert.equal(giebelUrteil({ ist: 12.6, breiteM: 10 }, 7.5)?.conforming, false);
    assert.equal(giebelUrteil({ ist: 10, breiteM: 10 }, 7.5)?.conforming, true);
  });

  it('a wide wall is limited to the 7 m raise', () => {
    const u = giebelUrteil({ ist: 15, breiteM: 20 }, 7.5);
    assert.equal(u?.soll, 14.5);
    assert.equal(u?.conforming, false);
  });

  it('a maximum the BZO names for the gable side replaces the subsidiary rule', () => {
    // BZO: gable side at most 10.0 m (Oberglatt names «+6 m» instead of the 7 m of the PBG)
    const eigen = giebelUrteil({ ist: 10.4, breiteM: 12 }, 7.5, 10);
    assert.deepEqual(eigen, { ist: 10.4, soll: 10, breiteM: 12, conforming: false, quelle: 'BZO' });
    assert.equal(giebelUrteil({ ist: 10, breiteM: 12 }, 7.5, 10)?.conforming, true);
    // it also works without a Fassadenhöhe of the BZO
    assert.equal(giebelUrteil({ ist: 9, breiteM: 12 }, undefined, 10)?.conforming, true);
    // under the subsidiary rule the same wall would have been allowed 7.5 + 6 = 13.5 m
    assert.equal(giebelUrteil({ ist: 10.4, breiteM: 12 }, 7.5)?.conforming, true);
  });

  it('explains where the limit comes from', () => {
    assert.match(giebelGrenzeText({ quelle: 'BZO', soll: 10 }), /eigenes Höchstmass der BZO für die Giebelseite/);
    const pbg = giebelGrenzeText({ quelle: 'PBG', soll: 12.5, fassadenSoll: 7.5, zuschlag: 5 });
    assert.match(pbg, /Fassadenhöhe 7\.50 m \+ 5\.00 m \(45°, höchstens 7 m/);
    assert.match(pbg, /Ersatzregel § 280 Abs\. 1 PBG/);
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

  it('without gable walls or without any limit there is no verdict', () => {
    assert.equal(massgebendeGiebelwand([], 7.5), undefined);
    assert.equal(massgebendeGiebelwand([{ ist: 11, breiteM: 10 }], undefined), undefined);
    assert.equal(massgebendeGiebelwand([{ ist: 11, breiteM: 10 }], undefined, 12)?.conforming, true);
  });
});
