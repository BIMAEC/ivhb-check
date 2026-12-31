/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The explanation of a verdict is the chain of relations the limit travelled
 * along; the land-use plan stands in for the Baurechtsbot where the bot names
 * no limit; articles are things of their own; the spatial relation of the
 * building to the parcel decides which limits reach it.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFacts, buildGraphs, validateAgainstShapes, type BaurechtGraphInput } from './baurechtCompliance.js';
import { pruefeMitRegeln } from './sollPlausibilitaet.js';
import { shapesFromJsonLd } from './shaclSerialize.js';

const PLAN: NonNullable<BaurechtGraphInput['gis']> = {
  katasterFlaeche: 466,
  zonen: [
    {
      code: 'W40',
      bezeichnung: 'Wohnzone W 40',
      anteilProzent: 100,
      vollgeschosse: 2,
      ausnuetzungsziffer: 0.4,
      fassadenHoeheTraufseitig: 8.1,
      dokument: 'https://oerebdocs.zh.ch/documents?docid=1',
    },
  ],
};

function bot(over: { vg?: number; az?: number; zone?: string; norm?: string }) {
  const graph: object[] = [];
  const shape = (id: string, cls: string, path: string, v: number) =>
    graph.push({ '@id': `ivhb:${id}`, '@type': 'sh:NodeShape', 'sh:targetClass': cls, 'sh:property': { 'sh:path': path, 'sh:maxInclusive': v } });
  if (over.vg !== undefined) shape('VollgeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:vollgeschossZahl', over.vg);
  if (over.az !== undefined) shape('AusnuetzungszifferShape', 'ivhb:Grundstueck', 'ivhb:Ausnuetzungsziffer', over.az);
  graph.push({
    '@id': 'ivhb:Eingabedaten',
    '@type': 'ivhb:Eingabedaten',
    'ivhb:adresse': 'Im Boden 3',
    ...(over.zone !== undefined ? { 'ivhb:zone': over.zone } : {}),
    ...(over.norm !== undefined ? { 'ivhb:rechtsgrundlage': over.norm } : {}),
  });
  return shapesFromJsonLd(JSON.stringify({ '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' }, '@graph': graph }));
}

const BASIS: BaurechtGraphInput = { vollgeschossZahl: { ist: 3 }, raeume: [], ausnuetzungsziffer: { ist: 0.5 } };

test('a verdict is explained by the chain of relations its limit travelled along, with source and articles', async () => {
  const { data } = buildGraphs({ ...BASIS, gis: PLAN });
  const r = await validateAgainstShapes(data, bot({ vg: 2, zone: 'Wohnzone W 40 (W40)', norm: 'Art. 12 BZO; § 275 PBG' }));
  const vg = r.begruendungen.find((b) => b.label === 'Vollgeschosse');
  assert.ok(vg, JSON.stringify(r.begruendungen.map((b) => b.label)));
  assert.equal(vg.verletzt, true);
  assert.equal(vg.ist, 3);
  assert.equal(vg.grenze, 2);
  assert.deepEqual(
    vg.kette.map((k) => `${k.beziehung ?? ''}|${k.ding}`),
    ['|Gebäude', 'steht auf|Grundstück', 'massgebende Zone|Wohnzone W 40 (W40)'],
  );
  assert.equal(vg.quelle, 'Baurechtsbot (Atlas)');
  assert.deepEqual(vg.normen, ['Art. 12 BZO', '§ 275 PBG']);
  assert.equal(vg.ersatz, false);
});

test('the violated explanations come first', async () => {
  const { data } = buildGraphs({ ...BASIS, gis: PLAN });
  const r = await validateAgainstShapes(data, bot({ vg: 2, az: 0.9 })); // VG violated, AZ fine
  assert.equal(r.begruendungen[0].verletzt, true);
  assert.equal(r.begruendungen.at(-1)?.verletzt, false);
});

test('where the bot names no limit (or found nothing), the land-use plan stands in, and the explanation says so', async () => {
  const { data } = buildGraphs({ ...BASIS, gis: PLAN });
  const r = await validateAgainstShapes(data, bot({})); // the bot delivered no limits at all
  assert.equal(r.geschosszahlConforming, false, '3 storeys against the 2 of the plan');
  assert.equal(r.ausnuetzungConforming, undefined, 'the plan never decides that the Ausnützungsziffer applies: only the bot does');
  const vg = r.begruendungen.find((b) => b.label === 'Vollgeschosse');
  assert.equal(vg?.ersatz, true);
  assert.equal(vg?.quelle, 'Nutzungsplanung (GIS-ZH)');
  assert.deepEqual(vg?.kette.map((k) => k.beziehung ?? k.ding), ['Gebäude', 'steht auf', 'Plan-Zone']);
});

