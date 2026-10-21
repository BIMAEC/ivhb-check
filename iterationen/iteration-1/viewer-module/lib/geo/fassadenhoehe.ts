/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Fassadenhöhe nach § 278 PBG / IVHB Ziffer 5.2, abgeleitet aus der
 * Wand-Geometrie des IFC-Modells.
 *
 * Definition (Kanton Zürich, § 278 PBG):
 *   1 Die Fassadenhöhe ist der grösste Höhenunterschied zwischen der
 *     Schnittlinie der Fassadenflucht mit der Oberkante der Dachkonstruktion
 *     und der dazugehörigen Fassadenlinie (massgebendes Terrain).
 *   2 Bei Flachdachbauten wird bis zur Oberkante der Brüstung bzw. des
 *     Geländers gemessen, es sei denn, sie ist um mindestens 1 m gegenüber
 *     der Fassadenflucht zurückversetzt.
 * Geprüft wird nur die traufseitige Fassadenhöhe bzw. die Flachdach-Fassade;
 * die giebelseitige Höhe (§ 280 Abs. 1 PBG) wird nicht bewertet. Auf
 * fassadenbündigen Seiten von Attikageschossen erhöht § 280 Abs. 2 PBG das
 * Mass um 3.3 m (nur als Hinweis ausgewiesen).
 *
 * Aus den IFC-Wänden wird je Fassade das obere Profil bestimmt:
 *   - horizontales oberes Profil  -> traufseitige Fassade bzw. Flachdach,
 *   - geneigtes/gieblig geformtes -> giebelseitige Fassade (nicht bewertet).
 * Gemessen wird die Oberkante der Wand (= Schnittlinie mit der Dachkonstruktion,
 * sofern das Modell die Wände an das Dach anschliesst). Brüstungen/Geländer
 * (`IfcRailing`) zählen mit, wenn sie weniger als 1 m von der Fassade
 * zurückversetzt sind.
 *
 * Reine Geometrie, keine Terrainabfrage: Rückgabe sind Y-Koordinaten im
 * Render-Raum (Y oben). Der Abzug des massgebenden Terrains erfolgt beim
 * Aufrufer, gleich wie bei der Gesamthöhe.
 */

export interface FacadeMeshLike {
  ifcType?: string;
  positions: ArrayLike<number>;
  origin?: ArrayLike<number> | null;
}

/** IFC classes that form the facade plane. */
export const FACADE_WALL_TYPES: ReadonlySet<string> = new Set([
  'IfcWall',
  'IfcWallStandardCase',
  'IfcWallElementedCase',
  'IfcCurtainWall',
]);

/** Parapets and railings: counted when set back less than 1 m (§ 278 Abs. 2 PBG). */
export const PARAPET_TYPES: ReadonlySet<string> = new Set(['IfcRailing']);

/** Setback from which a parapet no longer counts, in metres (§ 278 Abs. 2 PBG). */
export const PARAPET_SETBACK_M = 1.0;
/** Minimum rise of a wall's upper profile to classify it as gable-sided. */
export const GABLE_MIN_RISE_M = 0.75;
/** Subsidiary Attika allowance on facade-flush sides (§ 280 Abs. 2 PBG), metres. */
export const ATTIKA_BONUS_M = 3.3;

const PROFILE_BINS = 16;

export interface FacadeTop {
  ifcType: string;
  /** Highest point of the facade's upper edge (render Y). */
  topY: number;
  /** Lowest point of the upper profile along the wall (render Y). */
  profileMinY: number;
  /** Horizontal length of the wall along its main axis, metres. */
  span: number;
  /** true when the upper profile rises (gable-sided facade). */
  sloped: boolean;
  /** Horizontal bounding box [minX, minZ, maxX, maxZ]. */
  bbox: [number, number, number, number];
  /** End points of the wall's main axis in plan (render x, z) — where the terrain below is sampled. */
  ends: [[number, number], [number, number]];
}

export interface FacadeHeightResult {
  /** All walls considered, after the parapet rule. */
  facades: FacadeTop[];
  /** Highest upper edge among facades with a horizontal upper profile. */
  traufseitigTopY?: number;
  /** Highest upper edge among gable-sided facades, with the wall span used for the 45° rule. */
  giebelseitig?: { topY: number; span: number };
  /** Number of railings/parapets that raised a facade (set back < 1 m). */
  parapetsApplied: number;
}

