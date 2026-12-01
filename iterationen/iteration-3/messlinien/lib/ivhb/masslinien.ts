/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dimension lines for Gebäudelänge (IVHB 4.1) and Gebäudebreite (4.2): the smallest rectangle around the footprint points,
 * its long side is the Länge, its short side the Breite. Points are in render space (x, z in metres, y up).
 */

import { footprintOBB } from '../wall-rects-from-meshes';

// The outline itself comes from the check (`BaurechtCheckResult.grundrissRing`, its Fassadenflucht); it is not built here (TS.V10).

export interface Masslinie {
  von: { x: number; y: number; z: number };
  bis: { x: number; y: number; z: number };
  /** Length of the line in metres. */
  mass: number;
}

export interface LaengeBreiteLinien {
  laenge: Masslinie;
  breite: Masslinie;
  /** The four corners of the rectangle (x, z), counter-clockwise; the first side (0→1) is the long one. */
  ecken: [[number, number], [number, number], [number, number], [number, number]];
}

/**
 * The side of the rectangle that starts at corner `i` and runs to the next corner («laenge» if `art` is long, else the
 * neighbouring short side). With the corner at the front of the view, this is the dimension line on the front edge.
 */
export function kanteAnEcke(l: LaengeBreiteLinien, i: number, art: 'laenge' | 'breite', y: number): Masslinie {
  const lang = Math.hypot(l.ecken[1][0] - l.ecken[0][0], l.ecken[1][1] - l.ecken[0][1]);
  const von = l.ecken[i % 4];
  const kandidaten = [l.ecken[(i + 1) % 4], l.ecken[(i + 3) % 4]];
  const laenge = (q: [number, number]) => Math.hypot(q[0] - von[0], q[1] - von[1]);
  const lange = kandidaten.find((q) => Math.abs(laenge(q) - lang) < 1e-6) ?? kandidaten[0];
  const kurze = kandidaten.find((q) => q !== lange) ?? kandidaten[1];
  const bis = art === 'laenge' ? lange : kurze;
  return { von: { x: von[0], y, z: von[1] }, bis: { x: bis[0], y, z: bis[1] }, mass: laenge(bis) };
}

/** Long and short side of the smallest rectangle around `punkte`, drawn at height `y`; null with fewer than 3 distinct points. */
export function laengeBreiteLinien(punkte: ReadonlyArray<readonly [number, number]>, y: number): LaengeBreiteLinien | null {
  const obb = footprintOBB(punkte.map((p) => [p[0], p[1]] as [number, number]));
  if (!obb) return null;
  const [a, b, c] = obb.corners; // a→b is the long side, b→c the short one
  const linie = (p: [number, number], q: [number, number]): Masslinie => ({
    von: { x: p[0], y, z: p[1] },
    bis: { x: q[0], y, z: q[1] },
    mass: Math.hypot(q[0] - p[0], q[1] - p[1]),
  });
  return { laenge: linie(a, b), breite: linie(b, c), ecken: obb.corners };
}
