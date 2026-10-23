/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The Ist-Graph, the Soll-Graph and the prompt must stay within what the
 * ontology (`ontologie/ivhb*.ttl`) defines: every class and property used is
 * defined there, literals carry the datatype of the property's `rdfs:range`,
 * values hang on nodes of the property's `rdfs:domain`. The check runs against
 * the real ontology files and is skipped when they are not next to the
 * repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Parser } from 'n3';
import type { Quad } from '@rdfjs/types';
import { assembleFacts, buildGraphs, type BaurechtGraphInput } from './baurechtCompliance.js';
import { shapesFromJsonLd } from './shaclSerialize.js';
import { buildTriplesPrompt } from './baurechtPrompts.js';
import { ABLEITUNGEN, KANTONSNORMEN, MESSGROESSEN, PRUEFGROESSEN, PRUEF_KEYS } from './ivhbRegistry.js';
import { generateIvhbPruefgroessen, generateIvhbRegeln } from './ivhbRegistryCodegen.js';
import { generateIvhbTerms } from './ivhbTermsCodegen.js';

const NS = 'http://example.org/ivhb#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const RDFS_DOMAIN = 'http://www.w3.org/2000/01/rdf-schema#domain';
const RDFS_RANGE = 'http://www.w3.org/2000/01/rdf-schema#range';
const RDFS_SUBCLASS = 'http://www.w3.org/2000/01/rdf-schema#subClassOf';
const SH = 'http://www.w3.org/ns/shacl#';
const BOT = 'https://w3id.org/bot#';

function ontologyFile(name: string): string {
  return fileURLToPath(new URL(`../../../../../../ontologie/${name}`, import.meta.url));
}
const FILES = ['ivhb.ttl', 'ivhb-zh.ttl', 'ivhb-app.ttl', 'ivhb-regeln.ttl', 'ivhb-pruefregeln.ttl'].map(ontologyFile);
const haveOntology = FILES.every(existsSync);
const skip = !haveOntology && 'ontology files not next to the repository';

function load(): Quad[] {
  return FILES.flatMap((f) => new Parser().parse(readFileSync(f, 'utf8')));
}

/** A rich input that exercises every branch of `buildGraphs`. */
const INPUT: BaurechtGraphInput = {
  vollgeschossZahl: { ist: 0, soll: 3 },
  anrechenbareUntergeschosse: 0.4,
  kantonsNormen: [...KANTONSNORMEN],
  geschosse: [
    { guid: 'g1', name: 'UG', art: 'Untergeschoss' },
    { guid: 'g2', name: 'EG', art: 'Vollgeschoss' },
    { guid: 'g3', name: 'DG', art: 'Dachgeschoss', kniestockHoehe: 1.2 },
    { guid: 'g4', name: 'Attika', art: 'Attikageschoss' },
  ],
  terrain: { quelle: 'swissALTI3D (geo.admin.ch, 2-m-Raster)', rasterweiteM: 2, punkte: 48, hoeheMin: 548.7, hoeheMax: 551.3, modellNullUeberTerrainM: 0.4 },
  gis: {
    katasterFlaeche: 466.2,
    zonen: [
      { code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 80, vollgeschosse: 2, ausnuetzungsziffer: 0.4, fassadenHoeheTraufseitig: 8.1 },
      { code: 'K1', bezeichnung: 'Kernzone K1', anteilProzent: 20 },
    ],
  },
  gesamtHoehe: { ist: 11.2, soll: 12 },
  fassadenHoehe: { ist: 9.8, soll: 10.5 },
  ausnuetzungsziffer: { ist: 0.45, soll: 0.5 },
  baumassenziffer: { ist: 2.1, soll: 2.5 },
  gebaeudeLaengeBreite: { laenge: 20, breite: 12 },
  raeume: [{ guid: 'r1', name: 'Wohnen', heightMeters: 2.6 }],
  grenzabstand: {
    hauptwohnseite: { neighborId: 'a', distance: 9 },
    andereSeiten: [{ neighborId: 'b', distance: 5 }],
    grossSoll: 8,
    kleinSoll: 5,
  },
};

const MEHRERE: BaurechtGraphInput = {
  ...INPUT,
  gebaeude: ['A', 'B'].map((id) => ({
    id,
    name: `Haus ${id}`,
    vollgeschossZahl: INPUT.vollgeschossZahl,
    geschosse: INPUT.geschosse?.map((g) => ({ ...g, guid: `${id}-${g.guid}` })),
    terrain: INPUT.terrain,
    gesamtHoehe: INPUT.gesamtHoehe,
    fassadenHoehe: INPUT.fassadenHoehe,
    gebaeudeLaengeBreite: INPUT.gebaeudeLaengeBreite,
    raeume: [{ guid: `${id}-r1`, name: 'Wohnen', heightMeters: 2.6, geschossGuid: `${id}-g2` }],
    grenzabstand: INPUT.grenzabstand,
  })),
};

