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
  /** The Fassadenhöhe of the BZO plus the raise of this wall. */
  soll: number;
  zuschlag: number;
  breiteM: number;
  conforming: boolean;
}

/** The verdict for one gable wall against the Fassadenhöhe `fassadenSoll` of the BZO. */
export function giebelUrteil(giebel: GiebelHoehe, fassadenSoll: number): GiebelUrteil {
  const zuschlag = giebelZuschlag(giebel.breiteM);
  const soll = fassadenSoll + zuschlag;
  // The 1 mm that a height read from a model may differ by does not make an exceedance.
  return { ist: giebel.ist, soll, zuschlag, breiteM: giebel.breiteM, conforming: giebel.ist <= soll + 0.001 };
}

/** The gable wall that is worst off (largest margin over its limit), or `undefined` without gable walls or without a limit. */
export function massgebendeGiebelwand(giebel: readonly GiebelHoehe[], fassadenSoll: number | undefined): GiebelUrteil | undefined {
  if (fassadenSoll === undefined || giebel.length === 0) return undefined;
  return giebel
    .map((g) => giebelUrteil(g, fassadenSoll))
    .sort((p, q) => q.ist - q.soll - (p.ist - p.soll))[0];
}
