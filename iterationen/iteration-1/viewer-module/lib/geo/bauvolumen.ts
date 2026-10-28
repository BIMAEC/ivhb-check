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
 * (Oberkante − Gelände) × Zellfläche über alle Zellen, die ein Bauteil über
 * dem Gelände berühren.
 *
 * Das Gelände ist entweder eine feste Höhe (Modell-Höhe ±0.00, ebenes Gelände)
 * oder eine Funktion von Lage (x, z): so lässt sich ein Hanggelände
 * berücksichtigen (z. B. eine aus Geländehöhen angepasste Ebene).
 *
 * Eigenschaften und Grenzen (bewusst als Näherung ausgewiesen):
 *   - Überlappende Bauteile (Wand + Decke) zählen nicht doppelt.
 *   - Bauteile unter dem Gelände zählen nicht (nur das Volumen darüber).
 *   - Das Volumen unter Auskragungen und Vordächern wird voll gezählt; die
 *     Regel «offene Gebäudeteile, die weniger als zur Hälfte umgrenzt sind,
 *     werden nicht angerechnet» (§ 258 Abs. 3 PBG) ist nicht abgebildet.
 *   - Innenhöfe ohne Bauteile werden nicht gezählt.
 */

export interface VolumeMeshLike {
  ifcType?: string;
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  origin?: ArrayLike<number> | null;
}

/** Terrain height (render Y) at a plan position (render x, z). */
export type GroundFn = (x: number, z: number) => number;
export type Ground = number | GroundFn;

const groundAt = (g: Ground, x: number, z: number): number => (typeof g === 'number' ? g : g(x, z));

export interface EnvelopeVolumeResult {
  /** m³ above the terrain, without the open building parts where the rule is applied. */
  volume: number;
  /** m² of plan area covered by building parts above the terrain. */
  footprintArea: number;
  /** Raster cell size used, in metres. */
  cellSize: number;
  /** Open building parts (less than half enclosed, § 258 Abs. 3 PBG) left out of `volume`. */
  offeneTeile?: { volume: number; flaeche: number; anzahl: number };
  /**
   * The open parts came out so large (more than `MAX_OFFENER_ANTEIL` of the volume) that the walls of the model are taken
   * to be incomplete: the rule was not applied and `volume` is the full envelope.
   */
  offeneTeileVerworfen?: boolean;
}

/** An «open building part» share above this of the whole volume points at missing walls, not at open parts. */
export const MAX_OFFENER_ANTEIL = 0.4;
/** From this share of its outline enclosed by walls a covered area counts as part of the building (§ 258 Abs. 3 PBG). */
export const MIN_UMSCHLOSSEN = 0.5;

export interface EnvelopeVolumeOptions {
  /**
   * IFC types that enclose a space (walls, curtain walls, doors, windows). When given, covered areas that are enclosed by
   * them on less than half of their outline (canopies, open balconies, carports) are not counted (§ 258 Abs. 3 PBG).
   * Without walls in the model the rule is not applied.
   */
  umschliessendeTypen?: ReadonlySet<string>;
  /** Upper bound of cells per axis (default 1024). */
  maxCellsPerAxis?: number;
  /** Smallest cell edge in metres (default 0.1). */
  minCellSize?: number;
  /** Largest cell edge in metres (default 1.0). */
  maxCellSize?: number;
}

interface TopRaster {
  /** Highest building point per cell (render Y); the terrain where none. */
  top: Float32Array;
  /** Terrain height at each cell centre. */
  ground: Float32Array;
  /** Plan position (render x, z) of the point that set `top` — where the building really is, not the cell centre. */
  topX: Float32Array;
  topZ: Float32Array;
  nx: number;
  nz: number;
  minX: number;
  minZ: number;
  cell: number;
}

/**
 * Rasterises the building meshes into a top-height raster over the plan.
 * `pickCell` chooses the cell size from the plan extent (x span, z span).
 * `null` when no part reaches above the terrain.
 */