test(
  'every class and property of the Ist-Graph, the facts (relations, zone limits, derived limits) and the Soll-Graph is defined in the ontology, with matching datatype and domain',
  { skip },
  () => {
    const quads = load();
    const defined = new Set(quads.map((q) => q.subject.value));
    const rangeOf = new Map<string, string>();
    const domainOf = new Map<string, string>();
    const superOf = new Map<string, string[]>();
    for (const q of quads) {
      if (q.predicate.value === RDFS_RANGE) rangeOf.set(q.subject.value, q.object.value);
      if (q.predicate.value === RDFS_DOMAIN) domainOf.set(q.subject.value, q.object.value);
      if (q.predicate.value === RDFS_SUBCLASS) superOf.set(q.subject.value, [...(superOf.get(q.subject.value) ?? []), q.object.value]);
    }
    const isA = (cls: string, target: string): boolean =>
      cls === target || (superOf.get(cls) ?? []).some((s) => isA(s, target));
    // Standard vocabularies (BOT, SHACL, RDFS labels) are not redefined in the ontology.
    const known = (iri: string) =>
      defined.has(iri) || iri.startsWith(BOT) || iri.startsWith(SH) || iri.startsWith('http://www.w3.org/2000/01/rdf-schema#');

    // One building (fixed node) and several buildings on one parcel (a node each) use the same vocabulary.
    const einzeln = buildGraphs(INPUT);
    const mehrere = buildGraphs(MEHRERE);
    // Limits the generated Soll-Graph never carries (they come from the bot only): Kniestock, Dach-/Attika-/Untergeschosse.
    const geschossShapes = shapesFromJsonLd(
      JSON.stringify({
        '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' },
        '@graph': [
          ['KniestockHoeheShape', 'ivhb:Dachgeschoss', 'ivhb:kniestockHoehe', 1.5],
          ['DachgeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:dachgeschossZahl', 1],
          ['AttikageschosszahlShape', 'ivhb:Gebaeude', 'ivhb:attikageschossZahl', 1],
          ['UntergeschosszahlShape', 'ivhb:Gebaeude', 'ivhb:untergeschossZahl', 0.5],
        ].map(([id, cls, path, v]) => ({
          '@id': `ivhb:${id}`,
          '@type': 'sh:NodeShape',
          'sh:targetClass': cls,
          'sh:property': { 'sh:path': path, 'sh:maxInclusive': v },
        })),
      }),
    );
    const shapes = [...einzeln.shapes, ...mehrere.shapes, ...geschossShapes];
    // The facts graph = Ist-Graph + the law as facts (zone with limits) + the limits derived along the relations.
    const facts = [
      ...assembleFacts(einzeln.data, einzeln.shapes),
      ...assembleFacts(mehrere.data, mehrere.shapes),
      ...assembleFacts(einzeln.data, geschossShapes),
      ...assembleFacts(mehrere.data, geschossShapes),
    ];

    const typesOf = new Map<string, string[]>();
    for (const q of facts) {
      if (q.predicate.value === RDF_TYPE) typesOf.set(q.subject.value, [...(typesOf.get(q.subject.value) ?? []), q.object.value]);
    }
    const problems: string[] = [];
    for (const q of facts) {
      const p = q.predicate.value;
      if (p === RDF_TYPE) {
        if (!known(q.object.value)) problems.push(`Klasse nicht definiert: ${q.object.value}`);
        continue;
      }
      if (!known(p)) problems.push(`Eigenschaft nicht definiert: ${p}`);
      if (q.object.termType === 'Literal' && rangeOf.has(p) && q.object.datatype.value !== rangeOf.get(p)) {
        problems.push(`${p}: Datentyp ${q.object.datatype.value} statt ${rangeOf.get(p)}`);
      }
      const domain = domainOf.get(p);
      if (domain && !(typesOf.get(q.subject.value) ?? []).some((t) => isA(t, domain))) {
        problems.push(`${p} hängt an ${q.subject.value}, das nicht vom Typ ${domain} ist`);
      }
    }
    for (const q of shapes) {
      if (q.predicate.value === `${SH}path` && !known(q.object.value)) problems.push(`sh:path nicht definiert: ${q.object.value}`);
      if (q.predicate.value === `${SH}targetClass` && !known(q.object.value)) problems.push(`sh:targetClass nicht definiert: ${q.object.value}`);
    }
    assert.deepEqual(problems, []);
  },
);

test('every Pruefgroesse and Messgroesse of the registry points to a defined property and class', { skip }, () => {
  const defined = new Set(load().map((q) => q.subject.value));
  for (const def of [...Object.values(PRUEFGROESSEN), ...Object.values(MESSGROESSEN)]) {
    assert.ok(defined.has(def.eigenschaft), `${def.key}: ${def.eigenschaft} is not defined`);
    assert.ok(defined.has(def.zielklasse) || def.zielklasse.startsWith(BOT), `${def.key}: ${def.zielklasse} is not defined`);
  }
  const shapeNames = PRUEF_KEYS.map((k) => PRUEFGROESSEN[k].shapeName);
  assert.equal(new Set(shapeNames).size, shapeNames.length, 'shape names must be unique');
});

test('every ivhb: name the prompts use is defined in the ontology (or is a Shape / a Eingabedaten field)', { skip }, () => {
  const defined = new Set([...load().map((q) => q.subject.value)].filter((v) => v.startsWith(NS)).map((v) => v.slice(NS.length)));
  const used = new Set<string>();
  for (const format of ['jsonld', 'turtle'] as const) {
    for (const m of buildTriplesPrompt('Im Boden 3, 8353 Elgg', format).matchAll(/ivhb:([A-Za-z]+)/g)) used.add(m[1]);
  }
  const missing = [...used].filter((name) => !defined.has(name) && !name.endsWith('Shape'));
  assert.deepEqual(missing, []);
});

test(
  'the generated files are up to date with the ontology (run pnpm generate:ivhb)',
  { skip },
  () => {
    const [base, zh, app, regeln, pruefregeln] = FILES.map((f) => readFileSync(f, 'utf8'));
    const expected: Array<[string, string]> = [
      ['ivhbTerms.generated.ts', generateIvhbTerms(base, zh, app)],
      ['ivhbPruefgroessen.generated.ts', generateIvhbPruefgroessen(base, zh, app)],
      ['ivhbRegeln.generated.ts', generateIvhbRegeln(regeln, pruefregeln)],
    ];
    for (const [name, content] of expected) {
      const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
      assert.equal(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), content, `${name} is out of date`);
    }
  },
);
