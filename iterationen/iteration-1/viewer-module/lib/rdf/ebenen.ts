/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Where a limit comes from, and the special rules of the zone, as the Baurechtsbot states them in `ivhb:Eingabedaten`.
 *
 * Every limit is looked for in this order: the municipality (BZO), where it prescribes nothing the canton (PBG, ABV), where
 * neither does the Bund. A value of the municipality needs no note; a value of the canton or the Bund comes with an entry
 * «Grösse: Kanton (§ 275 Abs. 2 PBG)» in `ivhb:ebene`. The special rules (Attikazuschlag, Mehrlängenzuschlag, Arealüberbauung …)
 * come as «Thema: Regel (Artikel)» in `ivhb:sondersachen`.
 *
 * Display only: neither changes a verdict.
 */

import { schluesselVon } from './ohneGrenzwert';
import type { PruefKey } from './ivhbRegistry';

export type Ebene = 'Gemeinde' | 'Kanton' | 'Bund';

export interface EbenenAngabe {
  ebene: Ebene;
  /** The article, e.g. «§ 275 Abs. 2 PBG»; empty where the bot named none. */
  fundstelle: string;
}

export interface Sondersache {
  thema: string;
  /** The rule with its numbers and, in brackets, the article. */
  regel: string;
}

/** Splits at `;` that stand outside brackets: an article list «(§ 275 Abs. 2 PBG; § 280)» stays one piece. */
export function trenneEintraege(text: string | undefined): string[] {
  const out: string[] = [];
  let tiefe = 0;
  let aktuell = '';
  for (const c of text ?? '') {
    if (c === '(') tiefe++;
    else if (c === ')') tiefe = Math.max(0, tiefe - 1);
    if (c === ';' && tiefe === 0) {
      if (aktuell.trim()) out.push(aktuell.trim());
      aktuell = '';
    } else {
      aktuell += c;
    }
  }
  if (aktuell.trim()) out.push(aktuell.trim());
  return out;
}

/** The level and article per quantity; an entry that names no known quantity or level is ignored. */
export function parseEbenen(text: string | undefined): Partial<Record<PruefKey, EbenenAngabe>> {
  const out: Partial<Record<PruefKey, EbenenAngabe>> = {};
  for (const eintrag of trenneEintraege(text)) {
    const i = eintrag.indexOf(':');
    if (i < 0) continue;
    const m = eintrag.slice(i + 1).trim().match(/^(Gemeinde|Kanton|Bund)\b\s*(?:\(([\s\S]*)\))?\s*([\s\S]*)$/i);
    if (!m) continue;
    const ebene = (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as Ebene;
    const fundstelle = (m[2] ?? m[3] ?? '').trim();
    for (const key of schluesselVon(eintrag.slice(0, i))) out[key] ??= { ebene, fundstelle };
  }
  return out;
}

/** The special rules; an entry without «Thema: Regel» is ignored, and «keine» is no rule. */
export function parseSondersachen(text: string | undefined): Sondersache[] {
  const out: Sondersache[] = [];
  for (const eintrag of trenneEintraege(text)) {
    const i = eintrag.indexOf(':');
    if (i < 0) continue;
    const thema = eintrag.slice(0, i).trim();
    const regel = eintrag.slice(i + 1).trim();
    if (!thema || !regel || /^(keine?\b|[–—-]\s*$)/i.test(regel)) continue;
    out.push({ thema, regel });
  }
  return out;
}

/** «Kanton (§ 275 Abs. 2 PBG)» for display. */
export function ebeneText(a: EbenenAngabe): string {
  return a.fundstelle ? `${a.ebene} (${a.fundstelle})` : a.ebene;
}
