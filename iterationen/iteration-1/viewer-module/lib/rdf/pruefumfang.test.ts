/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The scope of the check: every Pruefgroesse is reported, checked or not, each with one sentence of
 * explanation, so a run never differs from another by silently missing quantities.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraphs, pruefumfang, validateAgainstShapes, type BaurechtGraphInput, type UmfangEintrag } from './baurechtCompliance.js';
import { KANTONSNORMEN, PRUEF_KEYS, PRUEFGROESSEN, type PruefKey } from './ivhbRegistry.js';
import { shapesFromJsonLd } from './shaclSerialize.js';
import { parseOhneGrenzwert } from './ohneGrenzwert.js';

/** A Soll-Graph with the given limits: [shape name, class, property, value]. */
function bot(limits: Array<[string, string, string, number]>) {
  const graph: object[] = limits.map(([id, cls, path, v]) => ({
    '@id': `ivhb:${id}`,
    '@type': 'sh:NodeShape',
    'sh:targetClass': cls,
    'sh:property': { 'sh:path': path, 'sh:maxInclusive': v },
  }));
  graph.push({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': 'Im Boden 3' });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const INPUT: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 3 },
  gesamtHoehe: { ist: 11 },
  raeume: [],
  geschosse: [
    { guid: 'eg', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'dg', name: 'DG', art: 'Dachgeschoss', kniestockHoehe: 1.2 },
  ],
};

async function umfang(input: BaurechtGraphInput, limits: Array<[string, string, string, number]>, gruende = {}) {
  const { data } = buildGraphs(input);
  const r = await validateAgainstShapes(data, bot(limits));
  const liste = pruefumfang(r.facts, r.begruendungen, gruende);
  const nach = (key: PruefKey): UmfangEintrag => liste.find((e) => e.key === key) as UmfangEintrag;
  return { liste, nach };
}

const VG: [string, string, string, number] = ['VollgeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:vollgeschossZahl', 3];
const BMZ: [string, string, string, number] = ['BaumassenzifferShape', 'ivhb:Grundstueck', 'ivhb:baumassenziffer', 2.5];

test('every Pruefgroesse is reported exactly once, whatever the Baurechtsbot delivered', async () => {
  for (const limits of [[], [VG], [VG, BMZ]]) {
    const { liste } = await umfang(INPUT, limits);
    assert.deepEqual(liste.map((e) => e.key), [...PRUEF_KEYS]);
    assert.ok(liste.every((e) => e.erklaerung.length > 10 && e.label.length > 0));
  }
});

test('a quantity with limit and value is checked, with the limit and its source in the sentence', async () => {
  const { nach } = await umfang(INPUT, [VG]);
  assert.equal(nach('vollgeschossZahl').status, 'geprueft');
  assert.match(nach('vollgeschossZahl').erklaerung, /höchstens 3/);
});

test('a quantity without any limit says so and why, and whether it is measured anyway', async () => {
  const { nach } = await umfang(INPUT, [VG]);
  const e = nach('gesamtHoehe');
  assert.equal(e.status, 'kein-grenzwert');
  assert.match(e.erklaerung, /Baurechtsbot noch der Nutzungsplan/);
  assert.match(e.erklaerung, /gemessen, aber nicht bewertet/);
  assert.doesNotMatch(nach('fassadenHoehe').erklaerung, /gemessen, aber/, 'not measured: nothing to say about that');
});

test('Ausnützungs- and Baumassenziffer: the one the Baurechtsbot names applies, the other is not applicable', async () => {
  const { nach } = await umfang(INPUT, [VG, BMZ]);
  assert.equal(nach('ausnuetzungsziffer').status, 'nicht-anwendbar');
  assert.match(nach('ausnuetzungsziffer').erklaerung, /Baumassenziffer/);
  const keine = (await umfang(INPUT, [VG])).nach('ausnuetzungsziffer');
  assert.equal(keine.status, 'kein-grenzwert');
  assert.match(keine.erklaerung, /weder Ausnützungs- noch Baumassenziffer/);
});

test('a limit without a measured value is "not measurable", with the reason the caller knows', async () => {
  const input = { ...INPUT, gesamtHoehe: undefined };
  const limits: Array<[string, string, string, number]> = [VG, ['GesamtHoeheShape', 'ivhb:Gebaeude', 'ivhb:gesamtHoehe', 12]];
  const ohne = (await umfang(input, limits)).nach('gesamtHoehe');
  assert.equal(ohne.status, 'nicht-messbar');
  assert.match(ohne.erklaerung, /keinen Messwert/);
  const mit = (await umfang(input, limits, { gesamtHoehe: 'Das Modell hat keine Georeferenz.' })).nach('gesamtHoehe');
  assert.equal(mit.erklaerung, 'Das Modell hat keine Georeferenz.');
});

test('the lichte Höhe has a fixed limit of the IVHB: without rooms it is "not measurable", never "no limit"', async () => {
  const { nach } = await umfang(INPUT, [VG]);
  assert.equal(nach('lichteHoehe').status, 'nicht-messbar');
});

test('the Kniestock from the cantonal norm is checked and names its source; without a norm it says why not', async () => {
  const norm = KANTONSNORMEN.filter((n) => n.eigenschaft === PRUEFGROESSEN.kniestockHoehe.grenzwertEigenschaft);
  const mit = (await umfang({ ...INPUT, kantonsNormen: norm }, [VG])).nach('kniestockHoehe');
  assert.equal(mit.status, 'geprueft');
  assert.match(mit.erklaerung, /Kantonales Recht/);
  const ohne = (await umfang(INPUT, [VG])).nach('kniestockHoehe');
  assert.equal(ohne.status, 'kein-grenzwert');
  assert.match(ohne.erklaerung, /harmonisierter BZO/);
});

test('what the Baurechtsbot says about a left-out limit shows in the sentence, and "not found" is not "not regulated"', async () => {
  const { data } = buildGraphs(INPUT);
  const r = await validateAgainstShapes(data, bot([VG]));
  const gruende = parseOhneGrenzwert(
    'Gesamthöhe: anderer Begriff: Gebäudehöhe 7.5 m (Art. 4 BZO); Fassadenhöhe: nicht gefunden; Dachgeschosse: nicht geregelt (Art. 16 BZO)',
  );
  const liste = pruefumfang(r.facts, r.begruendungen, {}, gruende);
  const nach = (k: PruefKey) => liste.find((e) => e.key === k) as UmfangEintrag;
  assert.equal(nach('gesamtHoehe').atlasArt, 'anderer-begriff');
  assert.match(nach('gesamtHoehe').erklaerung, /anderes Mass.*Gebäudehöhe 7\.5 m/);
  assert.equal(nach('fassadenHoehe').atlasArt, 'nicht-gefunden');
  assert.match(nach('fassadenHoehe').erklaerung, /nichts gefunden.*nicht dasselbe wie «nicht geregelt»/);
  assert.equal(nach('dachgeschossZahl').atlasArt, 'nicht-geregelt');
  assert.match(nach('dachgeschossZahl').erklaerung, /nicht geregelt \(Art\. 16 BZO\)/);
  // A checked quantity is not touched by a note about it.
  assert.equal(nach('vollgeschossZahl').status, 'geprueft');
});
