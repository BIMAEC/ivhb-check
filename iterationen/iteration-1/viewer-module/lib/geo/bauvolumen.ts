/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Bauvolumen über dem massgebenden Terrain (IVHB Ziffer 8.3 / § 258 PBG),
 * abgeleitet aus der Mesh-Geometrie des IFC-Modells — Grundlage der
 * Baumassenziffer (Bauvolumen / anrechenbare Grundstücksfläche).
 *
 * Verfahren: Hüllvolumen per Höhenraster (2.5D). Jeder Dreiecksfläche und
 * jede Kante wird auf ein Raster in der Grundrissebene gelegt; je Zelle gilt
 * die grösste Höhe eines Bauteils. Das Volumen ist die Summe aus
 * (Oberkante − Bezugshöhe) × Zellfläche über alle Zellen, die ein Bauteil
 * über der Bezugshöhe berühren.
 *
 * Eigenschaften und Grenzen (bewusst als Näherung ausgewiesen):
 *   - Überlappende Bauteile (Wand + Decke) zählen nicht doppelt.
 *   - Bauteile unter der Bezugshöhe zählen nicht (nur das Volumen darüber).
 *   - Das Volumen unter Auskragungen und Vordächern wird voll gezählt; die
 *     Regel «offene Gebäudeteile, die weniger als zur Hälfte umgrenzt sind,
 *     werden nicht angerechnet» (§ 258 Abs. 3 PBG) ist nicht abgebildet.
 *   - Innenhöfe ohne Bauteile werden nicht gezählt.
 *   - Die Bezugshöhe ist vom Aufrufer gewählt (Höhe ±0.00 des Modells),
 *     nicht das echte massgebende Terrain.
 */

export interface VolumeMeshLike {
  ifcType?: string;
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  origin?: ArrayLike<number> | null;
}

export interface EnvelopeVolumeResult {
  /** m³ above `groundY`. */
  volume: number;
  /** m² of plan area covered by building parts above `groundY`. */
  footprintArea: number;
  /** Raster cell size used, in metres. */
  cellSize: number;
}

export interface EnvelopeVolumeOptions {
  /** Upper bound of cells per axis (default 1024). */
  maxCellsPerAxis?: number;
  /** Smallest cell edge in metres (default 0.1). */
  minCellSize?: number;
  /** Largest cell edge in metres (default 1.0). */
  maxCellSize?: number;
}

export function computeEnvelopeVolume(
  meshes: readonly VolumeMeshLike[],
  excludeTypes: ReadonlySet<string>,
  groundY: number,
  options: EnvelopeVolumeOptions = {},
): EnvelopeVolumeResult | null {
  const maxCells = options.maxCellsPerAxis ?? 1024;
  const minCell = options.minCellSize ?? 0.1;
  const maxCell = options.maxCellSize ?? 1.0;

  // Pass 1: plan bounds of everything that reaches above the reference.
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let any = false;
  for (const mesh of meshes) {
    if (mesh.ifcType && excludeTypes.has(mesh.ifcType)) continue;
    const ox = mesh.origin ? Number(mesh.origin[0]) || 0 : 0;
    const oy = mesh.origin ? Number(mesh.origin[1]) || 0 : 0;
    const oz = mesh.origin ? Number(mesh.origin[2]) || 0 : 0;
    const p = mesh.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      const x = p[i] + ox;
      const y = p[i + 1] + oy;
      const z = p[i + 2] + oz;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      if (y <= groundY) continue;
      any = true;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!any) return { volume: 0, footprintArea: 0, cellSize: minCell };

  const extent = Math.max(maxX - minX, maxZ - minZ, 1e-6);
  const cell = Math.min(maxCell, Math.max(minCell, extent / maxCells));
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell) + 1);
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cell) + 1);
  const top = new Float32Array(nx * nz).fill(groundY);

  const cellX = (x: number) => Math.min(nx - 1, Math.max(0, Math.floor((x - minX) / cell)));
  const cellZ = (z: number) => Math.min(nz - 1, Math.max(0, Math.floor((z - minZ) / cell)));
  const raise = (x: number, z: number, y: number) => {
    const idx = cellZ(z) * nx + cellX(x);
    if (y > top[idx]) top[idx] = y;
  };

  // Pass 2: rasterise triangles (interior + edges).
  for (const mesh of meshes) {
    if (mesh.ifcType && excludeTypes.has(mesh.ifcType)) continue;
    const ox = mesh.origin ? Number(mesh.origin[0]) || 0 : 0;
    const oy = mesh.origin ? Number(mesh.origin[1]) || 0 : 0;
    const oz = mesh.origin ? Number(mesh.origin[2]) || 0 : 0;
    const p = mesh.positions;
    const idxs = mesh.indices;
    for (let t = 0; t + 2 < idxs.length; t += 3) {
      const a = idxs[t] * 3, b = idxs[t + 1] * 3, c = idxs[t + 2] * 3;
      const ax = p[a] + ox, ay = p[a + 1] + oy, az = p[a + 2] + oz;
      const bx = p[b] + ox, by = p[b + 1] + oy, bz = p[b + 2] + oz;
      const cx = p[c] + ox, cy = p[c + 1] + oy, cz = p[c + 2] + oz;
      if (![ax, ay, az, bx, by, bz, cx, cy, cz].every(Number.isFinite)) continue;
      if (Math.max(ay, by, cy) <= groundY) continue;

      // Edges (also catches vertical or very thin parts with no plan area).
      const edges: Array<[number, number, number, number, number, number]> = [
        [ax, ay, az, bx, by, bz],
        [bx, by, bz, cx, cy, cz],
        [cx, cy, cz, ax, ay, az],
      ];
      for (const [x0, y0, z0, x1, y1, z1] of edges) {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.max(1, Math.ceil(len / (cell * 0.5)));
        for (let s = 0; s <= steps; s++) {
          const f = s / steps;
          raise(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, y0 + (y1 - y0) * f);
        }
      }

      // Interior: barycentric sampling at cell centres.
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue; // vertical triangle: edges already covered
      const i0 = cellX(Math.min(ax, bx, cx)), i1 = cellX(Math.max(ax, bx, cx));
      const j0 = cellZ(Math.min(az, bz, cz)), j1 = cellZ(Math.max(az, bz, cz));
      for (let j = j0; j <= j1; j++) {
        const pz = minZ + (j + 0.5) * cell;
        for (let i = i0; i <= i1; i++) {
          const px = minX + (i + 0.5) * cell;
          const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det;
          const l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
          const y = l1 * ay + l2 * by + l3 * cy;
          const idx = j * nx + i;
          if (y > top[idx]) top[idx] = y;
        }
      }
    }
  }

  let volume = 0;
  let covered = 0;
  const cellArea = cell * cell;
  for (let k = 0; k < top.length; k++) {
    const h = top[k] - groundY;
    if (h > 0) {
      volume += h * cellArea;
      covered++;
    }
  }
  return { volume, footprintArea: covered * cellArea, cellSize: cell };
}
