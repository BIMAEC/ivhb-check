/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Überlagernde Festlegungen der Nutzungsplanung (GIS-ZH, WFS `ogd-0155`, `ogd-0021`): Gestaltungspläne, Arealüberbauungen,
 * Quartierpläne, Kernzonenpläne mit Baubegrenzungs-, Mantel- und Pflichtbaulinien.
 *
 * Der **Baubereich** (IVHB 7.4, § 7 ABV) wird in einem solchen Nutzungsplan festgelegt und geht den Abstandsvorschriften
 * und Baulinien vor. Die offenen Daten enthalten die Perimeter und Linien, aber nicht die Baubereiche selbst: sie lassen
 * sich nicht gegen das Gebäude prüfen. Das Ergebnis ist deshalb ein **Hinweis**: Liegt die Parzelle in einem solchen
 * Perimeter oder neben solchen Linien, sind Grenzabstand, Gebäudeabstand und Baulinien mit Vorbehalt zu lesen.
 */

import type { Pt } from './grenzabstand-geometry';

export const UEBERLAGERUNGEN_WFS_URL = 'https://maps.zh.ch/wfs/OGDZHWFS';
export const UEBERLAGERUNG_FLAECHEN_LAYERS = ['ms:ogd-0155_arv_basis_np_ul_flaeche_f', 'ms:ogd-0021_arv_basis_np_ul_qp_f'] as const;
export const UEBERLAGERUNG_LINIEN_LAYER = 'ms:ogd-0155_arv_basis_np_ul_linie_l';

export type UeberlagerungArt = 'gestaltungsplan' | 'quartierplan' | 'arealueberbauung' | 'kernzonenplan' | 'baubegrenzungslinie';

export interface Ueberlagerung {
  art: UeberlagerungArt;
  /** Name as the municipality gives it. */
  bezeichnung: string;
  gemeinde?: string;
  /** `flaeche`: the parcel lies in it; `linie`: a line runs through or near the parcel. */
  form: 'flaeche' | 'linie';
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** The kind of an overlaying feature from its names, or `undefined` for the ones that say nothing about building areas. */
export function ueberlagerungArtVon(namen: string): UeberlagerungArt | undefined {
  const n = namen.toLowerCase();
  if (/baubegrenzungslin|mantellin|pflichtbaulin|baulinie/.test(n)) return 'baubegrenzungslinie';
  if (/gestaltungsplan/.test(n)) return 'gestaltungsplan';
  if (/quartierplan/.test(n)) return 'quartierplan';
  if (/arealüberbauung|arealueberbauung/.test(n)) return 'arealueberbauung';
  if (/kernzonenplan/.test(n)) return 'kernzonenplan';
  return undefined;
}

interface WfsFeature {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: Record<string, unknown>;
}

function ringe(geometry: WfsFeature['geometry']): Pt[][][] {
  if (!geometry || !Array.isArray(geometry.coordinates)) return [];
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  return (polys as number[][][][]).map((poly) => poly.map((ring) => ring.map((c): Pt => [c[0], c[1]]))).filter((p) => p.length > 0 && p[0].length >= 3);
}

function linien(geometry: WfsFeature['geometry']): Pt[][] {
  if (!geometry || !Array.isArray(geometry.coordinates)) return [];
  const teile = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
  return (teile as number[][][]).map((t) => t.map((c): Pt => [c[0], c[1]])).filter((t) => t.length >= 2);
}

function imRing(p: Pt, ring: readonly Pt[]): boolean {
  let innen = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) innen = !innen;
  }
  return innen;
}

/** Whether a polygon and the parcel share area: a vertex of one lies in the other, or the middle of the parcel lies in the polygon. */
function ueberdecken(parzelle: readonly Pt[], polygon: readonly Pt[]): boolean {
  const mitte: Pt = [parzelle.reduce((s, p) => s + p[0], 0) / parzelle.length, parzelle.reduce((s, p) => s + p[1], 0) / parzelle.length];
  return imRing(mitte, polygon) || parzelle.some((p) => imRing(p, polygon)) || polygon.some((p) => imRing(p, parzelle));
}

