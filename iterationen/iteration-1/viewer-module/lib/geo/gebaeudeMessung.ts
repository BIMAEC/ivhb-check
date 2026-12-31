/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * What is measured on ONE building of the model — the geometric part of the
 * Baurecht check, without the viewer store, the renderer or the network:
 *
 *  - Gesamthöhe / Fassadenhöhe against the terrain below each part (IVHB 5.1/5.2),
 *  - Gebäudelänge/-breite and Hüllvolumen (Baumassenziffer, IVHB 8.3),
 *  - the kind of each storey, with the Kniestockhöhe of the Dachgeschosse (IVHB 6.2/6.3).
 *
 * Where a render-space point lies in LV95 and where terrain heights come from is
 * handed in (`TerrainFns`), so the hook supplies the georeference and swisstopo
 * and the tests supply a model whose true values are known
 * (`gebaeudeMessung.test.ts`).
 */

import type { MeshData } from '@ifc-lite/geometry';
import { collectFootprintPoints2D, findHighestPoint } from '../../utils/viewportUtils';
import { footprintOBB } from '../wall-rects-from-meshes';
import { computeFacadeTops, FACADE_WALL_TYPES, type FacadeHeightResult, type FacadeMeshLike, type FacadeTop } from './fassadenhoehe';
import { computeEnvelopeVolume, computeRoofColumns, type GroundFn } from './bauvolumen';
import { facadeSamplePoints, fitTerrainPlane, heightOverTerrain, type ProjectFn, type TerrainFn } from './hoehe-ueber-terrain';
import { computeKniestockHoehe } from './kniestock';
import { SWISSTOPO_GRID_M, SWISSTOPO_SOURCE_LABEL } from './swisstopo-height';
import { klassiereGeschossMitGrund, stufeNachKniestock, type Einstufung } from '../rdf/geschoss';
import type { GeschossartName } from '../rdf/ivhbRegistry';

/** Not part of the building envelope: the site and the room volumes. */
export const FOOTPRINT_EXCLUDE_TYPES: ReadonlySet<string> = new Set(['IfcSite', 'IfcSpace']);

/** What encloses a space: walls, curtain walls, doors and windows. Covered areas bordered by none of them are open (§ 258 Abs. 3 PBG). */
export const UMSCHLIESSENDE_TYPEN: ReadonlySet<string> = new Set([...FACADE_WALL_TYPES, 'IfcDoor', 'IfcWindow']);

/** The vertical datum of the model may differ at most this much (m) from the terrain under it. */
export const HOEHENBEZUG_TOLERANZ_M = 30;
/** A model zero level farther than this (m) from the terrain makes the terrain relation of storeys unusable. */
export const NULLPUNKT_TOLERANZ_M = 2.5;
/** Storeys whose floors differ by less than this (m) are at the same level (wings of one building). */
const TOP_TOLERANZ_M = 0.05;

export interface TerrainFns {
  project: ProjectFn;
  terrain: TerrainFn;
}

/** The terrain used for a measurement, as shown in the report. */
export interface GelaendeAngabe {
  quelle: string;
  rasterweiteM?: number;
  punkte: number;
  hoeheMin: number;
  hoeheMax: number;
  /** Height of the model's ±0.00 level above the terrain under the building. */
  modellNullUeberTerrainM?: number;
}

/** A terrain-aware measurement of Gesamthöhe, Fassadenhöhe and the terrain plane. */
export interface TerrainAware {
  gesamtHoehe: number;
  fassadenHoehe?: number;
  /** Height of the ridge over the terrain at each gable-sided wall, with the width of the wall (m). */
  giebelHoehen: Array<{ ist: number; breiteM: number }>;
  /** Plane through the terrain under the building, render Y (for the Baumassenziffer). */
  ground: GroundFn;
  terrain: GelaendeAngabe;
}

export type TerrainAwareOutcome =
  | { ok: true; value: TerrainAware }
  /** hoehenbezug: the height datum of the model is not tied to the terrain (heights differ by tens of metres). */
  | { ok: false; reason: 'kein-bezug' | 'keine-daten'; abweichungM?: undefined }
  | { ok: false; reason: 'hoehenbezug'; abweichungM: number };

