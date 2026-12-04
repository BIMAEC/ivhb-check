import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { obersteHoeheBei, oberflaecheAus } from './dachHoehe';

// a pitched roof over 0..10 (x) × 0..6 (z): eaves at y 5 (z = 0 and z = 6), ridge at y 8 (z = 3)
const positions = [0, 5, 0, 10, 5, 0, 10, 8, 3, 0, 8, 3, 0, 5, 6, 10, 5, 6];
const indices = [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4];

describe('dachHoehe', () => {
  const dach = oberflaecheAus([{ positions, indices, ifcType: 'IfcSlab' }]);
  it('gives the height of the surface at the eaves and at the ridge', () => {
    assert.ok(Math.abs((obersteHoeheBei(dach, 5, 0.01) ?? NaN) - 5.01) < 0.01);
    assert.ok(Math.abs((obersteHoeheBei(dach, 5, 3) ?? NaN) - 8) < 0.01);
    assert.ok(Math.abs((obersteHoeheBei(dach, 2, 1.5) ?? NaN) - 6.5) < 0.01);
  });
  it('gives nothing beside the building', () => {
    assert.equal(obersteHoeheBei(dach, 20, 3), undefined);
    assert.equal(obersteHoeheBei(dach, 5, -2), undefined);
  });
  it('takes the topmost surface and leaves out the excluded types', () => {
    const boden = { positions: [0, 0, 0, 10, 0, 0, 10, 0, 6], indices: [0, 1, 2], ifcType: 'IfcSlab' };
    const beide = oberflaecheAus([{ positions, indices }, boden]);
    assert.ok(Math.abs((obersteHoeheBei(beide, 5, 3) ?? NaN) - 8) < 0.01);
    const ohneDach = oberflaecheAus([{ positions, indices, ifcType: 'IfcRoof' }, boden], new Set(['IfcRoof']));
    assert.ok(Math.abs((obersteHoeheBei(ohneDach, 8, 0.5) ?? NaN) - 0) < 0.01);
  });
});
