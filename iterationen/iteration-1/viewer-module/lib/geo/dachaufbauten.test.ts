/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { istTechnischerDachaufbau } from './dachaufbauten';

describe('technisch bedingte Dachaufbauten', () => {
  it('chimneys, solar devices and antennas are recognised by their type', () => {
    assert.equal(istTechnischerDachaufbau('IfcChimney', ''), true);
    assert.equal(istTechnischerDachaufbau('IfcSolarDevice', 'Modul 3'), true);
  });

  it('general types count when their name says what they are', () => {
    assert.equal(istTechnischerDachaufbau('IfcBuildingElementProxy', 'Kamin Dach'), true);
    assert.equal(istTechnischerDachaufbau('IfcBuildingElementProxy', 'Schornstein EFH'), true);
    assert.equal(istTechnischerDachaufbau('IfcFlowTerminal', 'Entlüftung Küche'), true);
    assert.equal(istTechnischerDachaufbau('IfcBuildingElementProxy', 'Photovoltaik-Anlage'), true);
    assert.equal(istTechnischerDachaufbau('IfcMember', 'PV Unterkonstruktion'), true);
    assert.equal(istTechnischerDachaufbau('IfcPlate', 'Solarkollektor'), true);
  });

  it('dormers, lift overruns and ordinary parts stay in: they are no technical structures', () => {
    assert.equal(istTechnischerDachaufbau('IfcBuildingElementProxy', 'Dachgaube Süd'), false);
    assert.equal(istTechnischerDachaufbau('IfcBuildingElementProxy', 'Liftüberfahrt'), false);
    assert.equal(istTechnischerDachaufbau('IfcRoof', 'Kamin'), false, 'a roof is never one, whatever its name');
    assert.equal(istTechnischerDachaufbau('IfcWall', 'Kaminwand'), false);
    assert.equal(istTechnischerDachaufbau('IfcSlab', 'Solarplatte'), false);
    assert.equal(istTechnischerDachaufbau(undefined, undefined), false);
  });
});
