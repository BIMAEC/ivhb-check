/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fasseBaulinienZusammen, fetchBaulinien, parseBaulinien, pruefeBaulinien, type Baulinie } from './baulinien';
import type { Pt } from './grenzabstand-geometry';

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// The building stands at x 10..20, y 0..10; the Baulinie runs north along x = 15 + d.
const HAUS = rect(10, 0, 20, 10);
const linie = (x: number, wirksamkeit: Baulinie['wirksamkeit'], von: Pt = [x, -20], nach: Pt = [x, 30]): Baulinie => ({
  art: 'Baulinie.Verkehr',
  kategorie: 'baulinie',
  wirksamkeit,
  punkte: [von, nach],
});

test('a line east of the building, acting eastwards (right of a northbound line): kept', () => {
  const [b] = pruefeBaulinien(HAUS, [linie(25, 'rechts')]);
  assert.equal(b.verletzt, false);
  assert.equal(b.schneidet, false);
  assert.ok(Math.abs(b.abstand - 5) < 1e-9);
});

test('the building reaching over the line onto the side with the ban is a violation, with the depth', () => {
  // Line at x = 18, acting to the east: the building reaches 2 m (x 18..20) onto the banned side.
  const [b] = pruefeBaulinien(HAUS, [linie(18, 'rechts')]);
  assert.equal(b.verletzt, true);
  assert.equal(b.schneidet, true);
  assert.equal(b.abstand, 0);
  assert.ok(Math.abs(b.eindringtiefe - 2) < 1e-9);
});

test('the same line acting to the west: the building lies mostly on the banned side', () => {
  const [b] = pruefeBaulinien(HAUS, [linie(18, 'links')]);
  assert.equal(b.verletzt, true);
  assert.ok(Math.abs(b.eindringtiefe - 8) < 1e-9);
});

test('a line west of the building acting west is no violation', () => {
  const [b] = pruefeBaulinien(HAUS, [linie(5, 'links')]);
  assert.equal(b.verletzt, false);
  assert.ok(Math.abs(b.abstand - 5) < 1e-9);
});

test('a line acting on both sides is violated by crossing it only', () => {
  assert.equal(pruefeBaulinien(HAUS, [linie(18, 'beidseitig')])[0].verletzt, true);
  assert.equal(pruefeBaulinien(HAUS, [linie(25, 'beidseitig')])[0].verletzt, false);
});

test('the end of a line gives no side: a line ending short of the building is no violation', () => {
  // Line along x = 15 north of the building (y 20..40) acting east: the building is beyond its end.
  const [b] = pruefeBaulinien(HAUS, [linie(15, 'rechts', [15, 20], [15, 40])]);
  assert.equal(b.verletzt, false);
  assert.equal(b.schneidet, false);
  assert.ok(Math.abs(b.abstand - 10) < 1e-9);
});

test('within the tolerance the building is no violation', () => {
  const [b] = pruefeBaulinien(HAUS, [linie(19.97, 'rechts')]);
  assert.equal(b.verletzt, false);
});

test('wholly within the strip between two lines facing each other: a violation; beyond the second one: none', () => {
  // A road corridor between x = 25 (ban to the east) and x = 45 (ban to the west).
  const west = linie(25, 'rechts');
  const ost = linie(45, 'links');
  const verletzt = (hull: Pt[], linien: Baulinie[]) => pruefeBaulinien(hull, linien).map((b) => b.verletzt);
  assert.deepEqual(verletzt(rect(28, 0, 33, 10), [west, ost]), [true, false], 'in the strip, near the first line (the second is farther than the strip depth taken)');
  assert.deepEqual(verletzt(rect(50, 0, 58, 10), [west, ost]), [false, false], 'beyond the second line: against neither');
});

test('without an opposite line a building off the line is no violation, however it lies to its ban side', () => {
  const west = linie(25, 'rechts');
  assert.equal(pruefeBaulinien(rect(30, 0, 35, 10), [west])[0].verletzt, false, 'the strip cannot be told');
  assert.equal(pruefeBaulinien(rect(50, 0, 55, 10), [west])[0].verletzt, false);
  assert.equal(pruefeBaulinien(rect(22, 0, 30, 10), [west])[0].verletzt, true, 'but crossing it is');
});

