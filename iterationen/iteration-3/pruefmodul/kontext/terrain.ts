/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.K1 (D17): Terrain für den Rückruf kontext.terrain(umrisse), aus apps/viewer/src/lib/baurecht-kern/kontext.ts (TB.1, TS.V4,
 * TS.V11c) in den Kern verschoben, gleich für Viewer und CLI. swissALTI3D 0.5 m über STAC und geotiff.js, Kasten um die Umrisse
 * plus 6 m, Rasterpunkte wie alti05_gelaende (Python), Dreiecke je Rasterzelle an derselben Diagonale.
 * Anders als im Viewer: proj4 (LV95 -> WGS84) und geotiff kommen als Werkzeuge herein (der Kern bindet keine Bibliothek);
 * das Netz ist das globale fetch (Browser und Node), nur data.geo.admin.ch.
 */

/** LV95 als proj4-Definition (wie im Viewer); die Hülle baut damit nachWgs84. */
export const LV95_PROJ4 = '+proj=somerc +lat_0=46.9524055555556 +lon_0=7.43958333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel '
  + '+towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs';

/** Die Teile von geotiff.js, die das Terrain braucht. */
export interface GeotiffBild {
  getOrigin(): number[]; getWidth(): number; getHeight(): number;
  readRasters(o: { window: number[]; signal?: AbortSignal }): Promise<unknown>;
}
export interface GeotiffModul {
  fromCustomClient(client: never, options: object, signal?: AbortSignal): Promise<{ getImage(): Promise<GeotiffBild> }>;
  BaseClient: abstract new (url: string) => { url: string };
  BaseResponse: abstract new () => object;
}
export interface TerrainWerkzeuge {
  /** LV95 (E, N) -> WGS84 [lon, lat], z. B. (e, n) => proj4(LV95_PROJ4, 'WGS84', [e, n]) */
  nachWgs84: (e: number, n: number) => number[];
  geotiff: GeotiffModul;
}

const STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissalti3d/items';
const RAND_M = 6;   // wie alti05.RAND_M (Messdienst, Python)

/** Kasten (e0, n0, e1, n1) um WKT-Umrisse (nur die Zahlenpaare gelesen). */
export function kastenUm(umrisse: readonly string[]): [number, number, number, number] {
  let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
  for (const u of umrisse) {
    for (const m of u.matchAll(/(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)/g)) {
      const e = Number(m[1]), n = Number(m[2]);
      e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n);
    }
  }
  if (!Number.isFinite(e0)) throw new Error('kein Terrain: keine Umrisse');
  return [e0 - RAND_M, n0 - RAND_M, e1 + RAND_M, n1 + RAND_M];
}

/** Rasterpunkte (Zellmitten .25/.75) eines Kastens als TIN Z, zwei Dreiecke je Zelle. */
export function rasterAlsTin(e0: number, n1: number, breite: number, hoehe: number, z: ArrayLike<number>): string {
  const p = (i: number, j: number) => `${e0 + 0.25 + 0.5 * i} ${n1 - 0.25 - 0.5 * j} ${z[j * breite + i]}`;
  const teile: string[] = [];
  for (let j = 0; j + 1 < hoehe; j++) {
    for (let i = 0; i + 1 < breite; i++) {
      const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
      teile.push(`((${a}, ${b}, ${c}, ${a}))`, `((${a}, ${c}, ${d}, ${a}))`);
    }
  }
  if (!teile.length) throw new Error('kein Terrain: Kasten kleiner als zwei Rasterzellen');
  return `TIN Z (${teile.join(', ')})`;
}

/** Nur Kacheln von data.geo.admin.ch laden (die href kommt aus der STAC-Antwort). */
export function erlaubteKachel(href: string): boolean {
  try { const u = new URL(href); return u.protocol === 'https:' && u.host === 'data.geo.admin.ch'; } catch { return false; }
}

/** Zeitlimit je Netzaufruf des Terrains (STAC, Kopf der Kachel, Fenster); der Worker hat zusätzlich BAURECHT_TIMEOUT_MS für die ganze Prüfung. */
export const TERRAIN_TIMEOUT_MS = 30_000;

/** Die km-Kacheln (ek, nk) von swissALTI3D, die ein Kasten berührt, wie alti05.terrain_box (Python). */
export function kachelnUm([e0, n0, e1, n1]: readonly [number, number, number, number]): Array<[number, number]> {
  const k: Array<[number, number]> = [];
  for (let ek = Math.floor(e0 / 1000); ek <= Math.floor(e1 / 1000); ek++) {
    for (let nk = Math.floor(n0 / 1000); nk <= Math.floor(n1 / 1000); nk++) k.push([ek, nk]);
  }
  return k;
}

