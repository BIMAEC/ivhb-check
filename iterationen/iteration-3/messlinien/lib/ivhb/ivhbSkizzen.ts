/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Small schematic drawings for the «Kontrolle» of a point (IVHB Anhang 2 style: simple line drawings with the measure marked).
 * Each returns SVG text built from numbers and escaped names, so it can be set as inner HTML. Text and lines use
 * `currentColor`, so the drawing follows the theme of the app; verdicts use fixed green / red.
 */

import type { Kontrolle } from './ivhbGliederung';

const GRUEN = '#22c55e';
const ROT = '#ef4444';
const GRAU = '#9ca3af';

const maskiere = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const m = (v: number, n = 2): string => `${v.toFixed(n).replace('.', ',')} m`;
const kuerze = (t: string, n = 22): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

const kopf = (b: number, h: number): string =>
  `<svg viewBox="0 0 ${b} ${h}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg" style="max-width:${b}px;color:inherit" font-family="sans-serif" font-size="11">`;

/** Section through the building: one slab per storey at its height, counted storeys filled, others hatched grey. */
export function geschossschnittAlsSvg(geschosse: Array<{ name: string; boden: number; art: string; zaehlt: boolean }>, bezug: 'terrain' | 'modell'): string {
  if (geschosse.length === 0) return '';
  const sortiert = [...geschosse].sort((a, b) => a.boden - b.boden);
  const unten = Math.min(0, sortiert[0].boden) - 0.3;
  const oben = sortiert[sortiert.length - 1].boden + 3.2;
  const B = 440;
  const H = 240;
  const pxProM = (H - 24) / (oben - unten);
  const y = (h: number) => H - 12 - (h - unten) * pxProM;
  let s = kopf(B, H);
  s += `<line x1="20" y1="${y(0)}" x2="${B - 20}" y2="${y(0)}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 3"/>`;
  s += `<text x="${B - 20}" y="${y(0) - 4}" text-anchor="end" fill="currentColor" opacity=".7">${bezug === 'terrain' ? 'Terrain' : '±0.00 Modell'}</text>`;
  sortiert.forEach((g, i) => {
    const naechste = sortiert[i + 1]?.boden ?? g.boden + 3;
    const y0 = y(naechste);
    const y1 = y(g.boden);
    const farbe = g.zaehlt ? GRUEN : GRAU;
    s += `<rect x="150" y="${y0}" width="130" height="${Math.max(2, y1 - y0 - 1)}" fill="${farbe}" fill-opacity="${g.zaehlt ? 0.28 : 0.12}" stroke="${farbe}"/>`;
    s += `<text x="288" y="${(y0 + y1) / 2 + 4}" fill="currentColor">${maskiere(kuerze(g.name))} · ${maskiere(g.art)}${g.zaehlt ? ' ✓ zählt' : ' (zählt nicht)'}</text>`;
    s += `<text x="144" y="${y1 + 4}" text-anchor="end" fill="currentColor" opacity=".7">${m(g.boden)}</text>`;
  });
  return `${s}</svg>`;
}

