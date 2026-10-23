/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Parser } from 'n3';
import { LIMIT_TERMS, termBullet } from './ivhbTerms.js';
import { generateIvhbTerms } from './ivhbTermsCodegen.js';

const NS = 'http://example.org/ivhb#';
const SKOS_ALT = 'http://www.w3.org/2004/02/skos/core#altLabel';
const SKOS_DEF = 'http://www.w3.org/2004/02/skos/core#definition';

function ontologyFile(name: string): string {
  return fileURLToPath(new URL(`../../../../../../ontologie/${name}`, import.meta.url));
}

const BASE = ontologyFile('ivhb.ttl');
const ZH = ontologyFile('ivhb-zh.ttl');
const haveOntology = existsSync(BASE) && existsSync(ZH);

test('termBullet names the term, its definition, its synonyms, what it is NOT and when to omit it', () => {
  const bullet = termBullet(LIMIT_TERMS.gesamtHoehe);
  assert.match(bullet, /^- Maximale Gesamthöhe \(in m\):/);
  assert.match(bullet, /höchsten Punkt der Dachkonstruktion/);
  assert.match(bullet, /«Gesamthöhe bis First»/);
  assert.match(bullet, /NICHT gemeint: .*Fassadenhöhe/);
  assert.match(bullet, /zugleich als Gesamthöhe/);
  assert.match(bullet, /weglassen\.$/);
});

test(
  'every limit term exists in the ontology and every synonym is one of its skos:altLabel',
  { skip: !haveOntology && 'ontology files not next to the repository' },
  () => {
    // Terms defined in ivhb-app.ttl (Dach-/Attika-/Untergeschoss counts) count as defined too.
    const quads = [BASE, ZH, ontologyFile('ivhb-app.ttl')]
      .filter((f) => existsSync(f))
      .flatMap((f) => new Parser().parse(readFileSync(f, 'utf8')));
    for (const term of Object.values(LIMIT_TERMS)) {
      const subject = NS + term.iri;
      const mine = quads.filter((q) => q.subject.value === subject);
      assert.ok(mine.length > 0, `${term.iri} is not defined in the ontology`);
      const alts = new Set(mine.filter((q) => q.predicate.value === SKOS_ALT).map((q) => q.object.value));
      for (const synonym of term.synonyms) {
        assert.ok(alts.has(synonym), `synonym «${synonym}» of ${term.iri} is not a skos:altLabel in the ontology`);
      }
    }
    // gesamtHoehe/fassadenHoehe carry the IVHB definition, so the prompt text can be checked against it
    for (const key of ['gesamtHoehe', 'fassadenHoehe'] as const) {
      const defs = quads
        .filter((q) => q.subject.value === NS + key && q.predicate.value === SKOS_DEF && (q.object as { language?: string }).language === 'de')
        .map((q) => q.object.value);
      assert.ok(defs.length > 0, `${key} has no German definition`);
      assert.ok(
        defs.some((d) => d.includes('Dachkonstruktion')) && LIMIT_TERMS[key].definition.includes('Dachkonstruktion'),
        `${key}: definition drifted from the ontology`,
      );
    }
  },
);

const APP = ontologyFile('ivhb-app.ttl');
const haveAll = haveOntology && existsSync(APP);

test(
  'ivhbTerms.generated.ts is up to date with the ontology (run pnpm generate:ivhb-terms)',
  { skip: !haveAll && 'ontology files not next to the repository' },
  () => {
    const expected = generateIvhbTerms(readFileSync(BASE, 'utf8'), readFileSync(ZH, 'utf8'), readFileSync(APP, 'utf8'));
    const file = fileURLToPath(new URL('./ivhbTerms.generated.ts', import.meta.url));
    assert.equal(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), expected);
  },
);

test(
  'ivhb-app.ttl defines the Eingabedaten fields and Gebäudeseiten the viewer reads, ivhb.ttl no longer does',
  { skip: !haveAll && 'ontology files not next to the repository' },
  () => {
    const subjectsOf = (file: string) => new Set(new Parser().parse(readFileSync(file, 'utf8')).map((q) => q.subject.value));
    const app = subjectsOf(APP);
    const base = subjectsOf(BASE);
    for (const name of [
      'Eingabedaten', 'adresse', 'grundstuecksflaeche', 'untergeschossAngerechnet', 'kellergeschossAngerechnet',
      'zone', 'rechtsgrundlage', 'Gebaeudeseite', 'Hauptwohnseite', 'AndereGebaeudeseite',
    ]) {
      assert.ok(app.has(NS + name), `ivhb-app.ttl does not define ivhb:${name}`);
      assert.ok(!base.has(NS + name), `ivhb:${name} must live in ivhb-app.ttl only`);
    }
  },
);
