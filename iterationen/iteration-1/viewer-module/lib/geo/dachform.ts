/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dach- or Attikageschoss by the definitions of the IVHB (Anhang 1), from the geometry of the model and not
 * from the storey name, for the storeys at the top:
 *
 *  - Dachgeschoss (6.3): «Geschosse, deren Kniestockhöhen das zulässige Mass nicht überschreiten». Decided by
 *    the Kniestockhöhe measured on the eaves walls against the permitted measure (the Baurechtsbot or the
 *    cantonal norm), whatever the roof form. Only where that measure is not known the roof form stands in:
 *    a pitched roof over walls up to `KNIESTOCK_MAX_DACHGESCHOSS_M`.
 *  - Attikageschoss (6.4): «auf Flachdächern aufgesetzte, zusätzliche Geschosse», bei mindestens einer ganzen
 *    Fassade gegenüber dem darunter liegenden Geschoss um ein festgelegtes Mass zurückversetzt. Decided by a
 *    flat roof and one whole facade of the storey standing back by that measure (`ATTIKA_RUECKSPRUNG_MIN_M`
 *    where none is given: the measure is fixed by the municipality).
 *
 * Whatever is found is said in the reason kept with the storey. Reine Geometrie im Render-Raum (Y oben, Meter).
 */

import { pointSegmentDistance, ringToSegments, type Pt } from './grenzabstand-geometry';
import { convexHull, footprintOBB } from '../wall-rects-from-meshes';
import type { FacadeMeshLike } from './fassadenhoehe';

/** Only where the permitted Kniestockhöhe is unknown: above this (m) the walls are those of a full storey. */
export const KNIESTOCK_MAX_DACHGESCHOSS_M = 2.0;
/** Modelling noise allowed when comparing a Kniestockhöhe with the permitted measure, metres. */
const KNIESTOCK_TOLERANZ_M = 0.02;
/** Roof surfaces tilted at least this (degrees) count as pitched, below it as flat. */
export const DACH_NEIGUNG_MIN_GRAD = 10;
/** Surfaces steeper than this (gable ends, parapets) say nothing about the roof form. */
const DACH_NEIGUNG_MAX_GRAD = 80;
/** Share of the roof area that must be pitched for a Schrägdach. */
export const DACH_GENEIGT_ANTEIL_MIN = 0.5;
/** The setback of a whole facade (m) that makes an Attikageschoss, where the municipality's measure is not known. */
export const ATTIKA_RUECKSPRUNG_MIN_M = 1.0;
/** The upper footprint may protrude this far (m) from the lower one: modelling noise. */
const ENTHALTEN_TOLERANZ_M = 0.3;

export interface DachMeshLike extends FacadeMeshLike {
  indices?: ArrayLike<number>;
}

/** Pitched and flat roof surface in m² (both faces of a thin element counted, so only the ratio means something). */
export interface DachNeigung {
  geneigtM2: number;
  flachM2: number;
}

const DACH_TYPEN: ReadonlySet<string> = new Set(['IfcRoof']);
/** Elements that form a roof when they lie above the floor of the topmost storey. */
const DACH_BAUTEILE: ReadonlySet<string> = new Set(['IfcSlab', 'IfcCovering', 'IfcPlate']);

/**
 * Pitched against flat surface of the roof above the floor `bodenY` of a storey: every `IfcRoof`, and
 * slabs/coverings that lie wholly above that floor (the floor slab of the storey itself does not).
 */
