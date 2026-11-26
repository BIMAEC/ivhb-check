/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * geo3d-Funktionen in TypeScript (BT.1, Schritt 1 aus reports/drafts/zielarchitektur-ts.md): die ersten 10 Gruppen, gleiche
 * Namen und Argumente wie tools/dispatcher/geo3d.py (Python bleibt die Referenz). Argumente und Ergebnisse sind WKT-Literale
 * (mit CRS) oder Zahlen; ein Fehler heisst «ungebunden» wie in Python.
 */
import { CRS, type Geom, istLeer, lies, literal, ohneCrs, punkte, tins, zahlText as r } from './wkt.ts';
import { abstand, alsGeom, Ebene, entlang, flaeche, flaechenVon, gemeinsamerRand, huelle, innererPunkt, lage, lageVieler, linieInFlaechen,
  einfacherRing, linienAlsGeom, linienLaenge, linienVon, minRechteck, type Poly, polyFlaeche, ringFlaeche, schneidenFlaechen, schwerpunkt, vereinfacheRing,
  type Wasm2D } from './ebene.ts';
import { baryEins, boden, hoehenraster, nzVon, rastermaske, Suchgitter, TerrainTIN, ueberdeckteTeile, zellenPolygone, zi, zj, type Raster } from './raster.ts';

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
  Object.assign(F, punktFunktionen(g, alle));
  Object.assign(F, flaechenFunktionen({ g, E, alle, projektion, bodenFn, F }));
  Object.assign(F, gruppe3({ g, E, alle, projektion, bodenFn, F }));
  return F;
}

// ---------------------------------------------------------------------------- TS.M Gruppe 2: Umrisse, Seiten, Rechteck, Teile, Abstände

interface Umgebung {
  g: (s: string) => Geom; E: Ebene; alle: (s: string) => Float64Array;
  projektion: (T: Float64Array, min: number) => Poly[]; bodenFn: (t: string) => (e: number, n: number) => number;
  F: Record<string, Funktion>;
}
const p2 = (p: number[]) => [p[0], p[1]];
/** _g(linie), bei MultiLineString die erste Linie: erster und letzter Punkt */
function linieEnden(x: Geom): [number[], number[]] {
  const c = x.t === 'MultiLineString' ? x.g[0] : x.t === 'LineString' ? x.c : punkte(x);
  return [p2(c[0]), p2(c[c.length - 1])];
}
/** getattr(geo, "geoms", [geo]): oberste Teile */
const teileVon = (x: Geom): Geom[] => {
  if (x.t === 'GeometryCollection') return x.g;
  if (x.t === 'MultiPolygon') return x.g.map((r) => ({ t: 'Polygon', r }) as Geom);
  if (x.t === 'MultiLineString') return x.g.map((c) => ({ t: 'LineString', c }) as Geom);
  if (x.t === 'MultiPoint') return x.g.map((c) => ({ t: 'Point', c }) as Geom);
  return [x];
};
const ringText = (r: number[][]) => '(' + r.map((p) => `${r2(p[0])} ${r2(p[1])}`).join(', ') + ')';
const r2 = r;
/** GEOS contains(Punkt) für Flächen: echt innen */
const enthaeltPunkt = (fl: Poly[], p: number[]) => fl.some((q) => lage(p, q) === 1);