/** Why no terrain reference came out, in one German sentence for the report. */
export function terrainGrundText(t: Extract<TerrainAwareOutcome, { ok: false }>): string {
  switch (t.reason) {
    case 'kein-bezug':
      return 'Das Modell hat keine brauchbare Georeferenz.';
    case 'keine-daten':
      return 'Das Geländemodell (swissALTI3D) lieferte für das Gebäude keine ausreichenden Höhen (ausserhalb der Schweiz oder Dienst nicht erreichbar).';
    case 'hoehenbezug':
      return `Die Höhen des Modells passen nicht zum Gelände: der Nullpunkt des Modells liegt rund ${Math.round(Math.abs(t.abweichungM))} m neben dem Gelände (Höhenbezug der Georeferenz prüfen, z. B. orthogonale Höhe der Koordinatenoperation).`;
  }
}

/**
 * Heights against the terrain directly BELOW each part of the building (IVHB
 * Ziffer 5.1/5.2), not against one terrain height: the roof is sampled in a
 * coarse grid and each facade at both ends and in the middle. On a sloped site
 * this finds the downhill side, where the building is highest above its terrain.
 */
export async function messeHoehenUeberTerrain(args: {
  meshes: readonly MeshData[];
  groundRenderY: number;
  facades: readonly FacadeTop[];
  fns: TerrainFns;
  /** A height entered by the user instead of the terrain model. */
  manualTerrainHeight?: number;
}): Promise<TerrainAwareOutcome> {
  const { meshes, groundRenderY, facades, fns, manualTerrainHeight } = args;
  const { project, terrain } = fns;

  const roof = computeRoofColumns(meshes, FOOTPRINT_EXCLUDE_TYPES, groundRenderY);
  if (!roof) return { ok: false, reason: 'keine-daten' };
  const gesamt = await heightOverTerrain(roof.columns.map((c) => ({ x: c.x, y: c.topY, z: c.z })), project, terrain);
  if (!gesamt) return { ok: false, reason: 'keine-daten' };

  // Vertical datum check: the +-0.00 level of the model must lie near the terrain under it.
  const mid = roof.columns[Math.floor(roof.columns.length / 2)];
  const ground0 = await project({ x: mid.x, y: groundRenderY, z: mid.z });
  const meanTerrain = gesamt.samples.reduce((sum, q) => sum + q.terrainH, 0) / gesamt.samples.length;
  if (ground0 && Math.abs(meanTerrain - ground0.h) > HOEHENBEZUG_TOLERANZ_M) return { ok: false, reason: 'hoehenbezug', abweichungM: meanTerrain - ground0.h };

  const flachFassaden = facades.filter((f) => !f.sloped).map((f) => ({ topY: f.topY, ends: f.ends }));
  const fassade = flachFassaden.length > 0 ? await heightOverTerrain(facadeSamplePoints(flachFassaden), project, terrain) : null;

  // Giebelseitige Fassaden (§ 280 Abs. 1 PBG): the ridge of the wall, taken at the middle of the wall, over the terrain below it.
  const giebelWaende = facades.filter((f) => f.sloped);
  const giebelProben = await Promise.all(
    giebelWaende.map(async (f) => {
      const mitte = { x: (f.ends[0][0] + f.ends[1][0]) / 2, y: f.topY, z: (f.ends[0][1] + f.ends[1][1]) / 2 };
      const r = await heightOverTerrain([mitte], project, terrain);
      return r ? { ist: r.value, breiteM: f.span } : null;
    }),
  );
  const giebelHoehen = giebelProben.filter((g): g is { ist: number; breiteM: number } => g !== null);

  const alle = [...gesamt.samples, ...(fassade?.samples ?? [])];
  return {
    ok: true,
    value: {
      // A facade top is a point of the building too, so it bounds the Gesamthoehe from below.
      gesamtHoehe: Math.max(gesamt.value, fassade?.value ?? Number.NEGATIVE_INFINITY),
      fassadenHoehe: fassade?.value,
      giebelHoehen,
      ground: fitTerrainPlane(gesamt.samples),
      terrain: {
        quelle: manualTerrainHeight !== undefined ? 'manuell eingegebene Geländehöhe' : SWISSTOPO_SOURCE_LABEL,
        rasterweiteM: manualTerrainHeight !== undefined ? undefined : SWISSTOPO_GRID_M,
        punkte: alle.length,
        hoeheMin: Math.min(...alle.map((q) => q.terrainH)),
        hoeheMax: Math.max(...alle.map((q) => q.terrainH)),
        modellNullUeberTerrainM: ground0 ? ground0.h - meanTerrain : undefined,
      },
    },
  };
}

