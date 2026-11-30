/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.K1b (D17, Projektteam 27.11.): die Nachbargebäude aus den Umrissen der Baukörper, die der Kern misst (dieselben, die an
 * terrain(umrisse) gehen), für Viewer und CLI gleich. Gemessen auf den 6 M0: dieselben Nachbarn wie die Kontext-Datei, 0 Urteile anders.
 *   - fetchBodenbedeckung (maps.zh.ch) um Parzelle und Umrisse; leer oder ohne Antwort: einmal wiederholen (K1a: HTTP 200 mit
 *     0 Flächen kam vor). Bleibt sie leer, ist `leer` gesetzt; der Kern meldet dann die Urteile als nicht prüfbar.
 *   - nachbargebaeude je Umriss; ein Gebäude der Vermessung, das für einen Baukörper «das eigene» ist, fällt für alle weg;
 *     je Gebäude der kleinste Abstand.
 */

import type { Geodienst } from '../index.ts';
import type { Pt } from './geometrie2d.ts';
import { abstandZwischenUmrissen, fetchBodenbedeckung, nachbargebaeude, SUCHRAND_M, type BodenFlaeche, type Nachbargebaeude } from './bodenbedeckung.ts';
import { avGebaeudeEintraege, KEINE_BODENBEDECKUNG, NICHT_ERREICHBAR } from './umgebung.ts';

export const KEIN_UMRISS = 'kein Umriss eines Baukörpers für die Nachbarsuche';

/** Antwort des Rückrufs `Kontext.nachbarn`. */
export interface NachbarAntwort {
  avGebaeude: Geodienst[];
  /** true: keine Nachbarsuche möglich (Bodenbedeckung auch nach der Wiederholung leer oder nicht erreichbar, kein Umriss) */
  leer?: boolean;
  /** Grund zu `leer`, für r3: «Geodienst lieferte keine Bodenbedeckung», «Geodienst nicht erreichbar» oder kein Umriss */
  grund?: string;
  nachbarn?: Nachbargebaeude[];
  fehler?: string[];
}

/** Ringe (x, y) aus WKT-Polygonen (die Umrisse g3:umriss des Kerns, mit oder ohne CRS). */
export function ringeAusWkt(wkt: string): Pt[][] {
  return [...wkt.matchAll(/\(\(([^()]*)\)/g)].map((m) => m[1].split(',').map((p) => p.trim().split(/\s+/).slice(0, 2).map(Number) as Pt))
    .filter((r) => r.length >= 3 && r.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])));
}

/** Nachbarn zu mehreren Umrissen aus denselben Flächen. */
export function nachbarnZuUmrissen(flaechen: readonly BodenFlaeche[], umrisse: readonly Pt[][]): Nachbargebaeude[] {
  const eigene = new Set<string>(), je = new Map<string, Nachbargebaeude>();
  const alle = flaechen.filter((f) => f.art === 'gebaeude').flatMap((f) => f.polygone.map((p) => p[0]));
  for (const u of umrisse) {
    const nb = nachbargebaeude(flaechen, u);
    const gefunden = new Set(nb.map((n) => JSON.stringify(n.umriss)));
    for (const a of alle) { const s = JSON.stringify(a); if (!gefunden.has(s) && abstandZwischenUmrissen(u, a) <= SUCHRAND_M) eigene.add(s); }
    for (const n of nb) { const s = JSON.stringify(n.umriss); const v = je.get(s); if (!v || n.abstand < v.abstand) je.set(s, n); }
  }
  return [...je.entries()].filter(([s]) => !eigene.has(s)).map(([, n]) => n).sort((p, q) => p.abstand - q.abstand);
}

/** Die Nachbargebäude der Parzelle `parzelle` zu den Umrissen (WKT) der Baukörper. */
export async function nachbarnAusUmrissen(umrisse: readonly string[], parzelle: readonly Pt[],
  hole: typeof fetchBodenbedeckung = fetchBodenbedeckung): Promise<NachbarAntwort> {
  const ringe = umrisse.flatMap(ringeAusWkt);
  if (!ringe.length) return { avGebaeude: [], leer: true, grund: KEIN_UMRISS, nachbarn: [], fehler: [`avGebaeude: ${KEIN_UMRISS}`] };
  const punkte = [...parzelle, ...ringe.flat()];
  let flaechen = await hole(punkte, { noCache: true });
  const fehler: string[] = [];
  if (!flaechen?.length) {
    fehler.push(`avGebaeude: Bodenbedeckung ${flaechen ? 'leer (0 Flächen)' : 'ohne Antwort'}, einmal wiederholt`);
    flaechen = await hole(punkte, { noCache: true });
  }
  if (!flaechen?.length) {
    const grund = flaechen ? KEINE_BODENBEDECKUNG : NICHT_ERREICHBAR;   // null: kein HTTP-Ergebnis (Netz, Status, JSON)
    fehler.push(`avGebaeude: ${grund}`);
    return { avGebaeude: [], leer: true, grund, nachbarn: [], fehler };
  }
  const nachbarn = nachbarnZuUmrissen(flaechen, ringe);
  return { avGebaeude: avGebaeudeEintraege(nachbarn), nachbarn, fehler };
}
