/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Baulinien (IVHB Anhang 1, Ziffer 7.3) from the cantonal geodata (GIS-ZH, WFS `ogd-0158`, the
 * «Abstandslinien»: communal and cantonal Verkehrsbaulinien in force) and the check of the building
 * footprint against them.
 *
 * A Baulinie is a line, not a number: it limits where a building may stand. The attribute
 * `wirksamkeit` names the side of the line it acts on («rechts» / «links» as seen along the line,
 * «beidseitig»); the building must stay off that side. (Checked on the data: at Verkehrsbaulinien the
 * road axis lies on the side the line acts on, i.e. the side with the building ban.) So the check is
 * geometry against geometry and does not go through the Soll-Graph of the Baurechtsbot.
 *
 * The ban holds in the strip between the line and the opposite line of the road, not on the whole half-plane.
 * A violation is therefore reported only where the footprint crosses the line and reaches the banned side,
 * or lies wholly in the strip near the line (an opposite line facing it, up to `STREIFEN_MAX_ABSTAND_M`).
 * Lines acting towards the building from farther away, or duplicates of a line for the other side, are no
 * violation.
 *
 * The same service carries the other lines that limit building: the Waldabstandslinie and the Waldgrenze, the
 * Gewässerabstandslinie, and, as an area, the Gewässerraum (federal law, Art. 41a ff. GSchV). They have the same
 * structure and are checked the same way; the Gewässerraum, a polygon, must not be overlapped by the footprint.
 *
 * Only the Canton of Zurich is covered; outside it the service returns nothing and the result is
 * `null`. Municipal exceptions (Baubereich, Näherbaurecht, Unterschreitung nach § 100 PBG, Ausnahmen im
 * Gewässerraum) are not known here: a flagged line is a hint to examine, not a refusal.
 */

import { pointSegmentDistance, ringToSegments, type Pt } from './grenzabstand-geometry';

export const BAULINIEN_WFS_URL = 'https://maps.zh.ch/wfs/OGDZHWFS';
export const BAULINIEN_LAYER = 'ms:ogd-0158_arv_basis_abstandslinie_baulinie_l';
export const BAULINIEN_SOURCE_LABEL = 'Baulinien und Abstandslinien (GIS-ZH, WFS)';

export type LinienKategorie = 'baulinie' | 'wald' | 'waldgrenze' | 'gewaesser' | 'gewaesserraum';

/** The layers of the service asked for, with the name given where a feature carries none. */
export const ABSTANDSLAYER: readonly { layer: string; kategorie: LinienKategorie; art: string }[] = [
  { layer: BAULINIEN_LAYER, kategorie: 'baulinie', art: 'Baulinie' },
  { layer: 'ms:ogd-0152_arv_basis_abstandslinie_wald_l', kategorie: 'wald', art: 'Waldabstandslinie' },
  { layer: 'ms:ogd-0150_arv_basis_abstandslinie_waldgrenze_l', kategorie: 'waldgrenze', art: 'Waldgrenze' },
  { layer: 'ms:ogd-0153_arv_basis_abstandslinie_gewaesser_l', kategorie: 'gewaesser', art: 'Gewässerabstandslinie' },
  { layer: 'ms:ogd-0185_arv_basis_gewaesserraum_f', kategorie: 'gewaesserraum', art: 'Gewässerraum' },
];

/** A footprint reaching this far (m) over the line is not counted: modelling and survey noise. */
export const BAULINIE_TOLERANZ_M = 0.05;
/** Lines farther than this (m) from the building are not reported. */
export const BAULINIE_BERICHT_M = 25;
/** Two lines facing each other with the ban count as the two sides of one strip when no farther apart than this (m). */
export const GEGENLINIE_MAX_M = 80;
/** A footprint not touching the line counts as within the ban strip only up to this far (m) from it. */
export const STREIFEN_MAX_ABSTAND_M = 10;
/** The area searched around the parcel, metres. */
const SUCHRAND_M = 30;

export type Wirksamkeit = 'rechts' | 'links' | 'beidseitig';

export interface Baulinie {
  /** Kind as the service names it, e.g. `Baulinie.Verkehr`. */
  art: string;
  kategorie: LinienKategorie;
  /** Side of the line with the building ban; `undefined` when the service names none. */
  wirksamkeit?: Wirksamkeit;
  gemeinde?: string;
  /** Link to the legal document (Baulinienplan). */
  dokument?: string;
  /** The line, LV95; of an area its outer ring. */
  punkte: Pt[];
  /** Of an area (Gewässerraum): all its rings, the outer one first, then holes. */
  flaeche?: Pt[][];
}