test('a limit of the bot wins over the plan; the plan fills only the limits the bot left out', async () => {
  const { data } = buildGraphs({ ...BASIS, gis: PLAN });
  const r = await validateAgainstShapes(data, bot({ vg: 3 })); // VG from the bot; the plan would know an AZ, the bot names none
  assert.equal(r.geschosszahlConforming, true, '3 <= 3 (bot), although the plan says 2');
  const vg = r.begruendungen.find((b) => b.label === 'Vollgeschosse');
  assert.equal(vg?.ersatz, false);
  assert.equal(r.begruendungen.find((b) => b.label === 'Ausnützungsziffer'), undefined, 'no Plan-Ersatz for the density');
  assert.equal(r.ausnuetzungConforming, undefined);
});

test('without any source nothing is evaluated', async () => {
  const { data } = buildGraphs({ ...BASIS });
  const r = await validateAgainstShapes(data, bot({}));
  assert.equal(r.ausnuetzungConforming, undefined);
  assert.equal(r.begruendungen.length, 0);
});

test('the articles of the bot and the document of the plan are things of the graph, linked to their zone', () => {
  const { data } = buildGraphs({ ...BASIS, gis: PLAN });
  const facts = assembleFacts(data, bot({ vg: 2, norm: 'Art. 12 BZO; § 275 PBG' }));
  const t = [...facts].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('Zone_Bot begruendetDurch Norm_Bot_1'));
  assert.ok(t.includes('Norm_Bot_2 normBezeichnung § 275 PBG'));
  assert.ok(t.includes('Zone_1 begruendetDurch Norm_Plan_1'));
  assert.ok(t.includes('Norm_Plan_1 normDokument https://oerebdocs.zh.ch/documents?docid=1'));
  assert.ok(t.includes('GeprueftesGrundstueck planZone Zone_1'));
});

test('a building that stands on a NEIGHBOR parcel gets none of the limits of the target parcel', async () => {
  const input: BaurechtGraphInput = {
    ...BASIS,
    gis: PLAN,
    grenzabstand: { hauptwohnseite: { neighborId: 'n1', distance: 9 }, andereSeiten: [], grossSoll: 8, kleinSoll: 4, stehtAufNachbar: 'n1', innerhalb: false },
  };
  const { data } = buildGraphs(input);
  const t = [...data].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('GeprueftesGebaeude stehtAuf Parzelle_n1'));
  assert.ok(!t.includes('GeprueftesGebaeude stehtAuf GeprueftesGrundstueck'));
  const r = await validateAgainstShapes(data, bot({ vg: 2 }));
  assert.equal(r.gebaeudehoeheConforming, undefined);
  assert.equal(r.geschosszahlConforming, true, 'no limit reached the building: nothing to violate');
  assert.equal(r.begruendungen.length, 0, 'and nothing to explain');
});

test('a building not completely inside the parcel is flagged by a rule on the spatial relation', async () => {
  const { data } = buildGraphs({
    ...BASIS,
    grenzabstand: { hauptwohnseite: { neighborId: 'n1', distance: 9 }, andereSeiten: [], grossSoll: 8, kleinSoll: 4, innerhalb: false },
  });
  const findings = await pruefeMitRegeln(assembleFacts(data, bot({ vg: 2 })));
  assert.ok(findings.some((f) => f.regel === 'IstGebaeudeParzelleShape' && /nicht vollständig innerhalb der Zielparzelle/.test(f.message)), JSON.stringify(findings));
  const ok = buildGraphs({ ...BASIS, grenzabstand: { hauptwohnseite: { neighborId: 'n1', distance: 9 }, andereSeiten: [], grossSoll: 8, kleinSoll: 4, innerhalb: true } });
  assert.ok(!(await pruefeMitRegeln(assembleFacts(ok.data, bot({ vg: 2 })))).some((f) => f.regel === 'IstGebaeudeParzelleShape'));
});

test('storeys carry the height of their floor above the terrain and the reason for their kind', () => {
  const { data } = buildGraphs({
    ...BASIS,
    terrain: { quelle: 'swissALTI3D', rasterweiteM: 2, punkte: 3, hoeheMin: 513, hoeheMax: 514 },
    geschosse: [{ guid: 'g1', name: 'UG', art: 'Untergeschoss', bodenUeberTerrainM: -2.6, einstufungGrund: 'Terrain: Boden 2.6 m unter dem Gelände' }],
  });
  const t = [...data].map((q) => `${q.subject.value.split('#')[1]} ${q.predicate.value.split('#')[1]} ${q.object.value.split('#').pop()}`);
  assert.ok(t.includes('Geschoss_g1 bodenUeberTerrain -2.60'));
  assert.ok(t.includes('Geschoss_g1 einstufungGrund Terrain: Boden 2.6 m unter dem Gelände'));
  assert.ok(t.includes('Geschoss_g1 bezugsterrain MassgebendesTerrain'));
});
