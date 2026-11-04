/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The Baurechtsbot's reasons for the limits it left out (`ivhb:ohneGrenzwert` of `ivhb:Eingabedaten`).
 * The prompt asks for one entry «Grösse: Grund» per omitted quantity, the reason in one of three forms:
 *
 *  - «nicht geregelt (Art. …)»            the BZO does not limit this quantity,
 *  - «anderer Begriff: <Begriff> <Wert>»  the BZO names a different measure (e.g. «Gebäudehöhe», «Firsthöhe»,
 *                                         «Attikazuschlag», «Überbauungsziffer») that cannot safely be equated,
 *  - «nicht gefunden»                     the bot found nothing — not the same as «not regulated».
 *
 * Display only: the reasons never change a verdict.
 */

import type { PruefKey } from './ivhbRegistry';

export type AuslassungArt = 'nicht-geregelt' | 'anderer-begriff' | 'nicht-gefunden';

export interface Auslassung {
  art: AuslassungArt;
  /** The reason as the bot wrote it. */
  text: string;
}

/** Which quantities a heading of an entry names (a heading can name several, e.g. «Grenzabstände»). */
export function schluesselVon(kopf: string): PruefKey[] {
  const k = kopf.toLowerCase();
  const out = new Set<PruefKey>();
  if (/vollgeschoss/.test(k)) out.add('vollgeschossZahl');
  if (/gesamth/.test(k)) out.add('gesamtHoehe');
  if (/fassadenh/.test(k)) out.add('fassadenHoehe');
  if (/kniestock/.test(k)) out.add('kniestockHoehe');
  if (/dachgeschoss/.test(k)) out.add('dachgeschossZahl');
  if (/attika/.test(k)) out.add('attikageschossZahl');
  if (/untergeschoss/.test(k)) out.add('untergeschossZahl');
  if (/ausnützungsziffer/.test(k)) out.add('ausnuetzungsziffer');
  if (/baumassenziffer/.test(k)) out.add('baumassenziffer');
  if (/überbauungsziffer|ueberbauungsziffer/.test(k)) out.add('ueberbauungsziffer');
  // «Ausnützung», «Baumasse» without «-ziffer»: the density in general.
  if (/ausnützung(?!sziffer)/.test(k)) {
    out.add('ausnuetzungsziffer');
    out.add('baumassenziffer');
  }
  if (/baumasse(?!nziffer)/.test(k)) out.add('baumassenziffer');
  if (/geb(ä|ae)udeabstand/.test(k)) out.add('gebaeudeAbstand');
  if (/gr(ü|ue)nfl(ä|ae)chen/.test(k)) out.add('gruenflaechenziffer');
  if (/geb(ä|ae)udel(ä|ae)nge/.test(k)) out.add('gebaeudeLaenge');
  if (/geb(ä|ae)udebreite/.test(k)) out.add('gebaeudeBreite');
  // The Grenzabstand of Kleinbauten and Anbauten is a quantity of its own, not the Grenzabstand of the main buildings.
  if (/grenzabst/.test(k) && !/kleinbaut|anbaut/.test(k)) {
    if (/klein/.test(k)) out.add('grenzAbstandAndereSeite');
    else if (/gross|haupt/.test(k)) out.add('grenzAbstandHauptwohnseite');
    else {
      out.add('grenzAbstandHauptwohnseite');
      out.add('grenzAbstandAndereSeite');
    }
  }
  return [...out];
}

function artVon(grund: string): AuslassungArt {
  const g = grund.toLowerCase();
  if (/^\s*anderer begriff/.test(g)) return 'anderer-begriff';
  if (/nicht gefunden|nichts gefunden|keine angabe gefunden/.test(g)) return 'nicht-gefunden';
  return 'nicht-geregelt';
}

/** The reasons by quantity; an entry that names no known quantity is ignored. */
export function parseOhneGrenzwert(text: string | undefined): Partial<Record<PruefKey, Auslassung>> {
  const out: Partial<Record<PruefKey, Auslassung>> = {};
  for (const eintrag of (text ?? '').split(';')) {
    const i = eintrag.indexOf(':');
    if (i < 0) continue;
    const grund = eintrag.slice(i + 1).trim();
    if (!grund) continue;
    for (const key of schluesselVon(eintrag.slice(0, i))) {
      // The first statement for a quantity stands.
      out[key] ??= { art: artVon(grund), text: grund };
    }
  }
  return out;
}
