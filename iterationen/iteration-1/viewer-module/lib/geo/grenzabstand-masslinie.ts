/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The line along which a Grenzabstand is measured, for the plan in the result panel: from the building to the
 * boundary of the target parcel, per neighbour. It follows the rule of `computeGrenzabstand` (every boundary
 * segment of the own parcel belongs to the nearest neighbour; the distance is the shortest orthogonal one
 * between that segment and the building), so the drawn line is as long as the number shown next to it.
 * Pure geometry, no I/O.
 */

import { clipNeighborHull, type NeighborParcel } from './grenzabstand';
import {
  closestPointOnSegment2D,
  pointSegmentDistance,
  pointSegmentOrthogonalDistance,
  ringToSegments,
  type Pt,
} from './grenzabstand-geometry';

export interface Masslinie {
  neighborId: string;
  /** On the building. */
  von: Pt;
  /** On the boundary of the target parcel (or of the neighbour, for a neighbour no boundary segment belongs to). */
  nach: Pt;
  laenge: number;
}

/** Foot of the perpendicular from `p` on segment [a, b], or `null` when it falls outside. */
function fusspunkt(p: Pt, a: Pt, b: Pt): Pt | null {
  if (pointSegmentOrthogonalDistance(p, a, b) === null) return null;
  return closestPointOnSegment2D(p, a, b);
}

export function berechneMasslinien(buildingHull: Pt[], ownRing: Pt[], neighbors: NeighborParcel[], margin = 20): Masslinie[] {
  const hulls = new Map(neighbors.map((nb) => [nb.id, clipNeighborHull(nb.ring, ownRing, margin)] as const));
  const best = new Map<string, Masslinie>();
  const offer = (id: string, von: Pt, nach: Pt) => {
    const laenge = Math.hypot(von[0] - nach[0], von[1] - nach[1]);
    const old = best.get(id);
    if (!old || laenge < old.laenge) best.set(id, { neighborId: id, von, nach, laenge });
  };

  const ownSegs = ringToSegments(ownRing);
  const buildingSegs = ringToSegments(buildingHull);
  for (const [a, b] of ownSegs) {
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let nearestId: string | null = null;
    let nearestD = Infinity;
    for (const [id, hull] of hulls) {
      for (const [h1, h2] of ringToSegments(hull)) {
        const d = pointSegmentDistance(mid, h1, h2);
        if (d < nearestD) {
          nearestD = d;
          nearestId = id;
        }
      }
    }
    if (nearestId === null) continue;
    for (const p of buildingHull) {
      const foot = fusspunkt(p, a, b);
      if (foot) offer(nearestId, p, foot);
    }
    for (const endpoint of [a, b]) {
      for (const [h1, h2] of buildingSegs) {
        const foot = fusspunkt(endpoint, h1, h2);
        if (foot) offer(nearestId, foot, endpoint);
      }
    }
  }

  // A neighbour no boundary segment belongs to (not adjacent along an edge): the shortest gap between the hulls.
  for (const nb of neighbors) {
    if (best.has(nb.id)) continue;
    const hull = hulls.get(nb.id) ?? [];
    for (const p of buildingHull) {
      for (const [h1, h2] of ringToSegments(hull)) offer(nb.id, p, closestPointOnSegment2D(p, h1, h2));
    }
  }
  return [...best.values()];
}
