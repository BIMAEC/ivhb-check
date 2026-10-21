/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Generates `ivhbTerms.generated.ts` from the ontology files, so the prompt's
 * term descriptions have exactly one source: the ontology.
 *
 * Input: the three Turtle files (`ivhb.ttl`, `ivhb-zh.ttl`, `ivhb-app.ttl`).
 * Every subject typed `ivhb:Abfragebegriff` becomes one entry, in file order:
 *   - `ivhb:abfrageLabel` / `abfrageDefinition` / `nichtGemeint` / `weglassenWenn`
 *     (ivhb-app.ttl) → label, definition, notThis, omitHint
 *   - `skos:altLabel` (ivhb-zh.ttl, German) → synonyms
 *   - `skos:notation "[m]"` (ivhb.ttl) → unit
 *
 * Dev-only (not imported by the app). Run with `pnpm generate:ivhb-terms`;
 * `ivhbTerms.test.ts` fails when the committed file is out of date.
 */

import { Parser } from 'n3';
import type { Quad } from '@rdfjs/types';

const NS = 'http://example.org/ivhb#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const SKOS_ALT = 'http://www.w3.org/2004/02/skos/core#altLabel';
const SKOS_NOTATION = 'http://www.w3.org/2004/02/skos/core#notation';

export const GENERATED_HEADER = `/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// GENERATED from ontologie/ivhb.ttl, ivhb-zh.ttl and ivhb-app.ttl — do not edit.
// Change the ontology, then run \`pnpm generate:ivhb-terms\` (apps/viewer).
// \`ivhbTerms.test.ts\` fails while this file is out of date.
`;

function germanValues(quads: Quad[], subject: string, predicate: string): string[] {
  return quads
    .filter((q) => q.subject.value === subject && q.predicate.value === predicate)
    .filter((q) => q.object.termType === 'Literal' && (q.object.language === 'de' || q.object.language === ''))
    .map((q) => q.object.value);
}

/** Unit from `skos:notation "[m]"` → "m"; none → "". */
function unitOf(quads: Quad[], subject: string): string {
  const raw = quads.find((q) => q.subject.value === subject && q.predicate.value === SKOS_NOTATION)?.object.value ?? '';
  return raw.replace(/^\[|\]$/g, '');
}

export function generateIvhbTerms(baseTtl: string, zhTtl: string, appTtl: string): string {
  const quads: Quad[] = [baseTtl, zhTtl, appTtl].flatMap((ttl) => new Parser().parse(ttl));
  const subjects: string[] = [];
  for (const q of quads) {
    if (q.predicate.value === RDF_TYPE && q.object.value === `${NS}Abfragebegriff` && !subjects.includes(q.subject.value)) {
      subjects.push(q.subject.value);
    }
  }
  if (subjects.length === 0) throw new Error('no ivhb:Abfragebegriff found in the ontology');

  const entries = subjects.map((subject) => {
    const iri = subject.slice(NS.length);
    const one = (name: string): string => {
      const values = germanValues(quads, subject, NS + name);
      if (values.length !== 1) throw new Error(`${iri}: expected exactly one ivhb:${name}, found ${values.length}`);
      return values[0];
    };
    const list = (values: string[]) => `[${values.map((v) => JSON.stringify(v)).join(', ')}]`;
    return `  ${iri}: {
    iri: ${JSON.stringify(iri)},
    label: ${JSON.stringify(one('abfrageLabel'))},
    unit: ${JSON.stringify(unitOf(quads, subject))},
    definition:
      ${JSON.stringify(one('abfrageDefinition'))},
    synonyms: ${list(germanValues(quads, subject, SKOS_ALT))},
    notThis: ${list(germanValues(quads, subject, `${NS}nichtGemeint`))},
    omitHint: ${JSON.stringify(one('weglassenWenn'))},
  },`;
  });

  return `${GENERATED_HEADER}
import type { LimitTerm } from './ivhbTerms';

export const LIMIT_TERMS = {
${entries.join('\n')}
} as const satisfies Record<string, LimitTerm>;
`;
}
