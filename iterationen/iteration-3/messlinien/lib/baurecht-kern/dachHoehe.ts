/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Projektteam 04.12.: the lines of the Dachaufbauten lie on the roof, not on the terrain. The roof is the topmost surface of the
 * building at a point of the plan (viewer space, y up). Nothing is measured: it only gives the height at which a point of the
 * kern, which has none, is drawn.
 */

type MeshLike = { ifcType?: string; positions: ArrayLike<number>; indices: ArrayLike<number>; origin?: ArrayLike<number> };

export interface Oberflaeche {
  /** per mesh: the triangles (9 numbers each) and their box in the plan */
  teile: Array<{ dreiecke: Float64Array; x0: number; x1: number; z0: number; z1: number }>;
}

/** The surfaces of the meshes (without the types in `ausser`), as triangles in viewer space. */
export function oberflaecheAus(meshes: ReadonlyArray<MeshLike>, ausser: ReadonlySet<string> = new Set()): Oberflaeche {
  const teile: Oberflaeche['teile'] = [];
  for (const m of meshes) {
    if (m.ifcType && ausser.has(m.ifcType)) continue;
    const n = m.indices.length - (m.indices.length % 3);
    if (n < 3) continue;
    const d = new Float64Array(n * 3);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const v = m.indices[k] * 3;
      const x = m.positions[v] + (m.origin?.[0] ?? 0), y = m.positions[v + 1] + (m.origin?.[1] ?? 0), z = m.positions[v + 2] + (m.origin?.[2] ?? 0);
      d[k * 3] = x; d[k * 3 + 1] = y; d[k * 3 + 2] = z;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    teile.push({ dreiecke: d, x0, x1, z0, z1 });
  }
  return { teile };
}

/** The height of the topmost surface above the point (x, z); `undefined` where no surface lies above it. `rand`: m of tolerance at the edges. */
export function obersteHoeheBei(o: Oberflaeche, x: number, z: number, rand = 0.05): number | undefined {
  let best: number | undefined;
  for (const t of o.teile) {
    if (x < t.x0 - rand || x > t.x1 + rand || z < t.z0 - rand || z > t.z1 + rand) continue;
    const d = t.dreiecke;
    for (let i = 0; i + 8 < d.length; i += 9) {
      // barycentric coordinates in the plan (x, z)
      const ax = d[i], az = d[i + 2], bx = d[i + 3], bz = d[i + 5], cx = d[i + 6], cz = d[i + 8];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue; // vertical or degenerate in the plan
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      const w = 1 - u - v;
      const e = rand / Math.sqrt(Math.abs(det));
      if (u < -e || v < -e || w < -e) continue;
      const y = u * d[i + 1] + v * d[i + 4] + w * d[i + 7];
      if (best === undefined || y > best) best = y;
    }
  }
  return best;
}
