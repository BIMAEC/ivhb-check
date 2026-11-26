/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Geometrie im Grundriss (BT.1): Mengenoperationen über die 2D-Booleans der ifc-lite-WASM (Rust i_overlay; `union2d`,
 * `difference2d`, `intersection2d`, `resolve2d`), dazu eigener Code für Abstand, Enthaltensein, Linien schneiden und Puffer.
 * Vorbild ist jeweils die GEOS-Funktion, die geo3d.py über shapely ruft; die Gegenprobe steht in test/.
 */
import type { Geom, Pos } from './wkt.ts';

export type Ring = number[][]; // [[x, y], …], geschlossen (erster = letzter Punkt)
export type Poly = Ring[]; // äusserer Ring, dann Löcher

/** Die Teile der ifc-lite-WASM, die hier gebraucht werden (wird von aussen übergeben, das Paket lädt nichts). */
export interface Wasm2D {
  Contours2D: new (coords: Float64Array, ringLengths: Uint32Array) => Konturen;
  union2d(a: Konturen, b: Konturen): Konturen;
  difference2d(a: Konturen, b: Konturen): Konturen;
  intersection2d(a: Konturen, b: Konturen): Konturen;
  resolve2d(a: Konturen): Konturen;
}
export interface Konturen {
  free(): void;
  coords(): Float64Array;
  ringLengths(): Uint32Array;
  shapeOffsets(): Uint32Array;
  readonly isEmpty: boolean;
}

// ---------------------------------------------------------------------------- Grundgrössen

export function ringFlaeche(r: Ring): number { // mit Vorzeichen, gegen den Uhrzeigersinn positiv
  if (!r.length) return 0;
  const [x0, y0] = r[0]; // lokal rechnen: bei LV95 (2.7e6 m) kostet das Kreuzprodukt sonst rund 1e-3 m²
  let s = 0;
  for (let i = 0; i + 1 < r.length; i++) s += (r[i][0] - x0) * (r[i + 1][1] - y0) - (r[i + 1][0] - x0) * (r[i][1] - y0);
  return s / 2;
}
export const polyFlaeche = (p: Poly) => p.reduce((s, r, k) => s + (k ? -1 : 1) * Math.abs(ringFlaeche(r)), 0);
export const flaeche = (ps: Poly[]) => ps.reduce((s, p) => s + polyFlaeche(p), 0);

export function linienLaenge(l: Pos[]): number {
  let s = 0;
  for (let i = 0; i + 1 < l.length; i++) s += Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
  return s;
}

const p2 = (p: Pos) => [p[0], p[1]];
const schliesse = (r: number[][]) => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);

/** Flächen eines Literals (Polygon, MultiPolygon, Flächen in einer Sammlung), 2D. */
export function flaechenVon(g: Geom): Poly[] {
  switch (g.t) {
    case 'Polygon': return g.r.length ? [g.r.map((r) => r.map(p2))] : [];
    case 'MultiPolygon': return g.g.map((p) => p.map((r) => r.map(p2)));
    case 'GeometryCollection': return g.g.flatMap(flaechenVon);
    default: return [];
  }
}
/** Linienzüge eines Literals (Linien und Polygonränder), 2D. */
export function linienVon(g: Geom): number[][][] {
  switch (g.t) {
    case 'LineString': return g.c.length ? [g.c.map(p2)] : [];
    case 'MultiLineString': return g.g.map((l) => l.map(p2));
    case 'Polygon': return g.r.map((r) => r.map(p2));
    case 'MultiPolygon': return g.g.flat().map((r) => r.map(p2));
    case 'GeometryCollection': return g.g.flatMap(linienVon);
    default: return [];
  }
}
export function punkteVon(g: Geom): number[][] {
  switch (g.t) {
    case 'Point': return g.c ? [p2(g.c)] : [];
    case 'MultiPoint': return g.g.map(p2);
    case 'GeometryCollection': return g.g.flatMap(punkteVon);
    default: return [];
  }
}