/** Vertical extent of the given meshes (render space, Y up), or `undefined` without geometry. */
export function meshHeightRange(meshes: readonly MeshData[]): number | undefined {
  let lo = Infinity;
  let hi = -Infinity;
  for (const mesh of meshes) {
    for (let i = 1; i < mesh.positions.length; i += 3) {
      const y = mesh.positions[i];
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
  }
  return hi >= lo ? hi - lo : undefined;
}

/** Result of the single-point fallback (one terrain height instead of the terrain below each part). */
export interface EinzelpunktHoehe {
  ist: number | undefined;
  approximate: boolean;
  terrain?: GelaendeAngabe;
}

export interface GebaeudeGeometrie {
  facade: FacadeHeightResult;
  gebaeudehoeheIst: number | undefined;
  /** The Gesamthöhe is a fallback (bounding box or one terrain point), not the measurement against the terrain below. */
  gebaeudehoeheApproximate: boolean;
  terrainInfo: GelaendeAngabe | undefined;
  fassadenhoeheIst: number | undefined;
  gebaeudeLaengeBreite: { laenge: number; breite: number } | undefined;
  bauvolumen: ReturnType<typeof computeEnvelopeVolume>;
  /** Plan points (render x, z) of the above-ground envelope, for the Grenzabstand. */
  footprintPoints: [number, number][];
  terrainAware: TerrainAwareOutcome;
}

/**
 * Gesamthöhe, Fassadenhöhe, Länge/Breite and Hüllvolumen of one building from its
 * meshes. `fns` is `null` when the model has no usable georeference; then, like
 * when the terrain model has no data, the single-point fallback applies. When the
 * height datum of the model is not tied to the terrain, only the bounding-box height
 * is left (a terrain-based height would be nonsense).
 */
export async function messeGeometrie(args: {
  footprintMeshes: MeshData[];
  /** The parts that count for the heights (default: all): `footprintMeshes` without the technical roof structures. */
  hoehenMeshes?: MeshData[];
  groundRenderY: number;
  fns: TerrainFns | null;
  manualTerrainHeight?: number;
  /** Height of the bounding box of the building, the last-resort value. */
  bboxHeight: number | undefined;
  /** One terrain height instead of the terrain below each part; called with the highest point. */
  einzelpunkt: (highestPoint: { x: number; y: number; z: number } | null) => Promise<EinzelpunktHoehe>;
}): Promise<GebaeudeGeometrie> {
  const { footprintMeshes, groundRenderY, fns, manualTerrainHeight, bboxHeight, einzelpunkt } = args;
  // The heights leave out the technically required roof structures (chimneys, solar, ventilation); the volume keeps them.
  const hoehenMeshes = args.hoehenMeshes ?? footprintMeshes;
  const facade = computeFacadeTops(footprintMeshes);
  const terrainAware: TerrainAwareOutcome = fns
    ? await messeHoehenUeberTerrain({ meshes: hoehenMeshes, groundRenderY, facades: facade.facades, fns, manualTerrainHeight })
    : { ok: false, reason: 'kein-bezug' };

  const highestPoint = findHighestPoint(hoehenMeshes, FOOTPRINT_EXCLUDE_TYPES);
  let gebaeudehoeheIst: number | undefined;
  let gebaeudehoeheApproximate: boolean;
  let terrainInfo: GelaendeAngabe | undefined;
  if (terrainAware.ok) {
    gebaeudehoeheIst = terrainAware.value.gesamtHoehe;
    gebaeudehoeheApproximate = false;
    terrainInfo = terrainAware.value.terrain;
  } else if (terrainAware.reason === 'hoehenbezug') {
    gebaeudehoeheIst = bboxHeight;
    gebaeudehoeheApproximate = bboxHeight !== undefined;
  } else {
    const single = await einzelpunkt(highestPoint);
    gebaeudehoeheIst = single.ist;
    gebaeudehoeheApproximate = single.approximate;
    terrainInfo = single.terrain;
  }

  // Fassadenhöhe (§ 278 PBG): upper edge of the traufseitige / Flachdach facades minus the same
  // terrain as the Gesamthöhe; otherwise relative to the highest point.
  const facadeIst = (topY: number | undefined): number | undefined =>
    topY !== undefined && gebaeudehoeheIst !== undefined && highestPoint ? gebaeudehoeheIst - (highestPoint.y - topY) : undefined;
  const fassadenhoeheIst =
    terrainAware.ok && terrainAware.value.fassadenHoehe !== undefined ? terrainAware.value.fassadenHoehe : facadeIst(facade.traufseitigTopY);

  // Only the ABOVE-ground envelope counts (IVHB Fassadenlinie "ueber dem massgebenden Terrain").
  const footprintPoints = collectFootprintPoints2D(footprintMeshes, FOOTPRINT_EXCLUDE_TYPES, groundRenderY);
  const obb = footprintPoints.length >= 3 ? footprintOBB(footprintPoints) : null;
  // Baumassenziffer (IVHB 8.3): volume over the terrain plane under the building (slope considered),
  // without terrain relation over the model's ±0.00 level.
  // Open building parts (less than half enclosed by walls) do not count (§ 258 Abs. 3 PBG).
  const bauvolumen = computeEnvelopeVolume(footprintMeshes, FOOTPRINT_EXCLUDE_TYPES, terrainAware.ok ? terrainAware.value.ground : groundRenderY, {
    umschliessendeTypen: UMSCHLIESSENDE_TYPEN,
  });

  return {
    facade,
    gebaeudehoeheIst,
    gebaeudehoeheApproximate,
    terrainInfo,
    fassadenhoeheIst,
    gebaeudeLaengeBreite: obb ? { laenge: obb.length, breite: obb.thickness } : undefined,
    bauvolumen,
    footprintPoints,
    terrainAware,
  };
}

// ── Bezugsebene ±0.00 ────────────────────────────────────────────────────────

export interface Bezugsebene {
  /** Render Y of the storey elevation 0. */
  renderY: number;
  /** `nullpunkt`: the IFC origin (the usual case); `geschoss`: derived from the lowest storey's walls. */
  aus: 'nullpunkt' | 'geschoss';
  /** How far the storeys sit above the IFC origin (m), when they do not sit at it. */
  abweichungM: number;
}

/** Up to this much the storeys may sit off the IFC origin before the reference is taken from them (slab thickness, rounding). */
export const BEZUGSEBENE_TOLERANZ_M = 3;

/**
 * The height of «Erdgeschoss ±0.00» in render space. The IFC origin (z = 0) is right for models built at local
 * heights. Models with absolute heights (the building at 466.2 m a.s.l. in its placements) keep the storey
 * `Elevation` attribute at 0: the storeys then sit hundreds of metres above the origin. The reference is then the
 * floor of the lowest storey: the lowest wall vertex of that storey minus its elevation.
 */
export function bestimmeBezugsebene(args: {
  nullpunktRenderY: number;
  storeys: ReadonlyArray<{ elevation: number; elementIds: readonly number[] }>;
  meshes: readonly MeshData[];
}): Bezugsebene {
  const { nullpunktRenderY, meshes } = args;
  const behalte: Bezugsebene = { renderY: nullpunktRenderY, aus: 'nullpunkt', abweichungM: 0 };
  const waende = meshes.filter((m) => FACADE_WALL_TYPES.has(m.ifcType ?? ''));
  if (waende.length === 0) return behalte;
  for (const s of [...args.storeys].sort((a, b) => a.elevation - b.elevation)) {
    const ids = new Set(s.elementIds);
    let minY = Infinity;
    for (const m of waende) {
      if (!ids.has(m.expressId)) continue;
      const oy = m.origin ? m.origin[1] : 0;
      for (let i = 1; i < m.positions.length; i += 3) minY = Math.min(minY, m.positions[i] + oy);
    }
    if (!Number.isFinite(minY)) continue;
    const kandidat = minY - s.elevation;
    const abweichung = kandidat - nullpunktRenderY;
    return Math.abs(abweichung) <= BEZUGSEBENE_TOLERANZ_M ? behalte : { renderY: kandidat, aus: 'geschoss', abweichungM: abweichung };
  }
  return behalte;
}

// ── Untergeschoss (IVHB 6.2, § 275 Abs. 3 PBG, § 29 ABV) ───────────────────────

/** Canton of Zurich: the upper measuring plane may stand this far (m) above the Fassadenlinie on average … */
export const UG_AUSRAGUNG_MITTEL_MAX_M = 2.5;
/** … and at no point farther than this (m). */
export const UG_AUSRAGUNG_MAX_M = 3.0;
/** Distance (m) between the points on the facade line at which the terrain is read. */
const FASSADENLINIE_SCHRITT_M = 3;

/** Unterniveaubaute (§ 2c ABV): the building reaches no farther than this (m) above the terrain. */
export const UNTERNIVEAU_MAX_M = 0.5;
/** Unterirdische Baute (§ 2b ABV): wholly below the terrain; a little noise (m) is allowed. */
export const UNTERIRDISCH_TOLERANZ_M = 0.05;

export interface BauartUnterTerrain {
  art: 'Unterniveaubaute' | 'Unterirdische Baute';
  grund: string;
}

/**
 * Whether a building (or part) that reaches `ueberTerrain` metres above the terrain at its highest point is an
 * unterirdische Baute (§ 2b ABV: wholly below the massgebende Terrain, apart from access and railings) or an
 * Unterniveaubaute (§ 2c ABV: nowhere more than 0.5 m above it). `undefined` for an ordinary building.
 */
export function bauartUnterTerrain(ueberTerrain: number): BauartUnterTerrain | undefined {
  if (!Number.isFinite(ueberTerrain)) return undefined;
  if (ueberTerrain <= UNTERIRDISCH_TOLERANZ_M) {
    return { art: 'Unterirdische Baute', grund: `höchster Punkt ${ueberTerrain.toFixed(2)} m über dem Terrain: ganz unter dem Terrain (§ 2b ABV)` };
  }
  if (ueberTerrain <= UNTERNIVEAU_MAX_M) {
    return { art: 'Unterniveaubaute', grund: `höchster Punkt ${ueberTerrain.toFixed(2)} m über dem Terrain, höchstens ${UNTERNIVEAU_MAX_M.toFixed(1)} m (§ 2c ABV)` };
  }
  return undefined;
}

export interface UgAusragung {
  /** Mean height of the facade above the Fassadenlinie up to the measuring plane (facade area ÷ length), m. */
  mittel: number;
  /** Greatest such height, m. */
  maximum: number;
  punkte: number;
}

/** Points along the closed outline `ring` at most `schritt` metres apart (corners included). */
export function punkteEntlang(ring: readonly [number, number][], schritt: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / schritt));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/**
 * How far the facades of a storey reach above the Fassadenlinie (the terrain at the facade) up to the upper
 * measuring plane, the finished floor of the storey above (§ 275 Abs. 3 PBG): the mean over the facade line is
 * the facade area above the line divided by its length (§ 29 ABV); where the terrain lies above the plane the
 * facade shows nothing. `null` where the terrain cannot be read at enough points of the outline.
 */