function rasterizeTop(
  meshes: readonly VolumeMeshLike[],
  excludeTypes: ReadonlySet<string>,
  ground: Ground,
  pickCell: (spanX: number, spanZ: number) => number,
): TopRaster | null {
  // Pass 1: plan bounds of everything that reaches above the terrain.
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
      if (y <= groundAt(ground, x, z)) continue;
      any = true;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!any) return null;

  const cell = pickCell(Math.max(maxX - minX, 1e-6), Math.max(maxZ - minZ, 1e-6));
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell) + 1);
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cell) + 1);
  const top = new Float32Array(nx * nz);
  const groundGrid = new Float32Array(nx * nz);
  const topX = new Float32Array(nx * nz);
  const topZ = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const g = groundAt(ground, minX + (i + 0.5) * cell, minZ + (j + 0.5) * cell);
      groundGrid[j * nx + i] = g;
      top[j * nx + i] = g;
      topX[j * nx + i] = minX + (i + 0.5) * cell;
      topZ[j * nx + i] = minZ + (j + 0.5) * cell;
    }
  }

  const cellX = (x: number) => Math.min(nx - 1, Math.max(0, Math.floor((x - minX) / cell)));
  const cellZ = (z: number) => Math.min(nz - 1, Math.max(0, Math.floor((z - minZ) / cell)));
  const raise = (x: number, z: number, y: number) => {
    const idx = cellZ(z) * nx + cellX(x);
    if (y > top[idx]) {
      top[idx] = y;
      topX[idx] = x;
      topZ[idx] = z;
    }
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
      if (Math.max(ay, by, cy) <= groundAt(ground, (ax + bx + cx) / 3, (az + bz + cz) / 3)) continue;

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
          if (y > top[idx]) {
            top[idx] = y;
            topX[idx] = px;
            topZ[idx] = pz;
          }
        }
      }
    }
  }
  return { top, ground: groundGrid, topX, topZ, nx, nz, minX, minZ, cell };
}

export function computeEnvelopeVolume(
  meshes: readonly VolumeMeshLike[],
  excludeTypes: ReadonlySet<string>,
  ground: Ground,
  options: EnvelopeVolumeOptions = {},
): EnvelopeVolumeResult | null {
  const maxCells = options.maxCellsPerAxis ?? 1024;
  const minCell = options.minCellSize ?? 0.1;
  const maxCell = options.maxCellSize ?? 1.0;

  const raster = rasterizeTop(meshes, excludeTypes, ground, (spanX, spanZ) =>
    Math.min(maxCell, Math.max(minCell, Math.max(spanX, spanZ) / maxCells)),
  );
  if (!raster) return { volume: 0, footprintArea: 0, cellSize: minCell };

  let volume = 0;
  let covered = 0;
  const cellArea = raster.cell * raster.cell;
  for (let k = 0; k < raster.top.length; k++) {
    const h = raster.top[k] - raster.ground[k];
    if (h > 0) {
      volume += h * cellArea;
      covered++;
    }
  }
  const result: EnvelopeVolumeResult = { volume, footprintArea: covered * cellArea, cellSize: raster.cell };

  // § 258 Abs. 3 PBG: open building parts (less than half enclosed) are not counted.
  if (options.umschliessendeTypen && volume > 0) {
    const waende = markiereZellen(meshes, options.umschliessendeTypen, raster, ground);
    const offen = waende ? findeOffeneTeile(raster, waende) : null;
    if (offen && offen.anzahl > 0) {
      if (offen.volume > volume * MAX_OFFENER_ANTEIL) result.offeneTeileVerworfen = true;
      else {
        result.volume = volume - offen.volume;
        result.offeneTeile = offen;
      }
    }
  }
  return result;
}

/** The cells a mesh of one of the `types` touches above the terrain; `null` where there is none (the rule then does not apply). */
function markiereZellen(
  meshes: readonly VolumeMeshLike[],
  types: ReadonlySet<string>,
  raster: TopRaster,
  ground: Ground,
): Uint8Array | null {
  const mask = new Uint8Array(raster.nx * raster.nz);
  let any = false;
  const cellX = (x: number) => Math.min(raster.nx - 1, Math.max(0, Math.floor((x - raster.minX) / raster.cell)));
  const cellZ = (z: number) => Math.min(raster.nz - 1, Math.max(0, Math.floor((z - raster.minZ) / raster.cell)));
  const setze = (x: number, z: number) => {
    mask[cellZ(z) * raster.nx + cellX(x)] = 1;
    any = true;
  };
  for (const mesh of meshes) {
    if (!mesh.ifcType || !types.has(mesh.ifcType)) continue;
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
      if (Math.max(ay, by, cy) <= groundAt(ground, (ax + bx + cx) / 3, (az + bz + cz) / 3)) continue;
      // Edges (a vertical wall face has no plan area, only its trace).
      for (const [x0, z0, x1, z1] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (raster.cell * 0.5)));
        for (let s = 0; s <= steps; s++) setze(x0 + ((x1 - x0) * s) / steps, z0 + ((z1 - z0) * s) / steps);
      }
      // Interior of a horizontal part (a floor, a wall top): cell centres inside the triangle.
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const i0 = cellX(Math.min(ax, bx, cx)), i1 = cellX(Math.max(ax, bx, cx));
      const j0 = cellZ(Math.min(az, bz, cz)), j1 = cellZ(Math.max(az, bz, cz));
      for (let j = j0; j <= j1; j++) {
        const pz = raster.minZ + (j + 0.5) * raster.cell;
        for (let i = i0; i <= i1; i++) {
          const px = raster.minX + (i + 0.5) * raster.cell;
          const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det;
          const l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det;
          if (l1 < -1e-6 || l2 < -1e-6 || 1 - l1 - l2 < -1e-6) continue;
          mask[j * raster.nx + i] = 1;
        }
      }
    }
  }
  return any ? mask : null;
}