export function alsGeom(ps: Poly[]): Geom {
  if (!ps.length) return { t: 'Polygon', r: [] };
  return ps.length === 1 ? { t: 'Polygon', r: ps[0] } : { t: 'MultiPolygon', g: ps };
}
export function linienAlsGeom(ls: number[][][]): Geom {
  if (!ls.length) return { t: 'LineString', c: [] };
  return ls.length === 1 ? { t: 'LineString', c: ls[0] } : { t: 'MultiLineString', g: ls };
}

// ---------------------------------------------------------------------------- Mengenoperationen (WASM)

export class Ebene {
  readonly w: Wasm2D;
  constructor(w: Wasm2D) { this.w = w; }

  /** Polygone als Konturen, lokal um (ox, oy) verschoben; aussen gegen, Löcher im Uhrzeigersinn. */
  konturen(ps: Poly[], ox: number, oy: number, raster = 0): Konturen {
    const rr = (v: number) => (raster ? Math.round(v / raster) * raster : v);
    const c: number[] = [], n: number[] = [];
    for (const p of ps) p.forEach((r, k) => {
      let q = r.slice(0, r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? -1 : r.length);
      const a = ringFlaeche([...q, q[0]]);
      if ((k === 0 && a < 0) || (k > 0 && a > 0)) q = q.slice().reverse();
      for (const [x, y] of q) c.push(rr(x - ox), rr(y - oy));
      n.push(q.length);
    });
    return new this.w.Contours2D(Float64Array.from(c), Uint32Array.from(n));
  }

  polygone(k: Konturen, ox: number, oy: number, risse = false): Poly[] {
    const co = k.coords(), rl = k.ringLengths(), so = Array.from(k.shapeOffsets());
    const ringe: Ring[] = [];
    let j = 0;
    for (const n of rl) {
      const r: Ring = [];
      for (let i = 0; i < n; i++, j += 2) r.push([co[j], co[j + 1]]);
      ringe.push(schliesse(ohneStacheln(r, risse).map(([x, y]) => [x + ox, y + oy])));
    }
    const out: Poly[] = [];
    so.forEach((s, i) => out.push(ringe.slice(s, i + 1 < so.length ? so[i + 1] : ringe.length)));
    return out;
  }

  private ursprung(...gruppen: Poly[][]): [number, number] {
    let x = Infinity, y = Infinity;
    for (const g of gruppen) for (const p of g) for (const q of p[0] ?? []) { if (q[0] < x) x = q[0]; if (q[1] < y) y = q[1]; }
    return Number.isFinite(x) ? [Math.floor(x), Math.floor(y)] : [0, 0];
  }

  /** Vereinigung vieler Polygone, gestaffelt (Stücke zu `stueck`, dann paarweise; TS.1: ein einziges resolve2d hängt). */
  /** raster > 0: Ecken vorher auf das Raster setzen wie GEOS union_all(grid_size), schliesst Haarrisse zwischen Dreiecken. */
  vereinige(ps: Poly[], raster = 0, stueck = 32): Poly[] {
    if (!ps.length) return [];
    const [ox, oy] = this.ursprung(ps);
    let teile: Konturen[] = [];
    for (let i = 0; i < ps.length; i += stueck) {
      const k = this.konturen(ps.slice(i, i + stueck), ox, oy, raster);
      teile.push(this.w.resolve2d(k)); k.free();
    }
    while (teile.length > 1) {
      const neu: Konturen[] = [];
      for (let i = 0; i < teile.length; i += 2) {
        if (i + 1 < teile.length) { neu.push(this.w.union2d(teile[i], teile[i + 1])); teile[i].free(); teile[i + 1].free(); } else neu.push(teile[i]);
      }
      teile = neu;
    }
    const r = this.polygone(teile[0], ox, oy, raster > 0); // Haarrisse nur beim Einrasten schliessen (wie GEOS grid_size)
    teile[0].free();
    return r;
  }

  private zwei(a: Poly[], b: Poly[], op: 'difference2d' | 'intersection2d'): Poly[] {
    if (!a.length) return [];
    if (!b.length) return op === 'difference2d' ? this.vereinige(a) : [];
    const [ox, oy] = this.ursprung(a, b);
    const ka = this.konturen(a, ox, oy), kb = this.konturen(b, ox, oy);
    const ra = this.w.resolve2d(ka), rb = this.w.resolve2d(kb);
    const r = this.w[op](ra, rb);
    const out = this.polygone(r, ox, oy);
    for (const k of [ka, kb, ra, rb, r]) k.free();
    return out;
  }
  differenz(a: Poly[], b: Poly[]) { return this.zwei(a, b, 'difference2d'); }
  schnitt(a: Poly[], b: Poly[]) { return this.zwei(a, b, 'intersection2d'); }