export function dachNeigung(meshes: readonly DachMeshLike[], bodenY: number): DachNeigung {
  let geneigt = 0;
  let flach = 0;
  for (const mesh of meshes) {
    const typ = mesh.ifcType ?? '';
    const istDach = DACH_TYPEN.has(typ);
    if (!istDach && !DACH_BAUTEILE.has(typ)) continue;
    const ox = mesh.origin ? Number(mesh.origin[0]) || 0 : 0;
    const oy = mesh.origin ? Number(mesh.origin[1]) || 0 : 0;
    const oz = mesh.origin ? Number(mesh.origin[2]) || 0 : 0;
    const p = mesh.positions;
    const dreiecke = mesh.indices ? mesh.indices.length / 3 : Math.floor(p.length / 9);
    const punkt = (i: number): [number, number, number] => [p[3 * i] + ox, p[3 * i + 1] + oy, p[3 * i + 2] + oz];

    let untersterPunkt = Infinity;
    const tris: [[number, number, number], [number, number, number], [number, number, number]][] = [];
    for (let t = 0; t < dreiecke; t++) {
      const i = mesh.indices ? [mesh.indices[3 * t], mesh.indices[3 * t + 1], mesh.indices[3 * t + 2]] : [3 * t, 3 * t + 1, 3 * t + 2];
      const tri: [[number, number, number], [number, number, number], [number, number, number]] = [punkt(i[0]), punkt(i[1]), punkt(i[2])];
      if (tri.some((v) => !v.every(Number.isFinite))) continue;
      untersterPunkt = Math.min(untersterPunkt, tri[0][1], tri[1][1], tri[2][1]);
      tris.push(tri);
    }
    if (!istDach && untersterPunkt < bodenY + 0.3) continue;

    for (const [a, b, c] of tris) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const laenge = Math.hypot(nx, ny, nz);
      if (laenge < 1e-9) continue;
      const neigung = (Math.acos(Math.min(1, Math.abs(ny) / laenge)) * 180) / Math.PI;
      if (neigung > DACH_NEIGUNG_MAX_GRAD) continue;
      if (neigung >= DACH_NEIGUNG_MIN_GRAD) geneigt += laenge / 2;
      else flach += laenge / 2;
    }
  }
  return { geneigtM2: geneigt, flachM2: flach };
}

/** Footprint of a storey: convex hull of the plan points of its meshes (x, z), `undefined` below three points. */
export function geschossGrundriss(meshes: readonly FacadeMeshLike[]): Pt[] | undefined {
  const punkte: Pt[] = [];
  for (const mesh of meshes) {
    const ox = mesh.origin ? Number(mesh.origin[0]) || 0 : 0;
    const oz = mesh.origin ? Number(mesh.origin[2]) || 0 : 0;
    const p = mesh.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      const x = p[i] + ox;
      const z = p[i + 2] + oz;
      if (Number.isFinite(x) && Number.isFinite(z)) punkte.push([x, z]);
    }
  }
  const huelle = convexHull(punkte);
  return huelle.length >= 3 ? huelle : undefined;
}

export function polygonFlaeche(ring: readonly Pt[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(a) / 2;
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

/** How far the upper footprint stands back from the lower one: `ruecksprung` is the greatest setback of a vertex. */
export function ruecksprungVon(oben: readonly Pt[], unten: readonly Pt[]): { enthalten: boolean; ruecksprung: number } {
  const kanten = ringToSegments([...unten]);
  let enthalten = true;
  let ruecksprung = 0;
  for (const v of oben) {
    const randAbstand = Math.min(...kanten.map(([a, b]) => pointSegmentDistance(v, a, b)));
    if (imRing(v, unten)) ruecksprung = Math.max(ruecksprung, randAbstand);
    else if (randAbstand > ENTHALTEN_TOLERANZ_M) enthalten = false;
  }
  return { enthalten, ruecksprung };
}

/**
 * Whether one WHOLE facade of the upper footprint stands back from the lower one: for each edge of the upper
 * footprint the least distance of the edge to the boundary of the lower one, the edge lying inside it; the
 * greatest over the edges. A facade flush with the one below gives 0, an edge sticking out of it does not count.
 */
export function fassadenRuecksprung(oben: readonly Pt[], unten: readonly Pt[]): number {
  const kanten = ringToSegments([...unten]);
  const mitte: Pt = [oben.reduce((s, p) => s + p[0], 0) / oben.length, oben.reduce((s, p) => s + p[1], 0) / oben.length];
  let best = 0;
  for (const [a, b] of ringToSegments([...oben])) {
    const laenge = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (laenge < 0.5) continue;
    const u: Pt = [(b[0] - a[0]) / laenge, (b[1] - a[1]) / laenge];
    // Outward normal of the facade (away from the middle of the upper footprint).
    let n: Pt = [u[1], -u[0]];
    if (((a[0] + b[0]) / 2 - mitte[0]) * n[0] + ((a[1] + b[1]) / 2 - mitte[1]) * n[1] < 0) n = [-n[0], -n[1]];

    // The facade of the storey below it faces: parallel, overlapping, in front of it. The setback is the gap.
    let abstand: number | undefined;
    for (const [c, d] of kanten) {
      const lf = Math.hypot(d[0] - c[0], d[1] - c[1]);
      if (lf < 0.5) continue;
      const v: Pt = [(d[0] - c[0]) / lf, (d[1] - c[1]) / lf];
      if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.26) continue; // more than about 15° off
      const t0 = (c[0] - a[0]) * u[0] + (c[1] - a[1]) * u[1];
      const t1 = (d[0] - a[0]) * u[0] + (d[1] - a[1]) * u[1];
      const ueberlappung = Math.min(laenge, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1));
      if (ueberlappung < 0.5 * Math.min(laenge, lf)) continue;
      const s = (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1];
      if (s < -ENTHALTEN_TOLERANZ_M) continue; // the upper facade sticks out beyond this one
      abstand = abstand === undefined ? Math.max(0, s) : Math.min(abstand, Math.max(0, s));
    }
    if (abstand === undefined) {
      // No parallel facade below: the distance of the facade to the boundary of the storey below, away from the corners.
      let kleinster = Infinity;
      let innen = true;
      const schritte = Math.max(2, Math.ceil(laenge / 0.5));
      for (let i = Math.ceil(schritte * 0.15); i <= Math.floor(schritte * 0.85); i++) {
        const p: Pt = [a[0] + ((b[0] - a[0]) * i) / schritte, a[1] + ((b[1] - a[1]) * i) / schritte];
        const d = Math.min(...kanten.map(([c, e]) => pointSegmentDistance(p, c, e)));
        if (imRing(p, unten)) kleinster = Math.min(kleinster, d);
        else if (d > ENTHALTEN_TOLERANZ_M) innen = false;
        else kleinster = 0;
      }
      if (innen && Number.isFinite(kleinster)) abstand = kleinster;
    }
    if (abstand !== undefined) best = Math.max(best, abstand);
  }
  return best;
}