export interface BaulinienBefund {
  linie: Baulinie;
  /** Shortest distance between the footprint and the line, m (0 where they touch). */
  abstand: number;
  schneidet: boolean;
  /** How far the footprint reaches onto the side with the building ban, m; 0 when it does not. */
  eindringtiefe: number;
  verletzt: boolean;
}

// ── Geometry ───────────────────────────────────────────────────────────────

function segmenteSchneiden(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const orient = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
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

/**
 * Side of the polyline `punkte` a point lies on, with its distance: only from segments the point projects
 * onto (a line's end gives no side). `undefined` when it projects onto none.
 */
function seiteVon(p: Pt, punkte: readonly Pt[]): { seite: 'links' | 'rechts'; abstand: number } | undefined {
  let best: { seite: 'links' | 'rechts'; abstand: number } | undefined;
  for (let i = 0; i + 1 < punkte.length; i++) {
    const a = punkte[i];
    const b = punkte[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-12) continue;
    const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq;
    if (t < 0 || t > 1) continue;
    const abstand = Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    if (best && abstand >= best.abstand) continue;
    // x east, y north: a positive cross product puts the point on the left of the direction a→b.
    best = { seite: dx * (p[1] - a[1]) - dy * (p[0] - a[0]) > 0 ? 'links' : 'rechts', abstand };
  }
  return best;
}

const einseitig = (l: Baulinie): l is Baulinie & { wirksamkeit: 'rechts' | 'links' } => l.wirksamkeit === 'rechts' || l.wirksamkeit === 'links';

/** About ten points along a line, to ask where it stands against another one. */
function proben(l: Baulinie): Pt[] {
  const schritt = Math.max(1, Math.floor(l.punkte.length / 10));
  return l.punkte.filter((_, i) => i % schritt === 0);
}

/** Whether `p` lies on the side of `l` with the building ban, and how far from it; `undefined` where it has no side. */
function bauverbotsseite(p: Pt, l: Baulinie & { wirksamkeit: 'rechts' | 'links' }): { auf: boolean; abstand: number } | undefined {
  const s = seiteVon(p, l.punkte);
  return s ? { auf: s.seite === l.wirksamkeit, abstand: s.abstand } : undefined;
}

/**
 * The building ban of a Verkehrsbaulinie holds in the strip between it and the line on the other side of
 * the road, whose ban faces back: its partner. Beyond the partner the half-plane of the ban side says nothing.
 */
function gegenlinien(linie: Baulinie & { wirksamkeit: 'rechts' | 'links' }, alle: readonly Baulinie[]): (Baulinie & { wirksamkeit: 'rechts' | 'links' })[] {
  const meineProben = proben(linie);
  return alle.filter((andere): andere is Baulinie & { wirksamkeit: 'rechts' | 'links' } => {
    if (andere === linie || andere.kategorie !== linie.kategorie || !einseitig(andere) || andere.punkte.length < 2) return false;
    const zugewandt = (von: Pt[], zu: Baulinie & { wirksamkeit: 'rechts' | 'links' }) =>
      von.some((p) => {
        const s = bauverbotsseite(p, zu);
        return s !== undefined && s.auf && s.abstand <= GEGENLINIE_MAX_M;
      });
    return zugewandt(meineProben, andere) && zugewandt(proben(andere), linie);
  });
}

function imPolygon(p: Pt, ringe: readonly Pt[][]): boolean {
  return imRing(p, ringe[0]) && !ringe.slice(1).some((loch) => imRing(p, loch));
}

/** An area the footprint must not overlap (Gewässerraum): the depth it reaches into it, in metres. */
function pruefeFlaeche(hull: readonly Pt[], kanten: [Pt, Pt][], linie: Baulinie): BaulinienBefund {
  const ringe = linie.flaeche ?? [];
  const randSegmente = ringe.flatMap((r) => ringToSegments([...r]));
  const zumRand = (p: Pt) => Math.min(...randSegmente.map(([a, b]) => pointSegmentDistance(p, a, b)));
  let eindringtiefe = 0;
  let schneidet = false;
  for (const v of hull) if (imPolygon(v, ringe)) eindringtiefe = Math.max(eindringtiefe, zumRand(v));
  for (const r of ringe) {
    for (const p of r) {
      if (imRing(p, hull)) eindringtiefe = Math.max(eindringtiefe, Math.min(...kanten.map(([a, b]) => pointSegmentDistance(p, a, b))));
    }
  }
  for (const [a, b] of kanten) for (const [c, d] of randSegmente) if (segmenteSchneiden(a, b, c, d)) schneidet = true;
  let abstand = 0;
  if (eindringtiefe === 0 && !schneidet) {
    abstand = Math.min(
      ...hull.map((v) => zumRand(v)),
      ...ringe.flatMap((r) => r.map((p) => Math.min(...kanten.map(([a, b]) => pointSegmentDistance(p, a, b))))),
    );
  }
  const verletzt = eindringtiefe > BAULINIE_TOLERANZ_M || (schneidet && eindringtiefe === 0);
  return { linie, abstand, schneidet, eindringtiefe: verletzt ? eindringtiefe : 0, verletzt };
}

/** Footprint `hull` (LV95) against each line. */
export function pruefeBaulinien(hull: readonly Pt[], linien: readonly Baulinie[]): BaulinienBefund[] {
  if (hull.length < 3) return [];
  const kanten = ringToSegments([...hull]);
  return linien
    .filter((l) => l.punkte.length >= 2)
    .map((linie) => {
      if (linie.flaeche) return pruefeFlaeche(hull, kanten, linie);
      let schneidet = false;
      let abstand = Infinity;
      for (let i = 0; i + 1 < linie.punkte.length; i++) {
        const c = linie.punkte[i];
        const d = linie.punkte[i + 1];
        for (const [a, b] of kanten) {
          if (segmenteSchneiden(a, b, c, d)) schneidet = true;
          abstand = Math.min(abstand, pointSegmentDistance(a, c, d), pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b));
        }
      }
      // A line lying wholly inside the footprint touches no edge but is not at a distance either.
      if (!schneidet && linie.punkte.some((p) => imRing(p, hull))) abstand = 0;
      if (schneidet) abstand = 0;

      // One-sided line. Only what is shown can be told apart from noise:
      //  - the footprint crosses the line and reaches the side with the ban: a violation;
      //  - the footprint lies wholly on that side, not farther than `STREIFEN_MAX_ABSTAND_M` from the line, and
      //    an opposite line facing it shows that the point lies in the strip between the two.
      // A building elsewhere on the ban side (half-plane) is not taken for a violation: the ban ends where the
      // strip ends, which the lines alone do not always show.
      let eindringtiefe = 0;
      let verletzt = false;
      let seitenGeprueft = false;
      if (einseitig(linie)) {
        const partner = gegenlinien(linie, linien);
        let tiefeImStreifen = 0;
        for (const v of hull) {
          const s = bauverbotsseite(v, linie);
          if (!s) continue;
          seitenGeprueft = true;
          if (!s.auf) continue;
          eindringtiefe = Math.max(eindringtiefe, s.abstand);
          const beiPartnern = partner.map((g) => bauverbotsseite(v, g)).filter((x): x is { auf: boolean; abstand: number } => x !== undefined);
          if (beiPartnern.length > 0 && beiPartnern.every((x) => x.auf)) tiefeImStreifen = Math.max(tiefeImStreifen, s.abstand);
        }
        verletzt = schneidet
          ? eindringtiefe > BAULINIE_TOLERANZ_M
          : tiefeImStreifen > BAULINIE_TOLERANZ_M && abstand <= STREIFEN_MAX_ABSTAND_M;
        if (!verletzt) eindringtiefe = 0;
      }
      // Both sides (or none named), or a line whose end lies within the footprint so that no side can be told:
      // the footprint must not cross it.
      if (!einseitig(linie) || !seitenGeprueft) verletzt = schneidet;
      return { linie, abstand, schneidet, eindringtiefe, verletzt };
    });
}