/** Bars for the clear height of each room against the minimum (the red line). */
export function raumhoehenAlsSvg(mindest: number, raeume: Array<{ name: string; hoeheM: number; ok: boolean }>): string {
  if (raeume.length === 0) return '';
  const zeigen = [...raeume].sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM).slice(0, 14);
  const max = Math.max(mindest * 1.4, ...zeigen.map((r) => r.hoeheM)) * 1.05;
  const zeile = 18;
  const B = 440;
  const H = zeigen.length * zeile + 30;
  const x0 = 130;
  const breite = B - x0 - 70;
  const px = (v: number) => x0 + (v / max) * breite;
  let s = kopf(B, H);
  zeigen.forEach((r, i) => {
    const yy = 8 + i * zeile;
    s += `<text x="${x0 - 6}" y="${yy + 11}" text-anchor="end" fill="currentColor">${maskiere(kuerze(r.name, 18))}</text>`;
    s += `<rect x="${x0}" y="${yy + 2}" width="${Math.max(1, px(r.hoeheM) - x0)}" height="${zeile - 6}" fill="${r.ok ? GRUEN : ROT}" fill-opacity=".55"/>`;
    s += `<text x="${px(r.hoeheM) + 4}" y="${yy + 11}" fill="currentColor">${m(r.hoeheM)}</text>`;
  });
  s += `<line x1="${px(mindest)}" y1="2" x2="${px(mindest)}" y2="${H - 22}" stroke="${ROT}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  s += `<text x="${px(mindest)}" y="${H - 8}" text-anchor="middle" fill="${ROT}">Mindestmass ${m(mindest)}</text>`;
  if (raeume.length > zeigen.length) s += `<text x="${B - 4}" y="${H - 8}" text-anchor="end" fill="currentColor" opacity=".6">+${raeume.length - zeigen.length} weitere</text>`;
  return `${s}</svg>`;
}

/** Footprint with Gebäudelänge (long side) and Gebäudebreite (short side) marked, like the IVHB sketch 4.1 / 4.2. */
export function grundrissAlsSvg(laenge: number, breite: number, laengeSoll?: number, breiteSoll?: number): string {
  const B = 440;
  const H = 210;
  const lang = Math.max(laenge, breite);
  const kurz = Math.min(laenge, breite);
  const px = Math.min(260 / lang, 110 / kurz);
  const w = lang * px;
  const h = kurz * px;
  const x = (B - w) / 2;
  const yy = (H - h) / 2;
  const farbe = (ist: number, soll?: number) => (soll === undefined ? 'currentColor' : ist <= soll ? GRUEN : ROT);
  const fl = farbe(laenge, laengeSoll);
  const fb = farbe(breite, breiteSoll);
  let s = kopf(B, H);
  s += `<rect x="${x}" y="${yy}" width="${w}" height="${h}" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width="1.5"/>`;
  s += `<line x1="${x}" y1="${yy - 14}" x2="${x + w}" y2="${yy - 14}" stroke="${fl}" stroke-width="1.5"/>`;
  s += `<text x="${B / 2}" y="${yy - 20}" text-anchor="middle" fill="${fl}">Länge ${m(laenge)}${laengeSoll !== undefined ? ` (max. ${m(laengeSoll)})` : ''}</text>`;
  s += `<line x1="${x + w + 14}" y1="${yy}" x2="${x + w + 14}" y2="${yy + h}" stroke="${fb}" stroke-width="1.5"/>`;
  s += `<text x="${x + w + 20}" y="${yy + h / 2 + 4}" fill="${fb}">Breite ${m(breite)}</text>`;
  if (breiteSoll !== undefined) s += `<text x="${x + w + 20}" y="${yy + h / 2 + 18}" fill="${fb}">(max. ${m(breiteSoll)})</text>`;
  return `${s}</svg>`;
}

/** Bar of a ratio against its limit, with the calculation underneath. */
export function zifferAlsSvg(name: string, ist: number, soll: number | undefined, einheit: string, erklaerung: string): string {
  const B = 440;
  const H = 100;
  const max = Math.max(ist, soll ?? 0) * 1.25 || 1;
  const x0 = 20;
  const breite = B - 40;
  const px = (v: number) => x0 + (v / max) * breite;
  const ok = soll === undefined ? undefined : ist <= soll;
  const farbe = ok === undefined ? GRAU : ok ? GRUEN : ROT;
  const fmt = (v: number) => `${v.toFixed(2).replace('.', ',')}${einheit ? ` ${einheit}` : ''}`;
  let s = kopf(B, H);
  s += `<text x="${x0}" y="14" fill="currentColor" font-weight="600">${maskiere(name)}</text>`;
  s += `<rect x="${x0}" y="24" width="${breite}" height="16" fill="currentColor" fill-opacity=".08"/>`;
  s += `<rect x="${x0}" y="24" width="${Math.max(1, px(ist) - x0)}" height="16" fill="${farbe}" fill-opacity=".6"/>`;
  s += `<text x="${Math.min(px(ist) + 4, B - 90)}" y="37" fill="currentColor">Ist ${fmt(ist)}</text>`;
  if (soll !== undefined) {
    s += `<line x1="${px(soll)}" y1="20" x2="${px(soll)}" y2="46" stroke="${ROT}" stroke-width="2"/>`;
    s += `<text x="${px(soll)}" y="58" text-anchor="middle" fill="${ROT}">Grenzwert ${fmt(soll)}</text>`;
  } else {
    s += `<text x="${x0}" y="58" fill="currentColor" opacity=".7">Kein Grenzwert in der Antwort</text>`;
  }
  s += `<text x="${x0}" y="88" fill="currentColor" opacity=".8">Rechnung: ${maskiere(erklaerung)}</text>`;
  return `${s}</svg>`;
}

/** Two blocks with the measured distance between them against the required distance. */
export function abstandAlsSvg(ist: number, soll: number, nachbar: string): string {
  const B = 440;
  const H = 120;
  const max = Math.max(ist, soll) * 1.1;
  const px = (v: number) => (v / max) * 200;
  const x1 = 40;
  const xa = x1 + 70;
  const ok = ist >= soll;
  let s = kopf(B, H);
  s += `<rect x="${x1}" y="30" width="70" height="50" fill="currentColor" fill-opacity=".15" stroke="currentColor"/>`;
  s += `<text x="${x1 + 35}" y="58" text-anchor="middle" fill="currentColor">Projekt</text>`;
  const xn = xa + px(ist);
  s += `<rect x="${xn}" y="30" width="70" height="50" fill="currentColor" fill-opacity=".05" stroke="currentColor" stroke-dasharray="4 3"/>`;
  s += `<text x="${xn + 35}" y="58" text-anchor="middle" fill="currentColor" font-size="10">${maskiere(kuerze(nachbar, 12))}</text>`;
  s += `<line x1="${xa}" y1="95" x2="${xn}" y2="95" stroke="${ok ? GRUEN : ROT}" stroke-width="2"/>`;
  s += `<text x="${(xa + xn) / 2}" y="110" text-anchor="middle" fill="${ok ? GRUEN : ROT}">gemessen ${m(ist)}</text>`;
  s += `<line x1="${xa + px(soll)}" y1="22" x2="${xa + px(soll)}" y2="88" stroke="${ROT}" stroke-dasharray="4 3"/>`;
  s += `<text x="${xa + px(soll)}" y="16" text-anchor="middle" fill="${ROT}">erforderlich ${m(soll)}</text>`;
  return `${s}</svg>`;
}

/** The drawing of a «Kontrolle» that is made here (the others, plan and height schema, exist already). */
export function skizzeAlsSvg(k: Kontrolle): string {
  switch (k.art) {
    case 'geschossschnitt':
      return geschossschnittAlsSvg(k.geschosse, k.bezug);
    case 'raumhoehen':
      return raumhoehenAlsSvg(k.mindest, k.raeume);
    case 'grundriss':
      return grundrissAlsSvg(k.laenge, k.breite, k.laengeSoll, k.breiteSoll);
    case 'ziffer':
      return zifferAlsSvg(k.name, k.ist, k.soll, k.einheit, k.erklaerung);
    case 'abstand':
      return abstandAlsSvg(k.ist, k.soll, k.nachbar);
    default:
      return '';
  }
}