  // ---------------------------------------------------------------------------- Puffer (wie GEOS, quad_segs 16, rund)

  /** Puffer wie shapely `geom.buffer(d)` (quad_segs = 16, runde Ecken und Enden). d > 0: Fläche ∪ Puffer der Ränder und
   *  Linien; d < 0: Fläche ohne Puffer der Ränder. Die Bögen haben dieselben Ecken wie GEOS (addDirectedFillet). */
  puffer(g: Geom, d: number): Poly[] {
    const fl = flaechenVon(g), li = g.t === 'Polygon' || g.t === 'MultiPolygon' ? [] : linienVon({ ...g, g: (g as any).g?.filter((x: Geom) => x.t !== 'Polygon' && x.t !== 'MultiPolygon') } as Geom);
    const pu = punkteVon(g);
    if (d === 0) return this.vereinige(fl);
    if (d < 0) {
      if (!fl.length) return [];
      const rand = randStuecke(fl.flat(), -d, true);
      return this.differenz(this.vereinige(fl), this.vereinige(rand));
    }
    const stuecke: Poly[] = [...fl, ...randStuecke(fl.flat(), d, true), ...randStuecke(li, d, false)];
    for (const p of pu) stuecke.push([kreis(p, d)]);
    return this.vereinige(stuecke);
  }
}

/** Ecken entfernen, an denen der Ring auf sich selbst zurückläuft (Stachel ohne Fläche); i_overlay lässt sie bei
 *  sich deckenden Kanten stehen, GEOS (union mit buffer(0)) nicht. Lokale Koordinaten, Ring ohne Schlusspunkt. */
function ohneStacheln(r: number[][], risse: boolean): number[][] {
  let q = r, weiter = true;
  while (weiter && q.length > 3) {
    weiter = false;
    for (let i = 0; i < q.length && q.length > 3; i++) {
      const a = q[(i - 1 + q.length) % q.length], b = q[i], c = q[(i + 1) % q.length];
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      // Stachel: zurück auf derselben Geraden, oder spitzer als 1e-3 rad und mit weniger als 1e-6 m² Fläche (Haarriss zwischen
      // Dreiecken, den GEOS beim Einrasten auf 1e-6 schliesst; i_overlay rastet nicht ein)
      const k = Math.abs(ux * vy - uy * vx);
      if (lu === 0 || lv === 0 || (ux * vx + uy * vy < 0 && (k <= 1e-9 * lu * lv || (risse && k <= 1e-3 * lu * lv && k / 2 < 1e-6)))) {
        q = q.filter((_, k) => k !== i); weiter = true; i--;
      }
    }
  }
  return q;
}

const QUANTUM = Math.PI / 2 / 16; // GEOS: filletAngleQuantum = π/2 / quadrantSegments

/** Bogen um p von Winkel a0 nach a1 (Richtung dir = ±1), Ecken wie GEOS OffsetSegmentGenerator::addDirectedFillet. */
function bogen(p: number[], a0: number, a1: number, dir: number, r: number): number[][] {
  let ges = Math.abs(a0 - a1);
  if (dir === 1 && a0 >= a1) a0 -= 2 * Math.PI;
  else if (dir === -1 && a0 <= a1) a0 += 2 * Math.PI;
  ges = Math.abs(a0 - a1);
  const n = Math.trunc(ges / QUANTUM + 0.5);
  if (n < 1) return [];
  const inc = ges / n, out: number[][] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + dir * i * inc; out.push([p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)]); }
  return out;
}
function kreis(p: number[], r: number): Ring {
  const n = 64, out: Ring = [];
  for (let i = 0; i < n; i++) { const a = -i * (2 * Math.PI / n); out.push([p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)]); }
  return schliesse(out);
}

/** Puffer um Linienzüge als einzelne Stücke: je Strecke ein Rechteck, je innere Ecke die beiden Keile, an offenen Enden ein
 *  Halbkreis. Geschlossene Ringe (zu = true) haben keine Enden. */