/**
 * The covered areas without walls of their own (connected cells under a roof or slab), each with the share of its outline
 * that borders walls. Those below `MIN_UMSCHLOSSEN` are open building parts: their volume, area and number.
 */
function findeOffeneTeile(raster: TopRaster, waende: Uint8Array): { volume: number; flaeche: number; anzahl: number } | null {
  const { nx, nz } = raster;
  const cellArea = raster.cell * raster.cell;
  const ueberGelaende = (k: number) => raster.top[k] - raster.ground[k] > 0;
  const besucht = new Uint8Array(nx * nz);
  let volume = 0;
  let flaeche = 0;
  let anzahl = 0;
  const stack: number[] = [];
  for (let start = 0; start < nx * nz; start++) {
    if (besucht[start] || waende[start] || !ueberGelaende(start)) continue;
    // Flood fill (4 neighbours) over covered cells that hold no wall.
    const zellen: number[] = [];
    let umschlossen = 0;
    let kanten = 0;
    besucht[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const k = stack.pop() as number;
      zellen.push(k);
      const i = k % nx;
      const j = (k - i) / nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) {
          kanten++;
          continue;
        }
        const nk = nj * nx + ni;
        if (waende[nk]) {
          kanten++;
          umschlossen++;
        } else if (ueberGelaende(nk)) {
          if (!besucht[nk]) {
            besucht[nk] = 1;
            stack.push(nk);
          }
        } else {
          kanten++; // open ground beside it
        }
      }
    }
    if (kanten > 0 && umschlossen / kanten < MIN_UMSCHLOSSEN) {
      anzahl++;
      flaeche += zellen.length * cellArea;
      for (const k of zellen) volume += (raster.top[k] - raster.ground[k]) * cellArea;
    }
  }
  return { volume, flaeche, anzahl };
}

/** One column of the building: the highest point above a plan position. */
export interface RoofColumn {
  /** Plan position (render x, z) of the highest point in the cell. */
  x: number;
  z: number;
  /** Highest building point above that position (render Y). */
  topY: number;
}

export interface RoofColumnsOptions {
  /** Aim for at most this many columns (default 120). */
  maxColumns?: number;
  /** Smallest column edge in metres (default 2 — the grid of the terrain model). */
  minCellSize?: number;
}

/**
 * Coarse top-height grid of the building, used to measure heights against the
 * terrain below each part of the roof (IVHB Ziffer 5.1: the largest height
 * difference to the terrain DIRECTLY BELOW). On sloped sites the highest roof
 * point is not necessarily where that difference is largest.
 */
export function computeRoofColumns(
  meshes: readonly VolumeMeshLike[],
  excludeTypes: ReadonlySet<string>,
  ground: Ground,
  options: RoofColumnsOptions = {},
): { columns: RoofColumn[]; cellSize: number } | null {
  const maxColumns = options.maxColumns ?? 120;
  const minCell = options.minCellSize ?? 2;
  const raster = rasterizeTop(meshes, excludeTypes, ground, (spanX, spanZ) =>
    Math.max(minCell, Math.sqrt((spanX * spanZ) / maxColumns)),
  );
  if (!raster) return null;
  const columns: RoofColumn[] = [];
  for (let j = 0; j < raster.nz; j++) {
    for (let i = 0; i < raster.nx; i++) {
      const k = j * raster.nx + i;
      if (raster.top[k] > raster.ground[k]) {
        // The position of the highest point itself: a roof edge lies on the boundary of its cell, the
        // cell centre can be up to half a cell outside the building (wrong terrain height on a slope).
        columns.push({ x: raster.topX[k], z: raster.topZ[k], topY: raster.top[k] });
      }
    }
  }
  return columns.length > 0 ? { columns, cellSize: raster.cell } : null;
}