export interface BaulinienZusammenfassung {
  /** Lines to report: violated ones and those within `BAULINIE_BERICHT_M`, nearest first. */
  befunde: BaulinienBefund[];
  verletzt: boolean;
  /** Smallest distance to any line, m. */
  naechsterAbstand?: number;
}

export function fasseBaulinienZusammen(befunde: readonly BaulinienBefund[]): BaulinienZusammenfassung {
  const relevant = befunde
    .filter((b) => b.verletzt || b.abstand <= BAULINIE_BERICHT_M)
    .sort((a, b) => Number(b.verletzt) - Number(a.verletzt) || a.abstand - b.abstand);
  return {
    befunde: relevant,
    verletzt: relevant.some((b) => b.verletzt),
    naechsterAbstand: relevant.length > 0 ? Math.min(...relevant.map((b) => b.abstand)) : undefined,
  };
}

// ── WFS ────────────────────────────────────────────────────────────────────

interface WfsFeature {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: Record<string, unknown>;
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

function wirksamkeitVon(v: unknown): Wirksamkeit | undefined {
  const s = text(v).toLowerCase();
  return s === 'rechts' || s === 'links' || s === 'beidseitig' ? s : undefined;
}

function linienVon(geometry: WfsFeature['geometry']): Pt[][] {
  if (!geometry || !Array.isArray(geometry.coordinates)) return [];
  const teile =
    geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
  return (teile as number[][][])
    .map((teil) => teil.map((c): Pt => [c[0], c[1]]))
    .filter((teil) => teil.length >= 2);
}

/** The polygons of an area geometry, each as its rings (outer first). */
function flaechenVon(geometry: WfsFeature['geometry']): Pt[][][] {
  if (!geometry || !Array.isArray(geometry.coordinates)) return [];
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  return (polys as number[][][][])
    .map((poly) => poly.map((ring) => ring.map((c): Pt => [c[0], c[1]])))
    .filter((poly) => poly.length > 0 && poly[0].length >= 3);
}

/**
 * Lines and areas from a WFS GeoJSON answer; only legally effective ones (`inKraft`). `vorgabe` names the layer:
 * the category and the name given where a feature carries none (default: the Baulinien layer).
 */
export function parseBaulinien(
  features: readonly WfsFeature[],
  vorgabe: { kategorie: LinienKategorie; art: string } = { kategorie: 'baulinie', art: 'Baulinie' },
): Baulinie[] {
  const out: Baulinie[] = [];
  for (const f of features) {
    const p = f.properties ?? {};
    const status = text(p.rechtsstatus);
    if (status !== '' && status !== 'inKraft') continue;
    const gemeinsam = {
      kategorie: vorgabe.kategorie,
      wirksamkeit: wirksamkeitVon(p.wirksamkeit),
      gemeinde: text(p.gemeindename) || undefined,
      dokument: text(p.dokument) || undefined,
    };
    for (const punkte of linienVon(f.geometry)) out.push({ ...gemeinsam, art: text(p.typ_txt) || vorgabe.art, punkte });
    for (const ringe of flaechenVon(f.geometry)) {
      const name = text(p.gewaessername);
      out.push({ ...gemeinsam, art: name ? `${vorgabe.art} ${name}` : vorgabe.art, punkte: ringe[0], flaeche: ringe });
    }
  }
  return out;
}

export interface BaulinienQueryOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  noCache?: boolean;
}

