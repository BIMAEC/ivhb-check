/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.K1b/K1c: lieferte ein Geodienst nichts (Bodenbedeckung leer, nicht erreichbar, kein Umriss für die
 * Nachbarsuche), fehlen die Urteile, die davon abhängen, nicht still: je Gebäude und betroffenes Mass ein R3 mit dem Grund.
 * Ein Gebäude ist betroffen, wenn ein Grenzwert für das Mass gilt und keine seiner Seiten ein Urteil dieses Masses hat; beim
 * Strassenabstand nur, wenn eine Seite keine Verkehrsbaulinie hat (ZA.6: sonst gilt die Baulinie). Keine neue Bedeutung.
 */

import type { GeodienstSchluessel } from '../index.ts';
import type { Fabrik, MusterStore, R3, Urteil } from './za.ts';

const IVHB = 'http://example.org/ivhb#', RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

/** Masse, deren Eingang aus dem Geodienst kommt. Die Bodenflächen (Grünflächenziffer U.4m) tragen heute kein Urteil
 *  (0 in vergleich-30 und den 6 M0), darum nicht hier. */
export const MASSE_AUS_GEODIENST: ReadonlyArray<[GeodienstSchluessel, string]> = [
  ['avGebaeude', 'gebaeudeAbstandGebaeude'], ['strassengebiet', 'strassenAbstand'],
];

/** Kurzform wie lesePaket (za.ts): ohne urn:baukoerper: und urn:ifc:. */
const kurz = (v: string) => v.replace(/^urn:(baukoerper|ifc):/, '');

/** R3 für die Urteile, deren Geodienst leer blieb; `leer`: Grund je Geodienst. `g`: der Graph nach den Regeln. */
export function r3OhneGeodienst(df: Fabrik, g: MusterStore, urteile: readonly Urteil[], leer: Partial<Record<GeodienstSchluessel, string>>): R3[] {
  const nn = (v: string) => df.namedNode(v);
  const gebaeude = [...new Set(g.getQuads(null, nn(IVHB + 'hatSeite'), null, null).map((q) => q.subject.value))].sort();
  const aus: R3[] = [];
  for (const [schl, mass] of MASSE_AUS_GEODIENST) {
    const grund = leer[schl];
    if (!grund) continue;
    if (!g.getSubjects(nn(IVHB + 'fuerMass'), nn(IVHB + mass), null).some((w) => g.has(df.quad(w, nn(RDF_TYPE), nn(IVHB + 'Grenzwert'))))) continue;
    for (const b of gebaeude) {
      const seiten = g.getObjects(nn(b), nn(IVHB + 'hatSeite'), null);
      const fokusse = new Set(seiten.map((s) => kurz(s.value)));
      if (urteile.some((u) => u.mass === mass && fokusse.has(u.fokus))) continue;   // je Gebäude, nicht für alle zusammen
      if (mass === 'strassenAbstand' && seiten.every((s) => g.getObjects(s, nn(IVHB + 'baulinienAbstand'), null).length)) continue;
      aus.push({ fokus: kurz(b), grund, mass });
    }
  }
  return aus;
}
