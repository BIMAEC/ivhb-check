/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Baurecht compliance check — Geschosszahl, Ausnützungsziffer, max.
 * Gebäudehöhe, the IVHB Raumhöhen-Anforderung (2.40 m), Gebäudelänge/-breite,
 * *and* (when a parcel GeoJSON is also pasted) Grenzabstand, all from one
 * button — + BCF export.
 *
 * Takes a Baurecht JSON-LD document (pasted by the user — the output of an
 * external "Baurechtsbot" for a given address, describing the applicable
 * zoning rule) and checks the loaded IFC model against it:
 *  - Geschosszahl: `IfcBuildingStorey` count vs. `zulaessigeVollgeschosse`.
 *  - Ausnützungsziffer: sum of every IfcSpace floor area that counts as
 *    "anrechenbare Nutzfläche" (`isAnrechenbareNutzflaeche` below) /
 *    Grundstücksfläche, vs. `zulaessigeAusnuetzungsziffer` (both optional —
 *    the ratio is only checked when a plot area was supplied).
 *  - Gebäudehöhe: highest above-ground point minus the massgebendes Terrain
 *    at that spot (IVHB Ziffer 5.1; `resolveGebaeudehoeheIst` below), vs.
 *    `maximaleGebaeudehoehe` (optional). Falls back to the model's naive
 *    bounding-box height when no georeferencing/terrain reference resolves.
 *  - Raumhöhen: every `IfcSpace`'s lichte Höhe vs. the fixed 2.40 m IVHB
 *    minimum (not pasted — this one threshold is constant, unlike the other
 *    three). Formerly a separate "Höhenprüfung" button/panel; merged in here
 *    so one check covers everything, one combined RDF graph, one BCF report.
 *  - Gebäudelänge/Gebäudebreite: minimum-area oriented bounding box (rotating
 *    calipers, `footprintOBB` from `lib/wall-rects-from-meshes.ts`) of the
 *    whole above-ground footprint — a pure measurement, no "soll" threshold.
 *  - Grenzabstand (only when `parcels` is also passed to `runBaurechtCheck`):
 *    two-stage boundary distance to the neighbor parcels — direct TS port of
 *    the standalone ArchiCAD PoC (`lib/geo/grenzabstand.ts`'s
 *    `computeGrenzabstand`), reprojected into LV95 via the model's own
 *    georeferencing. Silently skipped when it can't run (no parcels, no
 *    georeferencing) — every other criterion is unaffected.
 *
 * All four "conforming" verdicts come from a real RDF/SHACL translation
 * (`lib/rdf/baurechtCompliance.ts`, same `ivhb:`/`bot:` vocabulary as
 * `ontologie/ivhb.ttl` and the standalone Python PoC), not a re-derived
 * comparison — the ist/soll numbers below are what gets translated into
 * `ivhb:vollgeschossZahl` / `ivhb:Ausnuetzungsziffer` / `ivhb:gesamtHoehe` /
 * `ivhb:lichteHoehe` triples and validated against SHACL shapes.
 *
 * Colors elements from two independent findings, layered: excess (topmost,
 * over-the-limit) storeys' elements red / allowed storeys' green first, then
 * each `IfcSpace`'s own Raumhöhen verdict overrides that color for the space
 * itself (a room can be in an "allowed" storey but still fail on height, or
 * vice versa — the more specific, room-level finding wins). Ghosts
 * everything else, builds one `.bcfzip` report covering all four criteria,
 * and hands the results to the semantic graph panel
 * (`BaurechtCheckGraphPanel`).
 *
 * Unlike the fixed 2.40 m Raumhöhen threshold, the other three "soll" values
 * are whatever the user pasted — this is the general, reusable ist/soll
 * compliance pattern, for any address.
 */

import { useCallback, useState } from 'react';
import { useViewerStore } from '@/store';
import { toast } from '@/components/ui/toast';
import type { IfcDataStore, ProjectedCRS } from '@ifc-lite/parser';
import { extractAllEntityAttributes, extractClassificationsOnDemand } from '@ifc-lite/parser';
import { ausnutzbarLautModell, auszulassendeSammelraeume, istFlaechenEigenschaft } from '@/lib/geo/raumflaeche';
import { berechneMasslinien, type Masslinie } from '@/lib/geo/grenzabstand-masslinie';
import type { Renderer } from '@ifc-lite/renderer';
import type { MeshData } from '@ifc-lite/geometry';
import {
  createBCFProject,
  createBCFTopic,
  addTopicToProject,
  addViewpointToTopic,
  createViewpoint,
  writeBCF,
  type ViewerCameraState,
} from '@ifc-lite/bcf';
import { getModelLengthUnitScale } from '@/lib/length-unit-scale';
import { nextFrameOrTimeout } from '@/utils/frameWait';
import { collectFootprintPoints2D } from '@/utils/viewportUtils';
import { ATTIKA_BONUS_M, FACADE_WALL_TYPES } from '@/lib/geo/fassadenhoehe';
import type { ProjectFn, TerrainFn } from '@/lib/geo/hoehe-ueber-terrain';
import { isInSwitzerlandLv95, queryHeightsLv95 } from '@/lib/geo/swisstopo-height';
import {
  FOOTPRINT_EXCLUDE_TYPES,
  klassiereGeschosse,
  messeGeometrie,
  messeUntergeschossAusragung,
  bauartUnterTerrain,
  meshHeightRange,
  terrainGrundText,
  bestimmeBezugsebene,
  NULLPUNKT_TOLERANZ_M,
  type TerrainFns,
  type UgAusragung,
} from '@/lib/geo/gebaeudeMessung';
import { convexHull, footprintOBB } from '@/lib/wall-rects-from-meshes';
import { selectAnchorGeoref } from '@/lib/geo/useAnchorGeoreference';
import { totalYupOffset } from '@/lib/geo/ifc-origin';
import { viewerPointToProjected, projectedPointToViewer } from '@/lib/geo/pick-to-geo';
import { mapUnitsToMeters, metersToMapUnits } from '@/lib/geo/cesium-placement';
import {
  reprojectPointToLatLon,
  reprojectPointToLv95,
  reprojectLv95ToPoint,
  queryTerrainElevation,
  queryTerrainElevationBatch,
  type LatLon,
} from '@/lib/geo/reproject';
import { computeGrenzabstand, type NeighborParcel } from '@/lib/geo/grenzabstand';
import type { ParcelFeature } from '@/lib/geo/parcel-geojson';
import type { Pt } from '@/lib/geo/grenzabstand-geometry';
import { pointInPolygon } from '@/lib/polygon-clip';
import {
  buildTerrainMeshData,
  TERRAIN_OVERLAY_EXPRESS_ID,
  type TerrainGridPoint,
} from '@/lib/geo/terrain-mesh';
import { getGlobalRenderer, useBCF } from './useBCF';
import { gatherModelStores } from './gatherModelStores';
import { gebaeudeAufZielparzelle, listBuildings, type BuildingParcelAssignment, type ModelBuilding } from './baurechtBuildings';
import { useBaurechtCheckGraphStore, type BaurechtCheckResult } from './baurechtCheckGraphStore';
import {
  buildGraphs,
  validateAgainstShapes,
  LICHTE_HOEHE_THRESHOLD_M,
  geltenderGrenzwert,
  pruefumfang,
  seitenSchluessel,
  type BaurechtGraphTerrain,
} from '@/lib/rdf/baurechtCompliance';
import { extractShapeThreshold } from '@/lib/rdf/shaclSerialize';
import { checkSollPlausibilitaet, type SollFinding } from '@/lib/rdf/sollPlausibilitaet';
import { bauzonenAnteil, fetchZonesForRing, type ParcelZones } from '@/lib/geo/nutzungsplanung';
import { kleinbauteHinweis, kleinbauteKandidat, type KleinbauteKandidat, type KleinbauteMerkmale } from '@/lib/geo/kleinbauten';
import { massgebendeGiebelwand } from '@/lib/geo/giebelfassade';
import { dachNeigung, erkenneDachform, geschossGrundriss, polygonFlaeche } from '@/lib/geo/dachform';
import { berechneFassadenflucht, grundrissDreiecke, grundrissPolygone } from '@/lib/geo/fassadenflucht';
import { istTechnischerDachaufbau } from '@/lib/geo/dachaufbauten';
import {
  BAULINIEN_SOURCE_LABEL,
  fasseBaulinienZusammen,
  fetchBaulinien,
  pruefeBaulinien,
  type Baulinie,
  type BaulinienZusammenfassung,
} from '@/lib/geo/baulinien';
import {
  BODENBEDECKUNG_SOURCE_LABEL,
  fetchBodenbedeckung,
  gruenanteilDerParzelle,
  nachbargebaeude,
  type BodenFlaeche,
  type Nachbargebaeude,
} from '@/lib/geo/av-bodenbedeckung';
import { fetchUeberlagerungen, ueberlagerungenHinweis } from '@/lib/geo/ueberlagerungen';
import { pruefeMitRegeln } from '@/lib/rdf/sollPlausibilitaet';
import { zaehltZurVollgeschosszahl } from '@/lib/rdf/geschoss';
import { parseOhneGrenzwert } from '@/lib/rdf/ohneGrenzwert';
import { parseEbenen, parseSondersachen } from '@/lib/rdf/ebenen';
import { geltendesKniestockMass, geneigteDachBereiche, hatGeneigteDachflaeche, kniestockMeldung } from '@/lib/geo/dachgeschoss';
import { istKnapp, KANTONSNORMEN, PRUEFGROESSEN, type PruefKey } from '@/lib/rdf/ivhbRegistry';
import { istHarmonisiert } from '@/lib/geo/ivhbHarmonisierung';
import { anrechnung, normalgeschossflaeche } from '@/lib/rdf/anrechnung';
import type { DatasetCore } from '@rdfjs/types';

/** Slabs and the like: roof where they lie above the top storey, else a part of the Baukörper (balcony, floor edge). */
const FLUCHT_DACHARTIGE_TYPEN: ReadonlySet<string> = new Set(['IfcSlab', 'IfcCovering', 'IfcPlate']);
/** Other parts of the Baukörper that can reach beyond the walls (§ 6c ABV). */
const FLUCHT_TEILE_TYPEN: ReadonlySet<string> = new Set(['IfcColumn', 'IfcBeam', 'IfcMember', 'IfcStair', 'IfcStairFlight', 'IfcRamp', 'IfcRampFlight']);
/** Storey height (m) taken for the Attika setback where the walls of the storey give none. */
const STANDARD_GESCHOSSHOEHE_M = 2.7;
/** Not part of the footprint of a storey when no walls are assigned to it. */
const GRUNDRISS_OHNE: ReadonlySet<string> = new Set(['IfcRoof', 'IfcSite', 'IfcSpace', 'IfcCovering']);
const RED_RGBA: [number, number, number, number] = [1, 0, 0, 0.85];
const GREEN_RGBA: [number, number, number, number] = [0, 1, 0, 0.85];
const RED_ARGB = 'FFFF0000';
const GREEN_ARGB = 'FF00FF00';

/** Same exclusion set `Viewport.tsx`'s `frameBuildingExtent` uses to frame the
 *  building shell — the terrain/site extent and IfcSpace never belong in a
 *  building footprint. */

export interface BaurechtInput {
  adresse: string;
  /**
   * Strict reading of the Fassadenflucht: Dachvorsprünge and Vorbauten count in full (nothing is left out as a Vorsprung
   * under § 6c ABV). Default: the Leitfaden's rule, overhangs up to 2 m stay out.
   */
  fassadenfluchtStreng?: boolean;
  zone?: string;
  rechtsgrundlage?: string;
  /** The Baurechtsbot's short reasons for the limits it left out (`ivhb:ohneGrenzwert`); display only. */
  ohneGrenzwert?: string;
  /** Where limits come from that are not the municipality's (`ivhb:ebene`): «Grösse: Kanton (§ …)»; display only. */
  ebene?: string;
  /** The special rules of the zone (`ivhb:sondersachen`): «Thema: Regel (Artikel)»; display only. */
  sondersachen?: string;
  // Geschosszahl. `undefined` when no classic JSON-LD was pasted at all
  // (only a custom Soll-Graph) — `runBaurechtCheck` then defaults it to the
  // model's own actual storey count, so the separate (non-SHACL) excess-
  // storey coloring has nothing to flag and every criterion's real verdict
  // comes from the pasted Soll-Graph instead.
  zulaessigeVollgeschosse?: number;
  attikageschossZulaessig?: boolean;
  /** Whether basement storeys count toward the limit. Defaults to `true`
   *  (the conservative reading) when the pasted JSON-LD omits the field. */
  untergeschossAngerechnet: boolean;
  // Ausnützungsziffer (only checked when a plot area is given)
  grundstuecksflaeche?: number;
  zulaessigeAusnuetzungsziffer?: number;
  /** Baumassenziffer in m³/m² (IVHB 8.3), where the zone uses it. */
  zulaessigeBaumassenziffer?: number;
  // Gebäudehöhe
  maximaleGebaeudehoehe?: number;
  /** Fassadenhöhe traufseitig (§ 278 PBG), BZO value in metres. */
  maximaleFassadenhoehe?: number;
  /** Explicit "massgebendes Terrain" reference elevation (m ü. M.), overriding
   *  the automatic Open-Meteo terrain lookup — IVHB Ziffer 1.1 allows an
   *  explicitly different reference, and it's the only path for a model
   *  without georeferencing. */
  massgebendesTerrainHoehe?: number;
  // Grenzabstand (only checked when a parcel GeoJSON is also pasted)
  /** Metres, Hauptwohnseite. Defaults to 6, the Python PoC's default. */
  grenzabstandGross: number;
  /** Metres, all other sides. Defaults to 3, the Python PoC's default. */
  grenzabstandKlein: number;
}

