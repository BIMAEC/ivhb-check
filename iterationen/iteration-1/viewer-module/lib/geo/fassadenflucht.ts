/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The Fassadenflucht of a building in plan (IVHB Ziffern 3.1–3.5, §§ 6–6d ABV): the outline of the Baukörper
 * above the terrain, WITHOUT the Vorspringende Gebäudeteile and the unbedeutend Rückspringende Gebäudeteile.
 * Its projection is the projizierte Fassadenlinie, the reference of Grenzabstand, Baulinien, Gebäudelänge
 * and -breite and of the Überbauungsziffer.
 *
 * From the plan footprints of the walls (balconies, roof overhangs, canopies and the like are not walls and
 * stay out by themselves): the walls are laid on a fine grid in the main axes of the building, closed and
 * filled (the rooms between the walls), and the outline of the result is traced. On the outline the parts the
 * law leaves out are removed:
 *  - Vorspringend (§ 6c): up to `VORSPRUNG_TIEFE_MAX_M` deep and not wider than half of the facade section
 *    they belong to (Erker, Vorbauten of walls);
 *  - unbedeutend rückspringend (§ 6d): up to `RUECKSPRUNG_TIEFE_MAX_M` deep and not wider than a fifth of
 *    the facade section (zurückversetzte Eingänge, innenliegende Balkone).
 * The facade section is the straight run of the facade the part sits in. Only right-angled bumps and
 * notches are recognised; a building of other plan shapes keeps its outline.
 */

import { convexHull, footprintOBB } from '../wall-rects-from-meshes';
import type { Pt } from './grenzabstand-geometry';

/** Vorspringende Gebäudeteile ragen höchstens so weit (m) über die Fassadenflucht (§ 6c Abs. 1 ABV). */
export const VORSPRUNG_TIEFE_MAX_M = 2.0;
/** … und sind höchstens so breit wie dieser Anteil des zugehörigen Fassadenabschnitts. */
export const VORSPRUNG_ANTEIL_MAX = 0.5;
/** Unbedeutend rückspringende Gebäudeteile sind höchstens so tief (m) (§ 6d Abs. 2 ABV) … */
export const RUECKSPRUNG_TIEFE_MAX_M = 1.5;
/** … und höchstens so breit wie dieser Anteil des zugehörigen Fassadenabschnitts. */
export const RUECKSPRUNG_ANTEIL_MAX = 0.2;

/** Cell size of the grid, metres. */
const ZELLE_M = 0.1;
/** The walls are closed over gaps up to twice this many cells (corners, joints). */
const SCHLIESSEN_ZELLEN = 2;
/** The grid never exceeds this many cells; a larger building gets coarser cells. */
const MAX_ZELLEN = 2_500_000;
/** Components smaller than this (m²) are ignored (a free-standing pillar, a shed wall). */
const MIN_KOMPONENTE_M2 = 1;
/** Tolerance (m) when straightening the traced outline. */
const VEREINFACHEN_M = 0.12;
/** Angle tolerance for «right angle» and «collinear» (sine). */
const WINKEL_TOL = 0.15;

export interface FassadenfluchtErgebnis {
  /** The outline, closed, in the coordinates of the input, counter-clockwise. */
  ring: Pt[];
  /** Number of Vorspringende Gebäudeteile removed. */
  vorspruenge: number;
  /** Number of unbedeutend rückspringende Gebäudeteile filled. */
  ruecksprunge: number;
  /** Roof overhangs up to 2 m left out (Dachvorsprünge, § 6c ABV). */
  dachvorspruenge: number;
  /** Roof parts and other parts (slabs, columns, canopies) that count: deeper than 2 m, or wider than half of the facade section. */
  bauteileEingerechnet: number;
  /** Other parts left out as Vorsprünge (balconies and the like). */
  teileAusgenommen: number;
  /** The strict reading: everything counts, nothing is left out. */
  streng: boolean;
}

/** Roof and other parts of the Baukörper as plan polygons (convex, e.g. triangles), in the same coordinates as the walls. */
export interface WeitereBauteile {
  dach: readonly Pt[][];
  teile: readonly Pt[][];
}

