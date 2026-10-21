/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Plausibility check of a Soll-Graph (the limits a bot/API delivered) — BEFORE
 * the model is checked against it.
 *
 * The bot's answer is itself a graph, so it can be validated like any other:
 * the limits are projected into a small fact node (`ivhb:SollFakten`) and
 * checked against the rules in `SOLL_REGELN_TTL` (same Turtle as
 * `ontologie/ivhb-regeln.ttl`). Typical catches: a Fassadenhöhe larger than the
 * Gesamthöhe (terms swapped), grosser < kleiner Grenzabstand, an
 * Ausnützungsziffer given in percent, both Ausnützungsziffer and
 * Baumassenziffer, absurd magnitudes.
 *
 * Findings are hints, never blockers: the check still runs.
 */

import rdf from '@zazuko/env/web.js';
import SHACLValidator from 'rdf-validate-shacl';
import type { DatasetCore } from '@rdfjs/types';
import { extractShapeThreshold, shapesFromTurtle } from './shaclSerialize';

const IVHB = 'http://example.org/ivhb#';
const SH = 'http://www.w3.org/ns/shacl#';
const XSD = 'http://www.w3.org/2001/XMLSchema#';

export const SOLL_REGELN_TTL = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ivhb: <http://example.org/ivhb#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# ============================================================================
# Plausibilitaetsregeln fuer Soll-Graphen (Grenzwerte aus BZO/PBG, geliefert
# von einem Bot oder einer API). Pruefen den Soll-Graphen selbst, noch bevor
# ein Modell dagegen geprueft wird. Alle Regeln sind Hinweise (Warning/Info).
# ============================================================================

ivhb:SollFakten a owl:Class ;
  rdfs:label "Soll-Fakten"@de ;
  rdfs:comment "Projektion eines Soll-Graphen auf seine Grenzwerte, Eingabe der Plausibilitaetsregeln."@de .

ivhb:SollFaktenShape a sh:NodeShape ;
  sh:targetClass ivhb:SollFakten ;
  sh:severity sh:Warning ;

  # --- Beziehungen zwischen Werten -----------------------------------------
  sh:property [
    sh:path ivhb:fassadenHoeheMax ;
    sh:lessThanOrEquals ivhb:gesamtHoeheMax ;
    sh:message "Die Fassadenhöhe ist grösser als die Gesamthöhe: vermutlich sind die Begriffe vertauscht."@de
  ] ;
  sh:property [
    sh:path ivhb:grenzAbstandKleinMin ;
    sh:lessThanOrEquals ivhb:grenzAbstandGrossMin ;
    sh:message "Der kleine Grenzabstand ist grösser als der grosse."@de
  ] ;

  # --- Grössenordnungen ----------------------------------------------------
  sh:property [
    sh:path ivhb:ausnuetzungszifferMax ;
    sh:minExclusive 0 ; sh:maxInclusive 3 ;
    sh:message "Die Ausnützungsziffer liegt ausserhalb von 0 bis 3: vermutlich als Prozentwert statt als Dezimalzahl angegeben."@de
  ] ;
  sh:property [
    sh:path ivhb:baumassenzifferMax ;
    sh:minExclusive 0 ; sh:maxInclusive 15 ;
    sh:message "Die Baumassenziffer liegt ausserhalb von 0 bis 15 m³/m²."@de
  ] ;
  sh:property [
    sh:path ivhb:vollgeschossZahlMax ;
    sh:minInclusive 1 ; sh:maxInclusive 12 ;
    sh:message "Die Vollgeschosszahl liegt ausserhalb von 1 bis 12."@de
  ] ;
  sh:property [
    sh:path ivhb:fassadenHoeheMax ;
    sh:minExclusive 0 ; sh:maxInclusive 40 ;
    sh:message "Die Fassadenhöhe liegt ausserhalb von 0 bis 40 m."@de
  ] ;
  sh:property [
    sh:path ivhb:gesamtHoeheMax ;
    sh:minExclusive 0 ; sh:maxInclusive 80 ;
    sh:message "Die Gesamthöhe liegt ausserhalb von 0 bis 80 m."@de
  ] ;
  sh:property [
    sh:path ivhb:grenzAbstandGrossMin ;
    sh:minExclusive 0 ; sh:maxInclusive 30 ;
    sh:message "Der grosse Grenzabstand liegt ausserhalb von 0 bis 30 m."@de
  ] ;
  sh:property [
    sh:path ivhb:grenzAbstandKleinMin ;
    sh:minExclusive 0 ; sh:maxInclusive 30 ;
    sh:message "Der kleine Grenzabstand liegt ausserhalb von 0 bis 30 m."@de
  ] ;
  sh:property [
    sh:path ivhb:grundstuecksflaeche ;
    sh:minExclusive 0 ; sh:maxInclusive 10000000 ;
    sh:message "Die Grundstücksfläche fehlt oder ist unplausibel."@de
  ] ;

  # --- Genau eine Ausnuetzungsbeschraenkung --------------------------------
  sh:or (
    [ sh:property [ sh:path ivhb:ausnuetzungszifferMax ; sh:maxCount 0 ] ]
    [ sh:property [ sh:path ivhb:baumassenzifferMax ; sh:maxCount 0 ] ]
  ) ;
  sh:message "Es sind sowohl Ausnützungsziffer als auch Baumassenziffer angegeben; für eine Parzelle gilt nur eine von beiden."@de .

