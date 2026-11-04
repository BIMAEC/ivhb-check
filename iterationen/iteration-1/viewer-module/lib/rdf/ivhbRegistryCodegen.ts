/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Generates the code that builds the Ist-/Soll-Graph from the ontology:
 *
 * - `ivhbPruefgroessen.generated.ts` — every `ivhb:Pruefgroesse` /
 *   `ivhb:Messgroesse` individual (ivhb-app.ttl, section 4) with property,
 *   class, comparison, decimals and message, plus the datatype from the
 *   property's `rdfs:range` (ivhb.ttl); and the Geschossarten with their word
 *   field (labels + `skos:altLabel`) and counting rule (section 5).
 * - `ivhbRegeln.generated.ts` — the Turtle of `ontologie/ivhb-regeln.ttl`
 *   (plausibility rules for Soll- and Ist-Graph) as a string constant.
 *
 * Dev-only (not imported by the app). Run with `pnpm generate:ivhb`;
 * `ivhbTerms.test.ts` fails when a committed generated file is out of date.
 */

import { Parser } from 'n3';
import type { Quad } from '@rdfjs/types';
import { GENERATED_HEADER } from './ivhbTermsCodegen';

const NS = 'http://example.org/ivhb#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const RDFS_RANGE = 'http://www.w3.org/2000/01/rdf-schema#range';
const RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const SKOS_ALT = 'http://www.w3.org/2004/02/skos/core#altLabel';
const SKOS_NOTATION = 'http://www.w3.org/2004/02/skos/core#notation';

function subjectsOfType(quads: Quad[], typeIri: string): string[] {
  const out: string[] = [];
  for (const q of quads) {
    if (q.predicate.value === RDF_TYPE && q.object.value === typeIri && !out.includes(q.subject.value)) out.push(q.subject.value);
  }
  return out;
}

function objects(quads: Quad[], subject: string, predicate: string, german = false): string[] {
  return quads
    .filter((q) => q.subject.value === subject && q.predicate.value === predicate)
    .filter((q) => !german || (q.object.termType === 'Literal' && (q.object.language === 'de' || q.object.language === '')))
    .map((q) => q.object.value);
}

function one(quads: Quad[], subject: string, name: string, german = false): string {
  const values = objects(quads, subject, NS + name, german);
  if (values.length !== 1) throw new Error(`${subject.replace(NS, 'ivhb:')}: expected exactly one ivhb:${name}, found ${values.length}`);
  return values[0];
}

const str = (v: string) => JSON.stringify(v);

