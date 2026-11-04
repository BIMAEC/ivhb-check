/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Dachgeschoss-Kandidaten und geltendes Kniestockmass (§ 275 Abs. 1, 2, 5 PBG ZH).
 *
 * Ein oberirdisches Geschoss ist Kandidat, wenn eine geneigte Dachfläche (Dreiecke mit 10° bis 80°, wie
 * `dachNeigung`) im Höhenbereich des Geschosses liegt. Ob der Kandidat ein Dachgeschoss bleibt, entscheidet
 * der Kniestock (`kniestock.ts`) gegen das geltende Mass. Reine Funktionen; Render-Raum (Y oben).
 */

import { DACH_NEIGUNG_MIN_GRAD, type DachMeshLike } from './dachform';
import { istHarmonisiert } from './ivhbHarmonisierung';
import { KANTONSNORMEN, NORMEN_BISHERIGES_RECHT, PRUEFGROESSEN } from '../rdf/ivhbRegistry';

const DACH_NEIGUNG_MAX_GRAD = 80;
const DACH_TYPEN: ReadonlySet<string> = new Set(['IfcRoof']);
const DACH_BAUTEILE: ReadonlySet<string> = new Set(['IfcSlab', 'IfcCovering', 'IfcPlate']);
/** A pitched surface must reach this far (m) into a storey to make it a candidate (modelling noise). */
export const UEBERLAPPUNG_MIN_M = 0.05;

/** Height range (Y) of the pitched triangles of one element. */
export interface HoehenBereich {
  von: number;
  bis: number;
}

/**
 * Height range of the pitched surface (10°–80°) of every roof element, one range per element. `IfcRoof` counts
 * always; slabs, coverings and plates only if they lie wholly above `bauteileAbY` (the floor slabs of lower
 * storeys do not).
 */
export function geneigteDachBereiche(meshes: readonly DachMeshLike[], bauteileAbY: number): HoehenBereich[] {
  const bereiche: HoehenBereich[] = [];
  for (const mesh of meshes) {
    const typ = mesh.ifcType ?? '';
    const istDach = DACH_TYPEN.has(typ);
    if (!istDach && !DACH_BAUTEILE.has(typ)) continue;
    const o = mesh.origin ?? [0, 0, 0];
    const p = mesh.positions;
    const n = mesh.indices ? mesh.indices.length / 3 : Math.floor(p.length / 9);
    const pt = (i: number): [number, number, number] => [p[3 * i] + (Number(o[0]) || 0), p[3 * i + 1] + (Number(o[1]) || 0), p[3 * i + 2] + (Number(o[2]) || 0)];
    const tris: Array<[number, number, number][]> = [];
    let tiefster = Infinity;
    for (let t = 0; t < n; t++) {
      const i = mesh.indices ? [mesh.indices[3 * t], mesh.indices[3 * t + 1], mesh.indices[3 * t + 2]] : [3 * t, 3 * t + 1, 3 * t + 2];
      const v = [pt(i[0]), pt(i[1]), pt(i[2])];
      if (v.some((q) => !q.every(Number.isFinite))) continue;
      tiefster = Math.min(tiefster, v[0][1], v[1][1], v[2][1]);
      tris.push(v);
    }
    if (!istDach && tiefster < bauteileAbY + 0.3) continue;
    let von = Infinity;
    let bis = -Infinity;
    for (const [a, b, c] of tris) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const laenge = Math.hypot(nx, ny, nz);
      if (laenge < 1e-9) continue;
      const neigung = (Math.acos(Math.min(1, Math.abs(ny) / laenge)) * 180) / Math.PI;
      if (neigung < DACH_NEIGUNG_MIN_GRAD || neigung > DACH_NEIGUNG_MAX_GRAD) continue;
      von = Math.min(von, a[1], b[1], c[1]);
      bis = Math.max(bis, a[1], b[1], c[1]);
    }
    if (bis > von) bereiche.push({ von, bis });
  }
  return bereiche;
}

/**
 * Whether a pitched roof surface lies in the storey `[boden, decke)`; `decke` is the floor of the next storey,
 * `undefined` for the topmost (open upwards). A flat roof has no pitched range and gives `false`.
 */
export function hatGeneigteDachflaeche(bereiche: readonly HoehenBereich[], boden: number, decke: number | undefined): boolean {
  return bereiche.some((b) => Math.min(b.bis, decke ?? Infinity) - Math.max(b.von, boden) > UEBERLAPPUNG_MIN_M);
}

export interface KniestockMass {
  /** Measure in m. */
  wert: number;
  quelle: 'Atlas' | 'Kanton (harmonisiert)' | 'Kanton (bisheriges Recht)';
  /** Note on the measuring rule of the old law, shown with the message only. */
  hinweis?: string;
}

/**
 * The Kniestockhöhe that applies: the value of the Baurechtsbot (SHACL), else the canton: 1.5 m where the BZO is
 * harmonised (ontology `Kantonsnorm`), 0.9 m where it is not (`Rechtsnorm … bisherigesRecht`). `undefined` where
 * the municipality is unknown (no norm is applied then).
 */
export function geltendesKniestockMass(args: { atlas: number | undefined; bfs: number | undefined; datum?: Date }): KniestockMass | undefined {
  if (args.atlas !== undefined) return { wert: args.atlas, quelle: 'Atlas' };
  if (args.bfs === undefined) return undefined;
  const eig = PRUEFGROESSEN.kniestockHoehe.grenzwertEigenschaft;
  if (istHarmonisiert(args.bfs, args.datum)) {
    const n = KANTONSNORMEN.find((k) => k.kanton === 'ZH' && k.eigenschaft === eig && k.nurHarmonisiert);
    return n ? { wert: n.wert, quelle: 'Kanton (harmonisiert)' } : undefined;
  }
  const alt = NORMEN_BISHERIGES_RECHT.find((k) => k.kanton === 'ZH' && k.eigenschaft === eig);
  if (!alt) return undefined;
  const abstand = 'messabstandHinterFassade' in alt ? alt.messabstandHinterFassade : undefined;
  return {
    wert: alt.wert,
    quelle: 'Kanton (bisheriges Recht)',
    hinweis: abstand !== undefined ? `bisheriges Recht misst ${abstand} m hinter der Fassade, die App an der Fassadenflucht` : undefined,
  };
}

/** The visible message for a storey that counts as Vollgeschoss because its Kniestock is over the measure. */
export function kniestockMeldung(name: string, kniestockHoehe: number, mass: number, hinweis?: string): string {
  return `Geschoss ${name}: Kniestock ${kniestockHoehe.toFixed(2)} m über ${mass.toFixed(2)} m (§ 275 Abs. 2 PBG) → als Vollgeschoss gezählt${hinweis ? ` (${hinweis})` : ''}`;
}
