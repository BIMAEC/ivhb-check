/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { kleinbauteHinweis, kleinbauteKandidat } from './kleinbauten';

describe('Kleinbauten und Anbauten (§ 2a ABV)', () => {
  it('a small low building is a candidate, a bigger or taller one is not', () => {
    assert.deepEqual(kleinbauteKandidat({ grundflaecheM2: 20, gesamtHoeheM: 3 }), { art: 'kleinbaute', auchMitFlachdach: true });
    assert.deepEqual(kleinbauteKandidat({ grundflaecheM2: 50, gesamtHoeheM: 4 }), { art: 'kleinbaute', auchMitFlachdach: true });
    assert.equal(kleinbauteKandidat({ grundflaecheM2: 50.5, gesamtHoeheM: 3 }), undefined);
    assert.equal(kleinbauteKandidat({ grundflaecheM2: 20, gesamtHoeheM: 5.1 }), undefined);
    assert.equal(kleinbauteKandidat({ grundflaecheM2: 0, gesamtHoeheM: 3 }), undefined);
  });

  it('between 4 and 5 m only a pitched roof makes it a candidate', () => {
    assert.deepEqual(kleinbauteKandidat({ grundflaecheM2: 30, gesamtHoeheM: 4.6 }), { art: 'kleinbaute', auchMitFlachdach: false });
  });

  it('a building that touches another is an Anbaute', () => {
    assert.equal(kleinbauteKandidat({ grundflaecheM2: 30, gesamtHoeheM: 3, beruehrtAnderes: true })?.art, 'anbaute');
  });

  it('without a height there is no verdict', () => {
    assert.equal(kleinbauteKandidat({ grundflaecheM2: 30 }), undefined);
  });

  it('the note names the building, its measures and what is not checked', () => {
    const m = { grundflaecheM2: 24, gesamtHoeheM: 4.6 };
    const k = kleinbauteKandidat(m)!;
    const t = kleinbauteHinweis('Gartenhaus', m, k);
    assert.match(t, /«Gartenhaus»/);
    assert.match(t, /24 m²/);
    assert.match(t, /nur mit Schrägdach/);
    assert.match(t, /Nebennutzflächen/);
    assert.match(t, /wie ein Hauptgebäude/);
  });

  it('with a Grenzabstand of the BZO for Kleinbauten the note says it is measured against that', () => {
    const m = { grundflaecheM2: 24, gesamtHoeheM: 3 };
    const t = kleinbauteHinweis('Gartenhaus', m, kleinbauteKandidat(m)!, 2);
    assert.match(t, /Mass für Kleinbauten und Anbauten \(2\.00 m\)/);
    assert.doesNotMatch(t, /wie ein Hauptgebäude/);
  });
});