function worldPoints(mesh: FacadeMeshLike): [number, number, number][] {
  const ox = mesh.origin ? Number(mesh.origin[0]) || 0 : 0;
  const oy = mesh.origin ? Number(mesh.origin[1]) || 0 : 0;
  const oz = mesh.origin ? Number(mesh.origin[2]) || 0 : 0;
  const out: [number, number, number][] = [];
  const p = mesh.positions;
  for (let i = 0; i + 2 < p.length; i += 3) {
    const x = p[i] + ox;
    const y = p[i + 1] + oy;
    const z = p[i + 2] + oz;
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) out.push([x, y, z]);
  }
  return out;
}

/** Upper profile of one wall: max Y per bin along its horizontal main axis. */
function profileOf(
  points: [number, number, number][],
): { topY: number; profileMinY: number; span: number; bbox: [number, number, number, number]; ends: [[number, number], [number, number]] } | null {
  if (points.length < 3) return null;
  let mx = 0;
  let mz = 0;
  for (const [x, , z] of points) {
    mx += x;
    mz += z;
  }
  mx /= points.length;
  mz /= points.length;
  let cxx = 0;
  let czz = 0;
  let cxz = 0;
  for (const [x, , z] of points) {
    const dx = x - mx;
    const dz = z - mz;
    cxx += dx * dx;
    czz += dz * dz;
    cxz += dx * dz;
  }
  const theta = 0.5 * Math.atan2(2 * cxz, cxx - czz);
  const ax = Math.cos(theta);
  const az = Math.sin(theta);

  let smin = Infinity;
  let smax = -Infinity;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, , z] of points) {
    const s = (x - mx) * ax + (z - mz) * az;
    if (s < smin) smin = s;
    if (s > smax) smax = s;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const span = smax - smin;
  if (!(span > 0)) return null;

  const bins = new Array<number>(PROFILE_BINS).fill(-Infinity);
  for (const [x, y, z] of points) {
    const s = (x - mx) * ax + (z - mz) * az;
    const k = Math.min(PROFILE_BINS - 1, Math.max(0, Math.floor(((s - smin) / span) * PROFILE_BINS)));
    if (y > bins[k]) bins[k] = y;
  }
  const filled = bins.filter((v) => Number.isFinite(v));
  if (filled.length === 0) return null;
  return {
    topY: Math.max(...filled),
    profileMinY: Math.min(...filled),
    span,
    bbox: [minX, minZ, maxX, maxZ],
    ends: [
      [mx + ax * smin, mz + az * smin],
      [mx + ax * smax, mz + az * smax],
    ],
  };
}

export function computeFacadeTops(meshes: readonly FacadeMeshLike[]): FacadeHeightResult {
  const facades: FacadeTop[] = [];
  const parapets: { topY: number; bbox: [number, number, number, number] }[] = [];

  for (const mesh of meshes) {
    const type = mesh.ifcType ?? '';
    const isWall = FACADE_WALL_TYPES.has(type);
    const isParapet = PARAPET_TYPES.has(type);
    if (!isWall && !isParapet) continue;
    const pr = profileOf(worldPoints(mesh));
    if (!pr) continue;
    if (isParapet) {
      parapets.push({ topY: pr.topY, bbox: pr.bbox });
      continue;
    }
    facades.push({
      ifcType: type,
      topY: pr.topY,
      profileMinY: pr.profileMinY,
      span: pr.span,
      sloped: pr.span >= 2 && pr.topY - pr.profileMinY >= GABLE_MIN_RISE_M,
      bbox: pr.bbox,
      ends: pr.ends,
    });
  }

  // § 278 Abs. 2 PBG: flat roofs are measured up to the top of a parapet or
  // railing unless it is set back by at least 1 m from the facade line.
  let parapetsApplied = 0;
  for (const f of facades) {
    if (f.sloped) continue;
    const [fx0, fz0, fx1, fz1] = f.bbox;
    for (const p of parapets) {
      const [px0, pz0, px1, pz1] = p.bbox;
      const near =
        px1 >= fx0 - PARAPET_SETBACK_M && px0 <= fx1 + PARAPET_SETBACK_M && pz1 >= fz0 - PARAPET_SETBACK_M && pz0 <= fz1 + PARAPET_SETBACK_M;
      if (near && p.topY > f.topY) {
        f.topY = p.topY;
        parapetsApplied++;
      }
    }
  }

  let traufseitigTopY: number | undefined;
  let giebel: { topY: number; span: number } | undefined;
  for (const f of facades) {
    if (f.sloped) {
      if (!giebel || f.topY > giebel.topY) giebel = { topY: f.topY, span: f.span };
    } else if (traufseitigTopY === undefined || f.topY > traufseitigTopY) {
      traufseitigTopY = f.topY;
    }
  }
  return { facades, traufseitigTopY, giebelseitig: giebel, parapetsApplied };
}

