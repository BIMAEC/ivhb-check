/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/** A building row's eye acts on everything below the building; isolation never dims it. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IfcTypeEnum } from '@ifc-lite/data';
import type { FederatedModel } from '@/store';
import { createSpatialSubtreeResolver, hierarchyEyeElements, hierarchyNodeAppearance } from './nodeVisibility';
import type { TreeNode } from './types';

const space = { expressId: 40, type: IfcTypeEnum.IfcSpace, elements: [], children: [] };
const storey = { expressId: 30, type: IfcTypeEnum.IfcBuildingStorey, elements: [31, 32], children: [space] };
const building = { expressId: 20, type: IfcTypeEnum.IfcBuilding, elements: [], children: [storey] };
const other = { expressId: 21, type: IfcTypeEnum.IfcBuilding, elements: [22], children: [] };
const project = { expressId: 1, type: IfcTypeEnum.IfcProject, elements: [], children: [building, other] };
const models = new Map([['m', {
  id: 'm', idOffset: 0, ifcDataStore: { spatialHierarchy: { project, byStorey: new Map([[30, [31, 32]]]) } },
} as unknown as FederatedModel]]);
const row = (type: string, id: number) => ({ id: `${type}-${id}`, type, expressIds: [id], modelIds: ['m'], globalIds: [] }) as unknown as TreeNode;
const sorted = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);

describe('hierarchy eye on a building row', () => {
  const subtree = createSpatialSubtreeResolver(models, null);
  const node = row('IfcBuilding', 20);

  it('acts on the elements and spaces of that building only', () => {
    assert.deepEqual(sorted(hierarchyEyeElements(node, [], subtree)), [31, 32, 40]);
    assert.deepEqual(sorted(hierarchyEyeElements(row('IfcProject', 1), [], subtree)), [22, 31, 32, 40]);
  });

  it('offers Hide, then Show and hidden styling, and is not dimmed by isolation', () => {
    const shown = hierarchyNodeAppearance(node, [], new Set(), new Set([22]), subtree);
    assert.deepEqual(shown, { nodeHidden: false, visibilityAction: 'hide', outsideIsolation: false });
    const hidden = hierarchyNodeAppearance(node, [], new Set([31, 32, 40]), null, subtree);
    assert.deepEqual(hidden, { nodeHidden: true, visibilityAction: 'show', outsideIsolation: false });
  });

  it('leaves other rows to their own elements', () => {
    assert.deepEqual(hierarchyEyeElements(row('element', 31), [31], subtree), [31]);
  });
});