export interface FassadenfluchtOptionen {
  /** Strict reading: Dachvorsprünge and Vorbauten count in full; nothing is taken out. */
  streng?: boolean;
}

/** The plan triangles (x, z) of meshes; those with a vertex below `minY`, and flat ones, are left out. */
export function grundrissDreiecke(
  meshes: readonly (WandMeshLike & { indices?: ArrayLike<number> })[],
  minY: number,
): Pt[][] {
  const out: Pt[][] = [];
  for (const m of meshes) {
    const ox = m.origin ? Number(m.origin[0]) || 0 : 0;
    const oy = m.origin ? Number(m.origin[1]) || 0 : 0;
    const oz = m.origin ? Number(m.origin[2]) || 0 : 0;
    const p = m.positions;
    const n = m.indices ? Math.floor(m.indices.length / 3) : Math.floor(p.length / 9);
    for (let t = 0; t < n; t++) {
      const ids = m.indices ? [m.indices[3 * t], m.indices[3 * t + 1], m.indices[3 * t + 2]] : [3 * t, 3 * t + 1, 3 * t + 2];
      const tri: Pt[] = [];
      let ok = true;
      for (const i of ids) {
        const y = p[3 * i + 1] + oy;
        const x = p[3 * i] + ox;
        const z = p[3 * i + 2] + oz;
        if (!(y >= minY - 0.01) || !Number.isFinite(x) || !Number.isFinite(z)) {
          ok = false;
          break;
        }
        tri.push([x, z]);
      }
      if (ok && flaecheVon(tri) > 1e-4) out.push(tri);
    }
  }
  return out;
}

// ── Plan footprints of walls ─────────────────────────────────────────────────

export interface WandMeshLike {
  ifcType?: string;
  positions: ArrayLike<number>;
  origin?: ArrayLike<number> | null;
}

/**
 * The plan footprint (convex hull of the points in x, z) of each mesh; only points from height `minY` up count,
 * so a wall reaching below the ground shows its above-ground part. Footprints with fewer than three points are left out.
 */
export function grundrissPolygone(meshes: readonly WandMeshLike[], minY: number): Pt[][] {
  const out: Pt[][] = [];
  for (const m of meshes) {
    const ox = m.origin ? Number(m.origin[0]) || 0 : 0;
    const oy = m.origin ? Number(m.origin[1]) || 0 : 0;
    const oz = m.origin ? Number(m.origin[2]) || 0 : 0;
    const punkte: Pt[] = [];
    const p = m.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      const x = p[i] + ox;
      const y = p[i + 1] + oy;
      const z = p[i + 2] + oz;
      if (y >= minY - 0.01 && Number.isFinite(x) && Number.isFinite(z)) punkte.push([x, z]);
    }
    const huelle = convexHull(punkte);
    if (huelle.length >= 3) out.push(huelle);
  }
  return out;
}

// ── Grid ────────────────────────────────────────────────────────────────────

interface Raster {
  nx: number;
  ny: number;
  /** Plan coordinates of the lower-left corner of cell (0, 0). */
  x0: number;
  y0: number;
  zelle: number;
  daten: Uint8Array;
}

const idx = (r: Raster, i: number, j: number) => j * r.nx + i;

/** Whether `p` lies in the convex polygon, whichever way round it is listed. */
function inKonvexemPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let positiv = false;
  let negativ = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (c > 1e-9) positiv = true;
    else if (c < -1e-9) negativ = true;
    if (positiv && negativ) return false;
  }
  return true;
}

/** Area of a polygon (shoelace), unsigned. */
function flaecheVon(poly: readonly Pt[]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
}

/** Marks the cells of `r`'s grid whose centre lies in one of the (convex) polygons; flat polygons are skipped. */
function fuelleRaster(r: Raster, polygone: readonly Pt[][]): Uint8Array {
  const daten = new Uint8Array(r.nx * r.ny);
  for (const poly of polygone) {
    if (poly.length < 3 || flaecheVon(poly) < 1e-6) continue;
    const px = poly.map((p) => p[0]);
    const py = poly.map((p) => p[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...px) - r.x0) / r.zelle));
    const i1 = Math.min(r.nx - 1, Math.floor((Math.max(...px) - r.x0) / r.zelle));
    const j0 = Math.max(0, Math.floor((Math.min(...py) - r.y0) / r.zelle));
    const j1 = Math.min(r.ny - 1, Math.floor((Math.max(...py) - r.y0) / r.zelle));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (inKonvexemPolygon([r.x0 + (i + 0.5) * r.zelle, r.y0 + (j + 0.5) * r.zelle], poly)) daten[idx(r, i, j)] = 1;
      }
    }
  }
  return daten;
}