function flaechenFunktionen(U: Umgebung): Record<string, Funktion> {
  const { g, E, alle, projektion } = U;
  const azimut = (linie: string, flaeche: string) => {
    const [[x0, y0], [x1, y1]] = linieEnden(g(linie));
    let nx = y1 - y0, ny = -(x1 - x0);
    const n = Math.hypot(nx, ny) || 1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (enthaeltPunkt(flaechenVon(g(flaeche)), [mx + 0.01 * nx / n, my + 0.01 * ny / n])) { nx = -nx; ny = -ny; }
    return rund(modPy(Math.atan2(nx, ny) * (180 / Math.PI), 360), 6);
  };
  const streifenRing = (linie: string, flaeche: string, tiefe: number) => {
    const [[x0, y0], [x1, y1]] = linieEnden(g(linie));
    const a = azimut(linie, flaeche) * Math.PI / 180, nx = Math.sin(a) * tiefe, ny = Math.cos(a) * tiefe;
    return [[x0, y0], [x1, y1], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny], [x0, y0]];
  };
  /** _gc_oder_leer: rein flächige Sammlung vereinigt */
  const gcOderLeer = (s: string): Geom => {
    const t = ohneCrs(s || '').trim();
    const x = t && !t.replace(/ /g, '').endsWith('()') ? g(t) : g('');
    // vereinigt wie GEOS (OverlayNG): äussere Ringe im Uhrzeigersinn, Löcher gegen (i_overlay umgekehrt)
    if (x.t === 'GeometryCollection' && !istLeer(x) && x.g.every((p) => p.t === 'Polygon' || p.t === 'MultiPolygon'))
      return alsGeom(E.vereinige(flaechenVon(x)).map((p) => p.map((q) => q.slice().reverse())));
    return x;
  };
  const polysOben = (x: Geom) => teileVon(x).filter((p) => p.t === 'Polygon' && !istLeer(p)).map((p) => (p as { r: number[][][] }).r.map((q) => q.map(p2)));
  const flaecheAus = (x: Geom) => flaeche(flaechenVon(x));
  /** Punkt-zu-Geometrie-Abstand (GEOS distance) */
  const abstandPunkt = (x: Geom, p: number[]) => abstand(x, { t: 'Point', c: p });
  const groesste = (ps: Poly[]) => ps.reduce((m, p) => (polyFlaeche(p) > polyFlaeche(m) ? p : m), ps[0]);

  return {
    azimut,
    streifen: (linie: string, flaeche: string, tiefe: number) => CRS + 'POLYGON (' + ringText(streifenRing(linie, flaeche, tiefe)) + ')',
    seiten: (u: string) => {
      const x = g(u);
      if (x.t !== 'Polygon') throw new Error('seiten: kein Polygon');
      const k = x.r[0], out: string[] = [];
      for (let i = 0; i + 1 < k.length; i++) if (Math.hypot(k[i + 1][0] - k[i][0], k[i + 1][1] - k[i][1]) > 1e-6) out.push(ringText([k[i], k[i + 1]]));
      return CRS + (out.length ? 'MULTILINESTRING (' + out.join(', ') + ')' : 'MULTILINESTRING EMPTY');
    },
    [GEOF_BOUNDARY]: (s: string) => {
      const x = g(s), ringe = flaechenVon(x).flat();
      if (!ringe.length) throw new Error('geof:boundary: nur Flächen (TS.M)');
      if (x.t === 'Polygon' && ringe.length === 1) return CRS + 'LINESTRING ' + ringText(ringe[0]);
      return CRS + 'MULTILINESTRING (' + ringe.map(ringText).join(', ') + ')';
    },
    probenUmriss: (s: string, abstand: number) => {
      const out: number[][] = [];
      for (const p of polysOben(g(s))) {
        const k = p[0].slice(0, -1);
        k.forEach((a, i) => {
          const b = k[(i + 1) % k.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / abstand));
          for (let j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
        });
      }
      return mpWkt(out);
    },
    nachInnen: (pts: string, linie: string, umriss: string, d: number) => {
      const P = liesPunkte(linie), [x0, y0] = P[0], [x1, y1] = P[P.length - 1];
      const u = flaechenVon(g(umriss)), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      return mpWkt(mp(pts).map(([e, n]) => { const q = [e + d * nx, n + d * ny]; return enthaeltPunkt(u, q) ? q : [e - d * nx, n - d * ny]; }));
    },
    leerIn: (pts: string, poly: string) => {
      const zr = poly && poly.trim() ? flaechenVon(g(poly)) : null;
      return mpWkt(mp(pts).map(([e, n, z]) => [e, n, zr && enthaeltPunkt(zr, [e, n]) ? NaN : z]));
    },
    projektionsLaenge: (teil: string, linie: string) => {
      const [[x0, y0], [x1, y1]] = linieEnden(g(linie)), d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 1e-9) return 0;
      const ux = (x1 - x0) / d, uy = (y1 - y0) / d, st: [number, number][] = [];
      for (const p of flaechenVon(g(teil))) {
        if (!(polyFlaeche(p) > 0)) continue;
        const s = p.flat().map((q) => (q[0] - x0) * ux + (q[1] - y0) * uy);
        st.push([Math.min(...s), Math.max(...s)]);
      }
      let summe = 0, ende = -Infinity;
      for (const [a, b] of st.sort((u, v) => u[0] - v[0] || u[1] - v[1])) if (b > ende) { summe += b - Math.max(a, ende); ende = b; }
      return summe;
    },
    maxAbstand: (a: string, b: string) => {
      const A = g(a), B = g(b), P = punkte(A);
      if (istLeer(A) || !P.length) throw new Error('geo3d:maxAbstand: a leer');
      if (istLeer(B)) throw new Error('geo3d:maxAbstand: b leer');
      return Math.max(...P.map((p) => abstandPunkt(B, p2(p))));
    },
    winkelZurNaechsten: (richtung: number, ort: string, linien: string) => {
      const o = g(ort);
      let best: [number, number, number] | null = null;
      for (const x of teileVon(gcOderLeer(linien))) {
        if (istLeer(x)) continue;
        const zuege = x.t === 'Polygon' || x.t === 'MultiPolygon' ? flaechenVon(x).flat() : linienVon(x);
        for (const c of zuege) for (let i = 0; i + 1 < c.length; i++) {
          const [p, q] = [c[i], c[i + 1]];
          if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) continue;
          const d = abstand({ t: 'LineString', c: [p, q] }, o);
          if (best === null || d < best[0]) best = [d, q[0] - p[0], q[1] - p[1]];
        }
      }
      if (!best) throw new Error('geo3d:winkelZurNaechsten: keine Linie');
      return winkel(richtung, achse(best[1], best[2]));
    },
    minRechteck: (s: string) => {
      const R = minRechteck(punkte(g(s)).map(p2));
      if (!R) throw new Error('minRechteck: entartet (TS.M)');
      return CRS + 'POLYGON (' + ringText(R) + ')';
    },
    laengsRichtung: (s: string) => {
      const R = minRechteck(punkte(g(s)).map(p2));
      if (!R) throw new Error('laengsRichtung: entartet (TS.M)');
      const a = [R[1][0] - R[0][0], R[1][1] - R[0][1]], b = [R[2][0] - R[1][0], R[2][1] - R[1][1]];
      return achse(...((a[0] ** 2 + a[1] ** 2 >= b[0] ** 2 + b[1] ** 2 ? a : b) as [number, number]));
    },
    traufRuecksprung: (oben: string, unten: string, eindeutig: number) => {
      const o = g(oben), u = g(unten);
      if (istLeer(o) || istLeer(u)) throw new Error('geo3d:traufRuecksprung: leere Geometrie');
      const R = minRechteck(punkte(o).map(p2));
      if (!R) throw new Error('traufRuecksprung: entartet (TS.M)');
      const d = [Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1]), Math.hypot(R[2][0] - R[1][0], R[2][1] - R[1][1])];
      const lang = d[0] >= d[1] ? 0 : 1;
      const ax = (i: number) => { const L = Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]) || 1; return [(R[i + 1][0] - R[i][0]) / L, (R[i + 1][1] - R[i][1]) / L]; };
      const achsen = [ax(1 - lang)];
      if (Math.max(...d) < Math.min(...d) * eindeutig) achsen.push(ax(lang));
      const po = punkte(o).map(p2), pu = punkte(u).map(p2); // Reichweite über Hüllen = über alle Punkte
      const reich = (P: number[][], n: number[]) => Math.max(...P.map((p) => p[0] * n[0] + p[1] * n[1]));
      let best = -Infinity;
      for (const n of achsen) { const m = [-n[0], -n[1]]; best = Math.max(best, Math.min(reich(pu, n) - reich(po, n), reich(pu, m) - reich(po, m))); }
      return Math.max(0, best);
    },
    schwerpunkt2D: (w: string) => {
      const c = schwerpunkt(projektion(tins(g(w))[0].T, 1e-9));
      return CRS + (c ? `POINT (${r(c[0])} ${r(c[1])})` : 'POINT EMPTY');
    },
    teilNr: (s: string, w: string) => {
      const pr = projektion(tins(g(w))[0].T, 1e-9), T = teileVon(g(s));
      for (let i = 0; i < T.length; i++) if (schneidenFlaechen(flaechenVon(T[i]), pr)) return i + 1;
      return 0;
    },
    nachFlaeche: (s: string) => {
      const x = g(s);
      if (x.t !== 'GeometryCollection' || !x.g.length) return CRS + 'GEOMETRYCOLLECTION EMPTY';
      const k = (y: Geom) => { const P = punkte(y); return [-rund(flaecheAus(y), 6), rund(Math.min(...P.map((p) => p[0])), 6), rund(Math.min(...P.map((p) => p[1])), 6)]; };
      const L = x.g.map((y) => ({ y, k: k(y) })).sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2]);
      return literal({ t: 'GeometryCollection', g: L.map((v) => v.y) });
    },
    teileIn: (s: string, poly: string) => {
      const P = flaechenVon(g(poly)), x = g(s);
      if (x.t !== 'GeometryCollection' && x.t !== 'MultiPolygon') return CRS + 'GEOMETRYCOLLECTION EMPTY';
      const drin = teileVon(x).filter((t) => {
        const f = flaechenVon(t);
        return f.length > 0 && P.length > 0 && flaeche(E.differenz(f, P)) < 1e-9 && flaeche(f) > 0;
      });
      return drin.length ? literal({ t: 'GeometryCollection', g: drin }) : CRS + 'GEOMETRYCOLLECTION EMPTY';
    },
    tinsUeber: (gc: string, poly: string) => {
      const p = flaechenVon(g(poly)), teile: string[] = [];
      for (const { T } of tins(g(gc))) {
        const dr: Poly[] = [];
        for (let o = 0; o < T.length; o += 9) {
          const q = [[T[o], T[o + 1]], [T[o + 3], T[o + 4]], [T[o + 6], T[o + 7]], [T[o], T[o + 1]]];
          if (Math.abs(ringFlaeche(q)) > 1e-9) dr.push([q]);
        }
        if (p.length && flaeche(E.schnitt(E.vereinige(dr), p)) > 1e-6) teile.push(ohneCrs(literal({ t: 'Tin', T, M: null })));
      }
      return CRS + (teile.length ? 'GEOMETRYCOLLECTION Z (' + teile.join(', ') + ')' : 'GEOMETRYCOLLECTION EMPTY');
    },
    hauptdach: (gc: string, umriss: string, anteil: number) => {
      const A = flaecheAus(g(umriss));
      const teile = tins(g(gc)).filter(({ T }) => flaeche(projektion(T, 1e-9)) >= anteil * A).map(({ T }) => ohneCrs(literal({ t: 'Tin', T, M: null })));
      return CRS + (teile.length ? 'GEOMETRYCOLLECTION Z (' + teile.join(', ') + ')' : 'GEOMETRYCOLLECTION EMPTY');
    },
    getragen: (w: string, traeger: string, abst: number, tol: number) => {
      const T = tins(g(w))[0].T, pr = projektion(T, 1e-9);
      if (!pr.length) return false;
      let unten = Infinity;
      for (let i = 2; i < T.length; i += 3) unten = Math.min(unten, T[i]);
      const zone = E.puffer(alsGeom(pr), abst);
      for (const { T: S } of tins(g(traeger))) {
        const seen = new Set<string>();
        let e = 0, n = 0, k = 0, zmax = -Infinity;
        for (let i = 0; i < S.length; i += 3) {
          const key = `${S[i]},${S[i + 1]},${S[i + 2]}`;
          if (!seen.has(key)) { seen.add(key); e += S[i]; n += S[i + 1]; k++; }
          zmax = Math.max(zmax, S[i + 2]);
        }
        if (k && enthaeltPunkt(zone, [e / k, n / k]) && Math.abs(zmax - unten) <= tol) return true;
      }
      return false;
    },
    volumenUeber: (gc: string, terrain: string, zmin: number, zmax: number, nmax: number) => {
      const rr = hoehenraster(alle(gc), U.bodenFn(terrain), zmin, zmax, nmax);
      if (!rr) return 0;
      let h = 0;
      for (let i = 0; i < rr.oben.length; i++) { const d = rr.oben[i] - rr.boden[i]; if (d > 0) h += d; }
      return h * rr.zelle ** 2;
    },
    rasterIn: (tin: string, schritt: number, rand: number) => {
      const u = projektion(tins(g(tin))[0].T, 1e-8);
      if (!u.length) return 'MULTIPOINT EMPTY';
      const gr = groesste(u);
      let innen = E.puffer(alsGeom([gr]), -rand);
      if (!innen.length) innen = [gr];
      const p = groesste(innen);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of p[0]) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      const out: string[] = [];
      for (const x of arange(x0 + schritt / 2, x1, schritt)) for (const y of arange(y0 + schritt / 2, y1, schritt))
        if (lage([x, y], p) === 1) out.push(`(${r(x)} ${r(y)})`);
      if (!out.length) { const q = innererPunkt([p])!; out.push(`(${r(q[0])} ${r(q[1])})`); }
      return CRS + 'MULTIPOINT (' + out.join(', ') + ')';
    },
    hoehenlinie: (terrain: string, ort: string, puffer: number, minGefaelle: number, raster = 1) => {
      const t = new TerrainTIN(tins(g(terrain))[0].T);
      const zone = E.puffer(g(ort), puffer);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of zone) for (const q of p[0]) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      const pts: number[][] = [];
      for (const x of arange(x0, x1 + 1e-9, raster)) for (const y of arange(y0, y1 + 1e-9, raster)) if (enthaeltPunkt(zone, [x, y])) pts.push([x, y]);
      if (pts.length < 3) throw new Error('geo3d:hoehenlinie: zu wenig Terrainpunkte');
      // kleinste Quadrate z = a·(x−x0) + b·(y−y0) + c über die Normalgleichungen
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
      for (const [x, y] of pts) {
        const row = [x - x0, y - y0, 1], z = t.hoehe(x, y);
        for (let i = 0; i < 3; i++) { v[i] += row[i] * z; for (let j = 0; j < 3; j++) M[i][j] += row[i] * row[j]; }
      }
      const [a, b] = loese3(M, v);
      if (Math.hypot(a, b) < minGefaelle) throw new Error('geo3d:hoehenlinie: kein Hang');
      return achse(-b, a);
    },
    huellenPuffer: (s: string, d: number) => {
      const x = g(s);
      const teile = x.t === 'GeometryCollection' || x.t.startsWith('Multi') ? teileVon(x) : [];
      if (!teile.length) return CRS + 'POLYGON EMPTY';
      const zr = teile.flatMap((t) => E.puffer(huelle(punkte(t).map(p2)), d));
      return literal(alsGeom(E.vereinige(zr)));
    },
    eckband: (linie: string, flaeche: string, tiefe: number) => {
      const L = g(linie), [c0, c1] = linieEnden(L), Fl = g(flaeche);
      const st = streifenRing(linie, flaeche, tiefe), streifen: Poly = [st];
      const teile: Poly[] = [streifen];
      const a1 = azimut(linie, flaeche);
      for (const c of [c0, c1]) for (const P of polysOben(Fl)) {
        const k = P[0].slice(0, -1);
        k.forEach((q, i) => {
          if (Math.hypot(q[0] - c[0], q[1] - c[1]) > 1e-6) return;
          for (const nb of [k[(i - 1 + k.length) % k.length], k[(i + 1) % k.length]]) {
            if (abstand(L, { t: 'Point', c: nb }) < 1e-6) continue;
            const a2 = azimut(CRS + `LINESTRING (${r(c[0])} ${r(c[1])}, ${r(nb[0])} ${r(nb[1])})`, flaeche);
            const d = modPy(a2 - a1 + 540, 360) - 180, am = (a1 + d / 2) * Math.PI / 180;
            if (Math.abs(d) < 1e-9 || lage([c[0] + 0.01 * Math.sin(am), c[1] + 0.01 * Math.cos(am)], streifen) === 1) continue;
            const n = Math.max(2, Math.trunc(Math.abs(d) / 5) + 1), bogen: number[][] = [];
            for (let j = 0; j <= n; j++) { const w = (a1 + d * j / n) * Math.PI / 180; bogen.push([c[0] + tiefe * Math.sin(w), c[1] + tiefe * Math.cos(w)]); }
            teile.push([[c, ...bogen, c]]);
          }
        });
      }
      return literal(alsGeom(E.vereinige(teile)));
    },
    baulinienAbstand: (fl: string, linie: string, umriss?: string) => {
      const F = g(fl), L = g(linie);
      if (umriss !== undefined && abstand(g(umriss), L) > 0) return abstand(F, L);
      const ring = linksPuffer(linienVon(L)[0], 500); // nur die erste Linie (die Baulinien kommen als LINESTRING)
      // Ecken von F ∩ Bereich; bei einer Fläche genügt ihr Rand (Ecken des Bereichs in F liegen auf L, Abstand 0)
      const st = linienImRing(linienVon(F), ring), pts: number[][] = [];
      for (let i = 0; i < st.length; i += 2) if (Math.hypot(st[i + 1][0] - st[i][0], st[i + 1][1] - st[i][1]) >= 1e-9) pts.push(st[i], st[i + 1]);
      if (!pts.length) return abstand(F, L);
      return -Math.max(0, ...pts.map((p) => abstandPunkt(L, p)));
    },
    anStrasse: (seite: string, umriss: string, parzelle: string, tiefe: number, angrenzend: number, spiel: number, strassen: string, linien: string) => {
      const L = g(seite), zug = L.t === 'MultiLineString' ? L.g[0].map(p2) : linienVon(L)[0];
      const a = azimut(seite, umriss) * Math.PI / 180, nx = Math.sin(a), ny = Math.cos(a);
      const rand = flaechenVon(g(parzelle)).flat();
      const st = gcOderLeer(strassen), li = gcOderLeer(linien);
      const stp = istLeer(st) ? null : E.puffer(st, angrenzend);
      const liF = flaechenVon(li), liL = liF.length ? [] : linienVon(li);
      const laenge = linienLaenge(zug);
      let ja = 0, n = 0;
      for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const q = entlang(zug, t * laenge), p = [q[0] + nx * 0.01, q[1] + ny * 0.01];
        const e = [p[0] + nx * tiefe, p[1] + ny * tiefe];
        const hits = strahlTreffer(p, e, rand);
        if (!hits.length) continue;
        const d = Math.min(...hits.map((h) => h.s));
        const h = hits.find((x) => x.s === d)!;
        n++;
        let qd = Infinity;
        if (!istLeer(li)) {
          if (liF.length) { const st2 = linieInFlaechen([[p, e]], liF); if (st2.length) qd = Math.hypot(st2[0][0][0] - p[0], st2[0][0][1] - p[1]); }
          else { const hl = strahlTreffer(p, e, liL); if (hl.length) qd = Math.min(...hl.map((x) => x.s)); }
        }
        if ((stp && lageVieler(h.p, stp) >= 0) || qd <= d + spiel) ja++;
      }
      if (n === 0) throw new Error('geo3d:anStrasse: kein Parzellenrand vor der Seite');
      return ja >= 3;
    },
  };
}