export async function messeUntergeschossAusragung(args: {
  /** Outline of the storey (render x, z). */
  umriss: readonly [number, number][];
  /** Render Y of the finished floor of the storey above. */
  obereMessebeneY: number;
  fns: TerrainFns;
}): Promise<UgAusragung | null> {
  const { umriss, obereMessebeneY, fns } = args;
  if (umriss.length < 3) return null;
  const punkte = punkteEntlang(umriss, FASSADENLINIE_SCHRITT_M);
  const r = await heightOverTerrain(punkte.map(([x, z]) => ({ x, y: obereMessebeneY, z })), fns.project, fns.terrain);
  if (!r) return null;
  const hoehen = r.samples.map((s) => Math.max(0, s.height));
  return { mittel: hoehen.reduce((s, h) => s + h, 0) / hoehen.length, maximum: Math.max(...hoehen), punkte: hoehen.length };
}

// ── Geschossarten ────────────────────────────────────────────────────────────

export interface GeschossBasis {
  name: string;
  /** Metres above the model's ±0.00 level. */
  elevation: number;
}

export interface WandMeshes {
  /** The walls marked external by the model; empty when it does not say. */
  aussen: readonly FacadeMeshLike[];
  alle: readonly FacadeMeshLike[];
}

export type KlassiertesGeschoss<S extends GeschossBasis> = S & {
  art: GeschossartName;
  grund: string;
  bodenUeberTerrainM: number | undefined;
  /** Only a storey that stays a Dachgeschoss carries the value (the rule targets Dachgeschosse). */
  kniestockHoehe: number | undefined;
  umgestuftNachKniestock: boolean;
  /** Set where the storey was demoted by its Kniestock: measured value and measure (m), for the message. */
  umstufung?: { kniestockHoehe: number; mass: number };
};

