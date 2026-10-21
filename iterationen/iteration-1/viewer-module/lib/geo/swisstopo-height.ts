/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Official terrain height for Swiss LV95 points: the `height` service of
 * geo.admin.ch (swisstopo), which reads the swissALTI3D terrain model — the
 * bare ground without buildings or vegetation — on a 2 m grid, in metres above
 * sea level (LN02), rounded to 0.1 m.
 *
 * What the value is and is not:
 *   - Accuracy of swissALTI3D (swisstopo): 0.3–0.5 m (1σ) below 2000 m a.s.l.
 *     where LiDAR data exist, 1–3 m where only stereo correlation exists. On
 *     top comes the 2 m grid: on a 27 % slope the cell edge alone is worth
 *     about ±0.27 m.
 *   - It is the CURRENT ground. The IVHB "massgebendes Terrain" is the
 *     naturally grown ground; where excavations or fills changed the site, the
 *     two differ and the measured height is only a stand-in.
 *
 * The service takes one point per request, so values are cached per 2 m cell
 * and requests run a few at a time.
 */

export interface Lv95Point {
  e: number;
  n: number;
}

export const SWISSTOPO_HEIGHT_URL = 'https://api3.geo.admin.ch/rest/services/height';
/** Grid spacing of the terrain model behind the service, metres. */
export const SWISSTOPO_GRID_M = 2;
/** Documented accuracy to quote next to a value, metres (1σ, LiDAR areas below 2000 m). */
export const SWISSTOPO_ACCURACY_M = 0.5;
export const SWISSTOPO_SOURCE_LABEL = 'swissALTI3D (geo.admin.ch, 2-m-Raster)';

/** A rough Swiss extent in LV95; outside it the service has no data. */
const LV95_BOUNDS = { eMin: 2_485_000, eMax: 2_834_000, nMin: 1_075_000, nMax: 1_296_000 };

export function isInSwitzerlandLv95(p: Lv95Point): boolean {
  return p.e >= LV95_BOUNDS.eMin && p.e <= LV95_BOUNDS.eMax && p.n >= LV95_BOUNDS.nMin && p.n <= LV95_BOUNDS.nMax;
}

const cache = new Map<string, number | null>();

function cellKey(p: Lv95Point): string {
  return `${Math.floor(p.e / SWISSTOPO_GRID_M)}:${Math.floor(p.n / SWISSTOPO_GRID_M)}`;
}

export interface HeightQueryOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  /** Requests in flight at the same time (default 6). */
  concurrency?: number;
  /** Bypass and do not fill the cache (tests). */
  noCache?: boolean;
}

async function fetchOne(p: Lv95Point, fetchImpl: typeof fetch, signal?: AbortSignal): Promise<number | null> {
  const url = `${SWISSTOPO_HEIGHT_URL}?easting=${p.e.toFixed(1)}&northing=${p.n.toFixed(1)}&sr=2056`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const resp = await fetchImpl(url, { signal: controller.signal });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { height?: unknown };
    const h = typeof data.height === 'string' ? Number(data.height) : typeof data.height === 'number' ? data.height : NaN;
    return Number.isFinite(h) ? h : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Terrain heights (m a.s.l.) for LV95 points, `null` where the service has none. */
export async function queryHeightsLv95(points: readonly Lv95Point[], options: HeightQueryOptions = {}): Promise<(number | null)[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const result: (number | null)[] = new Array(points.length).fill(null);
  const pending = new Map<string, number[]>(); // cell -> indices that need it
  points.forEach((p, i) => {
    if (!isInSwitzerlandLv95(p)) return;
    const key = cellKey(p);
    if (!options.noCache && cache.has(key)) {
      result[i] = cache.get(key) ?? null;
      return;
    }
    pending.set(key, [...(pending.get(key) ?? []), i]);
  });

  const jobs = [...pending.entries()];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const [key, indices] = jobs[next++];
      const h = await fetchOne(points[indices[0]], fetchImpl, options.signal);
      if (!options.noCache && h !== null) cache.set(key, h);
      for (const i of indices) result[i] = h;
    }
  };
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 6, jobs.length) }, worker));
  return result;
}

/** Clears the per-cell cache (tests). */
export function clearHeightCache(): void {
  cache.clear();
}