/** A grid over the `polygone`, filled with them; `zusatz` only widens the grid (so more can be laid on it later). */
function rasterisiere(polygone: readonly Pt[][], zusatz: readonly Pt[][] = []): Raster | null {
  const alle = [...polygone, ...zusatz].flat();
  if (alle.length === 0) return null;
  const xs = alle.map((p) => p[0]);
  const ys = alle.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let zelle = ZELLE_M;
  while (((maxX - minX) / zelle + 2 * (SCHLIESSEN_ZELLEN + 3)) * ((maxY - minY) / zelle + 2 * (SCHLIESSEN_ZELLEN + 3)) > MAX_ZELLEN) zelle *= 1.5;
  const rand = (SCHLIESSEN_ZELLEN + 3) * zelle;
  const r: Raster = {
    nx: Math.ceil((maxX - minX + 2 * rand) / zelle),
    ny: Math.ceil((maxY - minY + 2 * rand) / zelle),
    x0: minX - rand,
    y0: minY - rand,
    zelle,
    daten: new Uint8Array(0),
  };
  r.daten = fuelleRaster(r, polygone);
  return r;
}

/** Square structuring element of half-width `n` cells: dilate (any set) or erode (all set). */
function morphologie(r: Raster, n: number, dilate: boolean): Raster {
  const waagrecht = new Uint8Array(r.daten.length);
  for (let j = 0; j < r.ny; j++) {
    for (let i = 0; i < r.nx; i++) {
      let treffer = dilate ? 0 : 1;
      for (let k = -n; k <= n; k++) {
        const ii = i + k;
        const v = ii < 0 || ii >= r.nx ? 0 : r.daten[idx(r, ii, j)];
        if (dilate ? v : !v) {
          treffer = dilate ? 1 : 0;
          break;
        }
      }
      waagrecht[idx(r, i, j)] = treffer;
    }
  }
  const out = new Uint8Array(r.daten.length);
  for (let j = 0; j < r.ny; j++) {
    for (let i = 0; i < r.nx; i++) {
      let treffer = dilate ? 0 : 1;
      for (let k = -n; k <= n; k++) {
        const jj = j + k;
        const v = jj < 0 || jj >= r.ny ? 0 : waagrecht[idx(r, i, jj)];
        if (dilate ? v : !v) {
          treffer = dilate ? 1 : 0;
          break;
        }
      }
      out[idx(r, i, j)] = treffer;
    }
  }
  return { ...r, daten: out };
}

/** Everything not reachable from the border without crossing a set cell is set: the rooms between the walls. */
function fuelleLoecher(r: Raster): Raster {
  const aussen = new Uint8Array(r.daten.length);
  const stapel: number[] = [];
  const schiebe = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= r.nx || j >= r.ny) return;
    const k = idx(r, i, j);
    if (r.daten[k] || aussen[k]) return;
    aussen[k] = 1;
    stapel.push(k);
  };
  schiebe(0, 0);
  while (stapel.length > 0) {
    const k = stapel.pop() as number;
    const i = k % r.nx;
    const j = (k - i) / r.nx;
    schiebe(i + 1, j);
    schiebe(i - 1, j);
    schiebe(i, j + 1);
    schiebe(i, j - 1);
  }
  const out = new Uint8Array(r.daten.length);
  for (let k = 0; k < out.length; k++) out[k] = aussen[k] ? 0 : 1;
  return { ...r, daten: out };
}

