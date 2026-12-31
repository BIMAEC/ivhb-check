/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Kleinbauten und Anbauten (IVHB 2.1/2.2, § 2a ABV ZH): freistehende (Kleinbaute) bzw. an ein anderes Gebäude angebaute
 * (Anbaute) Gebäude, die die Masse nicht überschreiten und nur Nebennutzflächen enthalten. Für sie gelten kleinere
 * Grenzabstände und sie zählen nicht zu Länge und Breite des Hauptgebäudes.
 *
 * Aus dem Modell lassen sich Grundfläche und Gesamthöhe messen, nicht aber, ob das Gebäude nur Nebennutzflächen
 * enthält: das Ergebnis ist deshalb ein **Kandidat**, den die App als Hinweis meldet. Sie rechnet das Gebäude
 * weiterhin wie ein Hauptgebäude (der Grenzabstand der Kleinbaute ist die eigene Grösse der BZO, die der Bot selten nennt).
 */

/** § 2a ABV: Grundfläche höchstens 50 m². */
export const KLEINBAUTE_MAX_GRUNDFLAECHE_M2 = 50;
/** § 2a ABV: Gesamthöhe höchstens 4.0 m, bei Schrägdächern 5.0 m. */
export const KLEINBAUTE_MAX_HOEHE_FLACH_M = 4;
export const KLEINBAUTE_MAX_HOEHE_SCHRAEG_M = 5;

export interface KleinbauteMerkmale {
  /** Anrechenbare Gebäudefläche (innerhalb der projizierten Fassadenlinie), m². */
  grundflaecheM2: number;
  /** Gesamthöhe über dem massgebenden Terrain, m. */
  gesamtHoeheM?: number;
  /** Whether another building touches this one (then it is an Anbaute rather than a freestanding Kleinbaute). */
  beruehrtAnderes?: boolean;
}

export interface KleinbauteKandidat {
  art: 'kleinbaute' | 'anbaute';
  /** `true`: the height holds even for a flat roof (4.0 m); `false`: only with a pitched roof (up to 5.0 m). */
  auchMitFlachdach: boolean;
}

/** The measures of § 2a ABV, or `undefined` where the building is too big or the height is unknown. */
export function kleinbauteKandidat(m: KleinbauteMerkmale): KleinbauteKandidat | undefined {
  if (m.gesamtHoeheM === undefined) return undefined;
  if (m.grundflaecheM2 <= 0 || m.grundflaecheM2 > KLEINBAUTE_MAX_GRUNDFLAECHE_M2) return undefined;
  if (m.gesamtHoeheM > KLEINBAUTE_MAX_HOEHE_SCHRAEG_M) return undefined;
  return { art: m.beruehrtAnderes ? 'anbaute' : 'kleinbaute', auchMitFlachdach: m.gesamtHoeheM <= KLEINBAUTE_MAX_HOEHE_FLACH_M };
}

/**
 * The German note for one candidate. With `grenzabstandKleinbaute` (the BZO names a Grenzabstand for Kleinbauten) the
 * building is measured against that one; without it, as a Hauptgebäude.
 */
export function kleinbauteHinweis(name: string, m: KleinbauteMerkmale, k: KleinbauteKandidat, grenzabstandKleinbaute?: number): string {
  const art = k.art === 'kleinbaute' ? 'einer Kleinbaute' : 'einer Anbaute';
  const hoehe = k.auchMitFlachdach ? '' : ' (nur mit Schrägdach)';
  const folge =
    grenzabstandKleinbaute !== undefined
      ? `Der Grenzabstand wird hier gegen das Mass für Kleinbauten und Anbauten (${grenzabstandKleinbaute.toFixed(2)} m) geprüft, nicht gegen den der Hauptgebäude; ob das Gebäude nur Nebennutzflächen enthält, ist nicht prüfbar.`
      : 'Dann gilt ein kleinerer Grenzabstand und es zählt nicht zu Länge und Breite; die App prüft es hier wie ein Hauptgebäude.';
  return `«${name}» (${m.grundflaecheM2.toFixed(0)} m², Gesamthöhe ${m.gesamtHoeheM?.toFixed(1)} m${hoehe}) hat die Masse ${art} nach § 2a ABV (höchstens ${KLEINBAUTE_MAX_GRUNDFLAECHE_M2} m², ${KLEINBAUTE_MAX_HOEHE_FLACH_M.toFixed(1)} m, mit Schrägdach ${KLEINBAUTE_MAX_HOEHE_SCHRAEG_M.toFixed(1)} m), sofern es nur Nebennutzflächen enthält. ${folge}`;
}
