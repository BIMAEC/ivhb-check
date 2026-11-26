/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * geo3d-Funktionen in TypeScript (BT.1, Schritt 1 aus reports/drafts/zielarchitektur-ts.md): die ersten 10 Gruppen, gleiche
 * Namen und Argumente wie tools/dispatcher/geo3d.py (Python bleibt die Referenz). Argumente und Ergebnisse sind WKT-Literale
 * (mit CRS) oder Zahlen; ein Fehler heisst «ungebunden» wie in Python.
 */
import { CRS, type Geom, istLeer, lies, literal, ohneCrs, punkte, tins } from './wkt.ts';
import { abstand, alsGeom, Ebene, flaeche, flaechenVon, gemeinsamerRand, huelle, innererPunkt, lage, linieInFlaechen,
  linienAlsGeom, linienLaenge, linienVon, type Poly, type Wasm2D } from './ebene.ts';
import { boden, hoehenraster, rastermaske, ueberdeckteTeile, zellenPolygone, zi, zj, type Raster } from './raster.ts';

/** bk.RASTER_VEREINIGUNG_M */
const RASTER = 1e-6;
export const GEOF_DISTANCE = 'http://www.opengis.net/def/function/geosparql/distance';
export const UOM_METRE = 'http://www.opengis.net/def/uom/OGC/1.0/metre';
export type Wert = string | number | boolean;
export type Funktion = (...a: any[]) => Wert;