/** A footprint longer than this times its width has a clear long axis: its long facades are the Traufseiten. */
const TRAUFSEITE_EINDEUTIG = 1.1;

/**
 * Setback of the Traufseiten (§ 275 Abs. 4 PBG): the longer facades of the upper footprint, taken as the two sides
 * along the long axis of its minimum bounding rectangle (the ridge of a pitched roof runs along it), against the
 * extent of the storey below in the same direction. Both Traufseiten must stand back, the Giebelseiten need not:
 * the result is the smaller of the two. Of an almost square footprint either pair may be the Traufseiten (the
 * law sets them hypothetically); the more favourable counts.
 */
export function traufseitenRuecksprung(oben: readonly Pt[], unten: readonly Pt[]): number {
  const obb = footprintOBB([...oben]);
  if (!obb) return 0;
  const [c0, c1, c2] = obb.corners;
  const richtung = (p: Pt, q: Pt): Pt => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  };
  const lang = richtung(c0, c1);
  const kurz = richtung(c1, c2);
  // The Traufseiten stand across the long axis: their normals are the short axis, and the other way round.
  const achsen: Pt[] = [kurz];
  if (obb.length < obb.thickness * TRAUFSEITE_EINDEUTIG) achsen.push(lang);
  const reichweite = (ring: readonly Pt[], n: Pt) => Math.max(...ring.map((p) => p[0] * n[0] + p[1] * n[1]));
  let best = -Infinity;
  for (const n of achsen) {
    const minus: Pt = [-n[0], -n[1]];
    const seiteA = reichweite(unten, n) - reichweite(oben, n);
    const seiteB = reichweite(unten, minus) - reichweite(oben, minus);
    best = Math.max(best, Math.min(seiteA, seiteB));
  }
  return Math.max(0, best);
}

export interface DachformBefund {
  /** The kind the definitions make of the storey; `undefined` where it is neither a Dach- nor an Attikageschoss. */
  art?: 'Dachgeschoss' | 'Attikageschoss';
  /** What was found, shown with the storey and stored at its node: also where the storey stays a Vollgeschoss. */
  grund: string;
  /** The geometry is complete and shows that no whole facade stands back under a flat roof: a storey called Attika by its name is none. */
  attikaWiderlegt?: boolean;
}

/**
 * The kind of a top storey by the IVHB definitions (see the module comment). Always says what it found; `art` is
 * set only where that makes a Dach- or Attikageschoss.
 */
