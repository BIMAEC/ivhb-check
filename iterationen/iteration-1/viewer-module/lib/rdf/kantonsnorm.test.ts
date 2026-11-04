/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Cantonal norms: a limit the law fixes for all zones (Kniestockhöhe, § 275 Abs. 2 PBG ZH). It stands in the
 * ontology, applies after the Baurechtsbot (whose answer always wins) and is checked against it, so a change
 * of the law shows up as a hint instead of a silent wrong limit.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFacts, buildGraphs, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { KANTONSNORMEN, NORMEN_BISHERIGES_RECHT, PRUEFGROESSEN } from './ivhbRegistry.js';
import { pruefeMitRegeln } from './sollPlausibilitaet.js';
import { shapesFromJsonLd } from './shaclSerialize.js';
import { istHarmonisiert } from '../geo/ivhbHarmonisierung.js';

const KNIESTOCK_IRI = PRUEFGROESSEN.kniestockHoehe.grenzwertEigenschaft;

function bot(kniestock?: number) {
  const graph: object[] = [];
  if (kniestock !== undefined) {
    graph.push({ '@id': 'ivhb:KniestockHoeheShape', '@type': 'sh:NodeShape', 'sh:targetClass': 'ivhb:Dachgeschoss', 'sh:property': { 'sh:path': 'ivhb:kniestockHoehe', 'sh:maxInclusive': kniestock } });
  }
  // The bot names some other limit, so the zone of the bot exists.
  graph.push({ '@id': 'ivhb:VollgeschosszahlShape', '@type': 'sh:NodeShape', 'sh:targetClass': 'ivhb:Gebaeude', 'sh:property': { 'sh:path': 'ivhb:vollgeschossZahl', 'sh:maxInclusive': 3 } });
  graph.push({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': 'Im Boden 3' });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const norm = KANTONSNORMEN.find((n) => n.eigenschaft === KNIESTOCK_IRI);
const MIT_NORM: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 3 },
  raeume: [],
  geschosse: [
    { guid: 'eg', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'dg', name: 'DG', art: 'Dachgeschoss', kniestockHoehe: 1.8 },
  ],
  kantonsNormen: norm ? [norm] : [],
};

test('the Kniestock norm of the canton stands in the ontology, not in the code', () => {
  assert.ok(norm, 'ivhb:Kniestockhoehe_ZH is generated into KANTONSNORMEN');
  assert.equal(norm.kanton, 'ZH');
  assert.equal(norm.wert, 1.5);
  assert.equal(norm.nurHarmonisiert, true);
  assert.match(norm.bezeichnung, /§ 275 Abs\. 2 PBG/);
});

test('without a Baurechtsbot value the cantonal norm limits the Dachgeschoss, with its article as explanation', async () => {
  const { data } = buildGraphs(MIT_NORM);
  const r = await validateAgainstShapes(data, bot());
  assert.equal(r.grenzen.kniestockHoehe, false, '1.80 m > 1.50 m');
  const b = r.begruendungen.find((x) => x.label.startsWith('Kniestockhöhe'));
  assert.ok(b);
  assert.equal(b.grenze, 1.5);
  assert.equal(b.ersatz, true);
  assert.equal(b.quelle, 'Kantonales Recht (PBG)');
  assert.deepEqual(b.normen, [norm?.bezeichnung]);
  assert.deepEqual(
    b.kette.slice(1).map((k) => k.beziehung),
    ['Geschoss von', 'steht auf', 'kantonales Recht'],
  );
});

test('the Baurechtsbot wins over the cantonal norm', async () => {
  const { data } = buildGraphs(MIT_NORM);
  const r = await validateAgainstShapes(data, bot(2.0));
  assert.equal(r.grenzen.kniestockHoehe, true, '1.80 m <= 2.00 m of the bot');
  const b = r.begruendungen.find((x) => x.label.startsWith('Kniestockhöhe'));
  assert.equal(b?.grenze, 2);
  assert.equal(b?.ersatz, false);
  assert.equal(b?.quelle, 'Baurechtsbot (Atlas)');
});

test('a bot value that differs from the norm is flagged: law changed or source wrong', async () => {
  const { data } = buildGraphs(MIT_NORM);
  const r = await validateAgainstShapes(data, bot(2.0));
  const hinweise = await pruefeMitRegeln(r.facts);
  assert.ok(hinweise.some((h) => /Kniestockmass der Bot-Antwort weicht von der kantonalen Norm/.test(h.message)));
  const gleich = await validateAgainstShapes(data, bot(1.5));
  assert.ok(!(await pruefeMitRegeln(gleich.facts)).some((h) => /Kniestockmass/.test(h.message)), 'the same value raises no hint');
  const ohne = await validateAgainstShapes(data, bot());
  assert.ok(!(await pruefeMitRegeln(ohne.facts)).some((h) => /Kniestockmass/.test(h.message)), 'no bot value, nothing to compare');
});

test('without a cantonal norm (not harmonised, other canton) nothing limits the Kniestock', async () => {
  const { data } = buildGraphs({ ...MIT_NORM, kantonsNormen: [] });
  const r = await validateAgainstShapes(data, bot());
  assert.equal(r.grenzen.kniestockHoehe, undefined);
  assert.ok(![...assembleFacts(data, bot())].some((q) => q.predicate.value.endsWith('#kantonRecht')));
});

test('the new law applies only in municipalities with a harmonised BZO in force', () => {
  assert.equal(istHarmonisiert(294), true, 'Elgg: in Kraft seit 24.6.2023');
  assert.equal(istHarmonisiert(137), true, 'Oberrieden: in Kraft seit 26.1.2026');
  assert.equal(istHarmonisiert(137, new Date('2025-12-31')), false, 'Oberrieden before the Inkraftsetzung');
  assert.equal(istHarmonisiert(261), false, 'Stadt Zürich: not harmonised');
  assert.equal(istHarmonisiert(undefined), false);
});

test('the cantonal Mindest-Grenzabstand (§ 270 Abs. 1) is a Kantonsnorm valid in every municipality, not a norm of the former law', async () => {
  const gross = KANTONSNORMEN.find((n) => n.name === 'GrenzabstandGross_ZH');
  const klein = KANTONSNORMEN.find((n) => n.name === 'GrenzabstandKlein_ZH');
  assert.ok(gross && klein);
  for (const n of [gross, klein]) {
    assert.equal(n.wert, 3.5);
    assert.equal(n.nurHarmonisiert, false);
    assert.match(n.promptText ?? '', /^Grenzabstand mind\. 3\.5 m bis 12 m Höhe \(§ 270 Abs\. 1\)$/);
  }
  assert.ok(!NORMEN_BISHERIGES_RECHT.some((n) => /Grenzabstand/.test(n.name)));

  // Without a Grenzabstand value of the bot the cantonal 3.5 m limits both kinds of side.
  const { data } = buildGraphs({
    vollgeschossZahl: { ist: 3 },
    raeume: [],
    kantonsNormen: [gross, klein],
    grenzabstand: { hauptwohnseite: { neighborId: 'n1', distance: 3 }, andereSeiten: [{ neighborId: 'n2', distance: 4 }], grossSoll: 6, kleinSoll: 3 },
  });
  const r = await validateAgainstShapes(data, bot());
  const t = [...r.facts].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('Nachbar_n1 geltendeGrenzabstandMin 3.50'), t.filter((x) => /Grenzabstand/.test(x)).join(' | '));
  assert.ok(t.includes('Nachbar_n2 geltendeGrenzabstandMin 3.50'));
});
