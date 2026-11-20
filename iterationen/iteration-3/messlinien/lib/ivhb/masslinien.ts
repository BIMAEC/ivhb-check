/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dimension lines for Gebäudelänge (IVHB 4.1) and Gebäudebreite (4.2): the smallest rectangle around the footprint points,
 * its long side is the Länge, its short side the Breite. Points are in render space (x, z in metres, y up).
 */

import { footprintOBB } from '../wall-rects-from-meshes';

export interface Masslinie {
  von: { x: number; y: number; z: number };
  bis: { x: number; y: number; z: number };
  /** Length of the line in metres. */
  mass: number;
}

export interface LaengeBreiteLinien {
  laenge: Masslinie;
  breite: Masslinie;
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
  return { laenge: linie(a, b), breite: linie(b, c) };
}