export function randStuecke(zuege: number[][][], d: number, zu: boolean): Poly[] {
  const out: Poly[] = [];
  const plus = (p: number[], n: number[], s: number) => [p[0] + s * n[0], p[1] + s * n[1]];
  for (const z0 of zuege) {
    // fast gleiche Nachbarpunkte (z. B. 2690600.12125701 / 2690600.121257) weglassen: ihre Richtung ist Zufall und gäbe falsche
    // Keile; GEOS vereinfacht die Eingabe vor dem Puffern ebenso (BufferInputLineSimplifier, Toleranz 1 % von d)
    const z: number[][] = [];
    for (const q of z0) if (!z.length || Math.hypot(q[0] - z[z.length - 1][0], q[1] - z[z.length - 1][1]) > 1e-6) z.push(q);
    if (zu && z.length > 1 && Math.hypot(z[0][0] - z[z.length - 1][0], z[0][1] - z[z.length - 1][1]) <= 1e-6) z[z.length - 1] = z[0];
    if (z.length === 1) { out.push([kreis(z[0], d)]); continue; }
    // Normale je Strecke einmal gerechnet; Rechteck, Keile und Enden nehmen genau dieselben Ecken (sonst Haarrisse von 1e-10 m,
    // die i_overlay als Schlitz stehen lässt)
    const N: number[][] = [];
    for (let i = 0; i + 1 < z.length; i++) {
      const [a, b] = [z[i], z[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [-(b[1] - a[1]) / L * d, (b[0] - a[0]) / L * d];
      N.push(n);
      out.push([schliesse([plus(a, n, 1), plus(a, n, -1), plus(b, n, -1), plus(b, n, 1)])]);
    }
    // Keil von q0 nach q1 um p (Richtung dir). Er ragt über die Punkte i0 und i1 auf den Strecken in die Rechtecke hinein,
    // statt nur anzustossen: Ein T-Stoss (Ecke p auf der Endkante des Rechtecks) trennt nach dem Runden in i_overlay die
    // Stücke durch einen Spalt unter 1e-9 m. Alle Ecken liegen höchstens d von der Linie, das Ergebnis bleibt gleich.
    const keil = (p: number[], q0: number[], q1: number[], dir: number, i0: number[], i1: number[]) => {
      const b = bogen(p, Math.atan2(q0[1] - p[1], q0[0] - p[0]), Math.atan2(q1[1] - p[1], q1[0] - p[0]), dir, d);
      const mitte = b.length > 2 ? b.slice(1, -1) : []; // ohne Bogen verbindet GEOS die Enden gerade
      out.push([schliesse([i1, i0, q0, ...mitte, q1])]);
    };
    const auf = (p: number[], q: number[]) => { // Punkt von p ein Stück (höchstens d/2, höchstens halbe Strecke) Richtung q
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), f = Math.min(d / 2, L / 2) / L;
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    };
    const ecke = (p: number[], vor: number[], nach: number[], n1: number[], n2: number[]) => {
      const k = n1[0] * n2[1] - n1[1] * n2[0];
      if (k === 0 && n1[0] * n2[0] + n1[1] * n2[1] > 0) return; // gerade weiter
      const i0 = auf(p, vor), i1 = auf(p, nach);
      for (const s of [1, -1]) keil(p, plus(p, n1, s), plus(p, n2, s), (k >= 0 ? 1 : -1), s === 1 ? i0 : i1, s === 1 ? i1 : i0);
    };
    for (let i = 1; i + 1 < z.length; i++) ecke(z[i], z[i - 1], z[i + 1], N[i - 1], N[i]);
    if (zu) ecke(z[0], z[z.length - 2], z[1], N[N.length - 1], N[0]);
    else {
      const e = z[z.length - 1], s = z[0], ie = auf(e, z[z.length - 2]), is = auf(s, z[1]);
      keil(e, plus(e, N[N.length - 1], 1), plus(e, N[N.length - 1], -1), -1, ie, ie);
      keil(s, plus(s, N[0], -1), plus(s, N[0], 1), -1, is, is);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------- Lage, Abstand, Linien schneiden

/** Punkt gegen Polygon: 1 innen, 0 auf dem Rand, -1 aussen. */
export function lage(p: number[], poly: Poly): number {
  let innen = false;
  for (const r of poly) {
    for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]];
      if (aufStrecke(p, a, b)) return 0;
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) innen = !innen;
    }
  }
  return innen ? 1 : -1;
}
function aufStrecke(p: number[], a: number[], b: number[]): boolean {
  const k = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  return k === 0 && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
}
export const lageVieler = (p: number[], ps: Poly[]) => ps.reduce((m, q) => Math.max(m, lage(p, q)), -1);

