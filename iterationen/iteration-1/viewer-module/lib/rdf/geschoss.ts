/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Geschossarten of the IVHB (Vollgeschoss, Untergeschoss, Dachgeschoss,
 * Attikageschoss) — assignment of an IfcBuildingStorey to a kind and the rule
 * which kinds count toward the Vollgeschosszahl. Both come from the ontology
 * (`GESCHOSSARTEN`: label + `skos:altLabel` as word field, `ivhb:zaehltZurVollgeschosszahl`
 * as counting rule, the terrain bounds of the Untergeschoss), not from code.
 *
 * The IFC model carries no Vollgeschoss classification, so the kind is
 * inferred, in this order:
 *   1. the storey name says Dach- or Attikageschoss (word field of the ontology);
 *   2. the RELATION TO THE TERRAIN (IVHB 6.2: a Untergeschoss is a storey whose
 *      floor reaches only up to a permitted height above the terrain): a floor at
 *      or below the terrain is a Untergeschoss, a floor high above it is none.
 *      The permitted height in between differs per canton and municipality, so
 *      that zone is not decided here;
 *   3. the storey name (UG, EG, OG …);
 *   4. the position (below the ground-floor reference = Untergeschoss).
 * A heuristic, stated as such, with the reason kept for the explanation.
 */

import { GESCHOSSARTEN, type GeschossartName } from './ivhbRegistry';

/** Most specific kind first: «Untergeschoss» and «Attika» before the generic words. */
const PRIORITAET: readonly GeschossartName[] = ['Untergeschoss', 'Attikageschoss', 'Dachgeschoss', 'Vollgeschoss'];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MATCHER = new Map<GeschossartName, RegExp>(
  PRIORITAET.map((name) => {
    const art = GESCHOSSARTEN.find((a) => a.iri === name);
    const words = (art?.woerter ?? []).map(escapeRegExp).join('|');
    // Whole word: not preceded or followed by a letter ("1.OG", "UG2" match, "Bogen" does not).
    return [name, new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu')];
  }),
);

const UNTERGESCHOSS = GESCHOSSARTEN.find((a) => a.iri === 'Untergeschoss');

export interface Einstufung {
  art: GeschossartName;
  /** Why: shown in the explanation and stored at the storey node. */
  grund: string;
}

/** Kind of a storey and the reason, see the module comment for the order. */
export function klassiereGeschossMitGrund(name: string, elevation: number, bodenUeberTerrainM?: number): Einstufung {
  for (const art of ['Attikageschoss', 'Dachgeschoss'] as const) {
    if (MATCHER.get(art)!.test(name)) return { art, grund: `Name «${name}»` };
  }

  let terrainHinweis = '';
  if (bodenUeberTerrainM !== undefined && UNTERGESCHOSS) {
    const bis = UNTERGESCHOSS.sicherUntergeschossBis;
    const ab = UNTERGESCHOSS.sicherKeinUntergeschossAb;
    const hoehe = `${Math.abs(bodenUeberTerrainM).toFixed(1)} m ${bodenUeberTerrainM < 0 ? 'unter' : 'über'} dem Gelände`;
    if (bis !== undefined && bodenUeberTerrainM <= bis) {
      return { art: 'Untergeschoss', grund: `Terrain: Boden ${hoehe}` };
    }
    if (ab !== undefined && bodenUeberTerrainM >= ab) {
      return { art: 'Vollgeschoss', grund: `Terrain: Boden ${hoehe}, kein Untergeschoss` };
    }
    terrainHinweis = `, Boden ${hoehe} (Terrain entscheidet hier nicht)`;
  }

  for (const art of ['Untergeschoss', 'Vollgeschoss'] as const) {
    if (MATCHER.get(art)!.test(name)) return { art, grund: `Name «${name}»${terrainHinweis}` };
  }
  return elevation < 0
    ? { art: 'Untergeschoss', grund: `Lage ${elevation.toFixed(1)} m unter ±0.00${terrainHinweis}` }
    : { art: 'Vollgeschoss', grund: `Lage ${elevation.toFixed(1)} m ab ±0.00${terrainHinweis}` };
}

/** Tolerance when comparing a Kniestockhöhe with the permitted measure, metres (modelling noise). */
export const KNIESTOCK_TOLERANZ_M = 0.02;

/**
 * IVHB Ziffer 6.3: Dachgeschosse sind die Geschosse, deren Kniestockhöhen das
 * zulässige Mass nicht überschreiten. A storey taken for a Dachgeschoss whose
 * Kniestockhöhe exceeds the measure is none: it counts as a Vollgeschoss.
 * Only where both the measure and the measured value are known; the rest stays.
 */
export function stufeNachKniestock(einstufung: Einstufung, kniestockHoehe: number | undefined, zulaessig: number | undefined): Einstufung {
  if (einstufung.art !== 'Dachgeschoss' || kniestockHoehe === undefined || zulaessig === undefined) return einstufung;
  if (kniestockHoehe <= zulaessig + KNIESTOCK_TOLERANZ_M) return einstufung;
  return {
    art: 'Vollgeschoss',
    grund: `Kniestockhöhe ${kniestockHoehe.toFixed(2)} m über dem zulässigen Mass ${zulaessig.toFixed(2)} m: kein Dachgeschoss (IVHB 6.3); vorher: ${einstufung.grund}`,
  };
}

/** Kind of a storey: by name (ontology word field), the terrain, else by position. */
export function klassiereGeschoss(name: string, elevation: number, bodenUeberTerrainM?: number): GeschossartName {
  return klassiereGeschossMitGrund(name, elevation, bodenUeberTerrainM).art;
}

/** Whether a storey of this kind counts toward the Vollgeschosszahl. */
export function zaehltZurVollgeschosszahl(art: GeschossartName, untergeschossAngerechnet: boolean): boolean {
  const regel = GESCHOSSARTEN.find((a) => a.iri === art)?.zaehlt;
  return regel === 'immer' || (regel === 'wenn-angerechnet' && untergeschossAngerechnet);
}

export function zaehleVollgeschosse(arten: Iterable<GeschossartName>, untergeschossAngerechnet: boolean): number {
  let n = 0;
  for (const art of arten) if (zaehltZurVollgeschosszahl(art, untergeschossAngerechnet)) n++;
  return n;
}
