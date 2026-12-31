/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Kniestockhöhe nach IVHB Anhang 1, Ziffer 5.3: der Höhenunterschied zwischen der
 * Oberkante des Dachgeschossbodens im Rohbau und der Schnittlinie der Fassadenflucht
 * mit der Oberkante der Dachkonstruktion.
 *
 * Aus den Wänden des Dachgeschosses: die traufseitigen Fassaden (oberes Profil
 * waagrecht) schliessen auf Traufhöhe ab; ihre Oberkante ist die Schnittlinie mit
 * der Dachkonstruktion. Giebelseitige Wände (oberes Profil steigt) haben keine
 * einzelne Schnittlinie und zählen nicht. Reine Geometrie im Render-Raum (Y oben);
 * der Boden des Geschosses kommt vom Aufrufer.
 *
 * Genauigkeit: der Boden des Geschosses ist die Geschosshöhe des Modells (meist
 * Oberkante des fertigen Bodens, nicht des Rohbaus: wenige Zentimeter Differenz).
 */

import { computeFacadeTops, type FacadeMeshLike } from './fassadenhoehe';

/**
 * Kniestockhöhe of one Dachgeschoss, metres, from the wall meshes of that storey.
 * `undefined` when the storey has no wall with a horizontal upper edge (no eaves
 * facade) or the result is not above the floor.
 */
export function computeKniestockHoehe(wallMeshes: readonly FacadeMeshLike[], bodenY: number): number | undefined {
  const top = computeFacadeTops(wallMeshes).traufseitigTopY;
  if (top === undefined) return undefined;
  const hoehe = top - bodenY;
  return hoehe > 0 ? hoehe : undefined;
}