/**
 * Kind of each storey (Vollgeschoss / Untergeschoss / Dachgeschoss / Attikageschoss): where the
 * relation to the terrain is clear (IVHB 6.2) it decides — but only when the height of the
 * georeference is trustworthy (model zero level near the terrain) — else the storey name, else
 * the position. The Kniestockhöhe of a Dachgeschoss is measured on its eaves walls (the external
 * ones where the model says which are); over the permitted measure (named by the Baurechtsbot or
 * the cantonal norm) the storey counts as a Vollgeschoss (IVHB 6.3).
 */
export function klassiereGeschosse<S extends GeschossBasis>(args: {
  storeys: readonly S[];
  /** Height of the model's ±0.00 level above the terrain, when known. */
  nullpunktUeberTerrain: number | undefined;
  groundRenderY: number;
  kniestockSoll: number | undefined;
  /** The walls of a storey; `undefined` when there is no geometry for it. */
  waende: (storey: S) => WandMeshes | undefined;
  /**
   * How far the facade of a storey reaches above the Fassadenlinie up to the finished floor of the storey above
   * (`messeUntergeschossAusragung`), `undefined` where it could not be measured: the terrain relation and the
   * storey name decide then, as before.
   */
  untergeschoss?: (storey: S) => { mittel: number; maximum: number } | undefined;
  /**
   * Dach- or Attikageschoss from the geometry (roof form, footprint against the storey below), asked for the
   * topmost storey above ground that its name and position leave a Vollgeschoss (`lib/geo/dachform.ts`).
   * Without it only the storey name makes a Dach- or Attikageschoss.
   */
  /**
   * Whether a pitched roof surface lies in the height range of a storey (`lib/geo/dachgeschoss.ts`), asked for every
   * storey above ground that is not decided otherwise: `decke` is the elevation of the next storey above (`undefined`
   * for the topmost). `true` makes it a Dachgeschoss candidate whose Kniestock then decides (§ 275 Abs. 1, 2 PBG).
   */
  geneigteDachflaeche?: (frage: { geschoss: S; decke: number | undefined }) => boolean;
  dachform?: (frage: {
    geschoss: S;
    darunter: S;
    kniestockHoehe: number | undefined;
  }) => { art?: 'Dachgeschoss' | 'Attikageschoss'; grund: string; attikaWiderlegt?: boolean } | undefined;
}): Array<KlassiertesGeschoss<S>> {
  const { nullpunktUeberTerrain, groundRenderY, kniestockSoll, waende, dachform, geneigteDachflaeche } = args;
  const terrainVerwendbar = nullpunktUeberTerrain !== undefined && Math.abs(nullpunktUeberTerrain) <= NULLPUNKT_TOLERANZ_M;
  const kniestockVon = (s: S): number | undefined => {
    const w = waende(s);
    return w ? computeKniestockHoehe(w.aussen.length > 0 ? w.aussen : w.alle, groundRenderY + s.elevation) : undefined;
  };
  const vorlaeufig = args.storeys.map((s) => {
    const boden = terrainVerwendbar ? nullpunktUeberTerrain + s.elevation : undefined;
    let einstufung = klassiereGeschossMitGrund(s.name, s.elevation, boden);
    // IVHB 6.2 Untergeschoss by its definition where the terrain at the facade was read: the facade reaches above the
    // Fassadenlinie on average no farther than 2.5 m and nowhere farther than 3 m. Dach- and Attikageschosse
    // (named so, always at the top) are not asked.
    const ug = args.untergeschoss?.(s);
    if (ug && einstufung.art !== 'Dachgeschoss' && einstufung.art !== 'Attikageschoss') {
      const istUG = ug.mittel <= UG_AUSRAGUNG_MITTEL_MAX_M + 0.005 && ug.maximum <= UG_AUSRAGUNG_MAX_M + 0.005;
      const text = `Definition 6.2: Fassade ragt im Mittel ${ug.mittel.toFixed(2)} m (≤ ${UG_AUSRAGUNG_MITTEL_MAX_M.toFixed(1)} m), höchstens ${ug.maximum.toFixed(2)} m (≤ ${UG_AUSRAGUNG_MAX_M.toFixed(1)} m) über die Fassadenlinie`;
      if (istUG) {
        // A storey that reaches out of the ground by 0.5 m at most is an Unterniveaubaute, one wholly below it unterirdisch.
        const bauart = bauartUnterTerrain(ug.maximum);
        einstufung = { art: 'Untergeschoss', grund: bauart ? `${text}; ${bauart.art === 'Unterirdische Baute' ? 'ganz unter dem Terrain: unterirdisch (§ 2b ABV)' : `höchstens ${UNTERNIVEAU_MAX_M.toFixed(1)} m über dem Terrain: Unterniveaubaute (§ 2c ABV)`}` : text };
      }
      else einstufung = { art: 'Vollgeschoss', grund: `${text}: kein Untergeschoss` };
    }
    return { s, boden, einstufung };
  });
  // The storeys at the top above ground (several where wings stand at the same level), when only their position and
  // name make them Vollgeschosse and a storey lies below to compare with.
  const oberirdisch = vorlaeufig.filter((g) => g.einstufung.art !== 'Untergeschoss');
  const spitze = oberirdisch.reduce((m, g) => Math.max(m, g.s.elevation), -Infinity);
  const gleicheHoehe = (g: (typeof vorlaeufig)[number]) => g.s.elevation >= spitze - TOP_TOLERANZ_M;
  const darunter = oberirdisch
    .filter((g) => !gleicheHoehe(g))
    .reduce<(typeof vorlaeufig)[number] | undefined>((m, g) => (!m || g.s.elevation > m.s.elevation ? g : m), undefined);

  return vorlaeufig.map((g) => {
    const { s, boden } = g;
    let einstufung = g.einstufung;
    let kniestockHoehe: number | undefined;
    // A storey that its name calls Dach- or Attikageschoss is checked against the definitions too (IVHB 6.3, 6.4), not
    // taken on its word: the geometry confirms it (both reasons are kept) or says it is the other kind or none.
    if (dachform && darunter && gleicheHoehe(g) && einstufung.art !== 'Untergeschoss') {
      kniestockHoehe = kniestockVon(s);
      const befund = dachform({ geschoss: s, darunter: darunter.s, kniestockHoehe });
      const nameSagtDachOderAttika = einstufung.art === 'Dachgeschoss' || einstufung.art === 'Attikageschoss';
      if (befund?.art === einstufung.art && nameSagtDachOderAttika) {
        einstufung = { art: befund.art, grund: `${einstufung.grund}; ${befund.grund}` };
      } else if (befund?.art) {
        einstufung = { art: befund.art, grund: nameSagtDachOderAttika ? `${einstufung.grund}, aber ${befund.grund}` : befund.grund };
      } else if (befund?.attikaWiderlegt && einstufung.art === 'Attikageschoss') {
        einstufung = { art: 'Vollgeschoss', grund: `${einstufung.grund}, aber ${befund.grund}` };
      }
      // Where the definitions make it neither, the finding still stands with the storey: it shows that it was looked at.
      else if (befund) einstufung = { art: einstufung.art, grund: `${einstufung.grund}; ${befund.grund}` };
      if (einstufung.art !== 'Dachgeschoss') kniestockHoehe = undefined;
    } else if (einstufung.art === 'Dachgeschoss') {
      kniestockHoehe = kniestockVon(s);
    } else if (einstufung.art === 'Vollgeschoss' && geneigteDachflaeche) {
      // Every other storey above ground: a pitched roof surface in its height range makes it a candidate.
      const decke = oberirdisch.map((o) => o.s.elevation).filter((e) => e > s.elevation + TOP_TOLERANZ_M).reduce<number | undefined>((m, e) => (m === undefined || e < m ? e : m), undefined);
      if (geneigteDachflaeche({ geschoss: s, decke })) {
        einstufung = { art: 'Dachgeschoss', grund: `geneigte Dachfläche im Höhenbereich des Geschosses (${einstufung.grund})` };
        kniestockHoehe = kniestockVon(s);
      }
    }
    const endgueltig = stufeNachKniestock(einstufung, kniestockHoehe, kniestockSoll);
    const umgestuft = endgueltig.art !== einstufung.art;
    return {
      ...s,
      art: endgueltig.art,
      grund: endgueltig.grund,
      bodenUeberTerrainM: boden,
      kniestockHoehe: umgestuft ? undefined : kniestockHoehe,
      umgestuftNachKniestock: umgestuft,
      umstufung: umgestuft && kniestockHoehe !== undefined && kniestockSoll !== undefined ? { kniestockHoehe, mass: kniestockSoll } : undefined,
    };
  });
}
