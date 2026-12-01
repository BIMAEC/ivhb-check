/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { egridAus, herkunftFuerPunkt, linksFuer } from './grenzwertHerkunft';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';

describe('Herkunft der Grenzwerte', () => {
  it('liest die EGRID aus der Adresszeile', () => {
    assert.equal(egridAus('Parzelle Nr. EL5324, Gemeinde Elgg, EGRID CH827786708210'), 'CH827786708210');
    assert.equal(egridAus('ohne'), undefined);
  });

  it('verlinkt die genannten Dokumente, die BZO über den ÖREB-Auszug', () => {
    const l = linksFuer('Gemeinde (Art. 12 BZO) · § 280 PBG', 'CH1');
    assert.deepEqual(l.map((x) => x.titel.split(' ')[0]), ['ÖREB-Auszug', 'PBG']);
    assert.match(l[0].url, /EGRID=CH1$/);
  });

  it('nennt Ebene, Quelle und Artikel eines Punkts', () => {
    const r = {
      adresse: 'EGRID CH827786708210',
      begruendungen: [{ label: 'Gesamthöhe', quelle: 'Baurechtsbot Atlas', normen: ['Art. 10 BZO'], ersatz: false }],
    } as unknown as BaurechtCheckResult;
    const h = herkunftFuerPunkt(r, '5.1', 'Gesamthöhe');
    assert.equal(h?.text, 'Gemeinde (BZO) · Baurechtsbot Atlas (Art. 10 BZO)');
    assert.equal(h?.links[0].url, 'https://maps.zh.ch/oereb/v2/extract/pdf?EGRID=CH827786708210');
    assert.equal(herkunftFuerPunkt(r, '4.1', 'Gebäudelänge'), undefined);
  });
});
