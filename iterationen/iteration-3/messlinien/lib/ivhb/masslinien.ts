/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dimension lines for Gebäudelänge (IVHB 4.1) and Gebäudebreite (4.2): the smallest rectangle around the footprint points,
 * its long side is the Länge, its short side the Breite. Points are in render space (x, z in metres, y up).
 */

import { convexHull, footprintOBB } from '../wall-rects-from-meshes';
import { berechneFassadenflucht, grundrissDreiecke, grundrissPolygone } from '../geo/fassadenflucht';
import { FACADE_WALL_TYPES } from '../geo/fassadenhoehe';

// The same parts as the check (`hooks/useBaurechtCheck.ts`) lays on the walls to find the Fassadenflucht.
const FLUCHT_DACHARTIGE_TYPEN: ReadonlySet<string> = new Set(['IfcSlab', 'IfcCovering', 'IfcPlate']);
const FLUCHT_TEILE_TYPEN: ReadonlySet<string> = new Set(['IfcColumn', 'IfcBeam', 'IfcMember', 'IfcStair', 'IfcStairFlight', 'IfcRamp', 'IfcRampFlight']);

type FluchtMesh = Parameters<typeof grundrissPolygone>[0][number] & { ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> };

/**
 * The Fassadenflucht (IVHB 3.1–3.5) of the meshes as the check takes it: the outline of the walls, roof overhangs and the
 * Vorsprünge left out. `bodenY` is ±0.00 in render space, `oberstesGeschossM` the elevation of the top storey (slabs above
 * its floor count as roof). Without walls the convex hull of `punkte` is returned, as in the check.
 */
export function fassadenfluchtRing(
  meshes: readonly FluchtMesh[],
  bodenY: number,
  oberstesGeschossM: number,
  punkte: ReadonlyArray<readonly [number, number]>,
): [number, number][] {
  const waende = meshes.filter((m) => FACADE_WALL_TYPES.has(m.ifcType ?? ''));
  const rueckfall = () => convexHull(punkte.map((p) => [p[0], p[1]] as [number, number]));
  if (waende.length === 0) return rueckfall();
  const dachAb = Number.isFinite(oberstesGeschossM) ? bodenY + oberstesGeschossM + 0.3 : Infinity;
  const tiefster = (m: FluchtMesh) => {
    const oy = m.origin ? m.origin[1] : 0;
    let lo = Infinity;
    for (let i = 1; i < m.positions.length; i += 3) lo = Math.min(lo, m.positions[i] + oy);
    return lo;
  };
  const dach: FluchtMesh[] = [];
  const teile: FluchtMesh[] = [];
  for (const m of meshes) {
    const typ = m.ifcType ?? '';
    if (typ === 'IfcRoof') dach.push(m);
    else if (FLUCHT_DACHARTIGE_TYPEN.has(typ)) (tiefster(m) >= dachAb ? dach : teile).push(m);
    else if (FLUCHT_TEILE_TYPEN.has(typ)) teile.push(m);
  }
  const f = berechneFassadenflucht(grundrissPolygone(waende, bodenY), {
    dach: grundrissDreiecke(dach, bodenY),
    teile: grundrissDreiecke(teile, bodenY),
  });
  return f ? f.ring : rueckfall();
}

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