function punktStrecke(p: number[], a: number[], b: number[]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
const kreuz = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function schneiden(a: number[], b: number[], c: number[], d: number[]): boolean {
  const d1 = kreuz(c, d, a), d2 = kreuz(c, d, b), d3 = kreuz(a, b, c), d4 = kreuz(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return (d1 === 0 && aufStrecke(a, c, d)) || (d2 === 0 && aufStrecke(b, c, d)) || (d3 === 0 && aufStrecke(c, a, b)) || (d4 === 0 && aufStrecke(d, a, b));
}
function streckeStrecke(a: number[], b: number[], c: number[], d: number[]): number {
  if (schneiden(a, b, c, d)) return 0;
  return Math.min(punktStrecke(a, c, d), punktStrecke(b, c, d), punktStrecke(c, a, b), punktStrecke(d, a, b));
}

interface Teile { strecken: number[][][]; flaechen: Poly[]; punkte: number[][] }
function teile(g: Geom): Teile {
  const strecken: number[][][] = [];
  for (const l of linienVon(g)) for (let i = 0; i + 1 < l.length; i++) strecken.push([l[i], l[i + 1]]);
  const pk = punkteVon(g);
  for (const l of linienVon(g)) if (l.length === 1) pk.push(l[0]);
  return { strecken, flaechen: flaechenVon(g), punkte: pk };
}

/** Kürzester Abstand im Grundriss wie GEOS distance (0, wenn sich die Geometrien schneiden oder eine in der anderen liegt). */
export function abstand(a: Geom, b: Geom): number {
  const A = teile(a), B = teile(b);
  const ecken = (T: Teile) => [...T.punkte, ...T.strecken.map((s) => s[0])];
  for (const p of ecken(A)) if (lageVieler(p, B.flaechen) >= 0) return 0;
  for (const p of ecken(B)) if (lageVieler(p, A.flaechen) >= 0) return 0;
  let m = Infinity;
  for (const s of A.strecken) for (const t of B.strecken) { const d = streckeStrecke(s[0], s[1], t[0], t[1]); if (d < m) { m = d; if (!m) return 0; } }
  for (const p of A.punkte) {
    for (const t of B.strecken) m = Math.min(m, punktStrecke(p, t[0], t[1]));
    for (const q of B.punkte) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
  }
  for (const q of B.punkte) for (const s of A.strecken) m = Math.min(m, punktStrecke(q, s[0], s[1]));
  return m;
}

/** Konvexe Hülle (Andrew), als Punkt, Strecke oder Polygon. */
export function huelle(P: number[][]): Geom {
  const p = [...new Map(P.map((q) => [q[0] + ',' + q[1], q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length === 1) return { t: 'Point', c: p[0] };
  const unten: number[][] = [], oben: number[][] = [];
  for (const q of p) { while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop(); unten.push(q); }
  for (const q of [...p].reverse()) { while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop(); oben.push(q); }
  const h = [...unten.slice(0, -1), ...oben.slice(0, -1)];
  if (h.length < 3) return { t: 'LineString', c: [p[0], p[p.length - 1]] };
  return { t: 'Polygon', r: [schliesse(h)] };
}

/** Linie ∩ Flächen wie GEOS (Stücke im Inneren oder auf dem Rand), in Reihenfolge der Linie. */
export function linieInFlaechen(linien: number[][][], fl: Poly[]): number[][][] {
  const rand: number[][][] = [];
  for (const p of fl) for (const r of p) for (let i = 0; i + 1 < r.length; i++) rand.push([r[i], r[i + 1]]);
  const out: number[][][] = [];
  for (const l of linien) {
    let akt: number[][] | null = null;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1];
      const ts = [0, 1];
      for (const [c, d] of rand) {
        const den = dx * (d[1] - c[1]) - dy * (d[0] - c[0]);
        if (den !== 0) {
          const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
          const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
          if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
        } else if (kreuz(a, b, c) === 0) { // gleiche Gerade: Enden der Überlappung
          const L2 = dx * dx + dy * dy;
          for (const q of [c, d]) { const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2; if (t > 0 && t < 1) ts.push(t); }
        }
      }
      ts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < ts.length; k++) {
        if (ts[k + 1] - ts[k] < 1e-15) continue;
        const tm = (ts[k] + ts[k + 1]) / 2, m = [a[0] + tm * dx, a[1] + tm * dy];
        const p0 = [a[0] + ts[k] * dx, a[1] + ts[k] * dy], p1 = [a[0] + ts[k + 1] * dx, a[1] + ts[k + 1] * dy];
        const drin = lageVieler(m, fl) >= 0 || rand.some(([c, d]) => punktStrecke(m, c, d) < 1e-12);
        if (drin) {
          if (akt && akt[akt.length - 1][0] === p0[0] && akt[akt.length - 1][1] === p0[1]) akt.push(ts[k + 1] === 1 ? b : p1);
          else { if (akt) out.push(akt); akt = [ts[k] === 0 ? a : p0, ts[k + 1] === 1 ? b : p1]; }
        } else if (akt) { out.push(akt); akt = null; }
      }
    }
    if (akt) out.push(akt);
  }
  return out;
}

/** Gemeinsame Randstücke zweier Flächen (GEOS gibt sie als Linie zurück, wenn sich zwei Polygone nur berühren). */
export function gemeinsamerRand(a: Poly[], b: Poly[]): number[][][] {
  const ra = a.flat(), rb: number[][][] = [];
  for (const r of b.flat()) for (let i = 0; i + 1 < r.length; i++) rb.push([r[i], r[i + 1]]);
  const out: number[][][] = [];
  for (const r of ra) for (let i = 0; i + 1 < r.length; i++) {
    const [p, q] = [r[i], r[i + 1]], dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy;
    if (!L2) continue;
    for (const [c, d] of rb) {
      if (Math.abs(kreuz(p, q, c)) > 1e-9 * Math.sqrt(L2) || Math.abs(kreuz(p, q, d)) > 1e-9 * Math.sqrt(L2)) continue;
      const tc = ((c[0] - p[0]) * dx + (c[1] - p[1]) * dy) / L2, td = ((d[0] - p[0]) * dx + (d[1] - p[1]) * dy) / L2;
      const t0 = Math.max(0, Math.min(tc, td)), t1 = Math.min(1, Math.max(tc, td));
      if (t1 - t0 > 1e-12) out.push([[p[0] + t0 * dx, p[1] + t0 * dy], [p[0] + t1 * dx, p[1] + t1 * dy]]);
    }
  }
  return verkette(out);
}
function verkette(st: number[][][]): number[][][] {
  const out: number[][][] = [];
  for (const s of st) {
    const l = out.find((z) => z[z.length - 1][0] === s[0][0] && z[z.length - 1][1] === s[0][1]);
    if (l) l.push(s[1]); else out.push([...s]);
  }
  return out;
}

/** Innerer Punkt eines Polygons wie GEOS InteriorPointArea: waagrechte Linie zwischen den zwei Ecken-y nächst der Mitte,
 *  Mitte des breitesten Stücks im Inneren. */
export function innererPunkt(ps: Poly[]): number[] | null {
  let best: number[] | null = null, breite = -1;
  for (const p of ps) {
    let y0 = Infinity, y1 = -Infinity;
    for (const q of p[0]) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mitte = (y0 + y1) / 2;
    let hi = y1, lo = y0;
    for (const r of p) for (const q of r) { if (q[1] > mitte && q[1] < hi) hi = q[1]; if (q[1] <= mitte && q[1] > lo) lo = q[1]; }
    const y = (hi + lo) / 2, xs: number[] = [];
    for (const r of p) for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]];
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    xs.sort((u, v) => u - v);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > breite) { breite = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, y]; }
  }
  return best;
}
