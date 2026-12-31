/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Giebelseitige Fassadenhöhe (IVHB 5.2, § 280 Abs. 1 PBG): giebelseitig erhöht sich das zulässige Mass der
 * Fassadenhöhe (das die BZO festlegt) um die Höhe, die sich aus der Dachneigung von 45° ergibt, höchstens jedoch um 7 m,
 * sofern die BZO nichts anderes bestimmt.
 *
 * Bei 45° ist die Höhe des Giebels über der Traufe die halbe Wandbreite. Das Zuschlagsmass hängt also von der Breite der
 * Giebelwand ab und lässt sich nicht als Wert der Zone festhalten: es wird hier je Wand gerechnet. Eine eigene Höchstmasse
 * der Gemeinde für die Giebelseite kennt die App nicht (der Atlas liefert sie nicht als eigene Grösse): es gilt die
 * subsidiäre Regel des PBG, ausgewiesen als solche.
 */

/** § 280 Abs. 1 PBG: the raise on the gable side is at most 7 m. */
export const GIEBEL_MAX_ZUSCHLAG_M = 7;

/** The raise of the permitted Fassadenhöhe on a gable wall of the width `breiteM`: half the width (45°), at most 7 m. */
export function giebelZuschlag(breiteM: number): number {
  return Math.min(breiteM / 2, GIEBEL_MAX_ZUSCHLAG_M);
}

export interface GiebelHoehe {
  /** Height of the ridge over the terrain below it, m. */
  ist: number;
  /** Width of the gable wall, m. */
  breiteM: number;
}

export interface GiebelUrteil {
  ist: number;
  /** The permitted height: the municipality's own measure for the gable side, or the Fassadenhöhe of the BZO plus the raise. */
  soll: number;
  /** The raise of the subsidiary rule; `undefined` where the municipality names its own measure. */
  zuschlag?: number;
  breiteM: number;
  conforming: boolean;
  /** `BZO`: the municipality names a measure for the gable side; `PBG`: the subsidiary rule of § 280 Abs. 1. */
  quelle: 'BZO' | 'PBG';
}

/**
 * The verdict for one gable wall. Where the BZO names its own maximum for the gable side (`bzoGiebelSoll`) that decides;
 * otherwise the subsidiary rule: the Fassadenhöhe `fassadenSoll` of the BZO plus the raise.
 */
export function giebelUrteil(giebel: GiebelHoehe, fassadenSoll: number | undefined, bzoGiebelSoll?: number): GiebelUrteil | undefined {
  // The 1 mm that a height read from a model may differ by does not make an exceedance.
  if (bzoGiebelSoll !== undefined) {
    return { ist: giebel.ist, soll: bzoGiebelSoll, breiteM: giebel.breiteM, conforming: giebel.ist <= bzoGiebelSoll + 0.001, quelle: 'BZO' };
  }
  if (fassadenSoll === undefined) return undefined;
  const zuschlag = giebelZuschlag(giebel.breiteM);
  const soll = fassadenSoll + zuschlag;
  return { ist: giebel.ist, soll, zuschlag, breiteM: giebel.breiteM, conforming: giebel.ist <= soll + 0.001, quelle: 'PBG' };
}

/** In which words the limit of the gable side is explained, for the panel and the plain-language overview. */
export function giebelGrenzeText(g: { quelle: 'BZO' | 'PBG'; soll: number; fassadenSoll?: number; zuschlag?: number }): string {
  if (g.quelle === 'BZO' || g.fassadenSoll === undefined || g.zuschlag === undefined) {
    return `Zulässig: ${g.soll.toFixed(2)} m, ein eigenes Höchstmass der BZO für die Giebelseite.`;
  }
  return `Zulässig: Fassadenhöhe ${g.fassadenSoll.toFixed(2)} m + ${g.zuschlag.toFixed(2)} m (45°, höchstens 7 m; Ersatzregel § 280 Abs. 1 PBG, gilt nur, wenn die BZO für die Giebelseite nichts anderes bestimmt).`;
}

/** The gable wall that is worst off (largest margin over its limit), or `undefined` without gable walls or without a limit. */
export function massgebendeGiebelwand(
  giebel: readonly GiebelHoehe[],
  fassadenSoll: number | undefined,
  bzoGiebelSoll?: number,
): GiebelUrteil | undefined {
  const urteile = giebel.map((g) => giebelUrteil(g, fassadenSoll, bzoGiebelSoll)).filter((u): u is GiebelUrteil => u !== undefined);
  return urteile.sort((p, q) => q.ist - q.soll - (p.ist - p.soll))[0];
}
