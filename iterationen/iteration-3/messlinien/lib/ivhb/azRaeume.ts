/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Rooms and storeys for the 3D views of the feedback. Nothing is computed here on its own (TS.V10).
 * - `azRaeume`: the rooms of the model as the check takes them (`useBaurechtCheck.ts`): the room graph
 *   (`raeumeAusGraph(raumGraph(…))`: Geschossräume left out, the model's own yes/no, the area the model states to 0.001 m²)
 *   and `isAnrechenbareNutzflaeche` (`lib/rdf/raumAnrechenbar.ts`); used for the Vollgeschosse view.
 * - `azGeschosseAusPruefpaket`: for the Ausnützungsziffer the values of the kern run (Prüfpaket, its rule graph), or
 *   «nicht im Prüfpaket».
 */

import type { IfcDataStore } from '@ifc-lite/parser';
import { raeumeAusGraph, raumGraph } from '@/lib/rdf/raumGraph';
import { isAnrechenbareNutzflaeche } from '@/lib/rdf/raumAnrechenbar';
import { getModelLengthUnitScale } from '@/lib/length-unit-scale';
import type { KernGeschoss } from '@/lib/baurecht-kern/darstellung';

export interface AzRaum {
  expressId: number;
  guid: string;
  name: string;
  /** m²; `null` where no area could be read. */
  flaecheM2: number | null;
  anrechenbar: boolean;
}

/** The rooms of one model (optionally only those of one building), Geschossräume left out as in the check. */
export function azRaeume(store: IfcDataStore, imHaus?: (expressId: number) => boolean, planflaeche?: (expressId: number) => number | undefined): AzRaum[] {
  const ausGraph = raeumeAusGraph(raumGraph(store, getModelLengthUnitScale(store)));
  const raeume: AzRaum[] = [];
  for (const e of store.getEntitiesByType('IfcSpace')) {
    if (imHaus && !imHaus(e.expressId)) continue;
    const guid = store.entities.getGlobalId(e.expressId);
    const g = ausGraph.get(guid);
    if (g?.auslassen) continue;
    const plan = g?.flaecheM2 === undefined ? planflaeche?.(e.expressId) : undefined;
    raeume.push({
      expressId: e.expressId,
      guid,
      name: store.entities.getName(e.expressId) || 'Raum',
      flaecheM2: g?.flaecheM2 ?? (plan !== undefined && plan > 0 ? plan : null),
      anrechenbar: isAnrechenbareNutzflaeche(store, e.expressId, g?.ausnutzbar),
    });
  }
  return raeume;
}

/**
 * How a storey enters the Ausnützungsziffer, as the Prüfpaket says (TS.V10: the kern leads, nothing is computed here):
 * `fehlt` where the kern run has no value for it.
 */
export type AzStatus = 'voll' | 'teilweise' | 'nicht' | 'fehlt';

export interface AzGeschoss {
  guid: string;
  name: string;
  art: string;
  /** ivhb:azGeschossflaeche of the kern, m² */
  flaecheM2?: number;
  /** ivhb:azGeschossflaecheAngerechnet of the kern (R1n1), m² */
  zaehltM2?: number;
  status: AzStatus;
  /** Why, in a short German sentence. */
  grund: string;
}

/** Text «nicht im Prüfpaket», for a storey or room the kern run has no value for. */
export const NICHT_IM_PRUEFPAKET = 'nicht im Prüfpaket';

const m2 = (v: number) => `${v.toFixed(1).replace('.', ',')} m²`;

/**
 * Per storey the values of the kern run (`lib/baurecht-kern/darstellung.ts`): its area, the part that counts and its
 * Geschossart. `geschosse` gives the order and the names to show (storeys only the kern knows come after them). Without a
 * value in the Prüfpaket a storey is `fehlt`, «nicht im Prüfpaket».
 */
export function azGeschosseAusPruefpaket(
  geschosse: ReadonlyArray<{ guid: string; name: string; art?: string }>,
  kern: { geschosse: ReadonlyArray<KernGeschoss> } | undefined,
): AzGeschoss[] {
  const nachGuid = new Map((kern?.geschosse ?? []).map((k) => [k.guid, k]));
  const bekannt = new Set(geschosse.map((g) => g.guid));
  const alle = [...geschosse, ...(kern?.geschosse ?? []).filter((k) => !bekannt.has(k.guid)).map((k) => ({ guid: k.guid, name: k.name ?? k.guid, art: k.art }))];
  return alle.map((g) => {
    const k = nachGuid.get(g.guid);
    const art = k?.art ?? g.art ?? 'Geschoss';
    const name = g.name || k?.name || g.guid;
    if (!k || k.angerechnetM2 === undefined) return { guid: g.guid, name, art, status: 'fehlt', grund: `${art}: ${NICHT_IM_PRUEFPAKET}.` };
    const f = k.flaecheM2;
    const a = k.angerechnetM2;
    const base = { guid: g.guid, name, art, flaecheM2: f, zaehltM2: a };
    if (a <= 0) {
      return { ...base, status: 'nicht', grund: f !== undefined && f > 0 ? `${art}: ${m2(f)} liegen innerhalb der Normalgeschossfläche, zählt nicht (Prüfpaket).` : `${art}: keine anrechenbare Fläche (Prüfpaket).` };
    }
    if (f !== undefined && a < f) return { ...base, status: 'teilweise', grund: `${art}: nur ${m2(a)} von ${m2(f)} über der Normalgeschossfläche zählen (Prüfpaket).` };
    return { ...base, status: 'voll', grund: `${art}: ${m2(a)} zählen ganz (Prüfpaket).` };
  });
}
