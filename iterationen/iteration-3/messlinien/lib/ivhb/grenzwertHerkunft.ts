/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Where the limit of a point of the feedback comes from: the level (Gemeinde, Kanton, Bund) and the article the
 * Baurechtsbot named, the source of the check, and links to the documents to read it up. Same reading as the
 * «Herkunft» column of the Klartext (`lib/rdf/klartext.ts`, not exported there).
 *
 * The documents have no anchors per paragraph: the link opens the document, the article stands beside it.
 */

import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { PRUEFGROESSEN } from '@/lib/rdf/ivhbPruefgroessen.generated';
import { ebeneText } from '@/lib/rdf/ebenen';

type PruefKey = keyof typeof PRUEFGROESSEN;

export interface Dokumentlink {
  titel: string;
  url: string;
}

export interface Herkunft {
  /** E.g. «Gemeinde (Art. 12 BZO) · Baurechtsbot Atlas (§ 49 PBG)». */
  text: string;
  links: Dokumentlink[];
}

/** Current versions (the permalinks of ZH-Lex lead to the version in force). Checked 2026-11-25; the ABV link follows the same scheme. */
export const DOKUMENTE = {
  pbg: { titel: 'PBG Kanton Zürich (LS 700.1)', url: 'http://www.zhlex.zh.ch/Erlass.html?Open&Ordnr=700.1' },
  abv: { titel: 'ABV Kanton Zürich (LS 700.2)', url: 'http://www.zhlex.zh.ch/Erlass.html?Open&Ordnr=700.2' },
  ivhb: {
    titel: 'IVHB Anhang 1, Begriffe und Messweisen',
    url: 'https://www.bpuk.ch/fileadmin/Dokumente/bpuk/public/de/konkordate/ivhb/Begriffe%2Bund%2BMessweisen%2B%28Anhang%2B1%29.pdf',
  },
} as const;

/** ÖREB-Auszug of the parcel (PDF of the canton, made on request): it lists the BZO and the plans in force with their documents. */
export function oerebAuszug(egrid: string): Dokumentlink {
  return { titel: `ÖREB-Auszug der Parzelle (mit BZO), ${egrid}`, url: `https://maps.zh.ch/oereb/v2/extract/pdf?EGRID=${encodeURIComponent(egrid)}` };
}

/** The EGRID in the address line of the result («… EGRID CH827786708210 …»). */
export function egridAus(adresse: string | undefined): string | undefined {
  return adresse?.match(/\bCH\d{10,14}\b/)?.[0];
}

/** Links for the documents a text names: PBG, ABV, IVHB; the BZO (municipality) through the ÖREB-Auszug. */
export function linksFuer(text: string, egrid: string | undefined): Dokumentlink[] {
  const out: Dokumentlink[] = [];
  if (/\bBZO\b|Gemeinde|Bau- und Zonenordnung/i.test(text) && egrid) out.push(oerebAuszug(egrid));
  if (/\bPBG\b|Planungs- und Baugesetz/i.test(text)) out.push(DOKUMENTE.pbg);
  if (/\bABV\b|Allgemeine Bauverordnung/i.test(text)) out.push(DOKUMENTE.abv);
  if (/\bIVHB\b/i.test(text)) out.push(DOKUMENTE.ivhb);
  return out;
}

/** The origin of the limit of one quantity; `undefined` where the check gave none. */
export function herkunftVon(r: BaurechtCheckResult, key: PruefKey): Herkunft | undefined {
  const label = PRUEFGROESSEN[key].anzeigeLabel;
  const b = r.begruendungen?.find((x) => x.label.startsWith(label));
  const e = r.ebenen?.[key];
  if (!b && !e) return undefined;
  // Rank: the municipality, then the canton, then the Bund. Without a level named the limit is the municipality's (BZO).
  const ebene = e ? ebeneText(e) : /baurechtsbot/i.test(b?.quelle ?? '') ? 'Gemeinde (BZO)' : '';
  const quelle = b?.quelle ? `${b.quelle}${b.ersatz ? ', ersatzweise' : ''}` : '';
  const normen = b && b.normen.length > 0 ? ` (${b.normen.join(', ')})` : '';
  const text = [ebene, `${quelle}${normen}`.trim()].filter((x) => x !== '').join(' · ');
  if (!text) return undefined;
  return { text, links: linksFuer(`${text} ${r.rechtsgrundlage ?? ''}`, egridAus(r.adresse)) };
}

/** The quantities behind a point of the feedback (by its number and title). */
export function schluesselFuer(nr: string, titel: string): PruefKey[] {
  if (nr === '4.1') return ['gebaeudeLaenge'];
  if (nr === '4.2') return ['gebaeudeBreite'];
  if (nr === '5.1') return ['gesamtHoehe'];
  if (nr === '5.2') return /giebel/i.test(titel) ? [] : ['fassadenHoehe'];
  if (nr === '5.3') return ['kniestockHoehe'];
  if (nr === '5.4') return ['lichteHoehe'];
  if (nr === '6.1') return ['vollgeschossZahl'];
  if (nr === '6.2') return ['untergeschossZahl'];
  if (nr === '6.3') return ['dachgeschossZahl'];
  if (nr === '6.4') return ['attikageschossZahl'];
  if (nr === '7.1') return ['grenzAbstandHauptwohnseite', 'grenzAbstandAndereSeite'];
  if (nr === '7.2') return ['gebaeudeAbstand'];
  if (nr === '8.2') return ['ausnuetzungsziffer'];
  if (nr === '8.3') return ['baumassenziffer'];
  if (nr === '8.4') return ['ueberbauungsziffer'];
  if (nr === '8.5') return ['gruenflaechenziffer'];
  return [];
}

/**
 * The origin for a point: of all its quantities, joined. The giebelseitige Fassadenhöhe comes from the BZO or from the
 * subsidiary rule of § 280 Abs. 1 PBG.
 */
export function herkunftFuerPunkt(r: BaurechtCheckResult, nr: string, titel: string): Herkunft | undefined {
  if (nr === '5.2' && /giebel/i.test(titel) && r.giebelfassade) {
    const text =
      r.giebelfassade.quelle === 'BZO'
        ? 'Gemeinde (BZO): eigener Wert für die Giebelseite'
        : 'Kanton (§ 280 Abs. 1 PBG): Fassadenhöhe der BZO plus Zuschlag von 45° (halbe Wandbreite, höchstens 7 m)';
    return { text, links: linksFuer(text, egridAus(r.adresse)) };
  }
  const teile = schluesselFuer(nr, titel)
    .map((k) => herkunftVon(r, k))
    .filter((h): h is Herkunft => h !== undefined);
  if (teile.length === 0) return undefined;
  const texte = [...new Set(teile.map((h) => h.text))];
  const links = [...new Map(teile.flatMap((h) => h.links).map((l) => [l.url, l])).values()];
  return { text: texte.join(' / '), links };
}
