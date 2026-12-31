/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Heights measured against the terrain DIRECTLY BELOW each point (IVHB Ziffer
 * 5.1 / 5.2: "grösster Höhenunterschied … zu den lotrecht darunter liegenden
 * Punkten auf dem massgebenden Terrain"). On a flat site this equals "highest
 * point minus one terrain height"; on a slope it does not: the roof edge on the
 * downhill side is higher above its terrain than the ridge on the uphill side.
 *
 * Pure logic: how a render-space point becomes an LV95 point with a height,
 * and where terrain heights come from, is handed in (`project`, `terrain`), so
 * the hook supplies the georeference and swisstopo, and tests supply a model.
 */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** A model point in LV95 plan position and height (m a.s.l.). */
export interface ProjectedPoint {
  e: number;
  n: number;
  h: number;
}

export type ProjectFn = (p: Point3) => Promise<ProjectedPoint | null>;
export type TerrainFn = (points: ReadonlyArray<{ e: number; n: number }>) => Promise<(number | null)[]>;

export interface TerrainSample {
  /** Plan position in render space. */
  x: number;
  z: number;
  /** Height of the measured point above the terrain below it, metres. */
  height: number;
  /** Terrain height at that position in render Y (same space as `Point3.y`). */
  terrainY: number;
  /** Terrain height, m a.s.l. */
  terrainH: number;
}

export interface HeightOverTerrain {
  /** Largest height over the terrain below, metres. */
  value: number;
  /** The sample where it occurs. */
  at: TerrainSample;
  samples: TerrainSample[];
  terrainMin: number;
  terrainMax: number;
}

/** Fewer answered terrain points than this share of all points -> no result. */
const MIN_ANSWERED_SHARE = 0.6;

/**
 * Height of each point over the terrain below it; the result is the largest.
 * `null` when too few terrain heights could be determined.
 */
export async function heightOverTerrain(
  points: readonly Point3[],
  project: ProjectFn,
  terrain: TerrainFn,
): Promise<HeightOverTerrain | null> {
  if (points.length === 0) return null;
  const projected = await Promise.all(points.map((p) => project(p)));
  const valid: Array<{ p: Point3; q: ProjectedPoint }> = [];
  projected.forEach((q, i) => {
    if (q) valid.push({ p: points[i], q });
  });
  if (valid.length / points.length < MIN_ANSWERED_SHARE) return null;

  const terrainH = await terrain(valid.map(({ q }) => ({ e: q.e, n: q.n })));
  const samples: TerrainSample[] = [];
  valid.forEach(({ p, q }, i) => {
    const t = terrainH[i];
    if (t === null || t === undefined) return;
    const height = q.h - t;
    samples.push({ x: p.x, z: p.z, height, terrainH: t, terrainY: p.y - height });
  });
  if (samples.length / points.length < MIN_ANSWERED_SHARE) return null;

  let at = samples[0];
  let terrainMin = Infinity;
  let terrainMax = -Infinity;
  for (const s of samples) {
    if (s.height > at.height) at = s;
    terrainMin = Math.min(terrainMin, s.terrainH);
    terrainMax = Math.max(terrainMax, s.terrainH);
  }
  return { value: at.height, at, samples, terrainMin, terrainMax };
}

/**
 * Plane through the terrain samples (least squares): Y = a + b·x + c·z, as a
 * ground function for the Baumassenziffer on a slope. Falls back to the mean
 * height when the points do not span a plane.
 */
export function fitTerrainPlane(samples: ReadonlyArray<Pick<TerrainSample, 'x' | 'z' | 'terrainY'>>): (x: number, z: number) => number {
  const n = samples.length;
  if (n === 0) return () => 0;
  const mx = samples.reduce((s, p) => s + p.x, 0) / n;
  const mz = samples.reduce((s, p) => s + p.z, 0) / n;
  const my = samples.reduce((s, p) => s + p.terrainY, 0) / n;
  let sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0;
  for (const p of samples) {
    const dx = p.x - mx, dz = p.z - mz, dy = p.terrainY - my;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
    sxy += dx * dy;
    szy += dz * dy;
  }
  const det = sxx * szz - sxz * sxz;
  if (n < 3 || Math.abs(det) < 1e-9) return () => my;
  const b = (sxy * szz - szy * sxz) / det;
  const c = (szy * sxx - sxy * sxz) / det;
  return (x, z) => my + b * (x - mx) + c * (z - mz);
}

/** Facade the Fassadenhöhe is measured on (horizontal upper profile). */
export interface FacadeLine {
  /** Upper edge, render Y. */
  topY: number;
  /** End points of the facade's main axis (render x, z). */
  ends: [[number, number], [number, number]];
}

/** Distance (m) between the points sampled along a facade. */
export const FASSADEN_ABTASTUNG_M = 3;

/**
 * Sample points on the upper edge of each facade: both ends, the middle and a point at least every
 * `FASSADEN_ABTASTUNG_M` in between, so the largest height over the terrain below is found along the whole
 * Fassadenlinie and not only at three places (on a slope it lies between them).
 */
export function facadeSamplePoints(facades: readonly FacadeLine[]): Point3[] {
  const out: Point3[] = [];
  for (const f of facades) {
    const [[x0, z0], [x1, z1]] = f.ends;
    const laenge = Math.hypot(x1 - x0, z1 - z0);
    // An even number of steps, so that the middle is always one of the points.
    const schritte = Math.max(2, 2 * Math.ceil(laenge / FASSADEN_ABTASTUNG_M / 2));
    for (let i = 0; i <= schritte; i++) {
      const t = i / schritte;
      out.push({ x: x0 + (x1 - x0) * t, y: f.topY, z: z0 + (z1 - z0) * t });
    }
  }
  return out;
}
