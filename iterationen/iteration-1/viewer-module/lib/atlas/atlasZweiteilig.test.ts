/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAtlasZweiteilig, verbindeAntworten, type FetchEinzeln } from './atlasZweiteilig';
import { AtlasIvhbError } from './ivhbApi';
import { buildTriplesPrompt } from '../rdf/baurechtPrompts';

const KONTEXT = { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' };
const shape = (id: string, wert: number) => ({
  '@id': `ivhb:${id}`,
  '@type': 'sh:NodeShape',
  'sh:property': { 'sh:path': 'ivhb:x', 'sh:maxInclusive': wert },
});
const dok = (...knoten: object[]) => JSON.stringify({ '@context': KONTEXT, '@graph': knoten });
const eingabe = (felder: Record<string, unknown>) => ({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', ...felder });

describe('Antworten verbinden', () => {
  it('joins the shapes of both answers, and keeps the first one where both have the same', () => {
    const r = verbindeAntworten([dok(shape('A', 1), shape('B', 2)), dok(shape('B', 99), shape('C', 3))]);
    assert.ok(r);
    const graph = JSON.parse(r)['@graph'] as Array<Record<string, unknown>>;
    assert.deepEqual(graph.map((k) => k['@id']), ['ivhb:A', 'ivhb:B', 'ivhb:C']);
    assert.equal((graph[1]['sh:property'] as Record<string, unknown>)['sh:maxInclusive'], 2);
    assert.deepEqual(JSON.parse(r)['@context'], KONTEXT);
  });

  it('joins the Eingabedaten field by field: first value, reasons and legal bases added', () => {
    const r = verbindeAntworten([
      dok(eingabe({ 'ivhb:zone': 'WG3', 'ivhb:grundstuecksflaeche': 800, 'ivhb:ohneGrenzwert': 'Kniestock: nicht geregelt (Art. 5)', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
      dok(eingabe({ 'ivhb:zone': 'WG3 (anders)', 'ivhb:ohneGrenzwert': 'Gebäudeabstand: nicht gefunden', 'ivhb:rechtsgrundlage': 'Art. 9 BZO', 'ivhb:extra': 'x' })),
    ]);
    assert.ok(r);
    const e = (JSON.parse(r)['@graph'] as Array<Record<string, unknown>>).find((k) => k['@id'] === 'ivhb:Eingabedaten')!;
    assert.equal(e['ivhb:zone'], 'WG3');
    assert.equal(e['ivhb:grundstuecksflaeche'], 800);
    assert.equal(e['ivhb:ohneGrenzwert'], 'Kniestock: nicht geregelt (Art. 5); Gebäudeabstand: nicht gefunden');
    assert.equal(e['ivhb:rechtsgrundlage'], 'Art. 5 BZO; Art. 9 BZO');
    assert.equal(e['ivhb:extra'], 'x');
  });

  it('does not repeat a reason that stands already, and fills an empty field from the other answer', () => {
    const r = verbindeAntworten([
      dok(eingabe({ 'ivhb:ohneGrenzwert': '', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
      dok(eingabe({ 'ivhb:ohneGrenzwert': 'ÜZ: nicht geregelt', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
    ]);
    const e = (JSON.parse(r!)['@graph'] as Array<Record<string, unknown>>)[0];
    assert.equal(e['ivhb:ohneGrenzwert'], 'ÜZ: nicht geregelt');
    assert.equal(e['ivhb:rechtsgrundlage'], 'Art. 5 BZO');
  });

  it('treats a node with or without the ivhb: prefix as the same', () => {
    const r = verbindeAntworten([dok({ '@id': 'Eingabedaten', 'ivhb:zone': 'K1' }), dok(eingabe({ 'ivhb:zone': 'W2' }))]);
    assert.equal((JSON.parse(r!)['@graph'] as unknown[]).length, 1);
  });

  it('gives up where an answer is no JSON-LD graph', () => {
    assert.equal(verbindeAntworten([dok(shape('A', 1)), 'kein json']), undefined);
    assert.equal(verbindeAntworten([dok(shape('A', 1)), '{"foo":1}']), undefined);
  });
});

describe('Abruf in zwei Teilen', () => {
  const antwort = (jsonLd: string) => ({ address: '', modus: 'prompt' as const, jsonLd, durationMs: 5, promptVersion: 'v1', requestId: 'r1' });

  it('asks every prompt, joins the answers and reports nothing missing', async () => {
    const gesehen: string[] = [];
    const einzeln: FetchEinzeln = async (_a, o) => {
      gesehen.push(o?.prompt ?? '');
      return antwort(o?.prompt === 'eins' ? dok(shape('A', 1)) : dok(shape('B', 2)));
    };
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], { egrid: 'CH123456789012' }, einzeln);
    assert.deepEqual(gesehen.sort(), ['eins', 'zwei']);
    assert.equal(r.vollstaendig, true);
    assert.deepEqual(r.warnungen, []);
    assert.equal((JSON.parse(r.jsonLd)['@graph'] as unknown[]).length, 2);
  });

  it('a failing second request costs only its limits, with a note', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'zwei') throw new AtlasIvhbError('timeout', 'Zeitlimit');
      return antwort(dok(shape('A', 1)));
    };
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln);
    assert.equal(r.vollstaendig, false);
    assert.equal(r.warnungen.length, 1);
    assert.match(r.warnungen[0], /Teil 2/);
    assert.equal((JSON.parse(r.jsonLd)['@graph'] as unknown[]).length, 1);
  });

  it('a failing first request fails the query', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'eins') throw new AtlasIvhbError('unauthorized', 'Key falsch');
      return antwort(dok(shape('B', 2)));
    };
    await assert.rejects(fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln), /Key falsch/);
  });

  it('a second answer that is no JSON-LD leaves the first as it is, with a note', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => antwort(o?.prompt === 'eins' ? dok(shape('A', 1)) : 'Entschuldigung, das weiss ich nicht.');
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln);
    assert.equal(r.vollstaendig, false);
    assert.match(r.warnungen[0], /nicht mit der ersten verbinden/);
    assert.equal(r.jsonLd, dok(shape('A', 1)));
  });

  it('a cancelled second request cancels the query', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'zwei') throw new AtlasIvhbError('cancelled', 'abgebrochen');
      return antwort(dok(shape('A', 1)));
    };
    await assert.rejects(fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln), /abgebrochen/);
  });
});

