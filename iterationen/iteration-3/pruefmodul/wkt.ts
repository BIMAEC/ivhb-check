/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * WKT lesen und schreiben, wie geo3d.py es braucht (BT.1): POINT, LINESTRING, POLYGON, MULTI*, GEOMETRYCOLLECTION, je mit
 * oder ohne Z, dazu TIN Z / TIN ZM (GeoSPARQL-Literal mit vorangestelltem CRS `<…2056> `). Koordinaten bleiben, wie sie stehen
 * (z bleibt erhalten); die 2D-Funktionen lesen nur x und y.
 */

export type Pos = number[]; // [x, y] oder [x, y, z]
export type Geom =
  | { t: 'Point'; c: Pos | null }
  | { t: 'LineString'; c: Pos[] }
  | { t: 'Polygon'; r: Pos[][] }
  | { t: 'MultiPoint'; g: Pos[] }
  | { t: 'MultiLineString'; g: Pos[][] }
  | { t: 'MultiPolygon'; g: Pos[][][] }
  | { t: 'GeometryCollection'; g: Geom[] }
  | { t: 'Tin'; T: Float64Array; M: Float64Array | null }; // T: m*9 (Dreieck a, b, c), M: je Dreieck

export const CRS = '<http://www.opengis.net/def/crs/EPSG/0/2056> ';

/** Text ohne CRS-Vorsatz (wie geo3d._ohne_crs). */
export function ohneCrs(s: string): string {
  s = s.trim();
  return s.startsWith('<') ? s.slice(s.indexOf('>') + 1).trim() : s;
}

class Leser {
  i = 0;
  readonly s: string;
  constructor(s: string) { this.s = s; }
  leer() { while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++; }
  wort(): string {
    this.leer();
    const a = this.i;
    while (this.i < this.s.length && /[A-Za-z]/.test(this.s[this.i])) this.i++;
    return this.s.slice(a, this.i).toUpperCase();
  }
  sieh(): string { this.leer(); return this.s[this.i] ?? ''; }
  zeichen(c: string) {
    this.leer();
    if (this.s[this.i] !== c) throw new Error(`WKT: «${c}» erwartet bei ${this.i}: ${this.s.slice(this.i, this.i + 30)}`);
    this.i++;
  }
  zahl(): number {
    this.leer();
    const a = this.i;
    while (this.i < this.s.length && /[-+0-9.eE]/.test(this.s[this.i])) this.i++;
    const v = Number(this.s.slice(a, this.i));
    if (a === this.i || Number.isNaN(v)) throw new Error(`WKT: Zahl erwartet bei ${a}`);
    return v;
  }
  /** «EMPTY»? (liest es dann) */
  leerWort(): boolean {
    this.leer();
    if (this.s.slice(this.i, this.i + 5).toUpperCase() === 'EMPTY') { this.i += 5; return true; }
    return false;
  }
  pos(): Pos {
    const p = [this.zahl()];
    while (/[-+0-9.]/.test(this.sieh()) || this.s.slice(this.i, this.i + 3).toLowerCase() === 'nan') {
      if (this.s.slice(this.i, this.i + 3).toLowerCase() === 'nan') { this.i += 3; p.push(NaN); } else p.push(this.zahl());
    }
    return p;
  }
  posListe(): Pos[] {
    this.zeichen('(');
    const l = [this.pos()];
    while (this.sieh() === ',') { this.i++; l.push(this.pos()); }
    this.zeichen(')');
    return l;
  }
  ringe(): Pos[][] {
    this.zeichen('(');
    const l = [this.posListe()];
    while (this.sieh() === ',') { this.i++; l.push(this.posListe()); }
    this.zeichen(')');
    return l;
  }
}

function geom(L: Leser): Geom {
  if (L.sieh() === '<') L.i = L.s.indexOf('>', L.i) + 1; // CRS auch vor Teilen einer Sammlung (geo3d.py liest es per Regex)
  const typ = L.wort();
  let dim = L.wort(); // Z, M, ZM oder leer
  if (dim && !/^(Z|M|ZM)$/.test(dim)) { L.i -= dim.length; dim = ''; }
  const leer = L.leerWort();
  switch (typ) {
    case 'POINT': {
      if (leer) return { t: 'Point', c: null };
      L.zeichen('('); const p = L.pos(); L.zeichen(')');
      return { t: 'Point', c: p };
    }
    case 'LINESTRING': return { t: 'LineString', c: leer ? [] : L.posListe() };
    case 'POLYGON': return { t: 'Polygon', r: leer ? [] : L.ringe() };
    case 'MULTIPOINT': {
      if (leer) return { t: 'MultiPoint', g: [] };
      L.zeichen('(');
      const g: Pos[] = [];
      do {
        if (g.length) L.i++;
        if (L.sieh() === '(') { L.i++; g.push(L.pos()); L.zeichen(')'); } else g.push(L.pos());
      } while (L.sieh() === ',');
      L.zeichen(')');
      return { t: 'MultiPoint', g };
    }
    case 'MULTILINESTRING': return { t: 'MultiLineString', g: leer ? [] : L.ringe() };
    case 'MULTIPOLYGON': {
      if (leer) return { t: 'MultiPolygon', g: [] };
      L.zeichen('(');
      const g = [L.ringe()];
      while (L.sieh() === ',') { L.i++; g.push(L.ringe()); }
      L.zeichen(')');
      return { t: 'MultiPolygon', g };
    }
    case 'GEOMETRYCOLLECTION': {
      if (leer) return { t: 'GeometryCollection', g: [] };
      L.zeichen('(');
      const g = [geom(L)];
      while (L.sieh() === ',') { L.i++; g.push(geom(L)); }
      L.zeichen(')');
      return { t: 'GeometryCollection', g };
    }
    case 'TIN': return tin(L, dim === 'ZM', leer);
  }
  throw new Error(`WKT: Typ ${typ} unbekannt`);
}