/** Number of 4-connected components of at least `mindestZellen` cells, and the labels. */
function komponenten(r: Raster, mindestZellen: number): { gross: number; markiert: Int32Array } {
  const markiert = new Int32Array(r.daten.length).fill(-1);
  let gross = 0;
  let nr = 0;
  for (let start = 0; start < r.daten.length; start++) {
    if (!r.daten[start] || markiert[start] >= 0) continue;
    const stapel = [start];
    markiert[start] = nr;
    let n = 0;
    while (stapel.length > 0) {
      const k = stapel.pop() as number;
      n++;
      const i = k % r.nx;
      const j = (k - i) / r.nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= r.nx || jj >= r.ny) continue;
        const k2 = idx(r, ii, jj);
        if (r.daten[k2] && markiert[k2] < 0) {
          markiert[k2] = nr;
          stapel.push(k2);
        }
      }
    }
    if (n >= mindestZellen) gross++;
    nr++;
  }
  return { gross, markiert };
}

/** The outer boundary of the set cells as a closed counter-clockwise ring of cell corners (interior on the left). */
function umriss(r: Raster): Pt[] | null {
  const frei = (i: number, j: number) => i < 0 || j < 0 || i >= r.nx || j >= r.ny || !r.daten[idx(r, i, j)];
  const kanten = new Map<string, [number, number][]>(); // start corner -> end corners
  const key = (i: number, j: number) => `${i},${j}`;
  const kante = (a: [number, number], b: [number, number]) => {
    const k = key(a[0], a[1]);
    const l = kanten.get(k);
    if (l) l.push(b);
    else kanten.set(k, [b]);
  };
  for (let j = 0; j < r.ny; j++) {
    for (let i = 0; i < r.nx; i++) {
      if (!r.daten[idx(r, i, j)]) continue;
      if (frei(i, j - 1)) kante([i, j], [i + 1, j]);
      if (frei(i + 1, j)) kante([i + 1, j], [i + 1, j + 1]);
      if (frei(i, j + 1)) kante([i + 1, j + 1], [i, j + 1]);
      if (frei(i - 1, j)) kante([i, j + 1], [i, j]);
    }
  }
  let best: { flaeche: number; ring: [number, number][] } | null = null;
  while (kanten.size > 0) {
    const [startKey, ziele] = kanten.entries().next().value as [string, [number, number][]];
    const [si, sj] = startKey.split(',').map(Number) as [number, number];
    const ring: [number, number][] = [[si, sj]];
    let aktuell: [number, number] = [si, sj];
    let richtung: [number, number] | null = null;
    for (let schritt = 0; schritt < 4_000_000; schritt++) {
      const l = kanten.get(key(aktuell[0], aktuell[1]));
      if (!l || l.length === 0) break;
      // At a point where two edges leave (cells touching at a corner) turn left: the loop stays around its own cell.
      let wahl = 0;
      if (l.length > 1 && richtung) {
        const links = l.findIndex((z) => richtung![0] * (z[1] - aktuell[1]) - richtung![1] * (z[0] - aktuell[0]) > 0);
        if (links >= 0) wahl = links;
      }
      const ziel = l.splice(wahl, 1)[0];
      if (l.length === 0) kanten.delete(key(aktuell[0], aktuell[1]));
      richtung = [ziel[0] - aktuell[0], ziel[1] - aktuell[1]];
      aktuell = ziel;
      if (aktuell[0] === si && aktuell[1] === sj) break;
      ring.push(aktuell);
    }
    void ziele;
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    if (!best || a > best.flaeche) best = { flaeche: a, ring };
  }
  if (!best || best.flaeche <= 0) return null;
  return best.ring.map(([i, j]): Pt => [r.x0 + i * r.zelle, r.y0 + j * r.zelle]);
}

// ── Outline ─────────────────────────────────────────────────────────────────

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const laenge = (v: Pt) => Math.hypot(v[0], v[1]);
const kreuz = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0];
const punkt = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];

/** Removes vertices that lie on the line between their neighbours. */
function ohneKollineare(ring: readonly Pt[]): Pt[] {
  let r = [...ring];
  let geaendert = true;
  while (geaendert && r.length > 3) {
    geaendert = false;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length];
      const b = r[i];
      const c = r[(i + 1) % r.length];
      const ab = sub(b, a);
      const bc = sub(c, b);
      if (laenge(ab) < 1e-9 || Math.abs(kreuz(ab, bc)) <= 1e-6 * Math.max(1, laenge(ab) * laenge(bc))) {
        r = r.filter((_, k) => k !== i);
        geaendert = true;
        break;
      }
    }
  }
  return r;
}