describe('Prompts in zwei Teilen', () => {
  const parzelle = {
    nummer: '3052',
    egrid: 'CH367760408580',
    lv95: { e: 2700000.1, n: 1260000.2 },
    gemeinde: 'Elgg',
    zonen: [{ code: 'WG3', bezeichnung: 'Wohnzone mit Gewerbeerleichterung WG3', anteilProzent: 100 }],
  };
  const teile = ([1, 2] as const).map((t) => buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle, t));

  it('each part stays under the message limit of the chat', () => {
    for (const t of teile) assert.ok(t.length < 9800, `Prompt ${t.length} Zeichen`);
  });

  it('the first part asks the core limits and the second the rest, nothing twice', () => {
    const [eins, zwei] = teile;
    for (const s of ['VollgeschosszahlShape', 'GesamtHoeheShape', 'FassadenHoeheShape', 'AusnuetzungszifferShape', 'BaumassenzifferShape', 'HauptwohnseiteShape', 'AndereGebaeudeseiteShape']) {
      assert.match(eins, new RegExp(s));
      assert.doesNotMatch(zwei, new RegExp(s), `${s} gehört nur in Teil 1`);
    }
    for (const s of ['KniestockHoeheShape', 'GebaeudeLaengeShape', 'GebaeudeBreiteShape', 'DachgeschosszahlShape', 'UeberbauungszifferShape', 'GebaeudeabstandShape', 'GruenflaechenzifferShape', 'KleinbauteGrenzabstandShape']) {
      assert.match(zwei, new RegExp(s));
      assert.doesNotMatch(eins, new RegExp(s), `${s} gehört nur in Teil 2`);
    }
    assert.match(zwei, /Mindest-Gebäudeabstand/);
    assert.match(zwei, /Mindest-Grünflächenziffer/);
  });

  it('both parts name the parcel and pin the zone, so the answers fit together', () => {
    for (const t of teile) {
      assert.match(t, /CH367760408580/);
      assert.match(t, /Verwende die Werte dieser Zone/);
    }
  });

  it('the second part asks for no plot area and no Ausnützung, the first does', () => {
    assert.match(teile[0], /ivhb:grundstuecksflaeche/);
    assert.match(teile[0], /GENAU EINES/);
    assert.doesNotMatch(teile[1], /ivhb:grundstuecksflaeche/);
    assert.doesNotMatch(teile[1], /GENAU EINES/);
  });

  it('the single prompt for pasting by hand is unchanged by the new shapes', () => {
    const alle = buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle);
    assert.ok(alle.length < 9800, `Prompt ${alle.length} Zeichen`);
    assert.doesNotMatch(alle, /GebaeudeabstandShape/);
    assert.doesNotMatch(alle, /GruenflaechenzifferShape/);
    assert.doesNotMatch(alle, /KleinbauteGrenzabstandShape/);
    assert.match(alle, /UeberbauungszifferShape/);
  });
});