/** Die Funktionen mit der übergebenen ifc-lite-WASM (nur die 2D-Booleans werden gebraucht). */
export function geo3d(wasm: Wasm2D): Record<string, Funktion> {
  const E = new Ebene(wasm);
  const merk = new Map<string, Geom>();
  const g = (s: string): Geom => { // gelesene Literale gemerkt (TINs sind gross und kommen oft wieder, wie geo3d._TINS_MERK)
    let x = merk.get(s);
    if (!x) { x = lies(s); if (merk.size > 256) merk.clear(); merk.set(s, x); }
    return x;
  };

  /** geo3d._projektion: Vereinigung der Dreiecke im Grundriss (Fläche > min), Rand nicht eingerastet (GEOS: grid 1e-6). */
  const projektion = (T: Float64Array, min: number): Poly[] => {
    const ps: Poly[] = [];
    for (let k = 0; k < T.length; k += 9) {
      const r = [[T[k], T[k + 1]], [T[k + 3], T[k + 4]], [T[k + 6], T[k + 7]], [T[k], T[k + 1]]];
      const a = ((r[1][0] - r[0][0]) * (r[2][1] - r[0][1]) - (r[2][0] - r[0][0]) * (r[1][1] - r[0][1])) / 2;
      if (!(Math.abs(a) > min)) continue;
      // Nadeln schmaler als das Raster 1e-6 fallen weg: GEOS rastet sie in union_all(grid_size=1e-6) zu einer Linie ein
      const l = Math.max(Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]), Math.hypot(r[0][0] - r[2][0], r[0][1] - r[2][1]));
      if (2 * Math.abs(a) / l >= RASTER) ps.push([r]);
    }
    return E.vereinige(ps, 1e-6); // bk.RASTER_VEREINIGUNG_M
  };

  // ---- Höhenraster (ueberdeckteTeile, umgrenzungsanteil, volumenTeil), gemerkt je Argumente wie die lru_cache in geo3d.py
  const terrainMerk = new Map<string, ReturnType<typeof boden>>();
  const bodenFn = (terrain: string) => {
    let f = terrainMerk.get(terrain);
    if (!f) {
      const T = tins(g(terrain))[0].T, seen = new Set<string>(), P: number[] = [];
      for (let i = 0; i < T.length; i += 3) { const k = `${T[i]},${T[i + 1]},${T[i + 2]}`; if (!seen.has(k)) { seen.add(k); P.push(T[i], T[i + 1], T[i + 2]); } }
      f = boden(T, Float64Array.from(P));
      terrainMerk.clear(); terrainMerk.set(terrain, f);
    }
    return f;
  };
  const alle = (s: string) => {
    const L = tins(g(s)).map((t) => t.T), n = L.reduce((a, t) => a + t.length, 0), out = new Float64Array(n);
    let o = 0; for (const t of L) { out.set(t, o); o += t.length; }
    return out;
  };
  let teileMerk: { k: string; v: ReturnType<typeof rechneTeile> } | null = null;
  function rechneTeile(gc: string, gw: string, terrain: string, zmin: number, zmax: number, nmax: number) {
    const bf = bodenFn(terrain);
    const r = hoehenraster(alle(gc), bf, zmin, zmax, nmax);
    if (!r || !gw || gw.includes('EMPTY')) return null;
    const m = rastermaske(alle(gw), r, bf);
    if (!m) return null;
    return { r, ...ueberdeckteTeile(r, m) };
  }
  const teile = (...a: [string, string, string, number, number, number]) => {
    const k = a.join('\u0000');
    if (teileMerk?.k !== k) teileMerk = { k, v: rechneTeile(...a) };
    return teileMerk.v;
  };
  const teilNr = (teil: string, t: { r: Raster; nr: Int32Array }) => {
    const p = innererPunkt(flaechenVon(g(teil)));
    if (!p) return 0;
    return t.nr[zj(t.r, p[1]) * t.r.nx + zi(t.r, p[0])];
  };
  const sammlung = (gs: Geom[]) => literal({ t: 'GeometryCollection', g: gs });
  const zwei = (x: Geom) => flaechenVon(x);

  const F: Record<string, Funktion> = {
    minZ: (s: string) => {
      const ts = tins(g(s));
      let m = Infinity;
      if (ts.length) { for (const { T } of ts) for (let i = 2; i < T.length; i += 3) if (T[i] < m) m = T[i]; return m; }
      for (const p of punkte(g(s))) if (p[2] < m) m = p[2];
      return m;
    },
    maxZ: (s: string) => {
      const ts = tins(g(s));
      let m = -Infinity;
      if (ts.length) { for (const { T } of ts) for (let i = 2; i < T.length; i += 3) if (T[i] > m) m = T[i]; return m; }
      for (const p of punkte(g(s))) if (p[2] > m) m = p[2];
      return m;
    },
    mitte2D: (s: string) => { // Mittel der verschiedenen Eckpunkte des ersten TIN
      const T = tins(g(s))[0].T, seen = new Set<string>();
      let e = 0, n = 0, k = 0;
      for (let i = 0; i < T.length; i += 3) {
        const key = `${T[i]},${T[i + 1]},${T[i + 2]}`;
        if (!seen.has(key)) { seen.add(key); e += T[i]; n += T[i + 1]; k++; }
      }
      return CRS + `POINT(${e / k} ${n / k})`;
    },
    laenge2D: (s: string) => linienVon(g(s)).reduce((a, l) => a + linienLaenge(l), 0),
    flaeche2D: (s: string) => {
      const x = g(s);
      if (!ohneCrs(s).startsWith('TIN') && !s.includes('TIN')) return flaeche(flaechenVon(x));
      return flaeche(projektion(tins(x)[0].T, 1e-8)); // bk.op_grundrissprojektion (Fläche > 1e-8)
    },
    grundriss: (s: string) => {
      const pr = tins(g(s)).flatMap(({ T }) => projektion(T, 1e-9));
      if (!tins(g(s)).length) return CRS + 'GEOMETRYCOLLECTION EMPTY';
      return literal(alsGeom(E.vereinige(pr, 1e-6)));
    },
    anzahlTeile: (s: string) => {
      const x = g(s);
      if (istLeer(x)) return 0;
      return 'g' in x ? x.g.length : 1;
    },
    teil: (s: string, i: number) => {
      const x = g(s);
      if (!('g' in x)) { if (i === 1) return literal(x); throw new Error('teil: Index'); }
      const y = x.g[Math.trunc(i) - 1];
      if (y === undefined) throw new Error('teil: Index');
      if (x.t === 'GeometryCollection') return literal(y as Geom);
      if (x.t === 'MultiLineString') return literal({ t: 'LineString', c: y as any });
      if (x.t === 'MultiPolygon') return literal({ t: 'Polygon', r: y as any });
      return literal({ t: 'Point', c: y as any });
    },
    vereinige: (s: string) => {
      const x = g(s);
      if (x.t !== 'GeometryCollection' || !x.g.length) return CRS + 'GEOMETRYCOLLECTION EMPTY';
      if (x.g.some((y) => y.t !== 'Polygon' && y.t !== 'MultiPolygon')) throw new Error('vereinige: nur Flächen (BT.1)');
      const u = E.vereinige(zwei(x));
      return u.length ? literal(alsGeom(u)) : CRS + 'GEOMETRYCOLLECTION EMPTY';
    },
    differenz: (a: string, b: string) => literal(alsGeom(E.differenz(zwei(g(a)), zwei(g(b))))),
    schnitt: (a: string, b: string) => {
      const A = g(a), B = g(b), fa = zwei(A), fb = zwei(B);
      const la = fa.length ? [] : linienVon(A), lb = fb.length ? [] : linienVon(B);
      if (fa.length && fb.length) {
        const r = E.schnitt(fa, fb);
        if (r.length) return literal(alsGeom(r));
        const rand = gemeinsamerRand(fa, fb);
        return literal(rand.length ? linienAlsGeom(rand) : { t: 'Polygon', r: [] });
      }
      if (la.length && fb.length) return literal(linienAlsGeom(linieInFlaechen(la, fb)));
      if (lb.length && fa.length) return literal(linienAlsGeom(linieInFlaechen(lb, fa)));
      if (istLeer(A) || istLeer(B)) return literal(fa.length || fb.length ? { t: 'Polygon', r: [] } : { t: 'LineString', c: [] });
      throw new Error('schnitt: Linie ∩ Linie nicht umgesetzt (BT.1)');
    },
    [GEOF_DISTANCE]: (a: string, b: string, uom: string) => {
      if (uom !== UOM_METRE) throw new Error(`geof:distance: nur uom:metre, nicht ${uom}`);
      for (const w of [a, b]) { const v = w.trim(); if (v.startsWith('<') && !v.slice(0, v.indexOf('>')).includes('EPSG/0/2056')) throw new Error('geof:distance: nur EPSG:2056'); }
      const A = g(a), B = g(b);
      if (istLeer(A) || istLeer(B)) throw new Error('geof:distance: leere Geometrie');
      return abstand(A, B);
    },
    abstand2D: (a: string, b: string) => {
      const P = punkte(g(a));
      if (!P.length) throw new Error('geo3d:abstand2D: keine Punkte');
      return Math.round(abstand(huelle(P.map((p) => [p[0], p[1]])), g(b)) * 1e6) / 1e6;
    },
    enthaelt2D: (a: string, b: string) => {
      const A = zwei(g(a)), B = g(b);
      if (!A.length || istLeer(B)) return false;
      if (B.t !== 'Point') throw new Error('enthaelt2D: nur Punkt (BT.1)');
      return A.some((p) => lage(B.c!, p) === 1);
    },
    puffer: (s: string, d: number) => {
      const x = g(s);
      if (istLeer(x)) return CRS + 'POLYGON EMPTY';
      return literal(alsGeom(E.puffer(x, d)));
    },
    ueberdeckteTeile: (gc: string, gw: string, terrain: string, zmin: number, zmax: number, nmax: number) => {
      const t = teile(gc, gw, terrain, zmin, zmax, nmax);
      if (!t) return CRS + 'GEOMETRYCOLLECTION EMPTY';
      const gs: Geom[] = [];
      for (let k = 1; k <= t.n; k++) gs.push(alsGeom(zellenPolygone(t.r, t.nr, k)));
      return sammlung(gs);
    },
    umgrenzungsanteil: (teil: string, gc: string, gw: string, terrain: string, zmin: number, zmax: number, nmax: number) => {
      const t = teile(gc, gw, terrain, zmin, zmax, nmax);
      if (!t) throw new Error('Teil nicht im Raster');
      const k = teilNr(teil, t);
      if (k === 0 || t.kanten[k] === 0) throw new Error('Teil nicht im Raster');
      return t.an[k] / t.kanten[k];
    },
    volumenTeil: (teil: string, gc: string, gw: string, terrain: string, zmin: number, zmax: number, nmax: number) => {
      const t = teile(gc, gw, terrain, zmin, zmax, nmax);
      if (!t) throw new Error('Teil nicht im Raster');
      const k = teilNr(teil, t);
      if (k === 0) throw new Error('Teil nicht im Raster');
      let h = 0;
      for (let i = 0; i < t.nr.length; i++) if (t.nr[i] === k) h += t.r.oben[i] - t.r.boden[i];
      return h * t.r.zelle * t.r.zelle;
    },
  };
  return F;
}