/** Eine geöffnete Kachel: Ursprung (oben links), Grösse in Pixeln, Lesen eines Fensters [i0, j0, i1, j1) zeilenweise von oben. */
export interface KachelBild {
  ox: number; oy: number; breite: number; hoehe: number;
  lies(fenster: [number, number, number, number]): Promise<ArrayLike<number>>;
}

/**
 * Raster der Pixel mit Mitte im Kasten (Rand eingeschlossen, wie die Maske in alti05_gelaende) über alle berührten Kacheln.
 * Das 0.5-m-Raster ist landesweit gleich ausgerichtet (Mitten auf .25/.75), so fügen sich die Fenster der Kacheln ohne Lücke
 * und ohne Doppel; bei einer Kachel sind die Indizes dieselben wie vorher. Fehlt ein Pixel, wirft die Funktion (kein Rückfall).
 */
export async function rasterAusKacheln(kasten: readonly [number, number, number, number], hole: (ek: number, nk: number) => Promise<KachelBild>):
  Promise<{ e0: number; n1: number; breite: number; hoehe: number; z: Float64Array }> {
  const [e0, n0, e1, n1] = kasten;
  const gi0 = Math.ceil(e0 / 0.5 - 0.5), gi1 = Math.floor(e1 / 0.5 - 0.5);   // Spalte: Mitte 0.5·gi + 0.25
  const q0 = Math.ceil(n0 / 0.5 - 0.5), q1 = Math.floor(n1 / 0.5 - 0.5);     // Zeile: Mitte 0.5·q + 0.25
  const breite = gi1 - gi0 + 1, hoehe = q1 - q0 + 1;
  if (breite < 1 || hoehe < 1) throw new Error('kein Terrain: Kasten ohne Rasterpunkt');
  const z = new Float64Array(breite * hoehe).fill(NaN);
  for (const [ek, nk] of kachelnUm(kasten)) {
    // Kachel ek-nk deckt 1 km (Pixelmitten gi 2000·ek … 2000·ek + 1999): liegt der Kasten nur auf ihrer Kante (e1 oder n1 genau
    // auf der km-Grenze), braucht sie keinen Punkt und wird nicht geholt (sie fehlt dann womöglich im STAC)
    if (Math.max(gi0, 2000 * ek) > Math.min(gi1, 2000 * ek + 1999) || Math.max(q0, 2000 * nk) > Math.min(q1, 2000 * nk + 1999)) continue;
    const b = await hole(ek, nk);
    const sx = Math.round(b.ox / 0.5), sy = Math.round(b.oy / 0.5);   // Pixel (li, lj) der Kachel: gi = sx + li, q = sy - 1 - lj
    const a0 = Math.max(gi0, sx), a1 = Math.min(gi1, sx + b.breite - 1);
    const r0 = Math.max(q0, sy - b.hoehe), r1 = Math.min(q1, sy - 1);
    if (a0 > a1 || r0 > r1) continue;
    const fb = a1 - a0 + 1;
    const werte = await b.lies([a0 - sx, sy - 1 - r1, a1 - sx + 1, sy - r0]);
    for (let q = r1; q >= r0; q--) {
      const zeileFenster = r1 - q, zeile = q1 - q;
      for (let gi = a0; gi <= a1; gi++) z[zeile * breite + (gi - gi0)] = werte[zeileFenster * fb + (gi - a0)];
    }
  }
  const fehlt = z.findIndex((v) => Number.isNaN(v));
  if (fehlt >= 0) throw new Error(`kein Terrain: Rasterpunkt ohne Kachel (${0.5 * (gi0 + (fehlt % breite)) + 0.25} ${0.5 * (q1 - Math.floor(fehlt / breite)) + 0.25})`);
  return { e0: 0.5 * gi0, n1: 0.5 * (q1 + 1), breite, hoehe, z };
}

/** STAC-Item je Kachel: das neueste (Id absteigend) mit Endung _ek-nk, sein Asset 0.5 m. */
export function hrefJeKachel(features: ReadonlyArray<{ id: string; assets: Record<string, { href: string }> }>, ek: number, nk: number): string | undefined {
  const item = features.filter((f) => f.id.endsWith(`_${ek}-${nk}`)).sort((a, b) => b.id.localeCompare(a.id))[0];
  return item && Object.values(item.assets).map((a) => a.href).find((h) => /_0\.5_2056_\d+\.tif$/.test(h));
}