function abstandZurStrecke(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a);
  const l2 = punkt(ab, ab);
  if (l2 < 1e-12) return laenge(sub(p, a));
  const t = Math.max(0, Math.min(1, punkt(sub(p, a), ab) / l2));
  return laenge(sub(p, [a[0] + t * ab[0], a[1] + t * ab[1]]));
}

function dp(punkte: readonly Pt[], tol: number): Pt[] {
  if (punkte.length < 3) return [...punkte];
  let maxD = 0;
  let k = 0;
  for (let i = 1; i < punkte.length - 1; i++) {
    const d = abstandZurStrecke(punkte[i], punkte[0], punkte[punkte.length - 1]);
    if (d > maxD) {
      maxD = d;
      k = i;
    }
  }
  if (maxD <= tol) return [punkte[0], punkte[punkte.length - 1]];
  return [...dp(punkte.slice(0, k + 1), tol).slice(0, -1), ...dp(punkte.slice(k), tol)];
}

/** Douglas–Peucker on a closed ring: split at the two points farthest apart. */
function vereinfache(ring: readonly Pt[], tol: number): Pt[] {
  if (ring.length < 6) return [...ring];
  let a = 0;
  let b = 0;
  let maxD = -1;
  // Cheap farthest pair: farthest from vertex 0, then farthest from that.
  for (let i = 0; i < ring.length; i++) {
    const d = laenge(sub(ring[i], ring[0]));
    if (d > maxD) {
      maxD = d;
      b = i;
    }
  }
  maxD = -1;
  for (let i = 0; i < ring.length; i++) {
    const d = laenge(sub(ring[i], ring[b]));
    if (d > maxD) {
      maxD = d;
      a = i;
    }
  }
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const erste = dp(ring.slice(lo, hi + 1), tol);
  const zweite = dp([...ring.slice(hi), ...ring.slice(0, lo + 1)], tol);
  return ohneKollineare([...erste.slice(0, -1), ...zweite.slice(0, -1)]);
}

/**
 * Takes out the Vorsprünge and the unbedeutenden Rücksprünge of a counter-clockwise outline: a right-angled
 * bump (turns right, left, left, right) or notch (left, right, right, left) standing in a straight facade run.
 */
export function bereinigeUmriss(eingang: readonly Pt[]): { ring: Pt[]; vorspruenge: number; ruecksprunge: number } {
  let ring = ohneKollineare(eingang);
  let vorspruenge = 0;
  let ruecksprunge = 0;
  for (let durchgang = 0; durchgang < 60; durchgang++) {
    const n = ring.length;
    if (n < 8) break;
    let gefunden = -1;
    let art: 'vorsprung' | 'ruecksprung' = 'vorsprung';
    for (let i = 0; i < n && gefunden < 0; i++) {
      const v = (k: number) => ring[(i + k + n) % n];
      const [vm, v0, v1, v2, v3, v4] = [v(-1), v(0), v(1), v(2), v(3), v(4)];
      const e0 = sub(v0, vm);
      const e1 = sub(v1, v0);
      const e2 = sub(v2, v1);
      const e3 = sub(v3, v2);
      const e4 = sub(v4, v3);
      const [l0, l1, l2, l3, l4] = [e0, e1, e2, e3, e4].map(laenge);
      if (Math.min(l0, l1, l2, l3, l4) < 1e-6) continue;
      const senkrecht = (a: Pt, b: Pt, la: number, lb: number) => Math.abs(punkt(a, b)) <= WINKEL_TOL * la * lb;
      const parallel = (a: Pt, b: Pt, la: number, lb: number) => Math.abs(kreuz(a, b)) <= WINKEL_TOL * la * lb;
      if (!senkrecht(e1, e2, l1, l2) || !senkrecht(e2, e3, l2, l3)) continue;
      if (punkt(e1, e3) >= 0 || Math.abs(l1 - l3) > Math.max(0.3, 0.2 * Math.max(l1, l3))) continue; // equal depth, opposite directions
      if (!parallel(e0, e2, l0, l2) || !parallel(e4, e2, l4, l2)) continue; // sits in a straight run of facade
      const t0 = kreuz(e0, e1);
      const t1 = kreuz(e1, e2);
      const t2 = kreuz(e2, e3);
      const t3 = kreuz(e3, e4);
      const tiefe = (l1 + l3) / 2;
      const abschnitt = l0 + l2 + l4;
      if (t0 < 0 && t1 > 0 && t2 > 0 && t3 < 0 && tiefe <= VORSPRUNG_TIEFE_MAX_M && l2 <= VORSPRUNG_ANTEIL_MAX * abschnitt) {
        gefunden = i;
        art = 'vorsprung';
      } else if (t0 > 0 && t1 < 0 && t2 < 0 && t3 > 0 && tiefe <= RUECKSPRUNG_TIEFE_MAX_M && l2 <= RUECKSPRUNG_ANTEIL_MAX * abschnitt) {
        gefunden = i;
        art = 'ruecksprung';
      }
    }
    if (gefunden < 0) break;
    // Drop the two outer corners of the bump / notch: the facade runs straight from v0 to v3.
    const entfernen = new Set([(gefunden + 1) % n, (gefunden + 2) % n]);
    ring = ohneKollineare(ring.filter((_, k) => !entfernen.has(k)));
    if (art === 'vorsprung') vorspruenge++;
    else ruecksprunge++;
  }
  return { ring, vorspruenge, ruecksprunge };
}

