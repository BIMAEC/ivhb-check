/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Lieferte ein Geodienst nichts (Bodenbedeckung leer, nicht erreichbar, kein Umriss für die
 * Nachbarsuche), fehlen die Urteile, die davon abhängen, nicht still: je Gebäude und betroffenes Mass ein R3 mit dem Grund.
 * Ein Gebäude ist betroffen, wenn ein Grenzwert für das Mass gilt und keine seiner Seiten ein Urteil dieses Masses hat; beim
 * Strassenabstand nur, wenn eine Seite keine Verkehrsbaulinie hat (sonst gilt die Baulinie). Keine neue Bedeutung.
 */

import type { GeodienstSchluessel } from '../index.ts';
import type { Fabrik, MusterStore, R3, Urteil } from './za.ts';

const IVHB = 'https://w3id.org/ivhb#', RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
  RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';

/** Masse, deren Eingang aus dem Geodienst kommt. Die Bodenflächen (Grünflächenziffer) tragen heute kein Urteil
 *  (0 in vergleich-30 und den 6 M0), darum nicht hier. */
export const MASSE_AUS_GEODIENST: ReadonlyArray<[GeodienstSchluessel, string]> = [
  ['avGebaeude', 'gebaeudeAbstandGebaeude'], ['strassengebiet', 'strassenAbstand'],
];

/** Masse, deren Wert vom Terrain abhängt, direkt oder weil der Messgraph die Seite nur mit Fassadenhöhe führt (Abfrage
 *  SEITEN) oder die Geschosse nach dem Terrain einstuft (Untergeschoss, Vollgeschoss). Geprüft gegen die Ontologie in
 *  test/kontext/terrain-deckung.test.mjs. */
export const MASSE_AUS_TERRAIN: readonly string[] = [
  'fassadenHoehe', 'gesamtHoehe', 'baumassenziffer', 'vollgeschossZahl', 'untergeschossZahl', 'dachaufbautenAnteil',
  'flachdachAufbautenAnteil',   // Seite (Abfrage SEITEN)
  'grenzAbstand', 'gebaeudeAbstandGebaeude', 'gebaeudeAbstandKleinbaute', 'strassenAbstand', 'baulinienUeberschreitung',
];
/** dazu die Masse zu einer Linie, nur gemeldet, wenn der Kontext eine solche Linie trägt (sonst gäbe es ohnehin kein Urteil) */
export const MASSE_AUS_TERRAIN_LINIE: ReadonlyArray<[GeodienstSchluessel, string]> = [
  ['waldgrenzen', 'waldAbstand'], ['waldabstandslinien', 'waldabstandslinienUeberschreitung'],
  ['gewaesserabstandslinien', 'gewaesserabstandslinienUeberschreitung'],
];
export const GRUND_TERRAIN = 'Terrain deckt das Gebäude nicht';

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

/** An den Gebäuden `ohne` (IRI), die das Terrain nicht deckt, kein Urteil eines Masses aus dem Terrain (auch kein falsches, z. B.
 *  zählt ohne Terrain das Untergeschoss als Vollgeschoss), sondern je Gebäude und geregeltem Mass ein R3. «Istwert fehlt» der Regeln (R3)
 *  zu diesen Massen entfällt, der Grund ist bekannt. Die Baumassenziffer steht an der Parzelle, sie fällt für alle Gebäude. */
export function r3OhneTerrain(df: Fabrik, g: MusterStore, urteile: readonly Urteil[], r3: readonly R3[], ohne: readonly string[],
  geodienste: Partial<Record<GeodienstSchluessel, unknown[]>> = {}): { urteile: Urteil[]; r3: R3[] } {
  const nn = (v: string) => df.namedNode(v);
  const masse = [...MASSE_AUS_TERRAIN, ...MASSE_AUS_TERRAIN_LINIE.filter(([schl]) => geodienste[schl]?.length).map(([, m]) => m)];
  const fokusse = new Set(ohne.flatMap((b) => [kurz(b), ...g.getObjects(nn(b), nn(IVHB + 'hatSeite'), null).map((s) => kurz(s.value))]));
  const weg = (mass: string, fokus: string) => masse.includes(mass) && (mass === 'baumassenziffer' || fokusse.has(fokus));
  const fehlt = new Map(masse.flatMap((m) => g.getObjects(nn(IVHB + m), nn(RDFS_LABEL), null).map((l): [string, string] => [`${l.value}: Istwert fehlt`, m])));
  const geregelt = masse.filter((m) => g.getSubjects(nn(IVHB + 'fuerMass'), nn(IVHB + m), null)
    .some((w) => g.has(df.quad(w, nn(RDF_TYPE), nn(IVHB + 'Grenzwert')))));
  return {
    urteile: urteile.filter((u) => !weg(u.mass, u.fokus)),
    r3: [...r3.filter((x) => !(fehlt.has(x.grund) && weg(fehlt.get(x.grund)!, x.fokus))),
      ...ohne.flatMap((b) => geregelt.map((mass) => ({ fokus: kurz(b), grund: GRUND_TERRAIN, mass })))],
  };
}

/** An Gebäuden ohne geschlossenen Umriss aus Aussenwänden (Wände ohne IsExternal, messen/messe.ts) gibt es keinen Baukörper, also
 *  keine Urteile der Seiten- und Gebäudemasse. Statt «Istwert fehlt» der Regeln ein R3 «Daten fehlen» mit den Wänden, und je Gebäude eines
 *  für die Masse ohne eigenes R3 (Grenz- und Gebäudeabstände, Fassadenhöhe, Gebäudelänge). */
export function r3OhneIsExternal(r3: readonly R3[], ohne: ReadonlyArray<readonly [string, readonly string[]]>): R3[] {
  const grund = (w: readonly string[]) => `Daten fehlen: Umriss aus Aussenwänden nicht geschlossen, IsExternal fehlt an ${w.length} ${w.length === 1 ? 'Wand' : 'Wänden'}: `
    + `${w.slice(0, 6).join(', ')}${w.length > 6 ? ', …' : ''} (Pset_WallCommon.IsExternal)`;
  const je = new Map(ohne.map(([b, w]) => [kurz(b), grund(w)]));
  const aus = r3.map((x) => (je.has(x.fokus) && x.grund.endsWith(': Istwert fehlt') ? { ...x, grund: `${x.grund.slice(0, -': Istwert fehlt'.length)}: ${je.get(x.fokus)!}` } : x));
  for (const [f, g] of je) aus.push({ fokus: f, grund: `Grenz- und Gebäudeabstände, Fassadenhöhe, Gebäudelänge: ${g}` });
  return aus;
}