/** TS.V4: Höhen auf cm wie die XYZ-Ausgabe, die alti05 (Python) liest («XYZ, cell centres, cm»); das GeoTIFF hat float32 ohne
 *  Rundung (M0: 2208 gleiche Punkte, Höhen bis 5 mm anders; das verschob Baumassenziffer und Fassadenhöhe). Ein Wert x.xx5 liegt
 *  in float32 oft knapp darunter (486.935 → 486.934967); die XYZ-Ausgabe rundet ihn auf. Darum zuerst auf 0.1 mm (das holt den
 *  Dezimalwert zurück), dann ganzzahlig auf cm, .5 aufwärts: an M0 2208 von 2208 Punkten gleich wie die XYZ-Datei (nur cm: 2196). */
export function aufZentimeter(z: ArrayLike<number>): number[] {
  return Array.from(z, (v) => Math.floor((Math.round(v * 10000) + 50) / 100) / 100);
}

/** Terrain-Rückruf für den Kern: swissALTI3D 0.5 m (Ausgabe des STAC-Items), je berührte Kachel ein Fenster mit geotiff.js, zu
 *  einem Raster zusammengesetzt (rasterAusKacheln), Punkte wie alti05_gelaende. Das TIN teilt jede Zelle an derselben Diagonale;
 *  Python (geo3d.terrain_tin) nimmt Delaunay, dort ist die Diagonale je Zelle frei (M0: Baumassenziffer 1.242879 statt 1.242847). */
export async function terrainStac(umrisse: string[], w: TerrainWerkzeuge): Promise<string> {
  const kasten = kastenUm(umrisse);
  const [e0, n0, e1, n1] = kasten;
  const [lon0, lat0] = w.nachWgs84(e0, n0);
  const [lon1, lat1] = w.nachWgs84(e1, n1);
  const antwort = await fetch(`${STAC}?bbox=${lon0},${lat0},${lon1},${lat1}`, { signal: AbortSignal.timeout(TERRAIN_TIMEOUT_MS) });
  if (!antwort.ok) throw new Error(`STAC: HTTP ${antwort.status}`);
  const items = (await antwort.json()) as { features: Array<{ id: string; assets: Record<string, { href: string }> }> };
  const geotiff = w.geotiff;
  const client = clientOhneCache(geotiff);
  const r = await rasterAusKacheln(kasten, async (ek, nk) => {
    const href = hrefJeKachel(items.features, ek, nk);
    if (!href) throw new Error(`kein Terrain: keine Kachel 0.5 m für ${ek}-${nk}`);
    if (!erlaubteKachel(href)) throw new Error(`kein Terrain: Kachel nicht von data.geo.admin.ch (${href})`);
    const bild = await (await geotiff.fromCustomClient(client(href) as never, {}, AbortSignal.timeout(TERRAIN_TIMEOUT_MS))).getImage();
    const [ox, oy] = bild.getOrigin();
    return {
      ox, oy, breite: bild.getWidth(), hoehe: bild.getHeight(),
      lies: async (fenster) => aufZentimeter(((await bild.readRasters({ window: fenster, signal: AbortSignal.timeout(TERRAIN_TIMEOUT_MS) })) as unknown as [ArrayLike<number>])[0]),
    };
  });
  return rasterAlsTin(r.e0, r.n1, r.breite, r.hoehe, r.z);
}

/**
 * TS.V11c: geotiff.js liest die Kacheln mit Bereichsanfragen (Range). Über den HTTP-Cache des Browsers kamen dabei falsche Bytes an,
 * sobald dieselbe Kachel schon (teilweise) im Cache lag: «Offset is outside the bounds of the DataView» (getFloat32), bei jedem
 * weiteren Lesen, auch nach Neuladen der Seite (Richterswil 27.11.: B nach Atlas, danach auch A; mit der Terrain-Anzeige aus
 * swissALTI3D bei jedem ersten Klick). Gleiche Seite, gleicher Kasten mit `cache: 'no-store'`: fehlerfrei. Darum holt der Client
 * die Bereiche ohne Cache. Inhalt und Ausgabe der Kacheln bleiben dieselben (neueste je Kachel), am Messen ändert das nichts.
 * (Node: fetch nimmt `cache: 'no-store'` an und hat keinen HTTP-Cache.)
 */
function clientOhneCache(g: GeotiffModul): (url: string) => object {
  const Basis = g.BaseResponse as unknown as new () => object, BasisClient = g.BaseClient as unknown as new (url: string) => { url: string };
  class Antwort extends Basis {
    r: Response;
    constructor(r: Response) { super(); this.r = r; }
    get status() { return this.r.status; }
    getHeader(name: string) { return this.r.headers.get(name) ?? undefined; }
    async getData() { return this.r.arrayBuffer(); }
  }
  class OhneCache extends BasisClient {
    async request({ headers, signal }: { headers?: HeadersInit; signal?: AbortSignal } = {}) {
      return new Antwort(await fetch(this.url, { headers, signal, cache: 'no-store' }));
    }
  }
  return (url) => new OhneCache(url);
}