/**
 * The Fassadenflucht outline from the plan footprints of the walls. `null` where no usable outline results:
 * no walls, or several separate buildings among them (the caller keeps its own footprint then).
 */
export function berechneFassadenflucht(
  polygone: readonly Pt[][],
  weitere?: WeitereBauteile,
  optionen?: FassadenfluchtOptionen,
): FassadenfluchtErgebnis | null {
  const alle = polygone.flat();
  if (polygone.length === 0 || alle.length < 3) return null;
  // Main axes of the building: the long axis of the minimum bounding rectangle.
  const obb = footprintOBB([...alle]);
  if (!obb) return null;
  const [c0, c1] = obb.corners;
  const winkel = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]);
  const c = Math.cos(winkel);
  const s = Math.sin(winkel);
  const dreh = (p: Pt): Pt => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
  const zurueck = (p: Pt): Pt => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];

  const wandPolys = polygone.map((poly) => poly.map(dreh));
  const dachPolys = (weitere?.dach ?? []).map((poly) => poly.map(dreh));
  const teilePolys = (weitere?.teile ?? []).map((poly) => poly.map(dreh));
  const raster = rasterisiere(wandPolys, [...dachPolys, ...teilePolys]);
  if (!raster) return null;
  const schliesse = (daten: Uint8Array): Raster =>
    morphologie(fuelleLoecher(morphologie({ ...raster, daten }, SCHLIESSEN_ZELLEN, true)), SCHLIESSEN_ZELLEN, false);
  const mindest = Math.ceil(MIN_KOMPONENTE_M2 / (raster.zelle * raster.zelle));
  const waende = schliesse(raster.daten);
  if (komponenten(waende, mindest).gross !== 1) return null;

  // Roof and the other parts of the Baukörper (slabs, columns, canopies …): only what lies beyond the walls matters. A
  // part reaching at most 2 m out is a Vorsprung and stays out (Dachvorsprünge whatever their width, other parts only up
  // to half of the facade section); a deeper or wider one belongs to the Baukörper. In the strict reading all of it counts.
  const streng = optionen?.streng === true;
  const rauschen = morphologie(waende, 1, true).daten; // 10 cm: modelling noise
  const anliegend = morphologie(waende, 3, true).daten; // a part standing on the building, not beside it
  const tiefe = morphologie(waende, Math.ceil((VORSPRUNG_TIEFE_MAX_M + 0.1) / raster.zelle), true).daten;
  const wandRing = (() => {
    const roh = umriss(waende);
    return roh ? vereinfache(ohneKollineare(roh), VEREINFACHEN_M) : [];
  })();
  const zellMitte = (k: number): Pt => {
    const i = k % raster.nx;
    return [raster.x0 + (i + 0.5) * raster.zelle, raster.y0 + ((k - i) / raster.nx + 0.5) * raster.zelle];
  };
  const ueberstand = (bauteile: readonly Pt[][], istDach: boolean) => {
    const out = { zellen: [] as number[], aufgenommen: 0, ausgenommen: 0 };
    if (bauteile.length === 0) return out;
    const maske = fuelleRaster(raster, bauteile);
    const kandidat = new Uint8Array(maske.length);
    for (let k = 0; k < maske.length; k++) kandidat[k] = maske[k] && !rauschen[k] && !waende.daten[k] ? 1 : 0;
    const { markiert } = komponenten({ ...raster, daten: kandidat }, 1);
    const nachNummer = new Map<number, number[]>();
    for (let k = 0; k < kandidat.length; k++) {
      if (!kandidat[k]) continue;
      const l = nachNummer.get(markiert[k]);
      if (l) l.push(k);
      else nachNummer.set(markiert[k], [k]);
    }
    for (const zellen of nachNummer.values()) {
      if (!zellen.some((k) => anliegend[k])) continue;
      const tiefeZellen = zellen.filter((k) => !tiefe[k]);
      if (!streng && tiefeZellen.length > 0) {
        // Only the deep part counts, with the strip in front of it up to the wall: not the whole way round the roof.
        const tief = new Uint8Array(kandidat.length);
        for (const k of tiefeZellen) tief[k] = 1;
        const davor = morphologie({ ...raster, daten: tief }, Math.ceil((VORSPRUNG_TIEFE_MAX_M + 0.1) / raster.zelle), true).daten;
        const teil = zellen.filter((k) => davor[k]);
        out.zellen.push(...teil);
        out.aufgenommen++;
        continue;
      }
      let aufnehmen = streng;
      if (!aufnehmen && !istDach && wandRing.length >= 3) {
        // Wider than half of the facade section it stands in: no Vorsprung either.
        const mitte = zellen.reduce<Pt>((s, k) => [s[0] + zellMitte(k)[0] / zellen.length, s[1] + zellMitte(k)[1] / zellen.length], [0, 0]);
        let nah = { d: Infinity, a: wandRing[0], b: wandRing[1] };
        for (let i = 0; i < wandRing.length; i++) {
          const a = wandRing[i];
          const b = wandRing[(i + 1) % wandRing.length];
          const d = abstandZurStrecke(mitte, a, b);
          if (d < nah.d) nah = { d, a, b };
        }
        const abschnitt = laenge(sub(nah.b, nah.a));
        const richtung: Pt = [(nah.b[0] - nah.a[0]) / (abschnitt || 1), (nah.b[1] - nah.a[1]) / (abschnitt || 1)];
        const t = zellen.map((k) => punkt(zellMitte(k), richtung));
        const breite = Math.max(...t) - Math.min(...t) + raster.zelle;
        aufnehmen = breite > VORSPRUNG_ANTEIL_MAX * abschnitt;
      }
      if (aufnehmen) {
        out.zellen.push(...zellen);
        out.aufgenommen++;
      } else out.ausgenommen++;
    }
    return out;
  };
  const dach = ueberstand(dachPolys, true);
  const teile = ueberstand(teilePolys, false);

  const vereint = new Uint8Array(waende.daten);
  for (const k of [...dach.zellen, ...teile.zellen]) vereint[k] = 1;
  const geschlossen = dach.zellen.length + teile.zellen.length > 0 ? schliesse(vereint) : waende;
  if (komponenten(geschlossen, mindest).gross !== 1) return null;
  const rohring = umriss(geschlossen);
  if (!rohring || rohring.length < 4) return null;

  const einfach = vereinfache(ohneKollineare(rohring), VEREINFACHEN_M);
  const { ring, vorspruenge, ruecksprunge } = streng ? { ring: einfach, vorspruenge: 0, ruecksprunge: 0 } : bereinigeUmriss(einfach);
  if (ring.length < 3) return null;
  return {
    ring: ring.map(zurueck),
    vorspruenge,
    ruecksprunge,
    dachvorspruenge: dach.ausgenommen,
    bauteileEingerechnet: dach.aufgenommen + teile.aufgenommen,
    teileAusgenommen: teile.ausgenommen,
    streng,
  };
}
