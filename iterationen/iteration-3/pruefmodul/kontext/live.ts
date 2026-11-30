/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.K1 (D17, Projektteam: «Muss bei cli auch abgefragt werden»): der Kontext live aus den Geodiensten, mit denselben Funktionen, die der
 * Viewer beim Einklick ruft (einKlick.ts vorlauf, useBaurechtCheck, KernPruefung.tsx):
 *   1. Anker: Mitte des Modells in LV95 (Kasten aller Netze; der Viewer nimmt die Mitte der Geometrie, resolveAnchorLv95);
 *   2. Parzelle: fetchParcelGeoJsonText (api3 identify am Anker, mit Nachbarparzellen), Ring der Zielparzelle (extractExteriorRing);
 *   3. Zone: fetchZonesForRing (WFS GIS-ZH ogd-0156), die grösste; Variante A: die Zonendatei dazu (zonendateiFuer);
 *      katasterFlaeche = parzellenFlaecheM2 auf 2 Stellen (baurechtCompliance.ts: toFixed(2));
 *   4. Geodienste: umgebungHolen (WFS GIS-ZH, Strassengebiet, Abstandslinien); Bodenbedeckung leer: einmal wiederholt, sonst `leer`;
 *   5. Terrain (terrainStac) und Nachbargebäude (nachbarnAusUmrissen, K1b) als Rückrufe: der Kern ruft sie mit den Umrissen seiner
 *      Baukörper. Bis K1a suchte die CLI die Nachbarn um die konvexe Hülle der Netze (umrissDerNetze), der Viewer um seinen Umriss.
 * Netz: nur api3.geo.admin.ch, data.geo.admin.ch, maps.zh.ch. Ohne Atlas.
 */

import type { Geodienst, GeodienstSchluessel } from '../index.ts';
import { convexHull, type Pt } from './geometrie2d.ts';
import { extractExteriorRing, fetchParcelGeoJsonText } from './parzelle.ts';
import { fetchZonesForRing, type ParcelZones } from './nutzungsplanung.ts';
import type { Nachbargebaeude } from './bodenbedeckung.ts';
import { nachbarnAusUmrissen, type NachbarAntwort } from './nachbarn.ts';
import { umgebungHolen } from './umgebung.ts';
import { terrainStac, type TerrainWerkzeuge } from './terrain.ts';
import { zonendateiFuer } from './zonendatei.ts';

/** Ein Netz in LV95 (wie Netz aus netzeAusLite mit IfcMapConversion): Typ und Punkte x, y, z hintereinander. */
export interface NetzLv95 { typ: string; V: ArrayLike<number> }

/** Wie FOOTPRINT_EXCLUDE_TYPES im Viewer (gebaeudeMessung.ts). */
export const UMRISS_OHNE_TYPEN: ReadonlySet<string> = new Set(['IfcSite', 'IfcSpace']);

export interface LiveOptionen {
  /** Zonendateien (Text, Zone steht in der Datei) für Variante A; ohne Treffer bleibt zonen leer und steht in fehler */
  zonendateien?: readonly string[];
  /** proj4 und geotiff für das Terrain; ohne sie kein Terrain-Rückruf */
  terrain?: TerrainWerkzeuge;
}

export interface LiveKontext {
  geodienste: Partial<Record<GeodienstSchluessel, Geodienst[]>>;
  ohneWaldabstandslinie?: boolean;
  ohneGewaesserabstandslinie?: boolean;
  katasterFlaeche?: string;
  zonen?: string;
  terrain?: (umrisse: string[]) => Promise<string>;
  /** Nachbargebäude zu den Umrissen der Baukörper (Kontext.nachbarn) */
  nachbarn: (umrisse: string[]) => Promise<NachbarAntwort>;
  /** Geodienste ohne Bodenbedeckung, je Schlüssel der Grund (Kontext.leer) */
  leer?: Partial<Record<GeodienstSchluessel, string>>;
  /** Woher die Werte kommen, für die Ausgabe */
  quellen: {
    anker: { e: number; n: number };
    parzelle: { egrid?: string; label?: string; ring: Pt[] };
    zonen: ParcelZones;
    zonendatei?: { gemeinde: string; code: string };
    /** nach dem Rückruf: die Umrisse des Kerns und die Nachbarn dazu */
    umrisse?: string[];
    nachbarn?: Nachbargebaeude[];
    kasten?: readonly number[];
  };
  fehler: string[];
}

