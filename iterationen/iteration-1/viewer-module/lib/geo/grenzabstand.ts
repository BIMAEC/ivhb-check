/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Grenzabstand (boundary/setback distance) computation — a direct TypeScript
 * port of the standalone ArchiCAD PoC's `compute_grenzabstand`/
 * `parcel_hull_clipped`/`run_check` (`archicad_grenzcheck.py`): for each
 * segment of the OWN parcel's boundary, find the nearest neighbor parcel,
 * then the minimum orthogonal distance between the building's convex hull
 * and that segment (both directions: building points → segment, and segment
 * endpoints → building hull edges). The neighbor with the largest distance
 * that still clears `grossSoll` becomes the "Hauptwohnseite"; every other
 * neighbor only needs to clear `kleinSoll`.
 *
 * Deliberately NOT modeled as a single SHACL shape: the two-stage
 * selection ("which neighbor is the Hauptwohnseite" depends on which
 * distances happen to clear the higher bar) is a selection with a
 * dependency, not a per-property numeric bound — SHACL only sees the
 * *outcome* (`lib/rdf/baurechtCompliance.ts` targets `ivhb:Hauptwohnseite`/
 * `ivhb:AndereGebaeudeseite` nodes with the already-resolved distances),
 * same pattern as Raumhöhen keeping its per-room resolution in TS.
 */

import { pointInPolygon } from '../polygon-clip';
import { convexHull } from '../wall-rects-from-meshes';
import { pointSegmentDistance, pointSegmentOrthogonalDistance, ringToSegments, type Pt } from './grenzabstand-geometry';

export interface NeighborParcel {
  id: string;
  ring: Pt[];
}

export interface GrenzabstandNeighborResult {
  neighborId: string;
  distance: number;
}

export interface GrenzabstandComputation {
  /** Whether every building-hull point lies within the own parcel — a
   *  building outside its own parcel makes the rest of the result moot. */
  insideOwnParcel: boolean;
  /** `null` when NO neighbor clears `grossSoll` at all (the check fails
   *  outright, matching the Python PoC's "kein Nachbar erfuellt den grossen
   *  Grenzabstand" case) — every neighbor still appears in `andereSeiten`. */
  hauptwohnseite: GrenzabstandNeighborResult | null;
  andereSeiten: GrenzabstandNeighborResult[];
}

function bbox2D(points: Pt[]): { min: Pt; max: Pt } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { min: [minX, minY], max: [maxX, maxY] };
}

/**
 * Clips a neighbor parcel's ring to a `margin`-metre band around the own
 * parcel's bounding box, then takes its convex hull — mirrors
 * `parcel_hull_clipped`. Without this, a large, far-extending neighbor
 * parcel would distort "which neighbor is nearest to this segment" in
 * `nearestNeighborDistances` below (it could wrongly appear nearest to
 * multiple segments at once). Falls back to the 4 nearest ring points to the
 * own parcel's centre when the margin band contains fewer than 2 points, so
 * a neighbor entirely outside the band still gets *some* representative
 * hull instead of vanishing (reading 0.00 m).
 */
export function clipNeighborHull(neighborRing: Pt[], ownRing: Pt[], margin = 20): Pt[] {
  const { min: ownMin, max: ownMax } = bbox2D(ownRing);
  let pts = neighborRing.filter(
    ([x, y]) => x >= ownMin[0] - margin && x <= ownMax[0] + margin && y >= ownMin[1] - margin && y <= ownMax[1] + margin,
  );
  if (pts.length < 2) {
    const cx = (ownMin[0] + ownMax[0]) * 0.5;
    const cy = (ownMin[1] + ownMax[1]) * 0.5;
    pts = [...neighborRing]
      .sort((a, b) => (a[0] - cx) ** 2 + (a[1] - cy) ** 2 - ((b[0] - cx) ** 2 + (b[1] - cy) ** 2))
      .slice(0, 4);
  }
  if (pts.length < 2) return [];
  if (pts.length === 2) return pts;
  return convexHull(pts);
}

/**
 * For every segment of the own parcel's boundary, finds the nearest
 * (clipped) neighbor hull, then folds in the minimum orthogonal distance
 * between that segment and the building hull — mirrors
 * `compute_grenzabstand`. Returns `null` for a neighbor no segment was ever
 * assigned to (the Python PoC's `raw.get(nb) or 0.0` — callers decide the
 * zero-fallback).
 */