function abstandPunktStrecke(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** The overlaying features that concern the parcel: areas that cover it and lines within `naheM` of it. */
export function ueberlagerungenDerParzelle(
  parzelle: readonly Pt[],
  flaechenFeatures: readonly WfsFeature[],
  linienFeatures: readonly WfsFeature[],
  naheM = 15,
): Ueberlagerung[] {
  const out: Ueberlagerung[] = [];
  const bekannt = new Set<string>();
  const merke = (u: Ueberlagerung) => {
    const k = `${u.form}|${u.art}|${u.bezeichnung}`;
    if (bekannt.has(k)) return;
    bekannt.add(k);
    out.push(u);
  };
  const namenVon = (p: Record<string, unknown>) =>
    [p.typ_gde_bezeichnung, p.typ_zh_bezeichnung, p.typ_gde_beschreibung, p.bezeichnung_gde, p.gestaltungsplanart, p.bezeichnung_gemeinde].map(text).filter(Boolean);
  for (const f of flaechenFeatures) {
    const p = f.properties ?? {};
    const namen = namenVon(p);
    const art = ueberlagerungArtVon(namen.join(' '));
    if (!art || art === 'baubegrenzungslinie') continue;
    if (!ringe(f.geometry).some((poly) => ueberdecken(parzelle, poly[0]))) continue;
    merke({ art, bezeichnung: namen[0] ?? art, gemeinde: text(p.typ_gemeindename) || text(p.gemeindename) || undefined, form: 'flaeche' });
  }
  for (const f of linienFeatures) {
    const p = f.properties ?? {};
    const namen = namenVon(p);
    const art = ueberlagerungArtVon(namen.join(' '));
    if (art !== 'baubegrenzungslinie') continue;
    const nahe = linien(f.geometry).some((l) => {
      for (let i = 0; i + 1 < l.length; i++) {
        if (parzelle.some((q) => abstandPunktStrecke(q, l[i], l[i + 1]) <= naheM)) return true;
        if (imRing(l[i], parzelle)) return true;
      }
      return false;
    });
    if (nahe) merke({ art, bezeichnung: namen[0] ?? 'Baubegrenzungslinie', gemeinde: text(p.typ_gemeindename) || undefined, form: 'linie' });
  }
  return out;
}

/** The German note for the panel, or `undefined` when nothing concerns the parcel. */
export function ueberlagerungenHinweis(funde: readonly Ueberlagerung[]): string | undefined {
  if (funde.length === 0) return undefined;
  const flaechen = funde.filter((f) => f.form === 'flaeche');
  const lin = funde.filter((f) => f.form === 'linie');
  const teile: string[] = [];
  if (flaechen.length > 0) teile.push(`Die Parzelle liegt in ${flaechen.map((f) => `«${f.bezeichnung}»`).join(', ')}`);
  if (lin.length > 0) teile.push(`${teile.length > 0 ? 'in der Nähe verlaufen' : 'In der Nähe der Parzelle verlaufen'} ${lin.map((f) => `«${f.bezeichnung}»`).join(', ')}`);
  return `${teile.join('; ')}. Ein Baubereich (IVHB 7.4) oder solche Linien können Abstände und Baulinien ersetzen; die offenen Daten enthalten sie nicht als Fläche, geprüft wird dagegen nicht: Grenzabstand, Gebäudeabstand und Baulinien mit Vorbehalt lesen.`;
}

// ── WFS ────────────────────────────────────────────────────────────────────

export interface UeberlagerungOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

async function holeFeatures(layer: string, bbox: [number, number, number, number], options: UeberlagerungOptions): Promise<WfsFeature[] | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const params = new URLSearchParams({
    SERVICE: 'WFS',
    VERSION: '2.0.0',
    REQUEST: 'GetFeature',
    TYPENAMES: layer,
    OUTPUTFORMAT: 'application/json',
    SRSNAME: 'urn:ogc:def:crs:EPSG::2056',
    BBOX: `${bbox.join(',')},urn:ogc:def:crs:EPSG::2056`,
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);
  try {
    const resp = await fetchImpl(`${UEBERLAGERUNGEN_WFS_URL}?${params}`, { signal: controller.signal });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { features?: WfsFeature[] };
    return Array.isArray(data.features) ? data.features : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onAbort);
  }
}

/** Overlaying features of the parcel `parzelle` (LV95); `[]` where there are none or the service fails (a hint only, never blocks). */
export async function fetchUeberlagerungen(parzelle: readonly Pt[], options: UeberlagerungOptions = {}): Promise<Ueberlagerung[]> {
  if (parzelle.length < 3) return [];
  const xs = parzelle.map((p) => p[0]);
  const ys = parzelle.map((p) => p[1]);
  const bbox: [number, number, number, number] = [Math.min(...xs) - 15, Math.min(...ys) - 15, Math.max(...xs) + 15, Math.max(...ys) + 15];
  const [fl1, fl2, li] = await Promise.all([
    holeFeatures(UEBERLAGERUNG_FLAECHEN_LAYERS[0], bbox, options),
    holeFeatures(UEBERLAGERUNG_FLAECHEN_LAYERS[1], bbox, options),
    holeFeatures(UEBERLAGERUNG_LINIEN_LAYER, bbox, options),
  ]);
  return ueberlagerungenDerParzelle(parzelle, [...(fl1 ?? []), ...(fl2 ?? [])], li ?? []);
}
