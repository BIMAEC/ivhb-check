/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Auto-fetches the Grenzabstand check's parcel GeoJSON (target parcel +
 * neighbors) from the public geo.admin.ch REST API, so the user no longer
 * has to paste it in by hand (`BaurechtCheckDialog.tsx`'s "automatisch
 * laden" button). Same live-verified endpoint the plan file documents:
 * `ch.kantone.cadastralwebmap-farbe`, a federal aggregation of every
 * canton's own cadastral WMS, reachable with plain CORS `fetch()` (no
 * server proxy needed, same as the existing Open-Meteo terrain calls).
 *
 * Geometry comes back already in LV95 (EPSG:2056) metres — no reprojection
 * needed for the parcel rings themselves. Only the search point (the
 * model's georeferenced anchor origin) needs a `reprojectPointToLv95` hop,
 * done by the caller (`BaurechtCheckDialog.tsx`) before calling in here.
 */

const IDENTIFY_URL = 'https://api3.geo.admin.ch/rest/services/ech/MapServer/identify';
const CADASTRAL_LAYER = 'ch.kantone.cadastralwebmap-farbe';

/** Fixed search radius (metres) around the anchor point for the neighbor
 *  lookup — deliberately NOT the target parcel's own bounding box: a live
 *  test against an elongated/large real parcel showed that approach pulls
 *  in dozens of unrelated parcels far from the building. A fixed buffer
 *  around the point stays bounded regardless of the target parcel's own
 *  shape or size. */
export const CADASTRAL_NEIGHBOR_BUFFER_M = 30;

import { fetchParcelByEgrid, type EgridParcel } from './egrid-fetch';
import { pointSegmentDistance, ringToSegments, type Pt } from './grenzabstand-geometry';

export interface RawCadastralParcel {
  egrid?: string;
  label?: string;
  geometry: { type: string; coordinates: unknown };
}

interface IdentifyResultFeature {
  properties?: { egris_egrid?: unknown; number?: unknown; ak?: unknown };
  geometry?: { type?: unknown; coordinates?: unknown };
}

function toRawParcel(feature: IdentifyResultFeature): RawCadastralParcel | null {
  const geometry = feature.geometry;
  if (
    typeof geometry !== 'object' || geometry === null
    || typeof geometry.type !== 'string' || geometry.coordinates === undefined
  ) {
    return null;
  }
  const props = feature.properties ?? {};
  const egrid = typeof props.egris_egrid === 'string' ? props.egris_egrid : undefined;
  const number = typeof props.number === 'string' ? props.number : undefined;
  const canton = typeof props.ak === 'string' ? props.ak : undefined;
  const label = number ? (canton ? `${canton} ${number}` : number) : undefined;
  return { egrid, label, geometry: { type: geometry.type, coordinates: geometry.coordinates } };
}

async function fetchIdentify(params: Record<string, string>): Promise<RawCadastralParcel[]> {
  const url = `${IDENTIFY_URL}?${new URLSearchParams({ ...params, layers: `all:${CADASTRAL_LAYER}`, geometryFormat: 'geojson', sr: '2056' })}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const parcels: RawCadastralParcel[] = [];
    for (const feature of results as IdentifyResultFeature[]) {
      const parcel = toRawParcel(feature);
      if (parcel) parcels.push(parcel);
    }
    return parcels;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Point-in-polygon query (`tolerance=0`, no `mapExtent`/`imageDisplay` needed
 *  at that tolerance) — returns the ONE parcel containing the point, or
 *  `null` when there's no cadastral coverage there (a clean, empty
 *  `{"results": []}`, live-verified, not an error). */
async function queryParcelAtPoint(e: number, n: number): Promise<RawCadastralParcel | null> {
  const parcels = await fetchIdentify({
    geometryType: 'esriGeometryPoint',
    geometry: `${e},${n}`,
    tolerance: '0',
  });
  return parcels[0] ?? null;
}

/** Envelope query around a fixed buffer centered on the point — returns the
 *  target parcel again (deduplicated by the caller) plus every neighbor
 *  whose polygon falls inside that buffered box. */
async function queryParcelsInEnvelope(e: number, n: number, bufferM: number): Promise<RawCadastralParcel[]> {
  return fetchIdentify({
    geometryType: 'esriGeometryEnvelope',
    geometry: `${e - bufferM},${n - bufferM},${e + bufferM},${n + bufferM}`,
    tolerance: '0',
  });
}

/** Distance (m) up to which two parcel outlines count as touching: the cadastral outlines of neighbours share their boundary, the tolerance only absorbs rounding. */
export const ANGRENZEND_TOLERANZ_M = 0.5;

/** The outer rings of a Polygon / MultiPolygon geometry. */
function aussenringe(geometry: { type: string; coordinates: unknown }): Pt[][] {
  const toRing = (r: unknown): Pt[] | null =>
    Array.isArray(r) && r.length >= 3 && r.every((p) => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number')
      ? (r as number[][]).map((p) => [p[0], p[1]] as Pt)
      : null;
  if (!Array.isArray(geometry.coordinates)) return [];
  if (geometry.type === 'Polygon') {
    const r = toRing(geometry.coordinates[0]);
    return r ? [r] : [];
  }
  if (geometry.type === 'MultiPolygon') {
    return (geometry.coordinates as unknown[][]).map((poly) => toRing(poly[0])).filter((r): r is Pt[] => r !== null);
  }
  return [];
}

/** Whether two outlines touch (a vertex of one lies on the boundary of the other, within the tolerance). */
export function ringeGrenzenAn(a: readonly Pt[], b: readonly Pt[], toleranzM = ANGRENZEND_TOLERANZ_M): boolean {
  const beruehrt = (punkte: readonly Pt[], ring: readonly Pt[]): boolean => {
    const segmente = ringToSegments(ring as Pt[]);
    return punkte.some((p) => segmente.some(([s0, s1]) => pointSegmentDistance(p, s0, s1) <= toleranzM));
  };
  return beruehrt(a, b) || beruehrt(b, a);
}

/** Only the parcels that directly touch the target parcel: the Grenzabstand is measured to the neighbours, not to every parcel nearby. */
export function nurAngrenzende(target: RawCadastralParcel, candidates: readonly RawCadastralParcel[]): RawCadastralParcel[] {
  const zielRinge = aussenringe(target.geometry);
  return candidates.filter((c) => {
    if (c === target || (target.egrid && c.egrid === target.egrid)) return false;
    return aussenringe(c.geometry).some((r) => zielRinge.some((z) => ringeGrenzenAn(z, r)));
  });
}

/**
 * Builds the pretty-printed `FeatureCollection` JSON text for the parcel
 * textarea. Maps geo.admin.ch's raw property names to the exact ones
 * `parcel-geojson.ts`'s `parseParcelGeoJson` recognizes (`EGRID`/`egrid`,
 * `Nummer`/`label`, `is_target_parcel`) — geo.admin.ch's own `egris_egrid`
 * (lower snake_case) is NOT one of the aliases that parser checks, so it
 * must be remapped here rather than passed through. Pure function, no
 * network — trivially unit-testable.
 */
export function buildParcelGeoJsonText(target: RawCadastralParcel, neighbors: RawCadastralParcel[]): string {
  const featureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { is_target_parcel: true, egrid: target.egrid, label: target.label },
        geometry: target.geometry,
      },
      ...neighbors.map((n) => ({
        type: 'Feature',
        properties: { is_target_parcel: false, egrid: n.egrid, label: n.label },
        geometry: n.geometry,
      })),
    ],
  };
  return JSON.stringify(featureCollection, null, 2);
}

/**
 * Orchestrates the full lookup for one LV95 point: finds the containing
 * parcel, then the neighbors around it, deduplicates (the envelope query
 * always returns the target parcel again alongside its neighbors — live-
 * verified), and returns the ready-to-paste GeoJSON text.
 *
 * Throws (rather than returning `null`) with user-facing German messages —
 * same convention `parseParcelGeoJson` already uses, which the dialog's
 * existing catch/toast handling can reuse unchanged.
 */
export async function fetchParcelGeoJsonText(pointLv95: { e: number; n: number }): Promise<string> {
  let target: RawCadastralParcel | null;
  try {
    target = await queryParcelAtPoint(pointLv95.e, pointLv95.n);
  } catch (err) {
    throw new Error(`geo.admin.ch nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!target) {
    throw new Error(
      'Keine Katasterdaten an diesem Ort gefunden (evtl. keine Abdeckung für diesen Kanton) — bitte manuell einfügen.',
    );
  }

  let candidates: RawCadastralParcel[];
  try {
    candidates = await queryParcelsInEnvelope(pointLv95.e, pointLv95.n, CADASTRAL_NEIGHBOR_BUFFER_M);
  } catch (err) {
    throw new Error(`geo.admin.ch nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
  }
  const neighbors = nurAngrenzende(target, candidates);

  if (neighbors.length === 0) {
    throw new Error(
      `Keine angrenzenden Parzellen im ${CADASTRAL_NEIGHBOR_BUFFER_M} m-Umkreis gefunden — Grenzabstand kann so nicht geprüft werden. Bitte manuell ein grösseres Parzellen-GeoJSON einfügen.`,
    );
  }

  return buildParcelGeoJsonText(target, neighbors);
}

/** The target parcel of an EGRID lookup in the shape of a cadastre result. */
export function rawParcelOfEgrid(p: EgridParcel): RawCadastralParcel {
  return {
    egrid: p.egrid,
    label: p.nummer ? (p.kanton ? `${p.kanton} ${p.nummer}` : p.nummer) : undefined,
    geometry: { type: 'Polygon', coordinates: [p.ring] },
  };
}

/** The square around a parcel (centre and half edge in metres) in which its neighbours are searched: the parcel's extent plus the usual buffer. */
export function suchfeldUmParzelle(ring: readonly [number, number][]): { e: number; n: number; halbM: number } {
  const es = ring.map((p) => p[0]);
  const ns = ring.map((p) => p[1]);
  const e0 = Math.min(...es);
  const e1 = Math.max(...es);
  const n0 = Math.min(...ns);
  const n1 = Math.max(...ns);
  return { e: (e0 + e1) / 2, n: (n0 + n1) / 2, halbM: Math.max(e1 - e0, n1 - n0) / 2 + CADASTRAL_NEIGHBOR_BUFFER_M };
}

/**
 * The parcels for the check with the parcel of an EGRID as target (instead of the parcel under the model's
 * location): the EGRID names the parcel, the model's position is only compared with it afterwards (is the
 * building on it?). Throws German, user-facing messages.
 */
export async function fetchParcelGeoJsonTextForEgrid(egrid: string, bekannt?: EgridParcel): Promise<string> {
  const parcel = bekannt?.egrid === egrid ? bekannt : await fetchParcelByEgrid(egrid);
  const feld = suchfeldUmParzelle(parcel.ring);
  let candidates: RawCadastralParcel[];
  try {
    candidates = await queryParcelsInEnvelope(feld.e, feld.n, feld.halbM);
  } catch (err) {
    throw new Error(`geo.admin.ch nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
  }
  const neighbors = nurAngrenzende(rawParcelOfEgrid(parcel), candidates);
  if (neighbors.length === 0) {
    throw new Error(`Keine angrenzenden Parzellen von ${egrid} gefunden — Grenzabstand kann so nicht geprüft werden.`);
  }
  return buildParcelGeoJsonText(rawParcelOfEgrid(parcel), neighbors);
}