function nearestNeighborDistances(
  buildingHull: Pt[],
  ownRing: Pt[],
  neighborHulls: Map<string, Pt[]>,
): Map<string, number | null> {
  const result = new Map<string, number | null>();
  for (const id of neighborHulls.keys()) result.set(id, null);

  const ownSegs = ringToSegments(ownRing);
  if (ownSegs.length === 0 || buildingHull.length === 0) return result;

  const buildingSegs = ringToSegments(buildingHull);
  const distances = new Map<string, number>();
  for (const id of neighborHulls.keys()) distances.set(id, Infinity);

  for (const [segA, segB] of ownSegs) {
    const mid: Pt = [(segA[0] + segB[0]) / 2, (segA[1] + segB[1]) / 2];
    let nearestId: string | null = null;
    let nearestD = Infinity;
    for (const [id, hull] of neighborHulls) {
      if (hull.length === 0) continue;
      for (const [h1, h2] of ringToSegments(hull)) {
        const d = pointSegmentDistance(mid, h1, h2);
        if (d < nearestD) { nearestD = d; nearestId = id; }
      }
    }
    if (nearestId === null) continue;

    for (const p of buildingHull) {
      const d = pointSegmentOrthogonalDistance(p, segA, segB);
      if (d !== null && d < distances.get(nearestId)!) distances.set(nearestId, d);
    }
    for (const endpoint of [segA, segB]) {
      for (const [h1, h2] of buildingSegs) {
        const d = pointSegmentOrthogonalDistance(endpoint, h1, h2);
        if (d !== null && d < distances.get(nearestId)!) distances.set(nearestId, d);
      }
    }
  }

  for (const [id, d] of distances) result.set(id, d === Infinity ? null : d);
  return result;
}

/** Minimum distance between two hulls, checking both directions (each hull's
 *  vertices against the other's segments) — used as the fallback below for a
 *  neighbor that never "wins" a segment in `nearestNeighborDistances`, so it
 *  still gets a real geometric distance instead of a made-up 0. */
function hullMinDistance(a: Pt[], b: Pt[]): number {
  if (a.length === 0 || b.length === 0) return Infinity;
  const segsA = ringToSegments(a);
  const segsB = ringToSegments(b);
  let min = Infinity;
  for (const p of a) {
    for (const [h1, h2] of segsB) {
      const d = pointSegmentDistance(p, h1, h2);
      if (d < min) min = d;
    }
  }
  for (const p of b) {
    for (const [h1, h2] of segsA) {
      const d = pointSegmentDistance(p, h1, h2);
      if (d < min) min = d;
    }
  }
  return min;
}

/**
 * Full two-stage Grenzabstand computation — mirrors `run_check`'s "SCHRITT 1
 * / SCHRITT 2" logic. `buildingHull` and `ownRing`/neighbor rings must
 * already be in the same CRS (LV95 metres — see `reprojectPointToLv95`).
 */
export function computeGrenzabstand(
  buildingHull: Pt[],
  ownRing: Pt[],
  neighbors: NeighborParcel[],
  grossSoll: number,
  margin = 20,
): GrenzabstandComputation {
  const ownHull = convexHull(ownRing);
  const insideOwnParcel = buildingHull.every((p) => pointInPolygon(ownHull, p));

  const neighborHulls = new Map<string, Pt[]>();
  for (const nb of neighbors) neighborHulls.set(nb.id, clipNeighborHull(nb.ring, ownRing, margin));

  const raw = nearestNeighborDistances(buildingHull, ownRing, neighborHulls);
  const gdist = new Map<string, number>();
  for (const nb of neighbors) {
    const r = raw.get(nb.id);
    if (r != null) {
      gdist.set(nb.id, r);
      continue;
    }
    // This neighbor never won the "nearest neighbor to this own-parcel
    // segment" contest for ANY segment — i.e. it isn't actually adjacent
    // along any edge (e.g. a parcel across a road, only nearby because the
    // fixed-radius cadastral fetch pulled it in). Falling back to 0 here
    // (as the original ArchiCAD PoC's `raw.get(nb) or 0.0` did) reads as
    // "touching the boundary", which is wrong — compute the real hull-to-hull
    // distance instead so a genuinely distant parcel reports its real gap.
    const d = hullMinDistance(buildingHull, neighborHulls.get(nb.id) ?? []);
    gdist.set(nb.id, Number.isFinite(d) ? d : 0);
  }

  const okNeighbors = neighbors.filter((nb) => gdist.get(nb.id)! >= grossSoll);
  if (okNeighbors.length === 0) {
    return {
      insideOwnParcel,
      hauptwohnseite: null,
      andereSeiten: neighbors.map((nb) => ({ neighborId: nb.id, distance: gdist.get(nb.id)! })),
    };
  }

  const haupt = okNeighbors.reduce((best, nb) => (gdist.get(nb.id)! > gdist.get(best.id)! ? nb : best));
  const andereSeiten = neighbors
    .filter((nb) => nb.id !== haupt.id)
    .map((nb) => ({ neighborId: nb.id, distance: gdist.get(nb.id)! }));

  return {
    insideOwnParcel,
    hauptwohnseite: { neighborId: haupt.id, distance: gdist.get(haupt.id)! },
    andereSeiten,
  };
}