/** TIN: schneller Weg ohne Zwischenlisten (wie geo3d._lies_tins: Dreieck = Ring mit 4 Punkten, die ersten 3 zählen). */
function tin(L: Leser, zm: boolean, leer: boolean): Geom {
  if (leer) return { t: 'Tin', T: new Float64Array(0), M: zm ? new Float64Array(0) : null };
  const T: number[] = [], M: number[] = [];
  L.zeichen('(');
  do {
    if (T.length || M.length) L.i++;
    for (const ring of L.ringe().slice(0, 1)) {
      for (let k = 0; k < 3; k++) T.push(ring[k][0], ring[k][1], ring[k][2]);
      if (zm) M.push(ring[0][3]);
    }
  } while (L.sieh() === ',');
  L.zeichen(')');
  return { t: 'Tin', T: Float64Array.from(T), M: zm ? Float64Array.from(M) : null };
}

export function lies(s: string): Geom {
  const t = ohneCrs(s);
  if (!t) return { t: 'GeometryCollection', g: [] };
  const L = new Leser(t);
  const g = geom(L);
  L.leer();
  if (L.i !== t.length) throw new Error(`WKT: Rest nach Position ${L.i}`);
  return g;
}

/** Alle TINs eines Literals (auch in einer Sammlung), wie geo3d.lies_tins. */
export function tins(g: Geom): { T: Float64Array; M: Float64Array | null }[] {
  if (g.t === 'Tin') return [{ T: g.T, M: g.M }];
  if (g.t === 'GeometryCollection') return g.g.flatMap(tins);
  return [];
}

/** Alle Punkte (Ecken) eines Literals, wie geo3d.lies_punkte (Reihenfolge wie im Text). */
export function punkte(g: Geom): Pos[] {
  switch (g.t) {
    case 'Point': return g.c ? [g.c] : [];
    case 'LineString': return g.c;
    case 'Polygon': return g.r.flat();
    case 'MultiPoint': return g.g;
    case 'MultiLineString': return g.g.flat();
    case 'MultiPolygon': return g.g.flat(2);
    case 'GeometryCollection': return g.g.flatMap(punkte);
    case 'Tin': { const p: Pos[] = []; for (let i = 0; i < g.T.length; i += 3) p.push([g.T[i], g.T[i + 1], g.T[i + 2]]); return p; }
  }
}

export function istLeer(g: Geom): boolean {
  switch (g.t) {
    case 'Point': return !g.c;
    case 'LineString': return !g.c.length;
    case 'Polygon': return !g.r.length;
    case 'Tin': return !g.T.length;
    default: return g.g.length === 0 || (g.t === 'GeometryCollection' && g.g.every(istLeer));
  }
}

/** Zahl wie Python repr: Ganzzahl mit .0, nan, inf. */
export const zahlText = (v: number) => (v !== v ? 'nan' : !Number.isFinite(v) ? (v > 0 ? 'inf' : '-inf') : Number.isInteger(v) && Math.abs(v) < 1e16 ? v.toFixed(1) : String(v));
const z = zahlText;
const p2 = (p: Pos) => p.map(z).join(' ');
const liste = (l: Pos[]) => '(' + l.map(p2).join(', ') + ')';
const ringListe = (r: Pos[][]) => '(' + r.map(liste).join(', ') + ')';

/** WKT ohne CRS. Zahlen in kürzester verlustfreier Form (wie Python repr; Ganzzahlen mit .0). */
export function schreibe(g: Geom): string {
  switch (g.t) {
    case 'Point': return g.c ? `POINT (${p2(g.c)})` : 'POINT EMPTY';
    case 'LineString': return g.c.length ? `LINESTRING ${liste(g.c)}` : 'LINESTRING EMPTY';
    case 'Polygon': return g.r.length ? `POLYGON ${ringListe(g.r)}` : 'POLYGON EMPTY';
    case 'MultiPoint': return g.g.length ? `MULTIPOINT (${g.g.map((p) => `(${p2(p)})`).join(', ')})` : 'MULTIPOINT EMPTY';
    case 'MultiLineString': return g.g.length ? `MULTILINESTRING ${ringListe(g.g)}` : 'MULTILINESTRING EMPTY';
    case 'MultiPolygon': return g.g.length ? `MULTIPOLYGON (${g.g.map(ringListe).join(', ')})` : 'MULTIPOLYGON EMPTY';
    case 'GeometryCollection': return g.g.length ? `GEOMETRYCOLLECTION (${g.g.map(schreibe).join(', ')})` : 'GEOMETRYCOLLECTION EMPTY';
    case 'Tin': {
      const teile: string[] = [];
      for (let k = 0; k < g.T.length / 9; k++) {
        const o = k * 9, m = g.M ? ' ' + z(g.M[k]) : '';
        const q = (i: number) => `${z(g.T[o + i])} ${z(g.T[o + i + 1])} ${z(g.T[o + i + 2])}${m}`;
        teile.push(`((${q(0)}, ${q(3)}, ${q(6)}, ${q(0)}))`);
      }
      return (g.M ? 'TIN ZM (' : 'TIN Z (') + teile.join(', ') + ')';
    }
  }
}

export const literal = (g: Geom) => CRS + schreibe(g);