export function erkenneDachform(args: {
  neigung: DachNeigung;
  /** Kniestockhöhe of the storey, measured on its eaves walls; `undefined` without such walls. */
  kniestockHoehe?: number;
  /** The permitted Kniestockhöhe (Baurechtsbot or cantonal norm); `undefined` where none is known. */
  kniestockSoll?: number;
  oben?: readonly Pt[];
  unten?: readonly Pt[];
  /** The setback of a whole facade that makes an Attikageschoss (IVHB 6.4); default `ATTIKA_RUECKSPRUNG_MIN_M`. */
  ruecksprungMass?: number;
  /**
   * Canton of Zurich (§ 275 Abs. 4 PBG): the Attikageschoss stands back by half its height on the two Traufseiten
   * (the longer facades), the Giebelseiten may be flush. `geschosshoehe` is the height of the storey, metres.
   */
  attikaZH?: { geschosshoehe: number };
}): DachformBefund {
  const { neigung, kniestockHoehe, kniestockSoll, oben, unten, attikaZH } = args;
  const mass = args.ruecksprungMass ?? ATTIKA_RUECKSPRUNG_MIN_M;
  const summe = neigung.geneigtM2 + neigung.flachM2;
  const geneigtAnteil = summe > 0 ? neigung.geneigtM2 / summe : 0;
  const schraegdach = summe > 0 && geneigtAnteil >= DACH_GENEIGT_ANTEIL_MIN;
  const fm = (v: number) => `${v.toFixed(2)} m`;

  // IVHB 6.3 Dachgeschoss: the Kniestockhöhe does not exceed the permitted measure.
  let dachHinweis = '';
  if (kniestockHoehe !== undefined && kniestockSoll !== undefined) {
    if (kniestockHoehe <= kniestockSoll + KNIESTOCK_TOLERANZ_M) {
      return { art: 'Dachgeschoss', grund: `Definition 6.3: Kniestockhöhe ${fm(kniestockHoehe)} ≤ zulässig ${fm(kniestockSoll)}` };
    }
    dachHinweis = `Kniestockhöhe ${fm(kniestockHoehe)} über dem zulässigen Mass ${fm(kniestockSoll)}: kein Dachgeschoss (6.3)`;
  } else if (kniestockHoehe !== undefined) {
    if (schraegdach && kniestockHoehe <= KNIESTOCK_MAX_DACHGESCHOSS_M) {
      return {
        art: 'Dachgeschoss',
        grund: `Schrägdach darüber (${(geneigtAnteil * 100).toFixed(0)} % geneigt), Kniestockhöhe ${fm(kniestockHoehe)}; zulässiges Mass unbekannt (Näherung)`,
      };
    }
    dachHinweis = `Kniestockhöhe ${fm(kniestockHoehe)}, zulässiges Mass unbekannt: nicht als Dachgeschoss erkannt`;
  } else if (schraegdach) {
    dachHinweis = 'Schrägdach darüber, Traufwände nicht messbar: nicht als Dachgeschoss erkannt';
  }

  // IVHB 6.4 Attikageschoss: on a flat roof, one whole facade stands back from the storey below by the measure.
  if (schraegdach) return { grund: `Geometrie: ${dachHinweis}` };
  const dach = summe > 0 ? 'Flachdach darüber' : 'kein Dach im Modell gefunden';
  if (oben && unten && attikaZH) {
    const noetig = attikaZH.geschosshoehe / 2;
    const r = traufseitenRuecksprung(oben, unten);
    const text = `${dach}, Traufseiten ${fm(r)} zurückversetzt (nötig: halbe Geschosshöhe ${fm(noetig)})`;
    if (r >= noetig - KNIESTOCK_TOLERANZ_M) return { art: 'Attikageschoss', grund: `Definition § 275 Abs. 4 PBG: ${text}` };
    return { grund: `Geometrie: ${[dachHinweis, `${text}: kein Attikageschoss (§ 275 Abs. 4 PBG)`].filter(Boolean).join('; ')}`, attikaWiderlegt: true };
  }
  if (oben && unten) {
    const ruecksprung = fassadenRuecksprung(oben, unten);
    const verhaeltnis = polygonFlaeche(oben) / Math.max(polygonFlaeche(unten), 1e-9);
    const text = `${dach}, Grundriss ${(verhaeltnis * 100).toFixed(0)} % des Geschosses darunter, ganze Fassade ${fm(ruecksprung)} zurückversetzt`;
    if (ruecksprung >= mass - KNIESTOCK_TOLERANZ_M) {
      return { art: 'Attikageschoss', grund: `Definition 6.4: ${text} (≥ ${fm(mass)})` };
    }
    return {
      grund: `Geometrie: ${[dachHinweis, `${text}, nötig ${fm(mass)}: kein Attikageschoss (6.4)`].filter(Boolean).join('; ')}`,
      attikaWiderlegt: true,
    };
  }
  return { grund: `Geometrie: ${[dachHinweis, `${dach}, Grundriss nicht bestimmbar: kein Attikageschoss erkannt`].filter(Boolean).join('; ')}` };
}