test('far lines acting towards the building are no violation (several lines of a road, duplicates with the other side)', () => {
  // The building stands at x 10..20. Near line at x = 8 acting west (it is on the permitted side), the
  // road to the west; far lines at x = 40 acting west, i.e. towards the building, with duplicates acting east.
  const nah = linie(8, 'links');
  const fern = linie(40, 'links');
  const ferneDoppelte = linie(40, 'rechts');
  const befunde = pruefeBaulinien(HAUS, [nah, fern, ferneDoppelte]);
  assert.deepEqual(befunde.map((b) => b.verletzt), [false, false, false]);
});

test('lines acting away from each other are no strip', () => {
  const west = linie(25, 'links'); // ban to the west
  const ost = linie(75, 'rechts'); // ban to the east
  // A building between them stands on the permitted side of both.
  assert.deepEqual(pruefeBaulinien(rect(50, 0, 55, 10), [west, ost]).map((b) => b.verletzt), [false, false]);
});

test('the summary keeps near and violated lines, violated first', () => {
  const z = fasseBaulinienZusammen(pruefeBaulinien(HAUS, [linie(200, 'rechts'), linie(26, 'rechts'), linie(18, 'rechts')]));
  assert.equal(z.befunde.length, 2);
  assert.equal(z.befunde[0].verletzt, true);
  assert.equal(z.verletzt, true);
  assert.equal(z.naechsterAbstand, 0);
});

test('parsing keeps lines in force, splits MultiLineString and reads the side', () => {
  const alle = parseBaulinien([
    {
      geometry: { type: 'LineString', coordinates: [[0, 0], [10, 0]] },
      properties: { typ_txt: 'Baulinie.Verkehr', wirksamkeit: 'rechts', rechtsstatus: 'inKraft', gemeindename: 'Elgg' },
    },
    {
      geometry: { type: 'MultiLineString', coordinates: [[[0, 0], [1, 0]], [[5, 5], [6, 5]]] },
      properties: { typ_txt: 'Baulinie.Verkehr', wirksamkeit: 'beidseitig', rechtsstatus: 'inKraft' },
    },
    { geometry: { type: 'LineString', coordinates: [[0, 0], [10, 0]] }, properties: { rechtsstatus: 'aufgehoben' } },
    { geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} },
  ]);
  assert.equal(alle.length, 3);
  assert.equal(alle[0].wirksamkeit, 'rechts');
  assert.equal(alle[0].gemeinde, 'Elgg');
  assert.equal(alle[2].wirksamkeit, 'beidseitig');
});

test('fetching asks every layer for the area around the points and parses the answers', async () => {
  const angefragt: string[] = [];
  const fetchImpl = (async (url: string) => {
    angefragt.push(url);
    return {
      ok: true,
      json: async () => ({
        features: [{ geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1]] }, properties: { rechtsstatus: 'inKraft' } }],
      }),
    };
  }) as unknown as typeof fetch;
  const r = await fetchBaulinien([[100, 200], [140, 260]], { fetchImpl, noCache: true });
  assert.equal(r?.length, 5, 'one line from each of the five layers');
  for (const layer of ['abstandslinie_baulinie_l', 'abstandslinie_wald_l', 'abstandslinie_waldgrenze_l', 'abstandslinie_gewaesser_l', 'gewaesserraum_f']) {
    assert.ok(angefragt.some((u) => u.includes(layer)), layer);
  }
  assert.ok(angefragt.every((u) => /BBOX=70,170,170,290,/.test(decodeURIComponent(u))));
  assert.deepEqual([...new Set(r!.map((l) => l.kategorie))].sort(), ['baulinie', 'gewaesser', 'gewaesserraum', 'wald', 'waldgrenze']);
});

