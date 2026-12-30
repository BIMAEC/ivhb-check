/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { raumAnzeigeName } from './massNamen';

describe('raumAnzeigeName (KOR.4)', () => {
  it('LongName (Name), sonst einer, sonst undefined; IFC-Kennung zählt nicht', () => {
    assert.equal(raumAnzeigeName('Zimmer', 'OG03'), 'Zimmer (OG03)');
    assert.equal(raumAnzeigeName(undefined, 'OG03'), 'OG03');
    assert.equal(raumAnzeigeName('Zimmer', ''), 'Zimmer');
    assert.equal(raumAnzeigeName('Zimmer', 'Zimmer'), 'Zimmer');
    assert.equal(raumAnzeigeName('', '0Ux0KKrN13Tx1PZyMmHDTa'), undefined);
  });
});