const cache = new Map<string, Promise<Baulinie[] | null>>();

async function queryLayer(
  punkte: readonly Pt[],
  schicht: (typeof ABSTANDSLAYER)[number],
  options: BaulinienQueryOptions,
): Promise<Baulinie[] | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const xs = punkte.map((p) => p[0]);
  const ys = punkte.map((p) => p[1]);
  const params = new URLSearchParams({
    SERVICE: 'WFS',
    VERSION: '2.0.0',
    REQUEST: 'GetFeature',
    TYPENAMES: schicht.layer,
    OUTPUTFORMAT: 'application/json',
    SRSNAME: 'urn:ogc:def:crs:EPSG::2056',
    BBOX: `${Math.min(...xs) - SUCHRAND_M},${Math.min(...ys) - SUCHRAND_M},${Math.max(...xs) + SUCHRAND_M},${Math.max(...ys) + SUCHRAND_M},urn:ogc:def:crs:EPSG::2056`,
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);
  try {
    const resp = await fetchImpl(`${BAULINIEN_WFS_URL}?${params}`, { signal: controller.signal });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { features?: WfsFeature[] };
    return Array.isArray(data.features) ? parseBaulinien(data.features, schicht) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * All layers around the points. The Baulinien layer decides whether the service answered at all: without it the
 * result is `null`; another layer that fails is left out (it only adds lines).
 */
async function query(punkte: readonly Pt[], options: BaulinienQueryOptions): Promise<Baulinie[] | null> {
  const antworten = await Promise.all(ABSTANDSLAYER.map((s) => queryLayer(punkte, s, options)));
  if (antworten[0] === null) return null;
  return antworten.flatMap((a) => a ?? []);
}

/**
 * Baulinien around `punkte` (LV95, e.g. the parcel ring or the footprint); `[]` where there are none,
 * `null` when the service is unreachable or answers nothing usable.
 */
export function fetchBaulinien(punkte: readonly Pt[], options: BaulinienQueryOptions = {}): Promise<Baulinie[] | null> {
  if (punkte.length < 2) return Promise.resolve(null);
  const key = punkte.map((p) => `${p[0].toFixed(0)},${p[1].toFixed(0)}`).join(';');
  if (!options.noCache) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const promise = query(punkte, options).then((r) => {
    if (r === null) cache.delete(key); // never keep a failure
    return r;
  });
  if (!options.noCache) cache.set(key, promise);
  return promise;
}

export function clearBaulinienCache(): void {
  cache.clear();
}
