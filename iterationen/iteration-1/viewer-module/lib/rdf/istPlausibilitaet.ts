/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Plausibility check of the Ist-Graph (the values measured from the IFC
 * model), the counterpart to `sollPlausibilitaet.ts`. The rules
 * (`ontologie/ivhb-regeln.ttl`, Ist section) validate the graph directly:
 * Fassadenhöhe ≤ Gesamthöhe, no negative or absurd values. Outliers usually
 * mean a measuring error (unit, reference level ±0.00, terrain, parcel), not
 * a building-law violation — hints only, never blockers.
 */

import type { DatasetCore } from '@rdfjs/types';
import { pruefeMitRegeln, type SollFinding } from './sollPlausibilitaet';

export type IstFinding = SollFinding;

export function checkIstPlausibilitaet(data: DatasetCore): Promise<IstFinding[]> {
  return pruefeMitRegeln(data);
}