export const GEOF_BOUNDARY = 'http://www.opengis.net/def/function/geosparql/boundary';

/** np.arange(a, b, s) */
export function arange(a: number, b: number, s: number): number[] {
  const n = Math.max(0, Math.ceil((b - a) / s));
  return Array.from({ length: n }, (_, i) => a + i * s);
}
/** 3×3 lösen (Gauss mit Pivot) */
function loese3(M: number[][], v: number[]): number[] {
  const A = M.map((row, i) => [...row, v[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let i = c + 1; i < 3; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    [A[c], A[p]] = [A[p], A[c]];
    for (let i = c + 1; i < 3; i++) { const f = A[i][c] / A[c][c]; for (let j = c; j < 4; j++) A[i][j] -= f * A[c][j]; }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) { let s = A[i][3]; for (let j = i + 1; j < 3; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
  return x;
}
/** Strahl p→e gegen Linienzüge: Treffer mit Abstand s ab p (Punkte; bei Überlappung beide Enden). */
function strahlTreffer(p: number[], e: number[], zuege: number[][][]): { s: number; p: number[] }[] {
  const dx = e[0] - p[0], dy = e[1] - p[1], L = Math.hypot(dx, dy), out: { s: number; p: number[] }[] = [];
  for (const z of zuege) for (let i = 0; i + 1 < z.length; i++) {
    const c = z[i], d = z[i + 1], ex = d[0] - c[0], ey = d[1] - c[1];
    const den = dx * ey - dy * ex;
    if (den !== 0) {
      const t = ((c[0] - p[0]) * ey - (c[1] - p[1]) * ex) / den, u = ((c[0] - p[0]) * dy - (c[1] - p[1]) * dx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push({ s: t * L, p: [p[0] + t * dx, p[1] + t * dy] });
    } else if ((c[0] - p[0]) * dy - (c[1] - p[1]) * dx === 0) {
      for (const q of [c, d]) { const t = ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / (L * L); if (t >= 0 && t <= 1) out.push({ s: t * L, p: q }); }
    }
  }
  return out;
}
/** Einseitiger Puffer links einer Linie wie GEOS buffer(d, single_sided=True): geschlossene Kurve aus der Linie (vorwärts) und
 *  der um d nach links versetzten Linie (rückwärts; Bögen an Rechtsknicken, Schnittpunkt an Linksknicken). Innen ist, was die
 *  Kurve umläuft (Umlaufzahl ≠ 0); die Linie selbst trennt, auch wenn ein späterer Abschnitt links davon liegt (Neftenbach). */
function linksPuffer(z0: number[][], d: number): number[][] {
  const z: number[][] = [];
  for (const q of z0) if (!z.length || q[0] !== z[z.length - 1][0] || q[1] !== z[z.length - 1][1]) z.push(q);
  const N: number[][] = [];
  for (let i = 0; i + 1 < z.length; i++) {
    const [a, b] = [z[i], z[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    N.push([-(b[1] - a[1]) / L * d, (b[0] - a[0]) / L * d]);
  }
  const off: number[][] = [[z[0][0] + N[0][0], z[0][1] + N[0][1]]];
  for (let i = 1; i < z.length; i++) {
    const p = z[i], n1 = N[i - 1];
    off.push([p[0] + n1[0], p[1] + n1[1]]);
    if (i + 1 >= z.length) break;
    const n2 = N[i], k = n1[0] * n2[1] - n1[1] * n2[0];
    if (k < 0) { // Rechtsknick: links aussen, Bogen im Uhrzeigersinn
      const a0 = Math.atan2(n1[1], n1[0]), a1 = Math.atan2(n2[1], n2[0]);
      const w = -modPy(a0 - a1, 2 * Math.PI), m = Math.trunc(Math.abs(w) / (Math.PI / 32) + 0.5);
      for (let j = 1; j < m; j++) { const t = a0 + w * j / m; off.push([p[0] + d * Math.cos(t), p[1] + d * Math.sin(t)]); }
    } else if (k > 0) off.push(p); // Linksknick: über die Ecke selbst (GEOS addInsideTurn ohne Schnittpunkt)
    off.push([p[0] + n2[0], p[1] + n2[1]]);
  }
  return [...z, ...off.reverse(), z[0]];
}
/** Umlaufzahl eines geschlossenen Rings um p */
function umlauf(p: number[], r: number[][]): number {
  let w = 0;
  for (let i = 0; i + 1 < r.length; i++) {
    const a = r[i], b = r[i + 1], k = (b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1]);
    if (a[1] <= p[1]) { if (b[1] > p[1] && k > 0) w++; } else if (b[1] <= p[1] && k < 0) w--;
  }
  return w;
}
/** Punkte von (Linien ∩ Bereich des Rings mit Umlaufzahl ≠ 0): Ecken der Stücke, wie shapely.get_coordinates(F ∩ B). */
function linienImRing(zuege: number[][][], ring: number[][]): number[][] {
  const out: number[][] = [];
  for (const l of zuege) for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i], b = l[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], ts = [0, 1];
    for (let j = 0; j + 1 < ring.length; j++) {
      const c = ring[j], e = ring[j + 1], ex = e[0] - c[0], ey = e[1] - c[1], den = dx * ey - dy * ex;
      if (den === 0) continue;
      const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      const tm = (ts[k] + ts[k + 1]) / 2;
      if (umlauf([a[0] + tm * dx, a[1] + tm * dy], ring) > 0) out.push([a[0] + ts[k] * dx, a[1] + ts[k] * dy], [a[0] + ts[k + 1] * dx, a[1] + ts[k + 1] * dy]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------- TS.M Gruppe 1: Punkte, M-Werte, Neigung, Strahlen, Terrain
// Nachbau von tools/dispatcher/geo3d.py (Stand f2675e1); Texte werden wie dort per Regex gelesen, damit dieselben Teile zählen.

const ZAHL = '[-+0-9.eE]+';
const PUNKT_RE = new RegExp(`(${ZAHL}\\s+${ZAHL}(?:\\s+${ZAHL})?)`, 'g');
/** geo3d.lies_punkte */
export function liesPunkte(s: string): number[][] {
  return [...ohneCrs(s).matchAll(PUNKT_RE)].map((m) => m[1].trim().split(/\s+/).map(Number));
}
/** geo3d._zahlen: Zahlen in jeder innersten Klammer */
export function zahlen(s: string): number[][] {
  return [...ohneCrs(s).matchAll(/\(([^()]+)\)/g)].map((m) => m[1].trim().split(/\s+/).map(Number));
}
/** geo3d._mp: MULTIPOINT (Z) als Punkte; z darf nan sein */
export function mp(s: string): number[][] {
  s = ohneCrs(s);
  if (s.toUpperCase().includes('EMPTY') || !s.includes('(')) return [];
  const body = s.slice(s.indexOf('(') + 1, s.lastIndexOf(')'));
  return [...body.matchAll(/\(\s*([^()]+?)\s*\)/g)].map((m) => m[1].split(/\s+/).map(Number));
}
/** geo3d._mp_wkt */
export function mpWkt(P: number[][]): string {
  if (!P.length) return CRS + 'MULTIPOINT Z EMPTY';
  if (P[0].length === 2) return CRS + 'MULTIPOINT (' + P.map((p) => `(${r(p[0])} ${r(p[1])})`).join(', ') + ')';
  return CRS + 'MULTIPOINT Z (' + P.map((p) => `(${r(p[0])} ${r(p[1])} ${r(p[2])})`).join(', ') + ')';
}
/** np.linspace(0, 1, k) */
export const linspace = (k: number) => Array.from({ length: k }, (_, i) => (i === k - 1 ? 1 : i * (1 / (k - 1))));
/** Python round(x, n) (dezimal gerundet; genaue Gleichstände sind selten) */
export const rund = (x: number, n: number) => Number(x.toFixed(n));
/** np.round(x, n): rint(x·10^n)/10^n */
export function npRund(x: number, n: number) {
  const f = 10 ** n, y = x * f;
  let q = Math.round(y);
  if (Math.abs(y - Math.trunc(y)) === 0.5) q = 2 * Math.round(y / 2);
  return q / f;
}
/** geo3d._proben */
export function proben(x0: number, y0: number, x1: number, y1: number, abstand: number): number[][] {
  const L = Math.hypot(x1 - x0, y1 - y0);
  const k = Math.max(2, Math.trunc(Math.ceil(rund(L, 3) / abstand)) + 1);
  return linspace(k).map((t) => [x0 + t * (x1 - x0), y0 + t * (y1 - y0)]);
}
/** Neigung je Dreieck wie geneigtAnteil (nur |n| > 1e-9): Winkel in Grad, Fläche, waagrechte Normale */
function neigungen(T: Float64Array, je: (w: number, a: number, nx: number, ny: number) => void) {
  for (let o = 0; o < T.length; o += 9) {
    const ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2];
    const vx = T[o + 6] - T[o], vy = T[o + 7] - T[o + 1], vz = T[o + 8] - T[o + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (!(L > 1e-9)) continue;
    je(Math.acos(Math.min(1, Math.max(0, Math.abs(nz) / L))) * (180 / Math.PI), L / 2, nx, ny);
  }
}
/** Python x % m (Vorzeichen von m) */
export const modPy = (x: number, m: number) => { const q = x % m; return q !== 0 && (q < 0) !== (m < 0) ? q + m : q; };
/** geo3d._achse */
export function achse(dx: number, dy: number): number {
  const x = rund(modPy(Math.atan2(dx, dy) * (180 / Math.PI), 180), 6);
  return x >= 180 ? 0 : x;
}
export const winkel = (a: number, b: number) => { const d = modPy(Math.abs(a - b), 180); return rund(Math.min(d, 180 - d), 6); };
/** np.interp */
function interp(x: number, xp: number[], fp: number[]): number {
  if (x <= xp[0]) return fp[0];
  if (x >= xp[xp.length - 1]) return fp[fp.length - 1];
  let i = 1;
  while (xp[i] < x) i++;
  if (x === xp[i]) return fp[i];
  return fp[i - 1] + (x - xp[i - 1]) * (fp[i] - fp[i - 1]) / (xp[i] - xp[i - 1]);
}

/** Strahl-Dreiecke wie geo3d._strahl: nur Dreiecke mit |n_z| >= 0.2, Rechteck je Dreieck für die Vorauswahl (±1e-9). */
class Strahl {
  readonly T: Float64Array; readonly S: Suchgitter; readonly lo: Float64Array; readonly hi: Float64Array;
  constructor(T0: Float64Array) {
    const nz = nzVon(T0), k: number[] = [];
    for (let t = 0; t < nz.length; t++) if (nz[t] >= 0.2) k.push(t);
    this.T = new Float64Array(k.length * 9);
    k.forEach((t, i) => this.T.set(T0.subarray(t * 9, t * 9 + 9), i * 9));
    this.S = new Suchgitter(this.T);
    const m = k.length, T = this.T;
    this.lo = new Float64Array(m * 2); this.hi = new Float64Array(m * 2);
    for (let t = 0; t < m; t++) {
      const o = t * 9;
      this.lo[2 * t] = Math.min(T[o], T[o + 3], T[o + 6]); this.hi[2 * t] = Math.max(T[o], T[o + 3], T[o + 6]);
      this.lo[2 * t + 1] = Math.min(T[o + 1], T[o + 4], T[o + 7]); this.hi[2 * t + 1] = Math.max(T[o + 1], T[o + 4], T[o + 7]);
    }
  }
  treffer(e: number, n: number): number[] {
    const out: number[] = [];
    for (const t of this.S.treffer(e, n)) {
      if (!(this.lo[2 * t] <= e + 1e-9 && this.hi[2 * t] >= e - 1e-9 && this.lo[2 * t + 1] <= n + 1e-9 && this.hi[2 * t + 1] >= n - 1e-9)) continue;
      const z = baryEins(this.T, t, e, n);
      if (z === z) out.push(z);
    }
    return out;
  }
}

function punktFunktionen(g: (s: string) => Geom, alle: (s: string) => Float64Array): Record<string, Funktion> {
  const merk = <T>(n: number, f: (s: string) => T) => {
    const m = new Map<string, T>();
    return (s: string) => { let x = m.get(s); if (x === undefined) { if (m.size >= n) m.clear(); x = f(s); m.set(s, x); } return x; };
  };
  const terrain = merk(4, (s: string) => new TerrainTIN(tins(g(s))[0].T));
  const oberseite = merk(8, (s: string) => new Suchgitter(s ? alle(s) : new Float64Array(0))); // geo3d._Oberseite
  const hoechste = (S: Suchgitter, e: number, n: number) => { let m = -Infinity; for (const z of S.hoehen(e, n)) if (z > m) m = z; return m === -Infinity ? NaN : m; };
  const strahl = merk(64, (s: string) => new Strahl(alle(s)));
  const erstesLetztes = (s: string) => { const P = liesPunkte(s); return [P[0], P[P.length - 1]]; };
  const hoehenM = (pd: string, pb: string): [number[], number] =>
    [pd.includes('EMPTY') ? [] : zahlen(pd).map((p) => p[3]).sort((a, b) => b - a), pb.includes('EMPTY') ? 0 : zahlen(pb).length];
  const nichtLeer = (x: number[], was: string) => { if (!x.length) throw new Error(was); return x; };
  const tinTxt = (T: Float64Array, M?: number) => literal({ t: 'Tin', T, M: M === undefined ? null : new Float64Array(T.length / 9).fill(M) });

  return {
    maxM: (s: string) => Math.max(...nichtLeer(zahlen(s).map((p) => p[3]), 'maxM: leer')),
    minM: (s: string) => Math.min(...nichtLeer(zahlen(s).map((p) => p[3]), 'minM: leer')),
    punktzahl: (s: string) => (s.includes('EMPTY') ? 0 : zahlen(s).length),
    anzahl: (s: string) => (s.trim() && !s.includes('EMPTY') ? liesPunkte(s).length : 0),
    mittelM: (s: string) => { const m = nichtLeer(zahlen(s).map((p) => p[3]), 'geo3d:mittelM: keine Punkte'); return m.reduce((a, b) => a + b, 0) / m.length; },
    anteilAb: (pd: string, pb: string, grenze: number) => {
      const [m, n] = hoehenM(pd, pb);
      if (!n) throw new Error('kein Rasterpunkt mit Boden');
      return m.filter((x) => x >= grenze).length / n;
    },
    quantilM: (pd: string, pb: string, q: number) => {
      const [m, n] = hoehenM(pd, pb);
      if (!n) throw new Error('kein Rasterpunkt mit Boden');
      const k = Math.max(1, Math.ceil(q * n - 1e-9));
      return k <= m.length ? m[k - 1] : 0;
    },
    winkel: (a: number, b: number) => winkel(a, b),
    mitAbzug: (s: string, d: number) => tinTxt(tins(g(s))[0].T, d),
    versetzeOberseite: (s: string, d: number) => {
      const T = alle(s);
      if (!T.length) return CRS + 'TIN Z ()';
      const nz = nzVon(T), k: number[] = [];
      for (let t = 0; t < nz.length; t++) if (nz[t] >= 0.2) k.push(t);
      const U = new Float64Array(k.length * 9);
      k.forEach((t, i) => { U.set(T.subarray(t * 9, t * 9 + 9), i * 9); const dz = d / nz[t]; U[i * 9 + 2] -= dz; U[i * 9 + 5] -= dz; U[i * 9 + 8] -= dz; });
      return tinTxt(U);
    },
    geneigtAnteil: (gc: string, min: number, max: number) => {
      let geneigt = 0, flach = 0;
      for (const { T } of tins(g(gc))) {
        let a1 = 0, a2 = 0;
        neigungen(T, (w, a) => { if (w >= min && w <= max) a1 += a; if (w < min) a2 += a; });
        geneigt += a1; flach += a2;
      }
      if (geneigt + flach <= 0) throw new Error('geo3d:geneigtAnteil: keine Dachfläche');
      return geneigt / (geneigt + flach);
    },
    dachNeigung: (gc: string, min: number, max: number) => {
      let s = 0, as = 0;
      for (const { T } of tins(g(gc))) {
        let s1 = 0, a1 = 0;
        neigungen(T, (w, a) => { if (w >= min && w <= max) { s1 += w * a; a1 += a; } });
        s += s1; as += a1;
      }
      if (as <= 0) throw new Error('geo3d:dachNeigung: keine geneigte Dachfläche');
      return s / as;
    },
    firstRichtung: (gc: string, min: number, max: number, eindeutig: number) => {
      let c = 0, s = 0, as = 0;
      for (const { T } of tins(g(gc))) {
        let c1 = 0, s1 = 0, a1 = 0;
        neigungen(T, (w, a, nx, ny) => { if (w >= min && w <= max) { const t = Math.atan2(nx, ny); c1 += a * Math.cos(2 * t); s1 += a * Math.sin(2 * t); a1 += a; } });
        c += c1; s += s1; as += a1;
      }
      if (as <= 0) throw new Error('geo3d:firstRichtung: keine geneigte Dachfläche');
      if (Math.hypot(c, s) / as < eindeutig) throw new Error('geo3d:firstRichtung: Fallrichtungen nicht eindeutig');
      return rund(modPy(Math.atan2(s, c) / 2 * (180 / Math.PI) + 90, 180), 6);
    },
    probenEntlang: (linie: string, abstand: number) => { const [a, b] = erstesLetztes(linie); return mpWkt(proben(a[0], a[1], b[0], b[1], abstand)); },
    lotrechtJePunkt: (pts: string, gc: string) => { const S = oberseite(gc); return mpWkt(mp(pts).map(([e, n]) => [e, n, hoechste(S, e, n)])); },
    ersetzeLeer: (a: string, b: string) => { const A = mp(a), B = mp(b); return mpWkt(A.map(([e, n, z], i) => [e, n, z === z ? z : B[i][2]])); },
    maxJePunkt: (a: string, b: string) => {
      const A = mp(a), B = mp(b);
      return mpWkt(A.map(([e, n, z], i) => { const y = B[i][2]; return [e, n, z !== z && y !== y ? NaN : z !== z ? y : y !== y ? z : Math.max(z, y)]; }));
    },
    ohneLeer: (s: string) => mpWkt(mp(s).filter((q) => q[2] === q[2])),
    minZUnter: (terr: string, pts: string) => { const t = terrain(terr); return Math.min(...liesPunkte(pts).map(([e, n]) => t.hoehe(e, n))); },
    maxUeber: (pts: string, terr: string) => { const t = terrain(terr); return Math.max(...liesPunkte(pts).map(([e, n, z]) => z - t.hoehe(e, n))); },
    ueberEbene: (pts: string, z: number, terr: string) => {
      const t = terrain(terr);
      return CRS + 'MULTIPOINT ZM (' + mp(pts).map(([e, n]) => { const h = t.hoehe(e, n); return `(${r(e)} ${r(n)} ${r(h)} ${r(Math.max(0, z - h))})`; }).join(', ') + ')';
    },
    aufTerrain: (seite: string, terr: string, abstand: number) => {
      const t = terrain(terr), [[x0, y0], [x1, y1]] = erstesLetztes(seite), dx = x1 - x0, dy = y1 - y0;
      const ts = new Set<number>([0, 1]);
      const L = Math.hypot(dx, dy), k = Math.max(2, Math.trunc(Math.ceil(rund(L, 3) / abstand)) + 1);
      for (const v of linspace(k)) ts.add(v);
      const T = t.S.T;
      for (let o = 0; o < T.length; o += 9) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const px = T[o + 3 * a], py = T[o + 3 * a + 1], ex = T[o + 3 * b] - px, ey = T[o + 3 * b + 1] - py;
        const den = dx * ey - dy * ex;
        if (!(Math.abs(den) > 1e-12)) continue;
        const wx = px - x0, wy = py - y0, s = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
        if (s > 0 && s < 1 && u >= 0 && u <= 1) ts.add(npRund(s, 12));
      }
      const pts = [...ts].sort((a, b) => a - b).map((s) => { const e = x0 + s * dx, n = y0 + s * dy; return `${r(e)} ${r(n)} ${r(t.hoehe(e, n))}`; });
      return CRS + 'LINESTRING Z (' + pts.join(', ') + ')';
    },
    maxUeberLinie: (pts: string, linie: string) => {
      const P = liesPunkte(linie), L = [0];
      for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const ax = P[0][0], ay = P[0][1], dx = P[P.length - 1][0] - ax, dy = P[P.length - 1][1] - ay, tot = Math.hypot(dx, dy) || 1;
      const Z = P.map((p) => p[2]);
      return Math.max(...liesPunkte(pts).map(([e, n, z]) => z - interp(((e - ax) * dx + (n - ay) * dy) / tot, L, Z)));
    },
    trefferOben: (gc: string, pkt: string, zvon: number, zbis: number) => {
      const S = strahl(gc), out: string[] = [];
      for (const p of zahlen(pkt)) {
        let m = -Infinity;
        for (const z of S.treffer(p[0], p[1])) if (z >= zvon && z <= zbis && z > m) m = z;
        if (m !== -Infinity) out.push(`(${r(p[0])} ${r(p[1])} ${r(m)})`);
      }
      return out.length ? CRS + 'MULTIPOINT Z (' + out.join(', ') + ')' : 'MULTIPOINT Z EMPTY';
    },
    trefferDarueber: (gc: string, pkt: string, spalt: number, zbis: number) => {
      const S = strahl(gc), out: string[] = [];
      for (const p of zahlen(pkt).filter((q) => q.length >= 3)) {
        let m = Infinity;
        for (const z of S.treffer(p[0], p[1])) if (z > p[2] + spalt && z <= zbis && z < m) m = z;
        if (m !== Infinity) out.push(`(${r(p[0])} ${r(p[1])} ${r(m)} ${r(m - p[2])})`);
      }
      return out.length ? CRS + 'MULTIPOINT ZM (' + out.join(', ') + ')' : 'MULTIPOINT ZM EMPTY';
    },
    lotrechtAuf: (pts: string, gc: string) => {
      const S = new Suchgitter(alle(gc)), out: string[] = [];
      for (const [e, n] of pts.includes('EMPTY') ? [] : liesPunkte(pts)) { const z = hoechste(S, e, n); if (z === z) out.push(`(${r(e)} ${r(n)} ${r(z)})`); }
      return CRS + (out.length ? 'MULTIPOINT Z (' + out.join(', ') + ')' : 'MULTIPOINT Z EMPTY');
    },
    ueberDach: (wand: string, dach: string, ab: number, tol: number) => {
      const F = oberseite(dach.includes('TIN') ? dach : '');
      for (const { T } of tins(g(wand))) for (let i = 0; i < T.length; i += 3) {
        const z = T[i + 2];
        if (z <= ab) continue;
        const h = hoechste(F, T[i], T[i + 1]);
        if (h !== h || z > h + tol) return true;
      }
      return false;
    },
  };
}

// ---------------------------------------------------------------------------- TS.M Gruppe 3: Fassadenflucht, Buckel, Vereinigung, höchste Linie

/** bk.ring_ab_festem_punkt: Ring (geschlossen) ab dem Punkt mit kleinstem e, dann n; Orientierung bleibt. */
function ringAbFestemPunkt(r: number[][]): number[][] {
  const k = r.slice(0, -1);
  if (!k.length) return r;
  let i = 0;
  for (let j = 1; j < k.length; j++) if (k[j][0] < k[i][0] || (k[j][0] === k[i][0] && k[j][1] < k[i][1])) i = j;
  const q = [...k.slice(i), ...k.slice(0, i)];
  return [...q, q[0]];
}
/** GEOS-Orientierung: äusserer Ring im Uhrzeigersinn, Löcher gegen */
const imUhrzeiger = (r: number[][]) => (ringFlaeche(r) > 0 ? r.slice().reverse() : r);
const wieGeos = (p: Poly): Poly => p.map((q, k) => (k === 0 ? imUhrzeiger(q) : ringFlaeche(q) < 0 ? q.slice().reverse() : q));
const sammlung = (ringe: number[][][]) =>
  CRS + (ringe.length ? 'GEOMETRYCOLLECTION (' + ringe.map((q) => 'POLYGON (' + ringText(q) + ')').join(', ') + ')' : 'GEOMETRYCOLLECTION EMPTY');

/** _ohne_buckel: rechteckige Vorsprünge (innen = false) oder Rücksprünge (innen = true) bis tiefe aus dem Ring */
function ohneBuckel(ring: number[][], tiefe: number, anteil: number | null, innen = false): number[][] {
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const gerade = (p: number[][]) => {
    const q = p.slice();
    let i = 0;
    while (q.length > 3 && i < q.length) {
      const a = q[(i - 1 + q.length) % q.length], b = q[i], c = q[(i + 1) % q.length];
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6 * Math.max(1, dist(a, c))) { q.splice(i, 1); i = 0; } else i++;
    }
    return q;
  };
  const fl = (p: number[][]) => Math.abs(ringFlaeche([...p, p[0]]));
  let pts = gerade(ring.slice(0, -1).map((p) => [p[0], p[1]]));
  let flaeche = fl(pts), weiter = true;
  while (weiter && pts.length >= 8) {
    weiter = false;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [a0, a1, c0, c1, e0] = [0, 1, 2, 3, 4].map((k) => pts[(i + k) % n]);
      let ux = a1[0] - a0[0], uy = a1[1] - a0[1];
      const la = Math.hypot(ux, uy);
      if (la < 1e-6) continue;
      ux /= la; uy /= la;
      const lb = dist(a1, c0), ld = dist(c1, e0);
      if (lb > tiefe + 1e-6 || Math.abs(lb - ld) > 0.01 || lb < 1e-3) continue;
      if (Math.abs((c0[0] - a1[0]) * ux + (c0[1] - a1[1]) * uy) > 0.01 || Math.abs((e0[0] - c1[0]) * ux + (e0[1] - c1[1]) * uy) > 0.01) continue;
      if (Math.abs(-(e0[0] - a0[0]) * uy + (e0[1] - a0[1]) * ux) > 0.01) continue;
      const e1 = pts[(i + 5) % n];
      if (anteil !== null && dist(c0, c1) > anteil * Math.abs((e1[0] - a0[0]) * ux + (e1[1] - a0[1]) * uy) + 1e-6) continue;
      const raus = new Set([(i + 1) % n, (i + 2) % n, (i + 3) % n]);
      const neu = pts.filter((_, k) => !raus.has(k));
      if (neu.length >= 3 && einfacherRing([...neu, neu[0]]) && (innen ? fl(neu) > flaeche + 1e-6 : fl(neu) < flaeche - 1e-6)) {
        pts = gerade(neu); flaeche = fl(pts); weiter = true;
        break;
      }
    }
  }
  return [...pts, pts[0]];
}

/** Punkte auf einer Strecke ab a im Abstand s, dazu das Ende (np.append(np.arange(0, L, s), L), interpolate) */
function probenStrecke(a: number[], b: number[], s: number): number[][] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [...arange(0, L, s), L].map((t) => entlang([a, b], t));
}
/** union_all(LineStrings, grid 1e-6): Strecken eingerastet, an Endpunkten und Kreuzungen der anderen geteilt, gleiche Stücke
 *  einmal; die Richtung bleibt die der Eingabe. */
function knoteStrecken(K: number[][][]): number[][][] {
  const sn = (v: number) => Math.round(v / RASTER) * RASTER;
  const S = K.map(([a, b]) => [[sn(a[0]), sn(a[1])], [sn(b[0]), sn(b[1])]]);
  const out: number[][][] = [], seen = new Set<string>();
  for (const s of S) {
    const [a, b] = s, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (!L2) continue;
    const ts = [0, 1];
    const auf = (p: number[]) => {
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
      if (t <= 1e-12 || t >= 1 - 1e-12) return;
      if (Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.sqrt(L2) <= RASTER / 2) ts.push(t);
    };
    for (const o of S) {
      if (o === s) continue;
      const [c, d] = o;
      auf(c); auf(d);
      const ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
      if (den) {
        const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
        if (t > 1e-12 && t < 1 - 1e-12 && u > 1e-12 && u < 1 - 1e-12) ts.push(t);
      }
    }
    const tt = [...new Set(ts)].sort((x, y) => x - y);
    const pt = (t: number) => (t === 0 ? a : t === 1 ? b : [sn(a[0] + t * dx), sn(a[1] + t * dy)]);
    for (let i = 0; i + 1 < tt.length; i++) {
      const p = pt(tt[i]), q = pt(tt[i + 1]);
      if (p[0] === q[0] && p[1] === q[1]) continue;
      const k = p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]) ? `${p}|${q}` : `${q}|${p}`;
      if (!seen.has(k)) { seen.add(k); out.push([p, q]); }
    }
  }
  return out;
}

function gruppe3(U: Umgebung): Record<string, Funktion> {
  const { g, E, alle, projektion } = U;
  const fluchtMerk = new Map<string, { aussen: number[][][]; innen: number[][][] }>();

  /** bk._beruehrende_schliessen */
  const beruehrende = (polys: Poly[], b: number): Poly[] => {
    if (b <= 0 || polys.length < 2) return polys;
    const offen = polys.filter((p) => p.length === 1), rest = polys.filter((p) => p.length > 1);
    if (offen.length < 2) return polys;
    const gruppen = E.vereinige(offen.flatMap((p) => E.gehrung([p], b / 2)));
    const out = [...rest];
    for (const gr of gruppen) {
      const glieder = offen.filter((p) => schneidenFlaechen([gr], [p]));
      if (glieder.length < 2) { out.push(...glieder); continue; }
      const dick = E.vereinige(glieder.flatMap((p) => E.gehrung([p], b)));
      if (dick.length !== 1 || dick[0].length < 2) { out.push(...glieder); continue; }
      const ring = E.gehrung([[dick[0][0]]], -b);
      if (ring.length === 1) out.push([ring[0][0], ...dick[0].slice(1)]); else out.push(...ring);
    }
    return out;
  };
  /** bk.op_fassadenflucht über _netze(gc) */
  const flucht = (gc: string, s: number, v: number, m: number, b: number) => {
    const key = `${s}|${v}|${m}|${b}|${gc}`;
    let f = fluchtMerk.get(key);
    if (f) return f;
    const polys = beruehrende(projektion(alle(gc), 1e-8), b);
    const ringe: number[][][] = [];
    for (const p of polys) {
      const zu = E.gehrung(E.gehrung([[p[0]]], s), -s);
      if (zu.length !== 1) continue; // MultiPolygon: fällt nach simplify weg
      const r = vereinfacheRing(ringAbFestemPunkt(imUhrzeiger(zu[0][0])), v);
      if (Math.abs(ringFlaeche(r)) >= m) ringe.push(r);
    }
    const innen = new Set<number>();
    ringe.forEach((r, i) => {
      for (let j = 0; j < ringe.length; j++) {
        if (j === i) continue;
        const o = E.puffer({ t: 'Polygon', r: [ringe[j]] } as Geom, 0.01);
        if (flaeche(E.differenz([[r]], o)) < 1e-9) { innen.add(i); break; }
      }
    });
    f = { aussen: ringe.filter((_, i) => !innen.has(i)), innen: ringe.filter((_, i) => innen.has(i)) };
    if (fluchtMerk.size > 32) fluchtMerk.clear();
    fluchtMerk.set(key, f);
    return f;
  };

  const polyText = (rr: number[][][]) => 'POLYGON (' + rr.map(ringText).join(', ') + ')';
  const ausgabe = (teile: number[][][][]) =>
    CRS + (teile.length === 1 ? polyText(teile[0]) : 'MULTIPOLYGON (' + teile.map((t) => '(' + t.map(ringText).join(', ') + ')').join(', ') + ')');
  const ringeVon = (p: Geom) => {
    if (p.t !== 'Polygon' || istLeer(p)) throw new Error('kein Polygon');
    return p.r.map((q) => q.map(p2));
  };

  return {
    aussenRinge: (gc: string, s: number, v: number, m: number, b = 0) => sammlung(flucht(gc, s, v, m, b).aussen),
    innenRinge: (gc: string, s: number, v: number, m: number, b = 0) => sammlung(flucht(gc, s, v, m, b).innen),

    ohneVorspruenge: (u: string, tiefe: number, anteil?: number | null) =>
      ausgabe(teileVon(g(u)).map((p) => { const R = ringeVon(p); return [ohneBuckel(R[0], tiefe, anteil ?? null), ...R.slice(1)]; })),
    ohneRuecksprunge: (u: string, tiefe: number, anteil: number) => {
      let zu = 0;
      const teile = teileVon(g(u)).map((p) => {
        const R = ringeVon(p), q = [ohneBuckel(R[0], tiefe, anteil, true), ...R.slice(1)];
        if (polyFlaeche(q) > polyFlaeche(R) + 1e-6) { zu++; return q; }
        return R;
      });
      return zu ? ausgabe(teile) : u;
    },

    vereinigeSchneidende: (gc: string, m: number) => {
      if (!gc.includes('TIN')) return sammlung([]);
      const pr = tins(g(gc)).map(({ T }) => projektion(T, 1e-9));
      const gruppe = pr.map((_, i) => i);
      const wurzel = (i: number) => { while (gruppe[i] !== i) i = gruppe[i]; return i; };
      for (let i = 0; i < pr.length; i++) for (let j = 0; j < i; j++) if (schneidenFlaechen(pr[i], pr[j])) gruppe[wurzel(i)] = wurzel(j);
      const teile = new Map<number, Poly[]>();
      pr.forEach((p, i) => { const w = wurzel(i); if (!teile.has(w)) teile.set(w, []); teile.get(w)!.push(...p); });
      const out: number[][][] = [];
      for (const t of teile.values()) {
        const u = E.vereinige(t, RASTER);
        if (u.length === 1 && polyFlaeche(u[0]) >= m) out.push(ringAbFestemPunkt(imUhrzeiger(u[0][0])));
      }
      return sammlung(out);
    },

    /** bk.op_hoechste_linie_oberseite ohne Abzug, rand = True */
    hoechsteLinie: (gc: string, abstand: number, kante = 0.02, flach = 5.0) => {
      const leer = CRS + 'MULTIPOINT EMPTY';
      const T = alle(gc), m = T.length / 9;
      if (!m) return leer;
      const nz = nzVon(T), oben: number[] = [];
      for (let t = 0; t < m; t++) if (nz[t] >= 0.2) oben.push(t);
      let pts: number[][] = [];
      if (oben.every((t) => nz[t] >= Math.cos(flach * Math.PI / 180))) {
        const ps: Poly[] = [];
        for (const t of oben) {
          const o = t * 9, rr = [[T[o], T[o + 1]], [T[o + 3], T[o + 4]], [T[o + 6], T[o + 7]], [T[o], T[o + 1]]];
          if (Math.abs(ringFlaeche(rr)) > 1e-9) ps.push([rr]);
        }
        const fl = E.vereinige(ps, RASTER).map(wieGeos);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of fl) for (const q of p[0]) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
        for (const y of arange(y0, y1 + abstand, abstand)) for (const x of arange(x0, x1 + abstand, abstand)) if (enthaeltPunkt(fl, [x, y])) pts.push([x, y]);
        const ringe = fl.map((p) => p[0]), L = ringe.reduce((a, q) => a + linienLaenge(q), 0);
        for (const s of arange(0, L, abstand)) { // interpolate, bei mehreren Ringen über die Teile hintereinander
          let acc = 0;
          for (const q of ringe) { const l = linienLaenge(q); if (s <= acc + l) { pts.push(entlang(q, s - acc)); break; } acc += l; }
        }
      } else {
        let zmax = -Infinity;
        for (const t of oben) for (const k of [2, 5, 8]) zmax = Math.max(zmax, T[t * 9 + k]);
        const kanten = new Map<string, number[][]>();
        for (const t of oben) {
          const o = t * 9, P = [[T[o], T[o + 1], T[o + 2]], [T[o + 3], T[o + 4], T[o + 5]], [T[o + 6], T[o + 7], T[o + 8]]];
          for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
            const a = P[i], b = P[j];
            if (a[2] >= zmax - kante && b[2] >= zmax - kante && Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6) {
              const ra = [npRund(a[0], 6), npRund(a[1], 6)], rb = [npRund(b[0], 6), npRund(b[1], 6)];
              const [p, q] = ra[0] < rb[0] || (ra[0] === rb[0] && ra[1] <= rb[1]) ? [ra, rb] : [rb, ra];
              kanten.set(`${p}|${q}`, [p, q]);
            }
          }
        }
        if (!kanten.size) {
          let bi = oben[0] * 9;
          for (const t of oben) for (const k of [0, 3, 6]) if (T[t * 9 + k + 2] > T[bi + 2]) bi = t * 9 + k;
          pts = [[T[bi], T[bi + 1]]];
        } else {
          for (const [a, b] of knoteStrecken([...kanten.values()])) pts.push(...probenStrecke(a, b, abstand));
        }
      }
      const out: number[][] = [];
      for (const [e, n] of pts) {
        let hit = false;
        for (let t = 0; t < m && !hit; t++) if (nz[t] >= 0.2 && !Number.isNaN(baryEins(T, t, e, n))) hit = true;
        if (hit) out.push([e, n]);
      }
      if (!out.length) return leer;
      return CRS + 'MULTIPOINT (' + out.map(([e, n]) => `(${r(e)} ${r(n)})`).join(', ') + ')';
    },
  };
}
