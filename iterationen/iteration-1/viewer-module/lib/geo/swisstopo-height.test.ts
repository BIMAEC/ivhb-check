/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearHeightCache, isInSwitzerlandLv95, queryHeightsLv95 } from './swisstopo-height.js';

function fakeFetch(heightOf: (e: number, n: number) => number | null, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    calls.push(url.search);
    const h = heightOf(Number(url.searchParams.get('easting')), Number(url.searchParams.get('northing')));
    if (h === null) return new Response('{"detail":"out"}', { status: 400 });
    return new Response(JSON.stringify({ height: h.toFixed(1) }), { status: 200 });
  }) as typeof fetch;
}

test('reads the string height of the geo.admin.ch service as a number', async () => {
  clearHeightCache();
  const [h] = await queryHeightsLv95([{ e: 2694550, n: 1240111 }], { fetchImpl: fakeFetch(() => 551.3) });
  assert.equal(h, 551.3);
});

test('points on the same 2 m cell cost one request', async () => {
  clearHeightCache();
  const calls: string[] = [];
  const out = await queryHeightsLv95(
    [
      { e: 2694550.2, n: 1240111.1 },
      { e: 2694551.4, n: 1240111.9 },
      { e: 2694553.0, n: 1240111.0 },
    ],
    { fetchImpl: fakeFetch((e) => 550 + (e > 2694552 ? -0.7 : 0), calls) },
  );
  assert.deepEqual(out, [550, 550, 549.3]);
  assert.equal(calls.length, 2);
});

test('the cache serves a repeated query without a request', async () => {
  clearHeightCache();
  const calls: string[] = [];
  const f = fakeFetch(() => 500, calls);
  await queryHeightsLv95([{ e: 2680000, n: 1250000 }], { fetchImpl: f });
  await queryHeightsLv95([{ e: 2680000.5, n: 1250000.5 }], { fetchImpl: f });
  assert.equal(calls.length, 1);
});

test('a failing service or a point outside Switzerland gives null, never a number', async () => {
  clearHeightCache();
  const out = await queryHeightsLv95(
    [
      { e: 2694550, n: 1240111 },
      { e: 100, n: 100 },
    ],
    { fetchImpl: fakeFetch(() => null) },
  );
  assert.deepEqual(out, [null, null]);
  assert.equal(isInSwitzerlandLv95({ e: 100, n: 100 }), false);
  assert.equal(isInSwitzerlandLv95({ e: 2694550, n: 1240111 }), true);
});