export function generateIvhbPruefgroessen(baseTtl: string, zhTtl: string, appTtl: string): string {
  const quads: Quad[] = [baseTtl, zhTtl, appTtl].flatMap((ttl) => new Parser().parse(ttl));

  const entry = (subject: string, withShape: boolean): [string, string] => {
    const key = one(quads, subject, 'eingabeSchluessel');
    const eigenschaft = one(quads, subject, 'pruftEigenschaft');
    const ranges = objects(quads, eigenschaft, RDFS_RANGE);
    if (ranges.length !== 1) throw new Error(`${eigenschaft}: expected exactly one rdfs:range`);
    const knotenArt = one(quads, subject, 'knotenArt');
    if (!['gebaeude', 'grundstueck', 'instanz', 'geschoss'].includes(knotenArt)) throw new Error(`${key}: unknown knotenArt ${knotenArt}`);
    const lines = [
      `    key: ${str(key)},`,
      `    eigenschaft: ${str(eigenschaft)},`,
      `    zielklasse: ${str(one(quads, subject, 'zielklasse'))},`,
      `    knotenArt: ${str(knotenArt)},`,
      `    datentyp: ${str(ranges[0])},`,
      `    dezimalstellen: ${Number(one(quads, subject, 'dezimalstellen'))},`,
    ];
    if (withShape) {
      const vergleich = one(quads, subject, 'vergleich');
      if (vergleich !== 'max' && vergleich !== 'min') throw new Error(`${key}: vergleich must be max or min`);
      lines.push(
        `    shapeName: ${str(one(quads, subject, 'shapeName'))},`,
        `    vergleich: ${str(vergleich)},`,
        `    meldung: ${str(one(quads, subject, 'meldung', true))},`,
        `    anzeigeLabel: ${str(one(quads, subject, 'anzeigeLabel', true))},`,
      );
      const grenz = objects(quads, subject, NS + 'grenzwertEigenschaft');
      if (grenz.length > 1) throw new Error(`${key}: more than one grenzwertEigenschaft`);
      if (grenz.length === 1) lines.push(`    grenzwertEigenschaft: ${str(grenz[0])},`);
      const fix = objects(quads, subject, NS + 'festerSollwert');
      if (fix.length > 1) throw new Error(`${key}: more than one festerSollwert`);
      if (fix.length === 1) lines.push(`    festerSollwert: ${Number(fix[0])},`);
      const unsicher = objects(quads, subject, NS + 'messunsicherheit');
      if (unsicher.length > 1) throw new Error(`${key}: more than one messunsicherheit`);
      if (unsicher.length === 1) lines.push(`    messunsicherheit: ${Number(unsicher[0])},`);
    }
    const unit = (objects(quads, eigenschaft, SKOS_NOTATION)[0] ?? '').replace(/^\[|\]$/g, '');
    lines.push(`    einheit: ${str(unit)},`);
    return [key, `  ${key}: {\n${lines.join('\n')}\n  },`];
  };

  const pruef = subjectsOfType(quads, NS + 'Pruefgroesse').map((s) => entry(s, true));
  const mess = subjectsOfType(quads, NS + 'Messgroesse').map((s) => entry(s, false));
  if (pruef.length === 0) throw new Error('no ivhb:Pruefgroesse found in the ontology');
  for (const list of [pruef, mess]) {
    const keys = list.map(([k]) => k);
    if (new Set(keys).size !== keys.length) throw new Error(`duplicate eingabeSchluessel in ${keys.join(', ')}`);
  }

  const arten = ['Vollgeschoss', 'Untergeschoss', 'Dachgeschoss', 'Attikageschoss'].map((name) => {
    const iri = NS + name;
    const zaehlt = objects(quads, iri, NS + 'zaehltZurVollgeschosszahl');
    if (zaehlt.length !== 1 || !['immer', 'nie', 'wenn-angerechnet'].includes(zaehlt[0])) {
      throw new Error(`${name}: expected one ivhb:zaehltZurVollgeschosszahl (immer|nie|wenn-angerechnet)`);
    }
    const label = objects(quads, iri, RDFS_LABEL, true)[0];
    const alt = objects(quads, iri, SKOS_ALT, true);
    // Terrain bounds of the Untergeschoss decision (ivhb:sicherUntergeschossBis / sicherKeinUntergeschossAb), where declared.
    const bis = objects(quads, iri, NS + 'sicherUntergeschossBis')[0];
    const ab = objects(quads, iri, NS + 'sicherKeinUntergeschossAb')[0];
    const grenzen = (bis !== undefined ? `, sicherUntergeschossBis: ${Number(bis)}` : '') + (ab !== undefined ? `, sicherKeinUntergeschossAb: ${Number(ab)}` : '');
    return `  { iri: ${str(name)}, label: ${str(label)}, woerter: [${[label, ...alt].map(str).join(', ')}], zaehlt: ${str(zaehlt[0])}${grenzen} },`;
  });

  const RDF_FIRST = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#first';
  const RDF_REST = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#rest';
  const RDF_NIL = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#nil';
  const ableitungen = subjectsOfType(quads, NS + 'Ableitung').map((subject) => {
    const head = quads.find((q) => q.subject.value === subject && q.predicate.value === NS + 'ableitungPfad')?.object;
    if (!head) throw new Error(`${subject}: ableitungPfad missing`);
    const pfad: string[] = [];
    let node = head.value;
    while (node !== RDF_NIL) {
      const first = quads.find((q) => q.subject.value === node && q.predicate.value === RDF_FIRST);
      const rest = quads.find((q) => q.subject.value === node && q.predicate.value === RDF_REST);
      if (!first || !rest) throw new Error(`${subject}: malformed ableitungPfad list`);
      pfad.push(first.object.value);
      node = rest.object.value;
    }
    const plain = (name: string): string => {
      const v = objects(quads, subject, NS + name)[0];
      if (v === undefined) throw new Error(`${subject}: ${name} missing`);
      return v;
    };
    const nachrangig = objects(quads, subject, NS + 'ableitungNachrangig')[0] === 'true' ? ', nachrangig: true' : '';
    return `  { name: ${str(subject.slice(NS.length))}, zielklasse: ${str(plain('ableitungZielklasse'))}, pfad: [${pfad.map(str).join(', ')}], von: ${str(plain('ableitungVon'))}, nach: ${str(plain('ableitungNach'))}${nachrangig} },`;
  });
  if (ableitungen.length === 0) throw new Error('no ivhb:Ableitung found in the ontology');

  // Cantonal norms: a limit the cantonal law fixes for all zones (ivhb:Kantonsnorm).
  const kantonsnormen = subjectsOfType(quads, NS + 'Kantonsnorm').map((subject) => {
    const eigenschaft = one(quads, subject, 'legtFest');
    const ranges = objects(quads, eigenschaft, RDFS_RANGE);
    if (ranges.length !== 1) throw new Error(`${eigenschaft}: expected exactly one rdfs:range`);
    const nur = objects(quads, subject, NS + 'nurHarmonisierteBzo')[0] === 'true';
    const promptTexts = objects(quads, subject, NS + 'promptText', true);
    if (promptTexts.length > 1) throw new Error(`${subject}: more than one ivhb:promptText`);
    const prompt = promptTexts.length === 1 ? `, promptText: ${str(promptTexts[0])}` : '';
    return `  { name: ${str(subject.slice(NS.length))}, kanton: ${str(one(quads, subject, 'kanton'))}, eigenschaft: ${str(eigenschaft)}, datentyp: ${str(ranges[0])}, wert: ${Number(one(quads, subject, 'festerWert'))}, bezeichnung: ${str(one(quads, subject, 'normBezeichnung'))}, nurHarmonisiert: ${nur}${prompt} },`;
  });

  // Norms of the former law (ivhb:Rechtsnorm with nurHarmonisierteBzo false): apply only in municipalities WITHOUT a
  // harmonised BZO. Deliberately a separate list: KANTONSNORMEN is filtered by «harmonised or not required».
  const bisherigesRecht = subjectsOfType(quads, NS + 'Rechtsnorm')
    .filter((subject) => objects(quads, subject, NS + 'nurHarmonisierteBzo')[0] === 'false')
    .map((subject) => {
      const eigenschaft = one(quads, subject, 'legtFest');
      const abstand = objects(quads, subject, NS + 'messabstandHinterFassade')[0];
      return `  { name: ${str(subject.slice(NS.length))}, kanton: ${str(one(quads, subject, 'kanton'))}, eigenschaft: ${str(eigenschaft)}, wert: ${Number(one(quads, subject, 'festerWert'))}, bezeichnung: ${str(one(quads, subject, 'normBezeichnung'))}${abstand !== undefined ? `, messabstandHinterFassade: ${Number(abstand)}` : ''} },`;
    });

  const labelLines: string[] = [];
  const seenLabel = new Set<string>();
  for (const q of quads) {
    if (q.predicate.value !== RDFS_LABEL || !q.subject.value.startsWith(NS) || seenLabel.has(q.subject.value)) continue;
    if (q.object.termType !== 'Literal' || q.object.language !== 'de') continue;
    seenLabel.add(q.subject.value);
    labelLines.push(`  ${str(q.subject.value)}: ${str(q.object.value)},`);
  }
  labelLines.sort();

  return `${GENERATED_HEADER}
import type { Ableitung, Geschossart, Kantonsnorm, NormBisherigesRecht, Messgroesse, Pruefgroesse } from './ivhbRegistry';

export const PRUEFGROESSEN = {
${pruef.map(([, e]) => e).join('\n')}
} as const satisfies Record<string, Pruefgroesse>;

export const MESSGROESSEN = {
${mess.map(([, e]) => e).join('\n')}
} as const satisfies Record<string, Messgroesse>;

export const GESCHOSSARTEN = [
${arten.join('\n')}
] as const satisfies readonly Geschossart[];

/** Chains of relations that carry a zone limit to the thing it is checked on. */
export const ABLEITUNGEN = [
${ableitungen.join('\n')}
] as const satisfies readonly Ableitung[];

/** Limits the cantonal law fixes for all zones (ivhb:Kantonsnorm); applied after the bot and the land-use plan. */
export const KANTONSNORMEN = [
${kantonsnormen.join('\n')}
] as const satisfies readonly Kantonsnorm[];

/** Norms of the former law (ivhb:Rechtsnorm, nurHarmonisierteBzo false): apply only where the BZO is NOT harmonised. */
export const NORMEN_BISHERIGES_RECHT = [
${bisherigesRecht.join('\n')}
] as const satisfies readonly NormBisherigesRecht[];

/** German labels of the ontology's classes and properties (rdfs:label), for explanations. */
export const LABELS: Readonly<Record<string, string>> = {
${labelLines.join('\n')}
};
`;
}

function tsString(ttl: string): string {
  new Parser().parse(ttl); // fail early on invalid Turtle
  const escaped = ttl.replace(/\r\n/g, '\n').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  return `\`${escaped}\``;
}

export function generateIvhbRegeln(regelnTtl: string, pruefregelnTtl: string): string {
  return `${GENERATED_HEADER}
/** Plausibility rules (Soll, Ist, Gegenprobe): ivhb-regeln.ttl. */
export const REGELN_TTL = ${tsString(regelnTtl)};

/** Fixed relation rules of the check: ivhb-pruefregeln.ttl. */
export const PRUEFREGELN_TTL = ${tsString(pruefregelnTtl)};
`;
}