test('without the Baulinien layer the service did not answer; another layer failing only leaves its lines out', async () => {
  const antwort = (ok: boolean) => ({ ok, json: async () => ({ features: [{ geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1]] }, properties: {} }] }) });
  const ohneBaulinien = (async (url: string) => antwort(!url.includes('abstandslinie_baulinie_l'))) as unknown as typeof fetch;
  assert.equal(await fetchBaulinien([[0, 0], [1, 1]], { fetchImpl: ohneBaulinien, noCache: true }), null);
  const ohneWald = (async (url: string) => antwort(!url.includes('abstandslinie_wald_l'))) as unknown as typeof fetch;
  assert.equal((await fetchBaulinien([[0, 0], [1, 1]], { fetchImpl: ohneWald, noCache: true }))?.length, 4);
});

// ── Waldabstand, Gewässerabstand, Gewässerraum ──

test('a Waldabstandslinie is checked like a Baulinie: crossing it onto the side of the forest is a violation', () => {
  const wald: Baulinie = { ...linie(18, 'rechts'), kategorie: 'wald', art: 'Waldabstandslinie' };
  const [b] = pruefeBaulinien(HAUS, [wald]);
  assert.equal(b.verletzt, true);
  assert.ok(Math.abs(b.eindringtiefe - 2) < 1e-9);
  assert.equal(pruefeBaulinien(HAUS, [{ ...wald, punkte: [[25, -20], [25, 30]] }])[0].verletzt, false, 'on the permitted side');
});

test('lines of different categories do not make a strip together', () => {
  const baulinie = linie(25, 'rechts');
  const wald: Baulinie = { ...linie(45, 'links'), kategorie: 'wald' };
  // Wholly between them, near the Baulinie: a strip only if they were partners.
  assert.equal(pruefeBaulinien(rect(28, 0, 33, 10), [baulinie, wald])[0].verletzt, false);
});

const gewaesserraum = (ring: Pt[]): Baulinie => ({ art: 'Gewässerraum Bach', kategorie: 'gewaesserraum', punkte: ring, flaeche: [ring] });

test('the Gewässerraum is an area: overlapping it is a violation, with the depth', () => {
  const raum = gewaesserraum(rect(18, -10, 40, 20));
  const [b] = pruefeBaulinien(HAUS, [raum]);
  assert.equal(b.verletzt, true);
  assert.ok(Math.abs(b.eindringtiefe - 2) < 1e-9);
  assert.equal(b.abstand, 0);
});

test('a building wholly inside the Gewässerraum is a violation, one beside it is not and has its distance', () => {
  assert.equal(pruefeBaulinien(HAUS, [gewaesserraum(rect(0, -10, 40, 20))])[0].verletzt, true);
  const [daneben] = pruefeBaulinien(HAUS, [gewaesserraum(rect(24, -10, 40, 20))]);
  assert.equal(daneben.verletzt, false);
  assert.ok(Math.abs(daneben.abstand - 4) < 1e-9);
});

test('a hole of the Gewässerraum is free', () => {
  const aussen = rect(0, -10, 40, 20);
  const loch = rect(8, -2, 22, 12);
  const raum: Baulinie = { art: 'Gewässerraum', kategorie: 'gewaesserraum', punkte: aussen, flaeche: [aussen, loch] };
  assert.equal(pruefeBaulinien(HAUS, [raum])[0].verletzt, false);
});

test('areas are parsed from Polygon and MultiPolygon with the name of the water', () => {
  const alle = parseBaulinien(
    [
      { geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 0]]] }, properties: { rechtsstatus: 'inKraft', gewaessername: 'Bachtelwiesengraben' } },
      { geometry: { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]], [[[5, 5], [6, 5], [6, 6], [5, 5]]]] }, properties: {} },
    ],
    { kategorie: 'gewaesserraum', art: 'Gewässerraum' },
  );
  assert.equal(alle.length, 3);
  assert.equal(alle[0].art, 'Gewässerraum Bachtelwiesengraben');
  assert.ok(alle.every((a) => a.flaeche && a.kategorie === 'gewaesserraum'));
});

test('an unreachable service is null, not an empty answer', async () => {
  const fetchImpl = (async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  assert.equal(await fetchBaulinien([[0, 0], [1, 1]], { fetchImpl, noCache: true }), null);
});
