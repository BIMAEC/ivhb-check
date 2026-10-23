/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Anrechenbare Geschossfläche nach § 255 Abs. 3 PBG (Kanton Zürich, so vom Baurechtsbot zitiert):
 * «Entsprechende Flächen in Dach-, Attika- und Untergeschossen sind anrechenbar, soweit sie je
 * Geschoss die Fläche überschreiten, die sich bei gleichmässiger Aufteilung der gesamten zulässigen
 * Ausnützung auf die zulässige Vollgeschosszahl ergäbe.»
 *
 * Diese Fläche ist die NORMALGESCHOSSFLÄCHE: Grundstücksfläche × Ausnützungsziffer ÷ Vollgeschosse.
 * Je Dach-, Attika- und Untergeschoss zählt nur der Teil der anrechenbaren Räume, der sie übersteigt.
 * Die «anrechenbare Untergeschosszahl» der BZO (z. B. 1/2) ist ein Vielfaches davon: die anrechenbare
 * Fläche der Untergeschosse, gemessen in Normalgeschossflächen.
 *
 * Reine Rechnung, ohne Modell: die Aufrufer liefern die Flächen je Geschoss.
 */

import type { GeschossartName } from './ivhbRegistry';

/** Area of the Hauptnutzflächen (rooms of permanent stay) of one storey, with the storey's kind. */
export interface GeschossFlaeche {
  art: GeschossartName;
  /** Anrechenbare Räume des Geschosses, m². */
  flaeche: number;
}

/** Normalgeschossfläche in m², or `undefined` while one of the three values is missing. */
export function normalgeschossflaeche(
  grundstuecksflaeche: number | undefined,
  ausnuetzungsziffer: number | undefined,
  vollgeschosse: number | undefined,
): number | undefined {
  if (!grundstuecksflaeche || !ausnuetzungsziffer || !vollgeschosse) return undefined;
  if (grundstuecksflaeche <= 0 || ausnuetzungsziffer <= 0 || vollgeschosse <= 0) return undefined;
  return (grundstuecksflaeche * ausnuetzungsziffer) / vollgeschosse;
}

export interface Anrechnung {
  /** The area that counts toward the Ausnützungsziffer, m². */
  flaeche: number;
  /** The area that does not count because it stays within the Normalgeschossfläche, m². */
  gekuerzt: number;
  /** The anrechenbare Untergeschosse in Normalgeschossflächen; `undefined` without Normalgeschossfläche or Untergeschoss. */
  untergeschosse?: number;
}

/**
 * The area that counts toward the Ausnützungsziffer. Vollgeschosse count in full; Dach-, Attika- and
 * Untergeschosse only above the Normalgeschossfläche per storey. Without a Normalgeschossfläche
 * everything counts (as before) and nothing is cut. Untergeschosse that the BZO counts as
 * Vollgeschosse (`untergeschossAlsVollgeschoss`) count in full.
 */
export function anrechnung(geschosse: readonly GeschossFlaeche[], normal: number | undefined, untergeschossAlsVollgeschoss = false): Anrechnung {
  let flaeche = 0;
  let gekuerzt = 0;
  let untergeschossFlaeche = 0;
  let hatUntergeschoss = false;
  for (const g of geschosse) {
    if (g.art === 'Untergeschoss') {
      hatUntergeschoss = true;
      untergeschossFlaeche += g.flaeche;
    }
    const gekuerztDiesesGeschoss =
      normal === undefined || g.art === 'Vollgeschoss' || (g.art === 'Untergeschoss' && untergeschossAlsVollgeschoss);
    if (gekuerztDiesesGeschoss) {
      flaeche += g.flaeche;
    } else {
      const zaehlt = Math.max(0, g.flaeche - normal);
      flaeche += zaehlt;
      gekuerzt += g.flaeche - zaehlt;
    }
  }
  return {
    flaeche,
    gekuerzt,
    untergeschosse: normal !== undefined && hatUntergeschoss ? untergeschossFlaeche / normal : undefined,
  };
}
