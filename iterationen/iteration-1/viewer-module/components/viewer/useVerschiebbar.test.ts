/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { begrenzePosition, MIN_SICHTBAR_PX } from './useVerschiebbar';

const FENSTER = { breite: 1280, hoehe: 800 };
const PANEL = { breite: 620, hoehe: 600 };

describe('Panel verschieben: Position begrenzen', () => {
  it('leaves a position inside the window as it is', () => {
    assert.deepEqual(begrenzePosition({ x: 100, y: 50 }, PANEL, FENSTER), { x: 100, y: 50 });
  });

  it('never lets the title bar leave through the top', () => {
    assert.equal(begrenzePosition({ x: 100, y: -40 }, PANEL, FENSTER).y, 0);
  });

  it('keeps part of the panel in the window on every side so it can be grabbed again', () => {
    const rechts = begrenzePosition({ x: 5000, y: 50 }, PANEL, FENSTER);
    assert.equal(rechts.x, FENSTER.breite - MIN_SICHTBAR_PX);
    const links = begrenzePosition({ x: -5000, y: 50 }, PANEL, FENSTER);
    assert.equal(links.x, MIN_SICHTBAR_PX - PANEL.breite);
    const unten = begrenzePosition({ x: 100, y: 5000 }, PANEL, FENSTER);
    assert.equal(unten.y, FENSTER.hoehe - MIN_SICHTBAR_PX / 2);
  });

  it('a panel wider than the window can still be moved left to see its right part', () => {
    const p = begrenzePosition({ x: -300, y: 0 }, { breite: 1500, hoehe: 400 }, { breite: 900, hoehe: 700 });
    assert.equal(p.x, -300);
  });

  it('rounds to whole pixels', () => {
    assert.deepEqual(begrenzePosition({ x: 10.6, y: 20.4 }, PANEL, FENSTER), { x: 11, y: 20 });
  });

  it('a window smaller than the margin never produces a negative upper bound', () => {
    const p = begrenzePosition({ x: 50, y: 50 }, { breite: 300, hoehe: 200 }, { breite: 40, hoehe: 30 });
    assert.ok(p.x >= -300 && p.x <= 40, `x ${p.x}`);
    assert.ok(p.y >= 0 && p.y <= 30, `y ${p.y}`);
  });
});