/** Mitte des Kastens aller Netzpunkte (x, y). */
export function ankerDerNetze(netze: readonly NetzLv95[]): { e: number; n: number } {
  let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
  for (const m of netze) {
    for (let i = 0; i + 2 < m.V.length; i += 3) {
      const x = m.V[i], y = m.V[i + 1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      e0 = Math.min(e0, x); n0 = Math.min(n0, y); e1 = Math.max(e1, x); n1 = Math.max(n1, y);
    }
  }
  if (!Number.isFinite(e0)) throw new Error('Kontext live: keine Netzpunkte');
  return { e: (e0 + e1) / 2, n: (n0 + n1) / 2 };
}

/** Konvexe Hülle der Netzpunkte (x, y) ohne UMRISS_OHNE_TYPEN. */
export function umrissDerNetze(netze: readonly NetzLv95[]): Pt[] {
  const pkt: Pt[] = [];
  for (const m of netze) {
    if (UMRISS_OHNE_TYPEN.has(m.typ)) continue;
    for (let i = 0; i + 2 < m.V.length; i += 3) if (Number.isFinite(m.V[i]) && Number.isFinite(m.V[i + 1])) pkt.push([m.V[i], m.V[i + 1]]);
  }
  return convexHull(pkt);
}

/** Der Kontext live; wirft, wenn Parzelle oder Zone fehlen (wie der Einklick des Viewers). */
export async function kontextLive(netze: readonly NetzLv95[], o: LiveOptionen = {}): Promise<LiveKontext> {
  const fehler: string[] = [];
  const anker = ankerDerNetze(netze);
  if (!(anker.e > 2_480_000 && anker.e < 2_840_000 && anker.n > 1_070_000 && anker.n < 1_300_000)) {
    throw new Error(`Kontext live: Anker ausserhalb der Schweiz (LV95 E ${Math.round(anker.e)} / N ${Math.round(anker.n)}), Georeferenz fehlt?`);
  }
  const fc = JSON.parse(await fetchParcelGeoJsonText(anker)) as { features: Array<{ properties: { is_target_parcel?: boolean; egrid?: string; label?: string }; geometry: unknown }> };
  const ziel = fc.features.find((f) => f.properties.is_target_parcel === true);
  const ring = ziel ? extractExteriorRing(ziel.geometry) : null;
  if (!ziel || !ring) throw new Error(`Kontext live: am Anker (LV95 E ${Math.round(anker.e)} / N ${Math.round(anker.n)}) keine Parzelle`);
  const zonen = await fetchZonesForRing(ring, { noCache: true });
  if (!zonen?.zonen.length) throw new Error('Kontext live: keine Zone (Nutzungsplanung GIS-ZH)');
  const z = zonen.zonen[0];
  const datei = o.zonendateien ? zonendateiFuer(o.zonendateien, z.gemeinde, z.code) : undefined;
  if (o.zonendateien && !datei) fehler.push(`zonen: keine Zonendatei für ${z.gemeinde} ${z.code}`);
  const u = await umgebungHolen(ring);
  fehler.push(...u.fehler);
  const quellen: LiveKontext['quellen'] = { anker, parzelle: { egrid: ziel.properties.egrid, label: ziel.properties.label, ring }, zonen,
    ...(datei ? { zonendatei: { gemeinde: datei.gemeinde, code: datei.code } } : {}), ...(u.kasten ? { kasten: u.kasten } : {}) };
  const nachbarn = async (umrisse: string[]) => {
    const r = await nachbarnAusUmrissen(umrisse, ring);
    quellen.umrisse = umrisse; quellen.nachbarn = r.nachbarn;
    fehler.push(...(r.fehler ?? []));
    return r;
  };
  return {
    geodienste: u.geodienste,
    ...(u.ohneWaldabstandslinie !== undefined ? { ohneWaldabstandslinie: u.ohneWaldabstandslinie } : {}),
    ...(u.ohneGewaesserabstandslinie !== undefined ? { ohneGewaesserabstandslinie: u.ohneGewaesserabstandslinie } : {}),
    katasterFlaeche: zonen.parzellenFlaecheM2.toFixed(2),
    ...(datei ? { zonen: datei.text.replace(/\r\n/g, '\n') } : {}),
    ...(o.terrain ? { terrain: (umrisse: string[]) => terrainStac(umrisse, o.terrain as TerrainWerkzeuge) } : {}),
    nachbarn,
    ...(u.leer ? { leer: u.leer } : {}),
    quellen,
    fehler,
  };
}
