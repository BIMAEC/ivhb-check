/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The limit terms the Baurecht check asks the bot for, described the way the
 * ontology (`ontologie/ivhb.ttl` + `ivhb-zh.ttl`) describes them: IRI,
 * definition, the wording BZO documents actually use (`skos:altLabel`) and the
 * neighbouring concepts a term is regularly confused with.
 *
 * The terms themselves are NOT written here: `ivhbTerms.generated.ts` is
 * generated from the ontology files (`ontologie/ivhb.ttl`, `ivhb-zh.ttl`,
 * `ivhb-app.ttl`) by `pnpm generate:ivhb-terms`. A new quantity or synonym is
 * added in the ontology only; the prompt (`termBullet`) picks it up.
 * `ivhbTerms.test.ts` fails while the generated file is out of date.
 */

export interface LimitTerm {
  /** Local name in the ontology namespace `http://example.org/ivhb#`. */
  readonly iri: string;
  /** Plain German name as the bot should call it. */
  readonly label: string;
  /** Unit of the limit value ('' when dimensionless). */
  readonly unit: string;
  /** Definition (IVHB Anhang 1 / PBG), short enough for a prompt. */
  readonly definition: string;
  /** Wording BZO documents use for the same thing (ontology: skos:altLabel). */
  readonly synonyms: readonly string[];
  /** Quantities it is regularly confused with — NOT to be reported as this term. */
  readonly notThis: readonly string[];
  /** When to leave the shape out. */
  readonly omitHint: string;
}

/** The terms, generated from the ontology (`ivhbTerms.generated.ts`). */
export { LIMIT_TERMS } from './ivhbTerms.generated';

/** One prompt bullet for a limit term: definition, synonyms, confusions, omission rule. */
export function termBullet(term: LimitTerm): string {
  const unit = term.unit ? ` (in ${term.unit})` : '';
  const syn = term.synonyms.length ? ` In BZO-Dokumenten auch: ${term.synonyms.map((s) => `«${s}»`).join(', ')}.` : '';
  const not = term.notThis.length ? ` NICHT gemeint: ${term.notThis.join('; ')}.` : '';
  return `- ${term.label}${unit}: ${term.definition}${syn}${not} ${term.omitHint}`;
}