function readNumber(obj: Record<string, unknown>, key: string): number | undefined {
  const v = obj[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

/**
 * Parse a Baurechtsbot JSON-LD answer into the fields this check needs.
 * Deliberately reads plain `baurecht:*` keys rather than doing full JSON-LD
 * context expansion — the app only ever consumes this one fixed shape.
 */
export function parseBaurechtJsonLd(raw: string): BaurechtInput {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Ungültiges JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('Das JSON muss ein Objekt sein.');
  }
  const obj = data as Record<string, unknown>;

  // The address may be missing (vacant lot, parcel only): it is a label for the display, not an input of the check.
  const adresseRoh = obj['baurecht:adresse'];
  const adresse = typeof adresseRoh === 'string' && adresseRoh.trim() !== '' ? adresseRoh : '(ohne Adresse)';

  const zulaessig = readNumber(obj, 'baurecht:zulaessigeVollgeschosse');
  if (zulaessig === undefined || zulaessig < 0) {
    throw new Error('Feld "baurecht:zulaessigeVollgeschosse" fehlt oder ist keine gültige Zahl.');
  }

  const zone = obj['baurecht:zone'];
  const rechtsgrundlage = obj['baurecht:rechtsgrundlage'];
  const attika = obj['baurecht:attikageschossZulaessig'];
  // `kellergeschossAngerechnet` is the former name and is still accepted.
  const untergeschoss = obj['baurecht:untergeschossAngerechnet'] ?? obj['baurecht:kellergeschossAngerechnet'];

  return {
    adresse,
    zone: typeof zone === 'string' ? zone : undefined,
    zulaessigeVollgeschosse: zulaessig,
    attikageschossZulaessig: typeof attika === 'boolean' ? attika : undefined,
    untergeschossAngerechnet: typeof untergeschoss === 'boolean' ? untergeschoss : true,
    rechtsgrundlage: typeof rechtsgrundlage === 'string' ? rechtsgrundlage : undefined,
    grundstuecksflaeche: readNumber(obj, 'baurecht:grundstuecksflaeche'),
    zulaessigeAusnuetzungsziffer: readNumber(obj, 'baurecht:zulaessigeAusnuetzungsziffer'),
    zulaessigeBaumassenziffer: readNumber(obj, 'baurecht:zulaessigeBaumassenziffer'),
    maximaleGebaeudehoehe: readNumber(obj, 'baurecht:maximaleGebaeudehoehe'),
    maximaleFassadenhoehe: readNumber(obj, 'baurecht:maximaleFassadenhoehe'),
    massgebendesTerrainHoehe: readNumber(obj, 'baurecht:massgebendesTerrainHoehe'),
    grenzabstandGross: readNumber(obj, 'baurecht:grenzabstandGross') ?? 6,
    grenzabstandKlein: readNumber(obj, 'baurecht:grenzabstandKlein') ?? 3,
  };
}

interface StoreyEntry {
  modelId: string;
  expressId: number;
  globalId: number;
  guid: string;
  name: string;
  /** Metres, already length-unit-scaled (`spatialHierarchy.storeyElevations`
   *  is pre-scaled — see `apps/viewer/src/lib/length-unit-scale.ts`). */
  elevation: number;
  /** Local expressIds of every element directly contained in this storey. */
  elementIds: number[];
}

function gatherStoreys(modelStores: Array<{ modelId: string; store: IfcDataStore }>, state: ReturnType<typeof useViewerStore.getState>): StoreyEntry[] {
  const entries: StoreyEntry[] = [];
  for (const { modelId, store } of modelStores) {
    const hierarchy = store.spatialHierarchy;
    for (const entity of store.getEntitiesByType('IfcBuildingStorey')) {
      const { expressId } = entity;
      entries.push({
        modelId,
        expressId,
        globalId: state.toGlobalId(modelId, expressId),
        guid: store.entities.getGlobalId(expressId),
        name: store.entities.getName(expressId) || 'IfcBuildingStorey',
        elevation: hierarchy?.storeyElevations.get(expressId) ?? 0,
        elementIds: hierarchy?.getStoreyElements(expressId) ?? [],
      });
    }
  }
  return entries;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'boolean' || (typeof value === 'string' && value.trim() === '')) return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Resolve one IfcSpace's floor area in m², the same fallback chain as
 * `resolveSpaceHeightMeters` below: property set, then
 * `Qto_SpaceBaseQuantities` (NetFloorArea, else GrossFloorArea), then the
 * geometry footprint (world-space X/Z extent — Y is up) as a last resort.
 */
function resolveSpaceAreaSqm(
  store: IfcDataStore,
  expressId: number,
  lengthUnitScale: number,
  renderer: Renderer | null,
  globalRenderId: number,
): number | null {
  for (const pset of store.getProperties(expressId)) {
    for (const prop of pset.properties) {
      if (!istFlaechenEigenschaft(prop.name, prop.value)) continue;
      const value = toFiniteNumber(typeof prop.value === 'string' ? prop.value.replace(',', '.') : prop.value);
      if (value !== null) return value * lengthUnitScale * lengthUnitScale;
    }
  }

  for (const qset of store.getQuantities(expressId)) {
    if (qset.name !== 'Qto_SpaceBaseQuantities') continue;
    const netArea = qset.quantities.find((q) => q.name === 'NetFloorArea');
    if (netArea && Number.isFinite(netArea.value)) return netArea.value * lengthUnitScale * lengthUnitScale;
    const grossArea = qset.quantities.find((q) => q.name === 'GrossFloorArea');
    if (grossArea && Number.isFinite(grossArea.value)) return grossArea.value * lengthUnitScale * lengthUnitScale;
  }

  const bbox = renderer?.getScene().getEntityBoundingBox(globalRenderId);
  if (bbox) {
    const width = bbox.max.x - bbox.min.x;
    const depth = bbox.max.z - bbox.min.z;
    if (Number.isFinite(width) && Number.isFinite(depth) && width > 0 && depth > 0) return width * depth;
  }

  return null;
}

/** SIA416 area-category prefixes that count as anrechenbare Nutzfläche
 *  (Hauptnutzfläche/Nebennutzfläche) vs. those that don't (Verkehrsfläche,
 *  Konstruktionsfläche, Funktionsfläche). */
const SIA416_ANRECHENBAR_PREFIXES = ['HNF', 'NNF'];
const SIA416_NICHT_ANRECHENBAR_PREFIXES = ['VF', 'KF', 'FF'];

/** Not anrechenbare Nutzfläche name/LongName heuristic — same pragmatic PoC
 *  style as the basement heuristic in `gatherStoreys`'s caller below. */
const NICHT_ANRECHENBAR_NAME_PATTERN = /keller|technik|abstellraum|treppenhaus|schacht|garage/i;

/**
 * Whether an IfcSpace counts as "anrechenbare Nutzfläche" for the
 * Ausnützungsziffer. There is no single universal IFC signal for this — a
 * fallback chain, most authoritative first:
 *  1. SIA416 classification (`IfcRelAssociatesClassification`), if the model
 *     carries one — HNF/NNF count, VF/KF/FF don't.
 *  2. `Pset_SpaceCommon.PubliclyAccessible`, as an approximation (a
 *     publicly-accessible space reads as a corridor/lobby → Verkehrsfläche,
 *     not anrechenbar) — imperfect (e.g. a public reading room would be
 *     anrechenbar despite being publicly accessible), but the closest
 *     standard IFC4 signal available.
 *  3. Name/LongName regex heuristic, same style as the Vollgeschoss basement
 *     heuristic — the last resort when the model carries neither.
 * Defaults to `true` (anrechenbar) when none of the three signals fire, i.e.
 * the pre-refinement behaviour of counting every space.
 */
function isAnrechenbareNutzflaeche(store: IfcDataStore, expressId: number): boolean {
  // The model's own yes/no («Ausnutzbare Geschossfläche», Pset_Ausnuetzung) beats every guess below.
  const lautModell = ausnutzbarLautModell(store.getProperties(expressId));
  if (lautModell !== undefined) return lautModell;

  for (const info of extractClassificationsOnDemand(store, expressId)) {
    const system = (info.system ?? '').toUpperCase().replace(/\s+/g, '');
    if (!system.includes('SIA416')) continue;
    const code = (info.identification ?? info.name ?? '').toUpperCase();
    if (SIA416_ANRECHENBAR_PREFIXES.some((p) => code.startsWith(p))) return true;
    if (SIA416_NICHT_ANRECHENBAR_PREFIXES.some((p) => code.startsWith(p))) return false;
  }

  for (const pset of store.getProperties(expressId)) {
    if (pset.name !== 'Pset_SpaceCommon') continue;
    const prop = pset.properties.find((p) => p.name === 'PubliclyAccessible');
    if (prop && typeof prop.value === 'boolean') return !prop.value;
  }

  const name = store.entities.getName(expressId) ?? '';
  return !NICHT_ANRECHENBAR_NAME_PATTERN.test(name);
}

/** A property whose name reads as a (clear) room height, in either language. */
function isHeightPropertyName(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.includes('height') || lower.includes('hoehe') || lower.includes('höhe');
}

/** Search every property set for a height-like property (raw file-unit value). */
function findHeightInPropertySets(store: IfcDataStore, expressId: number): number | null {
  for (const pset of store.getProperties(expressId)) {
    for (const prop of pset.properties) {
      if (!isHeightPropertyName(prop.name)) continue;
      const value = toFiniteNumber(prop.value);
      if (value !== null) return value;
    }
  }
  return null;
}

/** Search quantity sets, preferring the standard `Qto_SpaceBaseQuantities.Height`. */
function findHeightInQuantitySets(store: IfcDataStore, expressId: number): number | null {
  const qsets = store.getQuantities(expressId);

  for (const qset of qsets) {
    if (qset.name !== 'Qto_SpaceBaseQuantities') continue;
    const height = qset.quantities.find((q) => q.name === 'Height');
    if (height && Number.isFinite(height.value)) return height.value;
  }

  for (const qset of qsets) {
    for (const q of qset.quantities) {
      if (q.name.toLowerCase().includes('height') && Number.isFinite(q.value)) return q.value;
    }
  }

  return null;
}

/**
 * Resolve a space's clear height in metres, formerly `useHeightCheck`'s
 * resolution chain (now merged in here): property set, then quantity set
 * (both scaled by the model's length unit), then the geometry bounding box
 * (already in metres — the viewer's render space). `null` when none resolve.
 */
function resolveSpaceHeightMeters(
  store: IfcDataStore,
  expressId: number,
  lengthUnitScale: number,
  renderer: Renderer | null,
  globalRenderId: number,
): number | null {
  const fromProperty = findHeightInPropertySets(store, expressId);
  if (fromProperty !== null) return fromProperty * lengthUnitScale;

  const fromQuantity = findHeightInQuantitySets(store, expressId);
  if (fromQuantity !== null) return fromQuantity * lengthUnitScale;

  const bbox = renderer?.getScene().getEntityBoundingBox(globalRenderId);
  if (bbox) {
    const height = bbox.max.y - bbox.min.y;
    if (Number.isFinite(height) && height > 0) return height;
  }

  return null;
}

/**
 * Resolve the Gebäudehöhe "Ist" value as IVHB actually defines it (Ziffer
 * 5.1): the vertical distance from the building's highest above-ground point
 * straight down to the massgebendes Terrain at that XY location — not the
 * whole model's naive bounding-box height. Resolution order:
 *  1. `massgebendesTerrainHoehe` (pasted JSON-LD override) — IVHB Ziffer 1.1
 *     explicitly allows a different reference, and it's the only path for a
 *     model that carries no georeferencing at all.
 *  2. A georeferenced terrain query: reproject the highest point to WGS84,
 *     then `queryTerrainElevation` (Open-Meteo elevation API — already
 *     shipped and browser-proven, see `LocationMap.tsx`'s standalone use).
 *  3. Falls back to the naive bbox height (today's pre-upgrade behaviour),
 *     flagged `approximate: true` so the caller can note it in the report.
 */
/** Shared federation-anchor lookup for both terrain-referenced Gebäudehöhe
 *  and Grenzabstand — same selection order the measure-tool geo readout
 *  uses (`useAnchorGeoreference.ts`), just called synchronously off a fresh
 *  state snapshot instead of as a React hook. `null` when the loaded
 *  model(s) carry no usable map-conversion georeference at all. */
function resolveAnchor(state: ReturnType<typeof useViewerStore.getState>) {
  return selectAnchorGeoref({
    models: state.models,
    legacyDataStore: state.ifcDataStore as IfcDataStore | null,
    legacyCoordinateInfo: state.geometryResult?.coordinateInfo,
    anchorModelIdOverride: state.anchorModelIdOverride,
    georefMutations: state.georefMutations,
  });
}

async function resolveGebaeudehoeheIst(
  state: ReturnType<typeof useViewerStore.getState>,
  highestPointRender: { x: number; y: number; z: number } | null,
  bboxHeight: number | undefined,
  massgebendesTerrainHoehe: number | undefined,
): Promise<{ ist: number | undefined; approximate: boolean; terrain?: BaurechtGraphTerrain }> {
  if (!highestPointRender || bboxHeight === undefined) {
    return { ist: bboxHeight, approximate: bboxHeight !== undefined };
  }

  const anchor = resolveAnchor(state);
  if (!anchor) return { ist: bboxHeight, approximate: true };

  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const proj = viewerPointToProjected(highestPointRender, anchor.eff, originViewer);
  const highestPointHeightM = mapUnitsToMeters(proj.height, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);

  let terrainHeightM = massgebendesTerrainHoehe ?? null;
  if (terrainHeightM === null) {
    const latLon = await reprojectPointToLatLon(
      proj.eastings,
      proj.northings,
      anchor.eff.projectedCRS,
      anchor.eff.lengthUnitScale,
    );
    terrainHeightM = latLon ? await queryTerrainElevation(latLon) : null;
  }
  if (terrainHeightM === null) return { ist: bboxHeight, approximate: true };

  return {
    ist: highestPointHeightM - terrainHeightM,
    approximate: false,
    terrain: {
      quelle: massgebendesTerrainHoehe !== undefined ? 'manuell eingegebene Geländehöhe' : 'Open-Meteo (globales Höhenmodell, 90-m-Raster)',
      rasterweiteM: massgebendesTerrainHoehe !== undefined ? undefined : 90,
      punkte: 1,
      hoeheMin: terrainHeightM,
      hoeheMax: terrainHeightM,
    },
  };
}

/**
 * How a render-space point becomes an LV95 point with a height, and where terrain heights come
 * from (swissALTI3D, or a height entered by the user). `null` when the loaded model(s) carry no
 * usable georeference. The measurement itself is `messeGeometrie` (`lib/geo/gebaeudeMessung.ts`).
 */
function resolveTerrainFns(state: ReturnType<typeof useViewerStore.getState>, manualTerrainHeight: number | undefined): TerrainFns | null {
  const anchor = resolveAnchor(state);
  if (!anchor) return null;
  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const { projectedCRS, lengthUnitScale } = anchor.eff;

  const project: ProjectFn = async (pt) => {
    const proj = viewerPointToProjected(pt, anchor.eff, originViewer);
    const lv = await reprojectPointToLv95(proj.eastings, proj.northings, projectedCRS, lengthUnitScale);
    if (!lv) return null;
    return { e: lv.e, n: lv.n, h: mapUnitsToMeters(proj.height, projectedCRS, lengthUnitScale) };
  };
  const terrain: TerrainFn =
    manualTerrainHeight !== undefined
      ? async (pts) => pts.map(() => manualTerrainHeight)
      : async (pts) => (pts.every((q) => isInSwitzerlandLv95(q)) ? queryHeightsLv95(pts) : pts.map(() => null));
  return { project, terrain };
}

/** Whether the model marks a wall as external (`IsExternal` of its property sets); `undefined` when it says nothing. */
function isExternalWall(store: IfcDataStore, expressId: number): boolean | undefined {
  for (const pset of store.getProperties(expressId)) {
    for (const prop of pset.properties) {
      if (prop.name !== 'IsExternal') continue;
      const v = String(prop.value).toLowerCase();
      if (v === 'true' || v === '.t.') return true;
      if (v === 'false' || v === '.f.') return false;
    }
  }
  return undefined;
}

/**
 * A footprint (render space) in LV95, or `null` without a usable georeference: its convex hull, or — where the points
 * are already the outline in order (the Fassadenflucht) — the outline itself (`konvex` false).
 */
async function hullInLv95(
  state: ReturnType<typeof useViewerStore.getState>,
  footprintPointsRender: [number, number][],
  groundRenderY: number,
  konvex = true,
): Promise<Pt[] | null> {
  if (footprintPointsRender.length < 3) return null;
  const anchor = resolveAnchor(state);
  if (!anchor) return null;
  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const hull: Pt[] = [];
  for (const [x, z] of konvex ? convexHull(footprintPointsRender) : footprintPointsRender) {
    const proj = viewerPointToProjected({ x, y: groundRenderY, z }, anchor.eff, originViewer);
    const lv95 = await reprojectPointToLv95(proj.eastings, proj.northings, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
    if (lv95) hull.push([lv95.e, lv95.n]);
  }
  return hull.length >= 3 ? hull : null;
}

/** The parcel a footprint stands on (spatial relation): the one that holds its centre. */
function parcelOfFootprint(
  hullLv95: Pt[],
  ownRing: Pt[],
  neighbors: NeighborParcel[],
): 'ziel' | 'unbekannt' | { nachbar: string } {
  const centre: Pt = [
    hullLv95.reduce((sum, p) => sum + p[0], 0) / hullLv95.length,
    hullLv95.reduce((sum, p) => sum + p[1], 0) / hullLv95.length,
  ];
  if (pointInPolygon(ownRing, centre)) return 'ziel';
  const nb = neighbors.find((n) => pointInPolygon(n.ring, centre));
  return nb ? { nachbar: nb.id } : 'unbekannt';
}

export interface GrenzabstandResolution {
  computation: ReturnType<typeof computeGrenzabstand>;
  /** Id of the neighbor parcel the footprint lies on instead of the target parcel, if any. */
  stehtAufNachbar?: string;
  /** neighborId -> human-readable label (egrid/Nummer), for the report. */
  labelById: Map<string, string>;
  /** What the site plan draws: footprint, parcels and the line each distance is measured along. */
  plan: { gebaeude: Pt[]; eigene: Pt[]; nachbarn: { id: string; label: string; ring: Pt[] }[]; masslinien: Masslinie[] };
}

/**
 * Resolve the Grenzabstand check: reprojects the building's above-ground
 * footprint hull into LV95 (the parcel GeoJSON's CRS), then runs the
 * two-stage `computeGrenzabstand`. `null` when the check can't run at all —
 * no parcels pasted, no target/neighbor parcel found, no usable
 * georeferencing, or too few hull points survive reprojection — in every
 * case Grenzabstand is silently skipped (same opt-in behaviour as
 * Ausnützungsziffer without a plot area), the other criteria are unaffected.
 */
async function resolveGrenzabstand(
  state: ReturnType<typeof useViewerStore.getState>,
  footprintPointsRender: [number, number][],
  groundRenderY: number,
  parcels: ParcelFeature[] | undefined,
  grossSoll: number,
  konvex = true,
): Promise<GrenzabstandResolution | null> {
  if (!parcels || parcels.length === 0) return null;
  const ownParcel = parcels.find((p) => p.isTargetParcel);
  const neighborParcels = parcels.filter((p) => !p.isTargetParcel);
  if (!ownParcel || neighborParcels.length === 0) return null;
  if (footprintPointsRender.length < 3) return null;

  const hullLv95 = await hullInLv95(state, footprintPointsRender, groundRenderY, konvex);
  if (!hullLv95) return null;

  const labelById = new Map<string, string>();
  const neighbors: NeighborParcel[] = neighborParcels.map((p, i) => {
    const id = `${p.egrid ?? p.label ?? 'nachbar'}_${i}`;
    labelById.set(id, p.label ? `Parzelle Nr. ${p.label}` : p.egrid ?? id);
    return { id, ring: p.ring };
  });

  const computation = computeGrenzabstand(hullLv95, ownParcel.ring, neighbors, grossSoll);
  // Spatial relation: the parcel the footprint (its centre) lies on. Only a neighbor parcel
  // that holds the centre while the target parcel does not counts as «steht auf Nachbarparzelle».
  const stehtAuf = parcelOfFootprint(hullLv95, ownParcel.ring, neighbors);
  const stehtAufNachbar = typeof stehtAuf === 'object' ? stehtAuf.nachbar : undefined;
  const plan = {
    gebaeude: hullLv95,
    eigene: ownParcel.ring,
    nachbarn: neighbors.map((nb) => ({ id: nb.id, label: labelById.get(nb.id) ?? nb.id, ring: nb.ring })),
    masslinien: berechneMasslinien(hullLv95, ownParcel.ring, neighbors),
  };
  return { computation, labelById, stehtAufNachbar, plan };
}

/**
 * Reprojects a closed LV95 ring into the model's viewer space and flattens it
 * into a `[x,y,z, x,y,z, ...]` line-list — one segment per consecutive ring
 * edge, including the closing edge back to the first point. Points that fail
 * to reproject (unresolvable CRS hop) are dropped rather than aborting the
 * whole ring, same silent-degrade convention as `resolveGrenzabstand`'s hull
 * loop above. All points sit at the single fixed `groundRenderY` height, NOT
 * the actual per-point terrain elevation — see `buildKatasterOverlayLines`'s
 * doc for why that's an accepted cosmetic limitation.
 */
async function ringToLineList(
  ring: Pt[],
  eff: NonNullable<ReturnType<typeof resolveAnchor>>['eff'],
  originViewer: { x: number; y: number; z: number },
  groundRenderY: number,
): Promise<number[]> {
  // Reproject every ring vertex CONCURRENTLY, not one `await` at a time — a
  // real cadastral neighbor list can carry hundreds of vertices across many
  // parcels, and awaiting them sequentially was measured adding tens of
  // seconds to the check (the root cause of colors silently failing to
  // apply: the renderer stops producing frames long before a check that
  // slow finishes, so the final colored frame that DOES eventually get
  // requested never actually renders). `resolveProjection`'s own cache
  // makes the repeat CRS lookups inside each call cheap once warmed.
  const projected = await Promise.all(
    ring.map(([e, n]) => reprojectLv95ToPoint(e, n, eff.projectedCRS, eff.lengthUnitScale)),
  );
  const viewerPoints: [number, number, number][] = [];
  for (const proj of projected) {
    if (!proj) continue;
    const v = projectedPointToViewer(proj, eff, originViewer);
    viewerPoints.push([v.x, groundRenderY, v.z]);
  }
  if (viewerPoints.length < 2) return [];

  const out: number[] = [];
  for (let i = 0; i < viewerPoints.length; i++) {
    const a = viewerPoints[i];
    const b = viewerPoints[(i + 1) % viewerPoints.length];
    out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  }
  return out;
}

/**
 * Builds the Grenzabstand check's 3D Kataster overlay: the target parcel's
 * boundary and every neighbor parcel's boundary, each as its own flat
 * viewer-space line-list (neighbors concatenated into one array — they share
 * a single renderer slot/color). `null` when it can't run at all — no
 * parcels pasted, no target parcel found, or no usable georeferencing — same
 * silent-skip convention as `resolveGrenzabstand`, and deliberately gated the
 * same way (parcels + resolvable anchor), independent of whether
 * `resolveGrenzabstand` itself found a Hauptwohnseite.
 */
async function buildKatasterOverlayLines(
  state: ReturnType<typeof useViewerStore.getState>,
  parcels: ParcelFeature[] | undefined,
  groundRenderY: number,
): Promise<{ own: Float32Array; neighbors: Float32Array } | null> {
  if (!parcels || parcels.length === 0) return null;
  const ownParcel = parcels.find((p) => p.isTargetParcel);
  if (!ownParcel) return null;
  const neighborParcels = parcels.filter((p) => !p.isTargetParcel);

  const anchor = resolveAnchor(state);
  if (!anchor) return null;

  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };

  const own = await ringToLineList(ownParcel.ring, anchor.eff, originViewer, groundRenderY);
  const neighbors: number[] = [];
  for (const p of neighborParcels) {
    neighbors.push(...(await ringToLineList(p.ring, anchor.eff, originViewer, groundRenderY)));
  }

  return { own: new Float32Array(own), neighbors: new Float32Array(neighbors) };
}

/** Bare-metre LV95 (EPSG:2056) CRS descriptor for reprojection calls that
 *  take an explicit `ProjectedCRS` — the parcel GeoJSON's own coordinates
 *  are already plain LV95 metres, so `mapUnitScale: 1`. */
const LV95_CRS: ProjectedCRS = { id: 0, name: 'EPSG:2056', mapUnit: 'METRE', mapUnitScale: 1 };

/** 10x10 = 100 points, exactly Open-Meteo's verified per-request limit
 *  (`OPEN_METEO_ELEVATION_BATCH_LIMIT`) — one fetch, no pagination. */
const TERRAIN_GRID_SIZE = 10;

/** Hard cap on the terrain grid's side length: keeps the ~10 m grid spacing
 *  inside the resolution the underlying DEM actually resolves (~90 m-class,
 *  Copernicus GLO-90 via Open-Meteo) instead of thinning out over an
 *  arbitrarily large parcel. Larger parcels / multi-request tiling are out
 *  of scope for v1 — see the terrain-visualization plan. */
const MAX_TERRAIN_SIDE_M = 250;

/** Semi-transparent, muted ground tone — purely cosmetic, easy to retune. */
const TERRAIN_COLOR: [number, number, number, number] = [0.55, 0.47, 0.36, 0.5];

/**
 * Bounding box (LV95 metres) around every parcel ring (target + neighbors),
 * expanded by a small margin and capped at {@link MAX_TERRAIN_SIDE_M} per
 * side (centered, so an oversized parcel loses its edges symmetrically
 * rather than an arbitrary corner). `null` for an empty/degenerate parcel
 * list (no ring points at all).
 */
function computeTerrainBoundsLv95(
  parcels: ParcelFeature[],
): { minE: number; maxE: number; minN: number; maxN: number } | null {
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (const p of parcels) {
    for (const [e, n] of p.ring) {
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
      if (n < minN) minN = n;
      if (n > maxN) maxN = n;
    }
  }
  if (!Number.isFinite(minE) || !Number.isFinite(maxE) || !Number.isFinite(minN) || !Number.isFinite(maxN)) {
    return null;
  }

  const margin = Math.max(maxE - minE, maxN - minN) * 0.1 || 5;
  minE -= margin;
  maxE += margin;
  minN -= margin;
  maxN += margin;

  const clamp = (min: number, max: number): [number, number] => {
    const span = max - min;
    if (span <= MAX_TERRAIN_SIDE_M) return [min, max];
    const center = (min + max) / 2;
    return [center - MAX_TERRAIN_SIDE_M / 2, center + MAX_TERRAIN_SIDE_M / 2];
  };
  const [ce0, ce1] = clamp(minE, maxE);
  const [cn0, cn1] = clamp(minN, maxN);
  return { minE: ce0, maxE: ce1, minN: cn0, maxN: cn1 };
}

/**
 * Builds the Grenzabstand check's terrain-surface overlay mesh: a
 * {@link TERRAIN_GRID_SIZE}x{@link TERRAIN_GRID_SIZE} grid over the parcel
 * bounding box, elevations from Open-Meteo (one batched request), each point
 * placed in viewer space the same way as the Kataster lines. `null` when it
 * can't run (no parcels, no usable georeferencing) OR when any grid point
 * fails to resolve/fetch — a hole in the grid would triangulate into a
 * garbage spike, so any partial failure silently drops the WHOLE mesh for
 * this run rather than drawing a broken one (other criteria are unaffected,
 * same silent-skip convention as Grenzabstand/Ausnützungsziffer).
 */
async function buildTerrainOverlayMesh(
  state: ReturnType<typeof useViewerStore.getState>,
  parcels: ParcelFeature[] | undefined,
): Promise<MeshData | null> {
  if (!parcels || parcels.length === 0) return null;
  const anchor = resolveAnchor(state);
  if (!anchor) return null;

  const bounds = computeTerrainBoundsLv95(parcels);
  if (!bounds) return null;

  const size = TERRAIN_GRID_SIZE;
  const lv95Points: Pt[] = [];
  for (let r = 0; r < size; r++) {
    const n = bounds.minN + ((bounds.maxN - bounds.minN) * r) / (size - 1);
    for (let c = 0; c < size; c++) {
      const e = bounds.minE + ((bounds.maxE - bounds.minE) * c) / (size - 1);
      lv95Points.push([e, n]);
    }
  }

  // Concurrent, not sequential — 100 awaited-one-at-a-time reprojections
  // measured as a major contributor to the check silently taking way too
  // long (tens of seconds), long enough that the renderer had already
  // stopped producing frames by the time the (correct) final colors were
  // set, so they never actually rendered. See `ringToLineList`'s doc for
  // the same fix applied to the Kataster lines.
  const latLonResults = await Promise.all(lv95Points.map(([e, n]) => reprojectPointToLatLon(e, n, LV95_CRS, 1)));
  if (latLonResults.some((ll) => ll === null)) return null;
  const latLons = latLonResults as LatLon[];

  let elevations: (number | null)[];
  try {
    elevations = await queryTerrainElevationBatch(latLons);
  } catch {
    return null;
  }
  if (elevations.length !== lv95Points.length || elevations.some((e) => e === null)) return null;

  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };

  const gridPoints = await Promise.all(
    lv95Points.map(async ([e, n], idx) => {
      const proj = await reprojectLv95ToPoint(e, n, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
      if (!proj) return null;
      const heightMapUnits = metersToMapUnits(elevations[idx]!, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
      return projectedPointToViewer({ ...proj, height: heightMapUnits }, anchor.eff, originViewer);
    }),
  );
  if (gridPoints.some((p) => p === null)) return null;

  const grid: TerrainGridPoint[][] = [];
  for (let r = 0; r < size; r++) {
    grid.push(gridPoints.slice(r * size, (r + 1) * size) as TerrainGridPoint[]);
  }

  return buildTerrainMeshData(grid, TERRAIN_COLOR, TERRAIN_OVERLAY_EXPRESS_ID);
}

export function useBaurechtCheck() {
  const { captureSnapshot } = useBCF();
  const [isRunning, setIsRunning] = useState(false);

  const runBaurechtCheck = useCallback(
    async (
      input: BaurechtInput,
      parcels?: ParcelFeature[],
      /** A hand-edited or AI-generated Soll-Graph (SHACL shapes), parsed by
       *  the caller (`BaurechtCheckDialog`'s optional Soll-Graph field via
       *  `parseShapesAutoDetect`) — when given, the Ist-Graph is still built
       *  from the loaded IFC model as usual, but validated against THIS
       *  shapes graph instead of the one auto-generated from `input`'s
       *  soll numbers. Lets you test a bot-generated Soll-Graph against a
       *  real model in one "Prüfen" click, instead of first running with
       *  the auto-generated shapes and only then revising them in the
       *  separate Soll-Graph editor. */
      customShapes?: DatasetCore,
    ): Promise<void> => {
      if (isRunning) return;
      setIsRunning(true);

      try {
        let state = useViewerStore.getState();
        const modelStores = gatherModelStores(state);

        if (modelStores.length === 0) {
          toast.error('Kein IFC-Modell geladen.');
          return;
        }

        // IfcSpace is hidden by default (TYPE_VISIBILITY_SEMANTIC_DEFAULTS).
        // With spaces filtered out, their meshes never reach the renderer, so
        // both the Ausnützungsziffer and Raumhöhen bounding-box fallbacks
        // would silently resolve every space to `null`. Same auto-enable
        // pattern as SearchModal.filter.tsx's space search.
        //
        // The wait below always runs, even when `typeVisibility.spaces` is
        // already `true` — that flag is a persisted UI preference
        // (localStorage) that survives a page reload, but the renderer's
        // actual space meshes are NOT persisted and are rebuilt fresh on
        // every load. A prior session leaving the flag `true` must not be
        // read as "meshes already built in THIS session" — that mismatch
        // silently zeroed out Ausnützungsziffer/Raumhöhen (empty bounding
        // boxes) whenever a fresh page load inherited an already-visible
        // preference. Gate only the toggle on the flag; always give the
        // renderer the same three frames to build/upload the meshes.
        if (!state.typeVisibility.spaces) {
          state.toggleTypeVisibility('spaces');
        }
        await nextFrameOrTimeout(700);
        await nextFrameOrTimeout(700);
        await nextFrameOrTimeout(700);
        state = useViewerStore.getState();

        const renderer = getGlobalRenderer();

        // ── Geometry, terrain and the land-use plan come FIRST: the kind of a storey
        //    (floor above the terrain) and the limits the plan can supply for what the
        //    Baurechtsbot leaves out depend on them. ──
        const firstModel = [...state.models.values()][0];
        const coordInfo = firstModel?.geometryResult?.coordinateInfo;
        const rtc = coordInfo?.wasmRtcOffset ?? { x: 0, y: 0, z: 0 };
        const shift = coordInfo?.originShift ?? { x: 0, y: 0, z: 0 };
        const allMeshes = firstModel?.geometryResult?.meshes ?? [];
        const firstModelId = [...state.models.keys()][0];
        const firstStore = modelStores.find((m) => m.modelId === firstModelId)?.store;
        // ±0.00: the IFC origin, or (absolute heights in the placements, storey elevations at 0) the floor of the lowest storey.
        const bezugsebene = bestimmeBezugsebene({
          nullpunktRenderY: -(rtc.z + shift.y),
          storeys: gatherStoreys(modelStores, state).filter((s) => s.modelId === firstModelId),
          meshes: allMeshes,
        });
        const groundRenderY = bezugsebene.renderY;

        // A model often holds more than the building to check (neighbouring buildings of the
        // surroundings). Each IfcBuilding is assigned to the parcel its footprint stands on;
        // only the buildings on the target parcel are examined, the rest is context. Several
        // buildings on the target parcel are examined each on its own; only the plot ratios
        // (Ausnützung, Baumassenziffer) are values of the parcel and add up over them.
        let pruefGebaeude: ModelBuilding[] | null = null;
        let ausgeschlosseneGebaeude: string[] = [];
        const zielParzelle = parcels?.find((p) => p.isTargetParcel);
        const gebaeudeListe = firstStore?.spatialHierarchy ? listBuildings(firstStore.spatialHierarchy.project) : [];
        if (zielParzelle && parcels && gebaeudeListe.length > 1) {
          const nachbarn: NeighborParcel[] = parcels
            .filter((p) => !p.isTargetParcel)
            .map((p, i) => ({ id: `${p.egrid ?? p.label ?? 'nachbar'}_${i}`, ring: p.ring }));
          const zuordnung: BuildingParcelAssignment[] = [];
          for (const building of gebaeudeListe) {
            const meshes = allMeshes.filter((m) => building.elementIds.has(m.expressId));
            const hull = await hullInLv95(state, collectFootprintPoints2D(meshes, FOOTPRINT_EXCLUDE_TYPES, groundRenderY), groundRenderY);
            zuordnung.push({ building, parzelle: hull ? parcelOfFootprint(hull, zielParzelle.ring, nachbarn) : 'unbekannt' });
          }
          const aufZiel = gebaeudeAufZielparzelle(zuordnung);
          pruefGebaeude = aufZiel;
          ausgeschlosseneGebaeude = gebaeudeListe.filter((b) => !aufZiel.includes(b)).map((b) => b.name);
        } else if (gebaeudeListe.length > 1) {
          pruefGebaeude = gebaeudeListe; // no parcel to decide with: all of them, each on its own
        }
        // null: the whole model is one building.
        const zuPruefen: Array<ModelBuilding | null> = pruefGebaeude ?? [null];
        const mehrereGebaeude = zuPruefen.length > 1;
        const imGebaeude = (b: ModelBuilding | null, modelId: string, expressId: number): boolean =>
          b === null || modelId !== firstModelId || b.elementIds.has(expressId);

        // Zones of the land-use plan for the target parcel (GIS-ZH WFS) — a second,
        // independent source next to the Baurechtsbot. null outside the canton /
        // without parcels; never blocks the check.
        const targetRing = parcels?.find((p) => p.isTargetParcel)?.ring;
        const gisZonen: ParcelZones | null = targetRing ? await fetchZonesForRing(targetRing) : null;
        const planZone = gisZonen?.zonen[0];
        // The plot area of the bot; the cadastre stands in where the bot names none.
        // Anrechenbare Grundstücksfläche (IVHB 10.1): only the part of the parcel in a Bauzone counts for the plot ratios.
        const grundstuecksflaecheGesamt = input.grundstuecksflaeche ?? gisZonen?.parzellenFlaecheM2;
        const bauzonenFaktor = bauzonenAnteil(gisZonen);
        const grundstuecksflaeche =
          grundstuecksflaecheGesamt !== undefined && bauzonenFaktor < 0.995 ? grundstuecksflaecheGesamt * bauzonenFaktor : grundstuecksflaecheGesamt;
        // Plans overlaying the zone (Gestaltungsplan, Quartierplan, Baubegrenzungslinien …): a hint only, never blocks.
        const ueberlagerungen = gisZonen && targetRing ? await fetchUeberlagerungen(targetRing) : [];

        // The limits of the parcel are the same for every building on it.
        // The Soll-Graph's own limit (Atlas API / pasted shapes) is what the
        // SHACL verdict below is measured against, so the display-only excess
        // count and the storey colouring must use the same number — otherwise
        // a failed check reads "0 Geschosse zu viel". Without a Soll-Graph the
        // classic JSON-LD value applies; with neither, the model's own count
        // is used so nothing reads as "excess".
        const shapeVollgeschosse = customShapes ? extractShapeThreshold(customShapes, 'VollgeschosszahlShape') : undefined;
        const vollgeschosseGrenze = shapeVollgeschosse ?? input.zulaessigeVollgeschosse ?? planZone?.limits.vollgeschosse;
        // Which Ausnützungsbeschränkung applies to this parcel: the Soll-Graph
        // (or the classic JSON-LD) names Ausnützungsziffer OR Baumassenziffer, and
        // ONLY the Baurechtsbot decides which — the land-use plan never does (it
        // would invent an Ausnützungsziffer where the zone has a Baumassenziffer).
        // Only the named one is measured and evaluated; if it names neither, no
        // density is checked.
        const azSollStated =
          (customShapes ? extractShapeThreshold(customShapes, 'AusnuetzungszifferShape') : undefined) ?? input.zulaessigeAusnuetzungsziffer;
        const bmzSollStated =
          (customShapes ? extractShapeThreshold(customShapes, 'BaumassenzifferShape') : undefined) ?? input.zulaessigeBaumassenziffer;
        const dichteArt: 'AZ' | 'BMZ' | undefined =
          azSollStated !== undefined && bmzSollStated === undefined
            ? 'AZ'
            : bmzSollStated !== undefined && azSollStated === undefined
              ? 'BMZ'
              : undefined;
        const traufSollInput =
          (customShapes ? extractShapeThreshold(customShapes, 'FassadenHoeheShape') : undefined) ?? input.maximaleFassadenhoehe;
        // Normalgeschossfläche (§ 255 Abs. 3 PBG): the permitted utilisation spread evenly over the permitted
        // Vollgeschosse. Only where the bot names the Ausnützungsziffer (not the Baumassenziffer).
        const normalgeschossFl =
          dichteArt === 'AZ' ? normalgeschossflaeche(grundstuecksflaeche, azSollStated, vollgeschosseGrenze) : undefined;

        // Cantonal norms (the law fixes the limit for all zones, ontology: ivhb:Kantonsnorm), valid for this
        // parcel: right canton and, for the new law, a municipality with a harmonised BZO in force. They apply
        // after the Baurechtsbot, whose answer always wins; where it differs from the norm, a hint says so.
        const kantonsNormen = planZone
          ? KANTONSNORMEN.filter((n) => n.kanton === 'ZH' && (!n.nurHarmonisiert || istHarmonisiert(planZone.bfs)))
          : [];
        // The permitted Kniestockhöhe: the Baurechtsbot names it, else the cantonal norm (§ 275 Abs. 2 PBG); the plan carries none.
        // Not harmonised: the former text of § 275 applies (0.9 m, ontology Kniestockhoehe_ZH_bisherigesRecht).
        const kniestockMass = geltendesKniestockMass({
          atlas: customShapes ? extractShapeThreshold(customShapes, PRUEFGROESSEN.kniestockHoehe.shapeName) : undefined,
          bfs: planZone?.bfs,
        });
        const kniestockSoll = kniestockMass?.wert;

        const allStoreysImModell = gatherStoreys(modelStores, state);
        const firstModelBounds = coordInfo?.shiftedBounds;
        const wholeModelBboxHeight = firstModelBounds ? firstModelBounds.max.y - firstModelBounds.min.y : undefined;

        interface RaumEntry {
          modelId: string;
          expressId: number;
          globalId: number;
          guid: string;
          name: string;
          heightMeters: number;
          /** GlobalId of the storey the space belongs to (spatial hierarchy). */
          storeyGuid?: string;
        }

        /** Everything measured on ONE building (or on the whole model when it holds one). */
        const messeGebaeude = async (b: ModelBuilding | null) => {
          const id = b ? (firstStore?.entities.getGlobalId(b.expressId) ?? String(b.expressId)) : '';
          const name = b?.name ?? '';
          const footprintMeshes = b ? allMeshes.filter((m) => imGebaeude(b, firstModelId, m.expressId)) : allMeshes;
          const bboxHeight = mehrereGebaeude ? meshHeightRange(footprintMeshes) : wholeModelBboxHeight;
          // Heights against the terrain below each part, Länge/Breite, Hüllvolumen: `lib/geo/gebaeudeMessung.ts`.
          const terrainFns = resolveTerrainFns(state, input.massgebendesTerrainHoehe);
          // Technically required roof structures (chimneys, solar, ventilation) do not count for the heights (IVHB 5.1).
          const hoehenMeshes = footprintMeshes.filter((m) => !istTechnischerDachaufbau(m.ifcType, firstStore?.entities.getName(m.expressId)));
          const dachaufbautenAusgenommen = new Set(footprintMeshes.filter((m) => !hoehenMeshes.includes(m)).map((m) => m.expressId)).size;
          const geo = await messeGeometrie({
            footprintMeshes,
            hoehenMeshes,
            groundRenderY,
            fns: terrainFns,
            manualTerrainHeight: input.massgebendesTerrainHoehe,
            bboxHeight,
            einzelpunkt: (highestPoint) => resolveGebaeudehoeheIst(state, highestPoint, bboxHeight, input.massgebendesTerrainHoehe),
          });
          const { facade, gebaeudehoeheIst, gebaeudehoeheApproximate, terrainInfo, fassadenhoeheIst, bauvolumen, footprintPoints } = geo;

          // ── Fassadenflucht (IVHB 3.1–3.5, §§ 6–6d ABV): the outline of the walls without the Vorsprünge and the
          //    unbedeutenden Rücksprünge. It stands for the projizierte Fassadenlinie wherever the footprint is used
          //    (Grenzabstand, Baulinien, Länge/Breite). Without usable walls the convex hull of all parts stays. ──
          const fassadenflucht = (() => {
            const waende = footprintMeshes.filter((m) => FACADE_WALL_TYPES.has(m.ifcType ?? ''));
            if (waende.length === 0) return null;
            // Roof and the other parts of the Baukörper (slabs, columns, canopies …) are laid on the walls: what reaches
            // out of them counts as far as it is no Vorsprung. A slab or covering above the floor of the top storey is roof.
            const oberstesGeschoss = allStoreysImModell
              .filter((s) => b === null || s.modelId !== firstModelId || b.storeyIds.has(s.expressId))
              .reduce((m, s) => Math.max(m, s.elevation), -Infinity);
            const dachAb = Number.isFinite(oberstesGeschoss) ? groundRenderY + oberstesGeschoss + 0.3 : Infinity;
            const tiefsterPunkt = (m: (typeof footprintMeshes)[number]) => {
              const oy = m.origin ? m.origin[1] : 0;
              let lo = Infinity;
              for (let i = 1; i < m.positions.length; i += 3) lo = Math.min(lo, m.positions[i] + oy);
              return lo;
            };
            const dach: typeof footprintMeshes = [];
            const teile: typeof footprintMeshes = [];
            for (const m of footprintMeshes) {
              const typ = m.ifcType ?? '';
              if (typ === 'IfcRoof') dach.push(m);
              else if (FLUCHT_DACHARTIGE_TYPEN.has(typ)) (tiefsterPunkt(m) >= dachAb ? dach : teile).push(m);
              else if (FLUCHT_TEILE_TYPEN.has(typ)) teile.push(m);
            }
            return berechneFassadenflucht(
              grundrissPolygone(waende, groundRenderY),
              { dach: grundrissDreiecke(dach, groundRenderY), teile: grundrissDreiecke(teile, groundRenderY) },
              { streng: input.fassadenfluchtStreng === true },
            );
          })();
          // Unterirdische Baute / Unterniveaubaute (§§ 2b, 2c ABV) by the highest point over the terrain below it.
          const bauart = !gebaeudehoeheApproximate && gebaeudehoeheIst !== undefined ? bauartUnterTerrain(gebaeudehoeheIst) : undefined;
          const umrissPunkte: [number, number][] = fassadenflucht ? fassadenflucht.ring : footprintPoints;
          const umrissKonvex = !fassadenflucht;
          const gebaeudeLaengeBreite = (() => {
            if (!fassadenflucht) return geo.gebaeudeLaengeBreite;
            const obb = footprintOBB(fassadenflucht.ring);
            return obb ? { laenge: obb.length, breite: obb.thickness } : geo.gebaeudeLaengeBreite;
          })();

          // ── Geschosszahl ────────────────────────────────────────────────
          const storeys = allStoreysImModell.filter((s) => b === null || s.modelId !== firstModelId || b.storeyIds.has(s.expressId));

          // Geschossart per storey (ontology: ivhb:Vollgeschoss / Untergeschoss /
          // Dachgeschoss / Attikageschoss): where the relation to the terrain is clear
          // (IVHB 6.2) it decides — but only when the height of the georeference is
          // trustworthy (model zero level near the terrain); else the storey name using
          // the ontology's word field, else the position (below the ground-floor
          // reference = Untergeschoss). Which kinds count toward the Vollgeschosszahl is
          // the ontology's rule (`ivhb:zaehltZurVollgeschosszahl`; Untergeschosse only
          // when the BZO says so). A pragmatic PoC heuristic, stated as such in the
          // report rather than presented as authoritative.
          // Untergeschoss by its definition (IVHB 6.2, § 275 Abs. 3 PBG): how far the facade of each storey reaches above the
          // Fassadenlinie up to the finished floor of the storey above. Needs the terrain at the facade and a model zero
          // level near it; else the terrain relation of the floor and the storey name decide, as before.
          const nullpunktUeberTerrain = geo.terrainAware.ok ? geo.terrainAware.value.terrain.modellNullUeberTerrainM : undefined;
          const ausragung = new Map<string, UgAusragung>();
          if (terrainFns && nullpunktUeberTerrain !== undefined && Math.abs(nullpunktUeberTerrain) <= NULLPUNKT_TOLERANZ_M) {
            const nachHoehe = storeys.filter((s) => s.modelId === firstModelId).sort((p, q) => p.elevation - q.elevation);
            for (const s of nachHoehe) {
              const darueber = nachHoehe.find((t) => t.elevation > s.elevation + 0.05);
              if (!darueber) continue;
              const ids = new Set(s.elementIds);
              const eigene = allMeshes.filter((m) => ids.has(m.expressId) && !GRUNDRISS_OHNE.has(m.ifcType ?? ''));
              const umriss =
                geschossGrundriss(eigene.filter((m) => FACADE_WALL_TYPES.has(m.ifcType ?? ''))) ?? geschossGrundriss(eigene) ?? convexHull(footprintPoints);
              if (umriss.length < 3) continue;
              const r = await messeUntergeschossAusragung({ umriss, obereMessebeneY: groundRenderY + darueber.elevation, fns: terrainFns });
              if (r) ausragung.set(s.guid, r);
            }
          }
          const klassierteStoreys = klassiereGeschosse({
            storeys,
            nullpunktUeberTerrain,
            groundRenderY,
            kniestockSoll,
            geneigteDachflaeche: ({ geschoss, decke }) => {
              if (geschoss.modelId !== firstModelId) return false;
              const boden = groundRenderY + geschoss.elevation;
              const bereiche = geneigteDachBereiche(footprintMeshes, boden);
              return hatGeneigteDachflaeche(bereiche, boden, decke === undefined ? undefined : groundRenderY + decke);
            },
            untergeschoss: (s) => ausragung.get(s.guid),
            waende: (s) => {
              if (s.modelId !== firstModelId) return undefined;
              const ids = new Set(s.elementIds);
              const alle = allMeshes.filter((m) => ids.has(m.expressId) && FACADE_WALL_TYPES.has(m.ifcType ?? ''));
              const aussen = alle.filter((m) => firstStore !== undefined && isExternalWall(firstStore, m.expressId) === true);
              return { aussen, alle };
            },
            // The topmost storey that name and position leave a Vollgeschoss: Dach- or Attikageschoss by the roof form
            // above it and by its footprint against the storey below.
            dachform: ({ geschoss, darunter, kniestockHoehe }) => {
              if (geschoss.modelId !== firstModelId || darunter.modelId !== firstModelId) return undefined;
              // Footprint of a storey: its walls; where the model assigns none to it, everything else it holds but roof and rooms.
              const grundrissVon = (st: typeof geschoss) => {
                const ids = new Set(st.elementIds);
                const imGeschoss = allMeshes.filter((m) => ids.has(m.expressId));
                return (
                  geschossGrundriss(imGeschoss.filter((m) => FACADE_WALL_TYPES.has(m.ifcType ?? ''))) ??
                  geschossGrundriss(imGeschoss.filter((m) => !GRUNDRISS_OHNE.has(m.ifcType ?? '')))
                );
              };
              // Height of the storey: its highest wall point over its floor (the Attikageschoss stands back by half of it).
              const geschosshoehe = (() => {
                const ids = new Set(geschoss.elementIds);
                let oben = -Infinity;
                for (const m of allMeshes) {
                  if (!ids.has(m.expressId) || !FACADE_WALL_TYPES.has(m.ifcType ?? '')) continue;
                  const oy = m.origin ? m.origin[1] : 0;
                  for (let i = 1; i < m.positions.length; i += 3) oben = Math.max(oben, m.positions[i] + oy);
                }
                const h = oben - (groundRenderY + geschoss.elevation);
                return Number.isFinite(h) && h > 0.5 ? h : STANDARD_GESCHOSSHOEHE_M;
              })();
              return erkenneDachform({
                neigung: dachNeigung(footprintMeshes, groundRenderY + geschoss.elevation),
                kniestockHoehe,
                kniestockSoll,
                oben: grundrissVon(geschoss),
                unten: grundrissVon(darunter),
                // The canton's rule for the Attikageschoss (§ 275 Abs. 4 PBG) where the plan zones of Zurich cover the parcel.
                attikaZH: gisZonen ? { geschosshoehe } : undefined,
              });
            },
          });
          const countedStoreys = klassierteStoreys.filter((s) => zaehltZurVollgeschosszahl(s.art, input.untergeschossAngerechnet));
          const excludedStoreys = klassierteStoreys.filter((s) => !zaehltZurVollgeschosszahl(s.art, input.untergeschossAngerechnet));
          const actualCount = countedStoreys.length;
          const zulaessig = vollgeschosseGrenze ?? actualCount;
          // Provisional, display-only excess count — used below to pick which
          // storeys get colored (topmost N over the limit). The authoritative
          // conformance verdict comes from the SHACL validation further down.
          const excessCount = Math.max(0, actualCount - zulaessig);
          const sortedByElevationDesc = [...countedStoreys].sort((a, b2) => b2.elevation - a.elevation);
          const excessStoreys = sortedByElevationDesc.slice(0, excessCount);
          const allowedStoreys = sortedByElevationDesc.slice(excessCount);

          // ── Ausnützungsziffer (the area adds up over the buildings) and Raumhöhen
          //    (per-room) — one pass over every IfcSpace resolves both. ──
          let unresolvedAreas = 0;
          let unresolvedHeights = 0;
          let sammelraeumeAusgelassen = 0;
          const flaecheJeGeschoss = new Map<string, number>();
          const raeume: RaumEntry[] = [];
          for (const { modelId, store } of modelStores) {
            const scale = getModelLengthUnitScale(store);
            // «Geschossraum»-spaces (type GFA) are totals over a storey, not rooms: counted too they double the area.
            const alleRaeume = store.getEntitiesByType('IfcSpace');
            const raumTypen = new Map<number, string | undefined>(
              alleRaeume.map((e) => [e.expressId, String(extractAllEntityAttributes(store, e.expressId).find((a) => a.name === 'PredefinedType')?.value ?? '')]),
            );
            const sammelraeume = auszulassendeSammelraeume(raumTypen);
            for (const entity of alleRaeume) {
              if (!imGebaeude(b, modelId, entity.expressId)) continue;
              if (sammelraeume.has(entity.expressId)) {
                sammelraeumeAusgelassen++;
                continue;
              }
              const globalId = state.toGlobalId(modelId, entity.expressId);
              if (isAnrechenbareNutzflaeche(store, entity.expressId)) {
                const area = resolveSpaceAreaSqm(store, entity.expressId, scale, renderer, globalId);
                if (area === null) unresolvedAreas++;
                else {
                  // Per storey: Dach-, Attika- and Untergeschosse count only above the Normalgeschossfläche.
                  const storeyExpressId = store.spatialHierarchy?.elementToStorey.get(entity.expressId);
                  const storeyGuid = storeyExpressId === undefined ? '' : store.entities.getGlobalId(storeyExpressId);
                  flaecheJeGeschoss.set(storeyGuid, (flaecheJeGeschoss.get(storeyGuid) ?? 0) + area);
                }
              }

              const heightMeters = resolveSpaceHeightMeters(store, entity.expressId, scale, renderer, globalId);
              if (heightMeters === null) {
                unresolvedHeights++;
                continue;
              }
              raeume.push({
                modelId,
                expressId: entity.expressId,
                globalId,
                guid: store.entities.getGlobalId(entity.expressId),
                name: store.entities.getName(entity.expressId) || 'IfcSpace',
                heightMeters,
                storeyGuid: (() => {
                  const storeyExpressId = store.spatialHierarchy?.elementToStorey.get(entity.expressId);
                  return storeyExpressId === undefined ? undefined : store.entities.getGlobalId(storeyExpressId);
                })(),
              });
            }
          }

          // The area that counts toward the Ausnützungsziffer (§ 255 Abs. 3 PBG): Vollgeschosse in full,
          // Dach-, Attika- and Untergeschosse only above the Normalgeschossfläche per storey; and the
          // anrechenbare Untergeschosse in Normalgeschossflächen. Rooms without a storey count in full.
          const geschossFlaechen = [
            ...klassierteStoreys.map((s) => ({ art: s.art, flaeche: flaecheJeGeschoss.get(s.guid) ?? 0 })),
            ...(flaecheJeGeschoss.has('') ? [{ art: 'Vollgeschoss' as const, flaeche: flaecheJeGeschoss.get('') ?? 0 }] : []),
          ];
          const anr = anrechnung(geschossFlaechen, normalgeschossFl, input.untergeschossAngerechnet);
          const totalFlaeche = anr.flaeche;

          // ── Grenzabstand (only when a parcel GeoJSON was pasted) — reuses
          //    the same above-ground footprint points as Gebäudelänge/-breite,
          //    reprojected into LV95. Silently skipped (not an error) when it
          //    can't run: no parcels, no georeferencing, too few hull points. ──
          const grenzabstandResolution = await resolveGrenzabstand(
            state,
            umrissPunkte,
            groundRenderY,
            parcels,
            input.grenzabstandGross,
            umrissKonvex,
          );

          // ── Baulinien (GIS-ZH): always loaded around the parcel and the building, checked against the footprint.
          //    Silently skipped where the footprint cannot be placed in LV95 or the service has no answer. ──
          const baulinien = await (async (): Promise<{ hull: Pt[]; linien: Baulinie[]; zusammenfassung: BaulinienZusammenfassung } | undefined> => {
            // The plan zones tell that the canton's data cover the parcel: elsewhere «no lines» would mean «unknown».
            if (!gisZonen) return undefined;
            const hull = grenzabstandResolution?.plan.gebaeude ?? (await hullInLv95(state, umrissPunkte, groundRenderY, umrissKonvex));
            if (!hull || hull.length < 3) return undefined;
            const linien = await fetchBaulinien([...(targetRing ?? []), ...hull]);
            if (!linien) return undefined;
            return { hull, linien, zusammenfassung: fasseBaulinienZusammen(pruefeBaulinien(hull, linien)) };
          })();

          // ── Umgebung aus der amtlichen Vermessung (Bodenbedeckung): the nearest neighbouring building (Gebäudeabstand,
          //    IVHB 5.3) and the green areas of the parcel (Grünflächenziffer, IVHB 8.5). A today's survey, not the
          //    state after the project; where the service has no answer both stay unmeasured. ──
          const umgebung = await (async (): Promise<{ hull: Pt[]; nachbarn: Nachbargebaeude[]; flaechen: BodenFlaeche[] } | undefined> => {
            if (!gisZonen || !targetRing) return undefined;
            const hull = baulinien?.hull ?? grenzabstandResolution?.plan.gebaeude ?? (await hullInLv95(state, umrissPunkte, groundRenderY, umrissKonvex));
            if (!hull || hull.length < 3) return undefined;
            const flaechen = await fetchBodenbedeckung([...targetRing, ...hull]);
            if (!flaechen) return undefined;
            return { hull, nachbarn: nachbargebaeude(flaechen, hull), flaechen };
          })();

          return {
            id,
            name,
            facade,
            klassierteStoreys,
            countedStoreys,
            excludedStoreys,
            excessStoreys,
            allowedStoreys,
            actualCount,
            excessCount,
            raeume,
            totalFlaeche,
            flaecheJeGeschoss: Object.fromEntries(flaecheJeGeschoss) as Record<string, number>,
            flaecheGekuerzt: anr.gekuerzt,
            anrechenbareUntergeschosse: anr.untergeschosse,
            unresolvedAreas,
            unresolvedHeights,
            sammelraeumeAusgelassen,
            gebaeudehoeheIst,
            gebaeudehoeheApproximate,
            terrainFehler: geo.terrainAware.ok ? undefined : terrainGrundText(geo.terrainAware),
            terrainInfo,
            fassadenhoeheIst,
            gebaeudeLaengeBreite,
            bauvolumen,
            grenzabstandResolution,
            baulinien,
            umgebung,
            giebelHoehen: geo.terrainAware.ok ? geo.terrainAware.value.giebelHoehen : [],
            fassadenflucht,
            bauart,
            dachaufbautenAusgenommen,
            // anrechenbare Gebäudefläche (IVHB 8.4): the area inside the projizierte Fassadenlinie, m²; without walls the hull.
            gebaeudeFlaeche: polygonFlaeche(fassadenflucht ? fassadenflucht.ring : convexHull(footprintPoints)),
            gebaeudeFlaecheAusFassadenflucht: fassadenflucht !== null,
          };
        };

        const messungen: Awaited<ReturnType<typeof messeGebaeude>>[] = [];
        const gebaeudeOhneGeschosse: string[] = [];
        for (const b of zuPruefen) {
          const m = await messeGebaeude(b);
          if (m.klassierteStoreys.length === 0 && mehrereGebaeude) {
            gebaeudeOhneGeschosse.push(m.name); // e.g. a shed without storeys: nothing to examine
            continue;
          }
          messungen.push(m);
        }
        if (messungen.length === 0 || messungen.every((m) => m.klassierteStoreys.length === 0)) {
          toast.error('Keine IfcBuildingStorey-Elemente im Modell gefunden.');
          return;
        }

        // ── Aggregates over the buildings: the parcel values add up, the per-building values are
        //    shown by their worst case (the verdict itself is given per building by the graph). ──
        const max = (values: Array<number | undefined>): number | undefined => {
          const defined = values.filter((v): v is number => v !== undefined);
          return defined.length > 0 ? Math.max(...defined) : undefined;
        };
        const actualCount = Math.max(...messungen.map((m) => m.actualCount));
        const zulaessigeVollgeschosse = vollgeschosseGrenze ?? actualCount;
        const excessCount = Math.max(...messungen.map((m) => m.excessCount));
        const excessStoreys = messungen.flatMap((m) => m.excessStoreys);
        const allowedStoreys = messungen.flatMap((m) => m.allowedStoreys);
        const excludedStoreys = messungen.flatMap((m) => m.excludedStoreys);
        const raeume = messungen.flatMap((m) => m.raeume);
        const totalFlaeche = messungen.reduce((sum, m) => sum + m.totalFlaeche, 0);
        const flaecheGekuerzt = messungen.reduce((sum, m) => sum + m.flaecheGekuerzt, 0);
        const unresolvedAreas = messungen.reduce((sum, m) => sum + m.unresolvedAreas, 0);
        const sammelraeumeAusgelassen = messungen.reduce((sum, m) => sum + m.sammelraeumeAusgelassen, 0);
        const unresolvedHeights = messungen.reduce((sum, m) => sum + m.unresolvedHeights, 0);
        const volumina = messungen.map((m) => m.bauvolumen?.volume).filter((v): v is number => v !== undefined);
        const bauvolumenSumme = volumina.length > 0 ? volumina.reduce((sum, v) => sum + v, 0) : undefined;
        // Anrechenbare Gebäudefläche (IVHB 8.4): the areas inside the projizierte Fassadenlinie of all buildings on the parcel.
        const gebaeudeFlaecheSumme = messungen.reduce((s, m) => s + m.gebaeudeFlaeche, 0);
        const gebaeudehoeheIst = max(messungen.map((m) => m.gebaeudehoeheIst));
        const gebaeudehoeheApproximate = messungen.some((m) => m.gebaeudehoeheApproximate);
        const terrainFehler = messungen.map((m) => m.terrainFehler).find((t) => t !== undefined);
        const fassadenhoeheIst = max(messungen.map((m) => m.fassadenhoeheIst));
        const fassadeMax = messungen.find((m) => m.fassadenhoeheIst !== undefined && m.fassadenhoeheIst === fassadenhoeheIst);
        const facade = fassadeMax?.facade ?? messungen[0].facade;
        const terrainInfo = messungen.find((m) => m.terrainInfo)?.terrainInfo;
        const gebaeudeLaengeBreite = [...messungen]
          .filter((m) => m.gebaeudeLaengeBreite)
          .sort((p, q) => q.gebaeudeLaengeBreite!.laenge * q.gebaeudeLaengeBreite!.breite - p.gebaeudeLaengeBreite!.laenge * p.gebaeudeLaengeBreite!.breite)[0]
          ?.gebaeudeLaengeBreite;
        const kleinsterAbstand = (m: (typeof messungen)[number]): number =>
          Math.min(
            ...[
              ...(m.grenzabstandResolution?.computation.hauptwohnseite ? [m.grenzabstandResolution.computation.hauptwohnseite] : []),
              ...(m.grenzabstandResolution?.computation.andereSeiten ?? []),
            ].map((s) => s.distance),
          );
        // Kleinbauten / Anbauten (§ 2a ABV): the measures are read from the model, whether the building holds only
        // Nebennutzflächen is not. Where the bot names a Grenzabstand for Kleinbauten, a candidate is measured against that
        // one instead of the Hauptgebäude's (and says so); without it the building is examined as a Hauptgebäude.
        const kleinbauteSoll = customShapes ? extractShapeThreshold(customShapes, 'KleinbauteGrenzabstandShape') : undefined;
        const kleinbautenKandidaten = new Map<string, { merkmale: KleinbauteMerkmale; kandidat: KleinbauteKandidat }>();
        for (const m of messungen) {
          if (m.gebaeudehoeheApproximate) continue;
          const merkmale: KleinbauteMerkmale = {
            grundflaecheM2: m.gebaeudeFlaeche,
            gesamtHoeheM: m.gebaeudehoeheIst,
            beruehrtAnderes: (m.umgebung?.nachbarn[0]?.abstand ?? Infinity) < 0.3,
          };
          const kandidat = kleinbauteKandidat(merkmale);
          if (kandidat) kleinbautenKandidaten.set(m.id, { merkmale, kandidat });
        }
        const alsKleinbaute = (id: string): boolean => kleinbauteSoll !== undefined && kleinbautenKandidaten.has(id);

        // The building closest to a boundary stands for the Grenzabstand in the summary.
        const grenzabstandGebaeude = messungen
          .filter((m) => m.grenzabstandResolution && !alsKleinbaute(m.id))
          .sort((p, q) => kleinsterAbstand(p) - kleinsterAbstand(q))[0];
        const grenzabstandResolution = grenzabstandGebaeude?.grenzabstandResolution ?? null;

        const colorMap = new Map<number, [number, number, number, number]>();
        const coloredGlobalIds: number[] = [];
        for (const storey of excessStoreys) {
          for (const elId of storey.elementIds) {
            const gid = state.toGlobalId(storey.modelId, elId);
            colorMap.set(gid, RED_RGBA);
            coloredGlobalIds.push(gid);
          }
        }
        for (const storey of allowedStoreys) {
          for (const elId of storey.elementIds) {
            const gid = state.toGlobalId(storey.modelId, elId);
            colorMap.set(gid, GREEN_RGBA);
            coloredGlobalIds.push(gid);
          }
        }

        // Measured only where the bot names that ratio (both named: both, the plausibility rule flags it).
        const ausnuetzungIst =
          grundstuecksflaeche && azSollStated !== undefined ? totalFlaeche / grundstuecksflaeche : undefined;
        const baumassenzifferIst =
          grundstuecksflaeche && bauvolumenSumme !== undefined && bmzSollStated !== undefined ? bauvolumenSumme / grundstuecksflaeche : undefined;
        // The Überbauungsziffer is measured whenever the parcel area is known: an independent limit, checked where the bot names one.
        const ueberbauungszifferIst = grundstuecksflaeche && gebaeudeFlaecheSumme > 0 ? gebaeudeFlaecheSumme / grundstuecksflaeche : undefined;
        // Grünflächenziffer: the green share of the parcel from the survey, without what the buildings cover. The cadastre
        // area stands in the denominator (the survey's own parcel area), so it is independent of the bot's figure.
        const gruenanteil = (() => {
          const quelle = messungen.find((m) => m.umgebung);
          if (!quelle?.umgebung || !targetRing) return undefined;
          return gruenanteilDerParzelle(
            targetRing,
            quelle.umgebung.flaechen,
            messungen.flatMap((m) => (m.umgebung ? [m.umgebung.hull] : [])),
          );
        })();
        const gruenflaechenzifferIst = gruenanteil?.anteil;
        // Gebäudeabstand: the nearest neighbour over all buildings (each building is checked on its own in the graph).
        const naechsterNachbar = messungen
          .flatMap((m) => (m.umgebung?.nachbarn[0] ? [{ m, n: m.umgebung.nachbarn[0], weitere: m.umgebung.nachbarn.length - 1 }] : []))
          .sort((p, q) => p.n.abstand - q.n.abstand)[0];

        // ── Kataster 3D overlay: parcel boundaries drawn into the viewport
        //    (issue: "terrain and Katasterplan visualization"). Same gate as
        //    Grenzabstand above but independent of its own success — a
        //    missing Hauptwohnseite still leaves a usable parcel outline to
        //    draw. `null` clears any overlay left over from a previous run. ──
        const katasterLines = await buildKatasterOverlayLines(state, parcels, groundRenderY);
        if (katasterLines) {
          useViewerStore.getState().setKatasterOverlayLines(katasterLines.own, katasterLines.neighbors);
        } else {
          useViewerStore.getState().clearKatasterOverlayLines();
        }

        // ── Terrain 3D overlay: a real ground-surface mesh under the
        //    building, from the same parcels + georeferencing gate. One
        //    extra network round-trip (Open-Meteo), so kept independent of
        //    the (already-resolved) Kataster lines above — either can
        //    succeed or fail without affecting the other. ──
        const terrainMesh = await buildTerrainOverlayMesh(state, parcels);
        const terrainCallbacks = useViewerStore.getState().cameraCallbacks;
        if (terrainMesh) {
          terrainCallbacks.setTerrainOverlayMesh?.(terrainMesh);
        } else {
          terrainCallbacks.clearTerrainOverlayMesh?.();
        }

        // Real RDF/SHACL translation (ivhb:Gebaeude / ivhb:Grundstueck vs.
        // the ivhb: shapes built from the pasted "soll" values) — every
        // `conforming` flag below is the validator's verdict, not a
        // re-derived comparison. Same `ivhb:` vocabulary as ontologie/ivhb.ttl.
        // `buildGraphs`' own shapes are only actually used when the caller
        // didn't pass a `customShapes` override (see `runBaurechtCheck`'s
        // param doc) — either way, `data` (the Ist-Graph) always comes from
        // THIS model/run, never from wherever `customShapes` came from.
        const { data, shapes: generatedShapes } = buildGraphs({
          vollgeschossZahl: { ist: actualCount, soll: shapeVollgeschosse ?? input.zulaessigeVollgeschosse },
          // One node per building; each carries its own storeys (the Vollgeschosszahl is counted in the graph),
          // rooms, heights and sides. The plot ratios below belong to the parcel.
          gebaeude: messungen.map((m) => ({
            id: m.id,
            name: m.name,
            // No limit of the bot or the classic JSON: none is invented, the plan may stand in.
            vollgeschossZahl: { ist: m.actualCount, soll: shapeVollgeschosse ?? input.zulaessigeVollgeschosse },
            anrechenbareUntergeschosse: m.anrechenbareUntergeschosse,
            geschosse: m.klassierteStoreys.map((s) => ({
              guid: s.guid,
              name: s.name,
              art: s.art,
              bodenUeberTerrainM: s.bodenUeberTerrainM,
              einstufungGrund: s.grund,
              kniestockHoehe: s.kniestockHoehe,
            })),
            gesamtHoehe: m.gebaeudehoeheIst !== undefined ? { ist: m.gebaeudehoeheIst, soll: input.maximaleGebaeudehoehe } : undefined,
            fassadenHoehe: m.fassadenhoeheIst !== undefined ? { ist: m.fassadenhoeheIst, soll: traufSollInput } : undefined,
            gebaeudeLaengeBreite: m.gebaeudeLaengeBreite,
            gebaeudeAbstand: m.umgebung?.nachbarn[0]?.abstand,
            terrain: m.terrainInfo,
            raeume: m.raeume.map((r) => ({ guid: r.guid, name: r.name, heightMeters: r.heightMeters, geschossGuid: r.storeyGuid })),
            grenzabstand: m.grenzabstandResolution && !alsKleinbaute(m.id)
              ? {
                  hauptwohnseite: m.grenzabstandResolution.computation.hauptwohnseite,
                  andereSeiten: m.grenzabstandResolution.computation.andereSeiten,
                  grossSoll: input.grenzabstandGross,
                  kleinSoll: input.grenzabstandKlein,
                  innerhalb: m.grenzabstandResolution.computation.insideOwnParcel,
                  stehtAufNachbar: m.grenzabstandResolution.stehtAufNachbar,
                }
              : undefined,
          })),
          untergeschossAngerechnet: input.untergeschossAngerechnet,
          kantonsNormen,
          ausnuetzungsziffer:
            ausnuetzungIst !== undefined ? { ist: ausnuetzungIst, soll: input.zulaessigeAusnuetzungsziffer } : undefined,
          baumassenziffer:
            baumassenzifferIst !== undefined ? { ist: baumassenzifferIst, soll: input.zulaessigeBaumassenziffer } : undefined,
          ueberbauungsziffer: ueberbauungszifferIst !== undefined ? { ist: ueberbauungszifferIst } : undefined,
          gruenflaechenziffer: gruenflaechenzifferIst !== undefined ? { ist: gruenflaechenzifferIst } : undefined,
          raeume: [],
          gis: gisZonen
            ? {
                katasterFlaeche: gisZonen.parzellenFlaecheM2,
                zonen: gisZonen.zonen.map((z) => ({
                  code: z.code,
                  bezeichnung: z.bezeichnung,
                  anteilProzent: z.anteil * 100,
                  vollgeschosse: z.limits.vollgeschosse,
                  ausnuetzungsziffer: z.limits.ausnuetzungsziffer,
                  fassadenHoeheTraufseitig: z.limits.fassadenHoeheTraufseitig,
                  dachgeschosse: z.limits.dachgeschosse,
                  attikageschosse: z.limits.attikageschosse,
                  untergeschosse: z.limits.untergeschosse,
                  dokument: z.dokument,
                })),
              }
            : undefined,
        });
        // The Raumhöhen rule is fixed (ivhb-pruefregeln.ttl), so a custom Soll-Graph
        // cannot silently switch it off.
        const effectiveShapes = customShapes ?? generatedShapes;
        const compliance = await validateAgainstShapes(data, effectiveShapes);
        // The panel's displayed "soll" numbers must track whichever shapes
        // actually got validated — otherwise a custom Soll-Graph's threshold
        // (which drives the real ✓/✗ above) wouldn't show up here at all,
        // and the classic JSON-LD's value (or "kein Soll-Wert") would keep
        // showing instead, contradicting the checkmark right next to it.
        // Falls back to the classic JSON-LD's own value when the effective
        // shapes don't define a given shape (e.g. no customShapes at all —
        // then this is just re-reading back what `buildGraphs` used).
        const displaySoll = {
          // After the shapes and the classic input: the limit that reached the thing along the
          // relations (the land-use plan standing in for the bot).
          ausnuetzung:
            extractShapeThreshold(effectiveShapes, 'AusnuetzungszifferShape') ??
            input.zulaessigeAusnuetzungsziffer ??
            geltenderGrenzwert(compliance.facts, 'ausnuetzungsziffer'),
          baumassenziffer:
            extractShapeThreshold(effectiveShapes, 'BaumassenzifferShape') ??
            input.zulaessigeBaumassenziffer ??
            geltenderGrenzwert(compliance.facts, 'baumassenziffer'),
          ueberbauungsziffer:
            extractShapeThreshold(effectiveShapes, 'UeberbauungszifferShape') ?? geltenderGrenzwert(compliance.facts, 'ueberbauungsziffer'),
          gruenflaechenziffer:
            extractShapeThreshold(effectiveShapes, 'GruenflaechenzifferShape') ?? geltenderGrenzwert(compliance.facts, 'gruenflaechenziffer'),
          gebaeudeabstand:
            extractShapeThreshold(effectiveShapes, 'GebaeudeabstandShape') ?? geltenderGrenzwert(compliance.facts, 'gebaeudeAbstand'),
          gebaeudehoehe:
            extractShapeThreshold(effectiveShapes, 'GesamtHoeheShape') ??
            input.maximaleGebaeudehoehe ??
            geltenderGrenzwert(compliance.facts, 'gesamtHoehe'),
          fassadenhoehe:
            extractShapeThreshold(effectiveShapes, 'FassadenHoeheShape') ??
            input.maximaleFassadenhoehe ??
            geltenderGrenzwert(compliance.facts, 'fassadenHoehe'),
          grossSoll: extractShapeThreshold(effectiveShapes, 'HauptwohnseiteShape') ?? input.grenzabstandGross,
          kleinSoll: extractShapeThreshold(effectiveShapes, 'AndereGebaeudeseiteShape') ?? input.grenzabstandKlein,
          lichteHoehe: extractShapeThreshold(effectiveShapes, 'LichteHoeheShape') ?? LICHTE_HOEHE_THRESHOLD_M,
          laenge: extractShapeThreshold(effectiveShapes, 'GebaeudeLaengeShape') ?? geltenderGrenzwert(compliance.facts, 'gebaeudeLaenge'),
          breite: extractShapeThreshold(effectiveShapes, 'GebaeudeBreiteShape') ?? geltenderGrenzwert(compliance.facts, 'gebaeudeBreite'),
        };
        const geschosszahlConforming = compliance.geschosszahlConforming;
        const raumhoehenConforming = raeume.every((r) => compliance.raumConformance.get(r.guid) !== false);
        const raumhoehenNonConformingCount = raeume.filter((r) => compliance.raumConformance.get(r.guid) === false).length;

        const ausnuetzung: BaurechtCheckResult['ausnuetzung'] =
          grundstuecksflaeche && ausnuetzungIst !== undefined
            ? {
                flaeche: totalFlaeche,
                normalgeschossflaeche: normalgeschossFl,
                flaecheGekuerzt: normalgeschossFl !== undefined ? flaecheGekuerzt : undefined,
                grundstuecksflaeche,
                ist: ausnuetzungIst,
                soll: displaySoll.ausnuetzung,
                conforming: compliance.ausnuetzungConforming,
              }
            : undefined;

        const baumassenziffer: BaurechtCheckResult['baumassenziffer'] =
          grundstuecksflaeche && baumassenzifferIst !== undefined && bauvolumenSumme !== undefined
            ? {
                volumen: bauvolumenSumme,
                grundstuecksflaeche,
                ist: baumassenzifferIst,
                soll: displaySoll.baumassenziffer,
                conforming: compliance.baumassenzifferConforming,
                offeneTeile: (() => {
                  const offen = messungen.flatMap((m) => (m.bauvolumen?.offeneTeile ? [m.bauvolumen.offeneTeile] : []));
                  return offen.length > 0 ? { volumen: offen.reduce((s, o) => s + o.volume, 0), flaeche: offen.reduce((s, o) => s + o.flaeche, 0) } : undefined;
                })(),
                offeneTeileVerworfen: messungen.some((m) => m.bauvolumen?.offeneTeileVerworfen === true) || undefined,
              }
            : undefined;

        const ueberbauungsziffer: BaurechtCheckResult['ueberbauungsziffer'] =
          grundstuecksflaeche && ueberbauungszifferIst !== undefined
            ? {
                gebaeudeflaeche: gebaeudeFlaecheSumme,
                grundstuecksflaeche,
                ist: ueberbauungszifferIst,
                soll: displaySoll.ueberbauungsziffer,
                conforming: compliance.ueberbauungszifferConforming,
                ausFassadenflucht: messungen.every((m) => m.gebaeudeFlaecheAusFassadenflucht),
              }
            : undefined;

        // Notes on the surroundings that enter no verdict.
        const umgebungsHinweise: string[] = [];
        const ueberlagerungHinweis = ueberlagerungenHinweis(ueberlagerungen);
        if (ueberlagerungHinweis) umgebungsHinweise.push(ueberlagerungHinweis);
        if (messungen.some((m) => (m.baulinien?.linien.length ?? 0) > 0) && messungen.some((m) => m.grenzabstandResolution)) {
          umgebungsHinweise.push(
            'Baulinien (§ 265 PBG) treten dort, wo sie verlaufen, an die Stelle des Grenzabstands: der Grenzabstand gilt nur gegenüber Grenzen ohne Baulinie.',
          );
        }
        if (grundstuecksflaecheGesamt !== undefined && grundstuecksflaeche !== undefined && bauzonenFaktor < 0.995) {
          umgebungsHinweise.push(
            `${((1 - bauzonenFaktor) * 100).toFixed(0)} % der Parzelle liegen ausserhalb der Bauzone (Freihalte-, Landwirtschafts- oder ähnliche Zone): für die Ziffern zählt nur die anrechenbare Grundstücksfläche von ${grundstuecksflaeche.toFixed(0)} m² (statt ${grundstuecksflaecheGesamt.toFixed(0)} m²).`,
          );
        }
        // Kleinbauten / Anbauten (§ 2a ABV): the measures can be read from the model, the use of the rooms cannot.
        for (const m of messungen) {
          const k = kleinbautenKandidaten.get(m.id);
          if (k) umgebungsHinweise.push(kleinbauteHinweis(m.name, k.merkmale, k.kandidat, kleinbauteSoll));
        }
        // Wintergärten (§ 10 lit. c ABV) can be left out of the Ausnützung up to a share; the model's spaces are counted in full.
        const wintergaerten = raeume.filter((r) => /winter\s*-?\s*garten/i.test(r.name));
        if (wintergaerten.length > 0) {
          umgebungsHinweise.push(
            `Im Modell ${wintergaerten.length === 1 ? 'steht der Raum' : 'stehen die Räume'} ${wintergaerten.map((r) => `«${r.name}»`).join(', ')}: Wintergärten können nach § 10 lit. c ABV bei der Ausnützungsziffer teilweise (bis 20 % der anrechenbaren Geschossfläche) unberücksichtigt bleiben; die App rechnet sie voll an.`,
          );
        }
        if (naechsterNachbar || gruenanteil) {
          umgebungsHinweise.push(
            `Gebäudeabstand und Grünfläche stammen aus der ${BODENBEDECKUNG_SOURCE_LABEL}: sie zeigt den heutigen Bestand, nicht den Zustand nach dem Projekt.`,
          );
        }

        const gebaeudeabstand: BaurechtCheckResult['gebaeudeabstand'] = naechsterNachbar
          ? {
              ist: naechsterNachbar.n.abstand,
              soll: displaySoll.gebaeudeabstand,
              conforming: compliance.grenzen.gebaeudeAbstand,
              nachbar: naechsterNachbar.n.bezeichnung,
              weitere: naechsterNachbar.weitere,
            }
          : undefined;

        const gruenflaechenziffer: BaurechtCheckResult['gruenflaechenziffer'] = gruenanteil
          ? {
              gruenflaeche: gruenanteil.flaecheM2,
              grundstuecksflaeche: gruenanteil.parzellenFlaecheM2,
              ist: gruenanteil.anteil,
              soll: displaySoll.gruenflaechenziffer,
              conforming: compliance.gruenflaechenzifferConforming,
            }
          : undefined;

        // Giebelseitige Fassadenhöhe (§ 280 Abs. 1 PBG): a maximum the BZO names for the gable side decides; without one the
        // subsidiary rule: Fassadenhöhe of the BZO plus the 45° raise of the wall.
        const giebelUrteil = massgebendeGiebelwand(
          messungen.flatMap((m) => m.giebelHoehen),
          displaySoll.fassadenhoehe,
          extractShapeThreshold(effectiveShapes, 'GiebelFassadenHoeheShape'),
        );
        const giebelfassade: BaurechtCheckResult['giebelfassade'] = giebelUrteil
          ? { ...giebelUrteil, fassadenSoll: displaySoll.fassadenhoehe }
          : undefined;

        // Kleinbauten against the Grenzabstand the BZO names for them: the smallest distance of the building to a boundary.
        const kleinbauten: BaurechtCheckResult['kleinbauten'] = (() => {
          if (kleinbauteSoll === undefined) return undefined;
          const liste = messungen.flatMap((m) => {
            const k = kleinbautenKandidaten.get(m.id);
            if (!k || !m.grenzabstandResolution) return [];
            const ist = kleinsterAbstand(m);
            return [{ name: m.name, art: k.kandidat.art, flaeche: k.merkmale.grundflaecheM2, ist, soll: kleinbauteSoll, conforming: ist >= kleinbauteSoll - 0.001 }];
          });
          return liste.length > 0 ? liste : undefined;
        })();

        const gebaeudehoehe: BaurechtCheckResult['gebaeudehoehe'] =
          gebaeudehoeheIst !== undefined
            ? {
                ist: gebaeudehoeheIst,
                soll: displaySoll.gebaeudehoehe,
                conforming: compliance.gebaeudehoeheConforming,
                knapp: displaySoll.gebaeudehoehe !== undefined && istKnapp(PRUEFGROESSEN.gesamtHoehe, gebaeudehoeheIst, displaySoll.gebaeudehoehe),
                approximate: gebaeudehoeheApproximate,
              }
            : undefined;

        const fassadenhoehe: BaurechtCheckResult['fassadenhoehe'] =
          fassadenhoeheIst !== undefined
            ? {
                ist: fassadenhoeheIst,
                soll: displaySoll.fassadenhoehe,
                conforming: compliance.fassadenhoeheConforming,
                knapp: displaySoll.fassadenhoehe !== undefined && istKnapp(PRUEFGROESSEN.fassadenHoehe, fassadenhoeheIst, displaySoll.fassadenhoehe),
                approximate: gebaeudehoeheApproximate,
                parapetsApplied: facade.parapetsApplied,
                attikaZuschlagMoeglich:
                  displaySoll.fassadenhoehe !== undefined &&
                  fassadenhoeheIst > displaySoll.fassadenhoehe &&
                  fassadenhoeheIst <= displaySoll.fassadenhoehe + ATTIKA_BONUS_M,
              }
            : undefined;

        // The key of a side in the verdicts: with several buildings it names the building too.
        const schluesselDerSeite = (neighborId: string): string =>
          seitenSchluessel(neighborId, mehrereGebaeude ? grenzabstandGebaeude?.id : undefined);
        // Baulinien: the building that is worst off (violated first, then nearest) stands for the summary; a violation
        // by any building counts.
        const baulinienGebaeude = messungen
          .filter((m) => m.baulinien)
          .sort(
            (p, q) =>
              Number(q.baulinien!.zusammenfassung.verletzt) - Number(p.baulinien!.zusammenfassung.verletzt) ||
              (p.baulinien!.zusammenfassung.naechsterAbstand ?? Infinity) - (q.baulinien!.zusammenfassung.naechsterAbstand ?? Infinity),
          )[0];
        const baulinien: BaurechtCheckResult['baulinien'] = baulinienGebaeude?.baulinien
          ? {
              quelle: BAULINIEN_SOURCE_LABEL,
              verletzt: messungen.some((m) => m.baulinien?.zusammenfassung.verletzt),
              linien: baulinienGebaeude.baulinien.zusammenfassung.befunde.map((b) => ({
                art: b.linie.art,
                kategorie: b.linie.kategorie,
                wirksamkeit: b.linie.wirksamkeit,
                gemeinde: b.linie.gemeinde,
                dokument: b.linie.dokument,
                abstand: b.abstand,
                eindringtiefe: b.eindringtiefe,
                verletzt: b.verletzt,
              })),
              plan: {
                gebaeude: baulinienGebaeude.baulinien.hull,
                eigene: targetRing ?? [],
                linien: baulinienGebaeude.baulinien.zusammenfassung.befunde.map((b) => ({
                  punkte: b.linie.punkte,
                  verletzt: b.verletzt,
                  abstand: b.abstand,
                  kategorie: b.linie.kategorie,
                })),
              },
            }
          : undefined;

        const grenzabstand: BaurechtCheckResult['grenzabstand'] = grenzabstandResolution
          ? {
              hauptwohnseite: grenzabstandResolution.computation.hauptwohnseite
                ? {
                    neighborId: grenzabstandResolution.computation.hauptwohnseite.neighborId,
                    label: grenzabstandResolution.labelById.get(grenzabstandResolution.computation.hauptwohnseite.neighborId) ?? grenzabstandResolution.computation.hauptwohnseite.neighborId,
                    distance: grenzabstandResolution.computation.hauptwohnseite.distance,
                    knapp: istKnapp(PRUEFGROESSEN.grenzAbstandHauptwohnseite, grenzabstandResolution.computation.hauptwohnseite.distance, displaySoll.grossSoll),
                  }
                : null,
              andereSeiten: grenzabstandResolution.computation.andereSeiten.map((nb) => ({
                neighborId: nb.neighborId,
                schluessel: schluesselDerSeite(nb.neighborId),
                label: grenzabstandResolution.labelById.get(nb.neighborId) ?? nb.neighborId,
                distance: nb.distance,
                conforming: compliance.grenzabstandDetails.get(schluesselDerSeite(nb.neighborId)) !== false,
                knapp: istKnapp(PRUEFGROESSEN.grenzAbstandAndereSeite, nb.distance, displaySoll.kleinSoll),
              })),
              grossSoll: displaySoll.grossSoll,
              kleinSoll: displaySoll.kleinSoll,
              // The summary shows the building closest to a boundary; the verdict is over all of them.
              conforming: compliance.grenzabstandConforming ?? true,
              insideOwnParcel: grenzabstandResolution.computation.insideOwnParcel,
              plan: (() => {
                const haupt = grenzabstandResolution.computation.hauptwohnseite;
                const seiten = new Map(
                  [...(haupt ? [haupt] : []), ...grenzabstandResolution.computation.andereSeiten].map((s) => [s.neighborId, s] as const),
                );
                const p = grenzabstandResolution.plan;
                return {
                  gebaeude: p.gebaeude,
                  eigene: p.eigene,
                  nachbarn: p.nachbarn,
                  baulinien: baulinien?.plan.linien,
                  linien: p.masslinien.map((l) => {
                    const istHaupt = haupt?.neighborId === l.neighborId;
                    return {
                      neighborId: l.neighborId,
                      von: l.von,
                      nach: l.nach,
                      // The number shown is the computed distance; the line only shows where it is measured.
                      laenge: seiten.get(l.neighborId)?.distance ?? l.laenge,
                      soll: istHaupt ? displaySoll.grossSoll : displaySoll.kleinSoll,
                      ok: istHaupt || compliance.grenzabstandDetails.get(schluesselDerSeite(l.neighborId)) !== false,
                      haupt: istHaupt,
                    };
                  }),
                };
              })(),
            }
          : undefined;

        // Each building on its own (shown when several stand on the parcel).
        const gebaeudeErgebnisse: BaurechtCheckResult['gebaeude'] = mehrereGebaeude
          ? messungen.map((m) => {
              const urteil = compliance.gebaeude.find((g) => g.id === m.id);
              const seiten = m.grenzabstandResolution
                ? [
                    ...(m.grenzabstandResolution.computation.hauptwohnseite ? [m.grenzabstandResolution.computation.hauptwohnseite] : []),
                    ...m.grenzabstandResolution.computation.andereSeiten,
                  ]
                : [];
              return {
                id: m.id,
                name: m.name,
                vollgeschosse: { ist: m.actualCount, conforming: urteil?.geschosszahlConforming ?? true },
                gesamthoehe: m.gebaeudehoeheIst !== undefined ? { ist: m.gebaeudehoeheIst, conforming: urteil?.gebaeudehoeheConforming } : undefined,
                fassadenhoehe: m.fassadenhoeheIst !== undefined ? { ist: m.fassadenhoeheIst, conforming: urteil?.fassadenhoeheConforming } : undefined,
                laenge: m.gebaeudeLaengeBreite?.laenge,
                breite: m.gebaeudeLaengeBreite?.breite,
                kleinsterGrenzabstand: seiten.length > 0 ? { ist: Math.min(...seiten.map((s) => s.distance)), conforming: urteil?.grenzabstandConforming } : undefined,
                flaeche: m.totalFlaeche,
              };
            })
          : undefined;

        // Dach-, Attika- and Untergeschosse (counted in the graph) and the Kniestockhöhe of the
        // Dachgeschosse (measured per storey). The limits come from the Baurechtsbot only; the
        // land-use plan carries none of them, so without one nothing is evaluated.
        const alleStoreys = messungen.flatMap((m) => m.klassierteStoreys);
        const geschossgrenzen: NonNullable<BaurechtCheckResult['geschossgrenzen']> = [];
        const zaehlarten = { dachgeschossZahl: 'Dachgeschoss', attikageschossZahl: 'Attikageschoss' } as const;
        for (const key of ['dachgeschossZahl', 'attikageschossZahl'] as const) {
          const def = PRUEFGROESSEN[key];
          const ist = Math.max(...messungen.map((m) => m.klassierteStoreys.filter((s) => s.art === zaehlarten[key]).length));
          const soll = extractShapeThreshold(effectiveShapes, def.shapeName) ?? geltenderGrenzwert(compliance.facts, key);
          if (soll !== undefined && ist > 0) {
            geschossgrenzen.push({ label: def.anzeigeLabel, ist, soll, einheit: '', stellen: 0, conforming: compliance.grenzen[key] });
          }
        }
        // The anrechenbare Untergeschosse: the area of the Untergeschosse in Normalgeschossflächen (1/2 = 0.5).
        {
          const werte = messungen.map((m) => m.anrechenbareUntergeschosse).filter((v): v is number => v !== undefined);
          const soll = extractShapeThreshold(effectiveShapes, PRUEFGROESSEN.untergeschossZahl.shapeName) ?? geltenderGrenzwert(compliance.facts, 'untergeschossZahl');
          if (werte.length > 0 && soll !== undefined) {
            geschossgrenzen.push({
              label: PRUEFGROESSEN.untergeschossZahl.anzeigeLabel,
              ist: Math.max(...werte),
              soll,
              einheit: '',
              stellen: 2,
              conforming: compliance.grenzen.untergeschossZahl,
            });
          }
        }
        const kniestockWerte = alleStoreys.map((s) => s.kniestockHoehe).filter((v): v is number => v !== undefined);
        if (kniestockWerte.length > 0) {
          geschossgrenzen.push({
            label: PRUEFGROESSEN.kniestockHoehe.anzeigeLabel,
            ist: Math.max(...kniestockWerte),
            knapp: (() => {
              const grenze = kniestockSoll ?? geltenderGrenzwert(compliance.facts, 'kniestockHoehe');
              return grenze !== undefined && istKnapp(PRUEFGROESSEN.kniestockHoehe, Math.max(...kniestockWerte), grenze);
            })(),
            soll: kniestockSoll ?? geltenderGrenzwert(compliance.facts, 'kniestockHoehe'),
            einheit: 'm',
            stellen: 2,
            conforming: compliance.grenzen.kniestockHoehe,
          });
        }
        // Side view of the heights, for the building that reaches highest (the worst case the tiles show).
        const hoehenschema: BaurechtCheckResult['hoehenschema'] = (() => {
          if (!gebaeudehoehe && !fassadenhoehe) return undefined;
          const hoechstes = [...messungen].sort((p, q) => (q.gebaeudehoeheIst ?? 0) - (p.gebaeudehoeheIst ?? 0))[0];
          const storeys = [...hoechstes.klassierteStoreys].sort((p, q) => p.elevation - q.elevation);
          const mitTerrain = storeys.length > 0 && storeys.every((s) => s.bodenUeberTerrainM !== undefined);
          const boden = (s: (typeof storeys)[number]) => (mitTerrain ? (s.bodenUeberTerrainM as number) : s.elevation);
          const dg = storeys.find((s) => s.kniestockHoehe !== undefined);
          const kniestockGrenze = geschossgrenzen.find((g) => g.label === PRUEFGROESSEN.kniestockHoehe.anzeigeLabel);
          return {
            gesamt: gebaeudehoehe ? { ist: gebaeudehoehe.ist, soll: gebaeudehoehe.soll, conforming: gebaeudehoehe.conforming } : undefined,
            fassade: fassadenhoehe ? { ist: fassadenhoehe.ist, soll: fassadenhoehe.soll, conforming: fassadenhoehe.conforming } : undefined,
            kniestock:
              dg && dg.kniestockHoehe !== undefined
                ? { ist: dg.kniestockHoehe, soll: kniestockGrenze?.soll, conforming: kniestockGrenze?.conforming, boden: boden(dg) }
                : undefined,
            geschosse: storeys.map((s) => ({
              name: s.name,
              boden: boden(s),
              art: s.art,
              zaehlt: zaehltZurVollgeschosszahl(s.art, input.untergeschossAngerechnet),
            })),
            // Without a terrain relation of the storeys (or of the height itself) the heights are those of the model.
            bezug: mitTerrain && !gebaeudehoeheApproximate ? 'terrain' : 'modell',
          };
        })();

        // A storey taken for a Dachgeschoss whose Kniestockhöhe exceeds the measure counts as a Vollgeschoss.
        const geschossHinweise = alleStoreys
          .filter((s) => s.umgestuftNachKniestock)
          .map((s) => (s.umstufung ? kniestockMeldung(s.name, s.umstufung.kniestockHoehe, s.umstufung.mass, kniestockMass?.hinweis) : `Geschoss «${s.name}» zählt als Vollgeschoss: ${s.grund}`));

        // Raumhöhen coloring is layered ON TOP of the storey-excess coloring
        // above: a room keeps its own height verdict's color regardless of
        // which storey (excess/allowed/excluded-basement) it belongs to —
        // the more specific, room-level finding wins for that one element.
        for (const raum of raeume) {
          const conforms = compliance.raumConformance.get(raum.guid) !== false;
          colorMap.set(raum.globalId, conforms ? GREEN_RGBA : RED_RGBA);
          coloredGlobalIds.push(raum.globalId);
        }

        // Set together, no artificial delay in between: the renderer reads
        // whichever state is current on its own next frame regardless of
        // whether these two calls landed 2s apart or in the same tick — a
        // staggered wait here only made the colors visibly "pop in" late
        // (worse: on a tab whose frames were throttled during that wait, the
        // colors could fail to apply at all, since `pendingColorUpdates` is
        // consumed by the next render and there was no guarantee one occurred
        // inside the wait window before the check moved on).
        state.setGhostExceptEntities(new Set(coloredGlobalIds));
        state.setPendingColorUpdates(colorMap);

        // The delivered Soll-Graph is itself checked (hints only): swapped
        // terms, percent instead of decimal, AZ and BMZ together, …
        // Plausibility hints. Ist rules and the cross-check of the Baurechtsbot zone
        // against the land-use plan run on the facts graph (relations included);
        // the range checks of the delivered limits run on the Soll-Graph.
        let istHinweise: SollFinding[] = [];
        let sollHinweise: SollFinding[] = [];
        try {
          const faktenHinweise = await pruefeMitRegeln(compliance.facts);
          istHinweise = faktenHinweise.filter((f) => f.regel?.startsWith('Ist'));
          sollHinweise = faktenHinweise.filter((f) => !f.regel?.startsWith('Ist'));
        } catch (err) {
          console.warn('[Baurecht] Plausibilitätsprüfung des Fakten-Graphen fehlgeschlagen', err);
        }
        try {
          const bereich = await checkSollPlausibilitaet(effectiveShapes, {
            grundstuecksflaeche: input.grundstuecksflaeche,
            untergeschossAngerechnet: input.untergeschossAngerechnet,
          });
          const gesehen = new Set(sollHinweise.map((f) => f.message));
          sollHinweise = [...bereich.filter((f) => !gesehen.has(f.message)), ...sollHinweise];
        } catch (err) {
          console.warn('[Baurecht] Plausibilitätsprüfung des Soll-Graphen fehlgeschlagen', err);
        }

        // Only the run knows why the density cannot be measured: the parcel area is missing.
        const keineFlaeche = 'Die Grundstücksfläche fehlt (weder der Baurechtsbot noch der Kataster nennt sie).';
        const umfangGruende: Partial<Record<PruefKey, string>> = input.grundstuecksflaeche
          ? {}
          : { ausnuetzungsziffer: keineFlaeche, baumassenziffer: keineFlaeche, ueberbauungsziffer: keineFlaeche };

        const result: BaurechtCheckResult = {
          adresse: input.adresse,
          sollHinweise,
          istHinweise,
          zone: input.zone,
          rechtsgrundlage: input.rechtsgrundlage,
          terrain: terrainInfo,
          gis: gisZonen ?? undefined,
          begruendungen: compliance.begruendungen,
          umfang: pruefumfang(compliance.facts, compliance.begruendungen, umfangGruende, parseOhneGrenzwert(input.ohneGrenzwert)),
          umfangGruende,
          terrainFehler,
          flaechenHinweis:
            sammelraeumeAusgelassen > 0
              ? `${sammelraeumeAusgelassen} Geschossraum-Räume (Typ GFA, Summe über das ganze Geschoss) wurden nicht zur Ausnützung gezählt; sonst würde die Fläche doppelt gezählt.`
              : undefined,
          hoehenbezugHinweis:
            bezugsebene.aus === 'geschoss'
              ? `Höhenbezug: Die Geschosse des Modells liegen ${bezugsebene.abweichungM.toFixed(1)} m über dem IFC-Nullpunkt (absolute Höhen in den Platzierungen); ±0.00 wurde aus dem untersten Geschoss bestimmt.`
              : undefined,
          ohneGrenzwert: input.ohneGrenzwert,
          ebenen: Object.keys(parseEbenen(input.ebene)).length > 0 ? parseEbenen(input.ebene) : undefined,
          sondersachen: parseSondersachen(input.sondersachen).length > 0 ? parseSondersachen(input.sondersachen) : undefined,
          ausgeschlosseneGebaeude: ausgeschlosseneGebaeude.length > 0 ? ausgeschlosseneGebaeude : undefined,
          geschossgrenzen: geschossgrenzen.length > 0 ? geschossgrenzen : undefined,
          hoehenschema,
          dachaufbautenAusgenommen: messungen.reduce((s, m) => s + m.dachaufbautenAusgenommen, 0) || undefined,
          geschossHinweise: geschossHinweise.length > 0 ? geschossHinweise : undefined,
          gebaeudeOhneGeschosse: gebaeudeOhneGeschosse.length > 0 ? gebaeudeOhneGeschosse : undefined,
          gebaeude: gebaeudeErgebnisse,
          dichteArt,
          geschosszahl: {
            zulaessigeVollgeschosse,
            untergeschossAngerechnet: input.untergeschossAngerechnet,
            actualCount,
            conforming: geschosszahlConforming,
            excessCount,
            geschosse: messungen.flatMap((m) =>
              [...m.klassierteStoreys]
                .sort((p, q) => p.elevation - q.elevation)
                .map((s) => ({
                  name: s.name,
                  art: s.art,
                  zaehlt: zaehltZurVollgeschosszahl(s.art, input.untergeschossAngerechnet),
                  grund: s.grund,
                  gebaeude: messungen.length > 1 ? m.name : undefined,
                })),
            ),
          },
          ausnuetzung,
          baumassenziffer,
          ueberbauungsziffer,
          gebaeudeabstand,
          gruenflaechenziffer,
          giebelfassade,
          kleinbauten,
          elemente: {
            geschosse: messungen.flatMap((m) =>
              [...m.klassierteStoreys]
                .sort((p, q) => p.elevation - q.elevation)
                .map((s) => ({
                  gebaeude: messungen.length > 1 ? m.name : undefined,
                  name: s.name,
                  guid: s.guid,
                  art: s.art,
                  zaehlt: zaehltZurVollgeschosszahl(s.art, input.untergeschossAngerechnet),
                  grund: s.grund,
                  hoeheUeberNullM: s.elevation,
                  bodenUeberTerrainM: s.bodenUeberTerrainM,
                  kniestockHoeheM: s.kniestockHoehe,
                  flaecheM2: m.flaecheJeGeschoss[s.guid],
                })),
            ),
            raeume: raeume.map((r) => ({
              name: r.name,
              guid: r.guid,
              geschossGuid: r.storeyGuid,
              hoeheM: r.heightMeters,
              ok: compliance.raumConformance.get(r.guid) !== false,
            })),
          },
          umgebungsHinweise: umgebungsHinweise.length > 0 ? umgebungsHinweise : undefined,
          gebaeudehoehe,
          fassadenhoehe,
          gebaeudeLaengeBreite: gebaeudeLaengeBreite
            ? {
                ...gebaeudeLaengeBreite,
                laengeSoll: displaySoll.laenge,
                breiteSoll: displaySoll.breite,
                laengeConforming: compliance.grenzen.gebaeudeLaenge,
                breiteConforming: compliance.grenzen.gebaeudeBreite,
              }
            : undefined,
          grenzabstand,
          baulinien,
          bauart: messungen.find((m) => m.bauart)?.bauart,
          fassadenflucht: (() => {
            const f = (grenzabstandGebaeude ?? messungen.find((m) => m.fassadenflucht) ?? messungen[0])?.fassadenflucht;
            return f
              ? {
                  vorspruenge: f.vorspruenge,
                  ruecksprunge: f.ruecksprunge,
                  dachvorspruenge: f.dachvorspruenge,
                  bauteileEingerechnet: f.bauteileEingerechnet,
                  teileAusgenommen: f.teileAusgenommen,
                  streng: f.streng,
                }
              : undefined;
          })(),
          raumhoehen:
            raeume.length > 0
              ? {
                  thresholdMeters: displaySoll.lichteHoehe,
                  nonConformingCount: raumhoehenNonConformingCount,
                  totalCount: raeume.length,
                  unresolvedCount: unresolvedHeights,
                }
              : undefined,
          rdf: {
            dataTriples: compliance.dataTriples,
            shapeTriples: compliance.shapeTriples,
            dataGraph: compliance.dataGraph,
            shapeGraph: compliance.shapeGraph,
            rechtGraph: compliance.rechtGraph,
            data: compliance.data,
            shapes: compliance.shapes,
          },
        };
        useBaurechtCheckGraphStore.getState().setResult(result);

        await nextFrameOrTimeout(500);
        await nextFrameOrTimeout(500);

        const excludedNote = excludedStoreys.length > 0
          ? ` (${excludedStoreys.length} Unter-/Dach-/Attikageschoss/e nicht angerechnet)`
          : '';
        const ausnuetzungNote = ausnuetzung
          ? ` · Ausnützung ${(ausnuetzung.ist * 100).toFixed(0)}%${ausnuetzung.soll !== undefined ? (ausnuetzung.conforming ? ' ✓' : ' ✗') : ''}`
          : unresolvedAreas > 0 ? ` (${unresolvedAreas} Raum/Räume ohne auswertbare Fläche)` : '';
        const bmzNote = baumassenziffer
          ? ` · BMZ ${baumassenziffer.ist.toFixed(2)}${baumassenziffer.soll !== undefined ? (baumassenziffer.conforming === false ? ' ✗' : ' ✓') : ''}`
          : '';
        const uzNote = ueberbauungsziffer
          ? ` · ÜZ ${ueberbauungsziffer.ist.toFixed(2)}${ueberbauungsziffer.soll !== undefined ? (ueberbauungsziffer.conforming === false ? ' ✗' : ' ✓') : ''}`
          : '';
        const hoeheNote = gebaeudehoehe
          ? ` · Höhe ${gebaeudehoehe.ist.toFixed(2)} m${gebaeudehoehe.soll !== undefined ? (gebaeudehoehe.conforming ? ' ✓' : ' ✗') : ''}`
          : '';
        const fassadeNote = fassadenhoehe
          ? ` · Fassade ${fassadenhoehe.ist.toFixed(2)} m${fassadenhoehe.soll !== undefined ? (fassadenhoehe.conforming === false ? ' ✗' : ' ✓') : ''}`
          : '';
        const raumhoehenNote =
          raeume.length > 0
            ? ` · Raumhöhen ${raeume.length - raumhoehenNonConformingCount}/${raeume.length} ≥ ${LICHTE_HOEHE_THRESHOLD_M.toFixed(2)} m${raumhoehenConforming ? ' ✓' : ' ✗'}`
            : unresolvedHeights > 0
              ? ` (${unresolvedHeights} Raum/Räume ohne auswertbare Höhe)`
              : '';
        const grenzabstandNote = grenzabstand
          ? ` · Grenzabstand${grenzabstand.conforming ? ' ✓' : ' ✗'}`
          : '';

        const allConforming = geschosszahlConforming
          && (ausnuetzung?.conforming ?? true)
          && (baumassenziffer?.conforming ?? true)
          && (ueberbauungsziffer?.conforming ?? true)
          && (gebaeudeabstand?.conforming ?? true)
          && (gruenflaechenziffer?.conforming ?? true)
          && (gebaeudehoehe?.conforming ?? true)
          && (fassadenhoehe?.conforming ?? true)
          && (giebelfassade?.conforming ?? true)
          && (kleinbauten?.every((k) => k.conforming) ?? true)
          && raumhoehenConforming
          && (grenzabstand?.conforming ?? true)
          && geschossgrenzen.every((g) => g.conforming !== false);

        if (allConforming) {
          toast.success(
            `${actualCount} von ${zulaessigeVollgeschosse} Geschossen${excludedNote}${ausnuetzungNote}${bmzNote}${uzNote}${hoeheNote}${fassadeNote}${raumhoehenNote}${grenzabstandNote}. Alles konform.`,
          );
          return;
        }

        if (!renderer) {
          toast.error(`Prüfung abgeschlossen${ausnuetzungNote}${bmzNote}${uzNote}${hoeheNote}${fassadeNote}${raumhoehenNote}${grenzabstandNote}. Renderer nicht verfügbar — BCF-Report übersprungen.`);
          return;
        }

        const camera = renderer.getCamera();
        const cameraState: ViewerCameraState = {
          position: camera.getPosition(),
          target: camera.getTarget(),
          up: camera.getUp(),
          fov: camera.getFOV(),
          isOrthographic: false,
        };
        const snapshot = (await captureSnapshot()) ?? undefined;

        const nonConformingRaeume = raeume.filter((r) => compliance.raumConformance.get(r.guid) === false);
        const conformingRaeume = raeume.filter((r) => compliance.raumConformance.get(r.guid) !== false);

        const redGuids = [
          ...excessStoreys.flatMap((s) => s.elementIds.map((elId) => {
            const store = modelStores.find((m) => m.modelId === s.modelId)!.store;
            return store.entities.getGlobalId(elId);
          })),
          ...nonConformingRaeume.map((r) => r.guid),
        ];
        const greenGuids = [
          ...allowedStoreys.flatMap((s) => s.elementIds.map((elId) => {
            const store = modelStores.find((m) => m.modelId === s.modelId)!.store;
            return store.entities.getGlobalId(elId);
          })),
          ...conformingRaeume.map((r) => r.guid),
        ];

        const viewpoint = createViewpoint({
          camera: cameraState,
          snapshot,
          selectedGuids: redGuids.length > 0 ? redGuids : undefined,
          coloredGuids: [
            { color: RED_ARGB, guids: redGuids },
            { color: GREEN_ARGB, guids: greenGuids },
          ],
        });

        const violations: string[] = [];
        if (!geschosszahlConforming) violations.push('Geschosszahl überschritten');
        if (ausnuetzung?.conforming === false) violations.push('Ausnützungsziffer überschritten');
        if (baumassenziffer?.conforming === false) violations.push('Baumassenziffer überschritten');
        if (ueberbauungsziffer?.conforming === false) violations.push('Überbauungsziffer überschritten');
        if (gebaeudehoehe?.conforming === false) violations.push('Gebäudehöhe überschritten');
        if (fassadenhoehe?.conforming === false) violations.push('Fassadenhöhe überschritten');
        if (!raumhoehenConforming) violations.push(`${nonConformingRaeume.length} Raumhöhe(n) unter ${LICHTE_HOEHE_THRESHOLD_M.toFixed(2)} m`);
        if (grenzabstand && !grenzabstand.conforming) violations.push('Grenzabstand unterschritten');
        for (const g of geschossgrenzen) if (g.conforming === false) violations.push(`${g.label} überschritten`);

        const project = createBCFProject({ name: 'Baurecht-Prüfung' });
        const topic = createBCFTopic({
          title: violations.join(', ') || 'Baurecht-Prüfung',
          description: [
            `Adresse: ${input.adresse}`,
            input.zone ? `Zone: ${input.zone}` : null,
            '',
            `Geschosszahl: ${actualCount} von ${zulaessigeVollgeschosse} zulässig${excludedNote}${geschosszahlConforming ? ' (konform)' : ` — ${excessCount} zu viel`}`,
            ausnuetzung
              ? `Ausnützungsziffer: ${ausnuetzung.ist.toFixed(2)} (${totalFlaeche.toFixed(1)} m² / ${ausnuetzung.grundstuecksflaeche.toFixed(1)} m²)${ausnuetzung.soll !== undefined ? ` von ${ausnuetzung.soll.toFixed(2)} zulässig${ausnuetzung.conforming ? ' (konform)' : ' — überschritten'}` : ''}`
              : null,
            baumassenziffer
              ? `Baumassenziffer: ${baumassenziffer.ist.toFixed(2)} m³/m² (${baumassenziffer.volumen.toFixed(0)} m³ / ${baumassenziffer.grundstuecksflaeche.toFixed(1)} m²)${baumassenziffer.soll !== undefined ? ` von ${baumassenziffer.soll.toFixed(2)} zulässig${baumassenziffer.conforming === false ? ' — überschritten' : ' (konform)'}` : ''} — Näherung aus der Geometrie`
              : null,
            gebaeudehoehe
              ? `Gebäudehöhe: ${gebaeudehoehe.ist.toFixed(2)} m${gebaeudehoehe.soll !== undefined ? ` von ${gebaeudehoehe.soll.toFixed(2)} m zulässig${gebaeudehoehe.conforming ? ' (konform)' : ' — überschritten'}` : ''}`
              : null,
            fassadenhoehe
              ? `Fassadenhöhe (§ 278 PBG): ${fassadenhoehe.ist.toFixed(2)} m${fassadenhoehe.soll !== undefined ? ` von ${fassadenhoehe.soll.toFixed(2)} m zulässig${fassadenhoehe.conforming === false ? ' — überschritten' : ' (konform)'}` : ''}${fassadenhoehe.attikaZuschlagMoeglich ? ' — nur zulässig, wenn die Überschreitung ein fassadenbündiges Attikageschoss ist (+3.3 m, § 280 Abs. 2 PBG)' : ''}`
              : null,
            raeume.length > 0
              ? `Raumhöhen: ${raeume.length - nonConformingRaeume.length} von ${raeume.length} Räumen ≥ ${LICHTE_HOEHE_THRESHOLD_M.toFixed(2)} m${raumhoehenConforming ? ' (konform)' : ` — ${nonConformingRaeume.length} zu niedrig`}`
              : null,
            grenzabstand
              ? `Grenzabstand: Hauptwohnseite ${grenzabstand.hauptwohnseite ? `${grenzabstand.hauptwohnseite.label} (${grenzabstand.hauptwohnseite.distance.toFixed(2)} m ≥ ${grenzabstand.grossSoll.toFixed(2)} m)` : `KEINE — kein Nachbar erfüllt ${grenzabstand.grossSoll.toFixed(2)} m`}${grenzabstand.conforming ? ' (konform)' : ' — verletzt'}`
              : null,
            ...geschossgrenzen.map((g) => {
              const zahl = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
              const einheit = g.einheit ? ` ${g.einheit}` : '';
              return `${g.label}: ${zahl(g.ist)}${einheit}${g.soll !== undefined ? ` von ${zahl(g.soll)}${einheit} zulässig${g.conforming === false ? ' — überschritten' : ' (konform)'}` : ' (gemessen, kein Grenzwert)'}`;
            }),
            ...geschossHinweise,
            input.rechtsgrundlage ? `Rechtsgrundlage: ${input.rechtsgrundlage}` : null,
            excessStoreys.length > 0 ? '' : null,
            excessStoreys.length > 0 ? 'Überzählige Geschosse:' : null,
            ...excessStoreys.map((s) => `- ${s.name} (Elevation ${s.elevation.toFixed(2)} m)`),
            nonConformingRaeume.length > 0 ? '' : null,
            nonConformingRaeume.length > 0 ? 'Räume unter der Mindesthöhe:' : null,
            ...nonConformingRaeume.map((r) => `- ${r.name}: ${r.heightMeters.toFixed(2)} m`),
            grenzabstand && grenzabstand.andereSeiten.some((s) => !s.conforming) ? '' : null,
            grenzabstand && grenzabstand.andereSeiten.some((s) => !s.conforming) ? `Seiten unter dem kleinen Grenzabstand (${grenzabstand.kleinSoll.toFixed(2)} m):` : null,
            ...(grenzabstand?.andereSeiten ?? []).filter((s) => !s.conforming).map((s) => `- ${s.label}: ${s.distance.toFixed(2)} m`),
          ].filter((line): line is string => line !== null).join('\n'),
          author: 'IFC-Lite Baurecht-Prüfung',
          topicType: 'Issue',
          topicStatus: 'Open',
        });
        addTopicToProject(project, topic);
        addViewpointToTopic(topic, viewpoint);

        const blob = await writeBCF(project);
        useBaurechtCheckGraphStore.getState().setBcf(blob, 'Baurecht-Verstoss');

        toast.success(`${violations.join(', ')}. BCF-Report bereit zum Download.`);
      } catch (err) {
        console.error('[baurecht-check] failed', err);
        const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
        toast.error(`Baurecht-Prüfung fehlgeschlagen: ${message}`);
      } finally {
        setIsRunning(false);
      }
    },
    [isRunning, captureSnapshot],
  );

  return { runBaurechtCheck, isRunning };
}