# Hinweis (Info): Untergeschosse zaehlen zur Vollgeschosszahl -> aussergewoehnlich (§ 275 PBG)
ivhb:SollFaktenUntergeschossShape a sh:NodeShape ;
  sh:targetClass ivhb:SollFakten ;
  sh:severity sh:Info ;
  sh:not [ sh:property [ sh:path ivhb:untergeschossAngerechnet ; sh:hasValue true ] ] ;
  sh:message "Untergeschosse werden zur Vollgeschosszahl gezählt: das ist ungewöhnlich (nach § 275 PBG sind sie keine Vollgeschosse)."@de .
`;

export type SollFindingSeverity = 'warning' | 'info';

export interface SollFinding {
  severity: SollFindingSeverity;
  message: string;
}

export interface SollAuxInput {
  grundstuecksflaeche?: number;
  untergeschossAngerechnet?: boolean;
}

/** Shape-id -> property of the fact node (limits the check knows about). */
const FACT_PROPERTIES: ReadonlyArray<readonly [shapeId: string, property: string]> = [
  ['VollgeschosszahlShape', 'vollgeschossZahlMax'],
  ['GesamtHoeheShape', 'gesamtHoeheMax'],
  ['FassadenHoeheShape', 'fassadenHoeheMax'],
  ['AusnuetzungszifferShape', 'ausnuetzungszifferMax'],
  ['BaumassenzifferShape', 'baumassenzifferMax'],
  ['HauptwohnseiteShape', 'grenzAbstandGrossMin'],
  ['AndereGebaeudeseiteShape', 'grenzAbstandKleinMin'],
];

/** Projects a Soll-Graph (+ the Eingabedaten values) onto one `ivhb:SollFakten` node. */
export function buildSollFacts(shapes: DatasetCore, aux: SollAuxInput = {}): DatasetCore {
  const facts = rdf.dataset();
  const node = rdf.namedNode(`${IVHB}SollFaktenKnoten`);
  facts.add(rdf.quad(node, rdf.namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), rdf.namedNode(`${IVHB}SollFakten`)));
  const dec = rdf.namedNode(`${XSD}decimal`);
  for (const [shapeId, property] of FACT_PROPERTIES) {
    const value = extractShapeThreshold(shapes, shapeId);
    if (value !== undefined) facts.add(rdf.quad(node, rdf.namedNode(IVHB + property), rdf.literal(String(value), dec)));
  }
  if (aux.grundstuecksflaeche !== undefined) {
    facts.add(rdf.quad(node, rdf.namedNode(`${IVHB}grundstuecksflaeche`), rdf.literal(String(aux.grundstuecksflaeche), dec)));
  }
  if (aux.untergeschossAngerechnet !== undefined) {
    facts.add(
      rdf.quad(
        node,
        rdf.namedNode(`${IVHB}untergeschossAngerechnet`),
        rdf.literal(String(aux.untergeschossAngerechnet), rdf.namedNode(`${XSD}boolean`)),
      ),
    );
  }
  return facts;
}

/** Validates the limits of a Soll-Graph against the plausibility rules. */
export async function checkSollPlausibilitaet(shapes: DatasetCore, aux: SollAuxInput = {}): Promise<SollFinding[]> {
  const facts = buildSollFacts(shapes, aux);
  const validator = new SHACLValidator(shapesFromTurtle(SOLL_REGELN_TTL), { factory: rdf });
  const report = await validator.validate(facts);
  const seen = new Set<string>();
  const findings: SollFinding[] = [];
  for (const result of report.results) {
    const raw = Array.isArray(result.message) ? result.message[0] : result.message;
    const message = raw?.value ?? 'Unplausibler Grenzwert im Soll-Graph.';
    if (seen.has(message)) continue;
    seen.add(message);
    const severity = result.severity?.value === `${SH}Info` ? 'info' : 'warning';
    findings.push({ severity, message });
  }
  return findings.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'warning' ? -1 : 1));
}
