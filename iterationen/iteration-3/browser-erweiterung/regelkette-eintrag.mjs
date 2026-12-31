/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// EXT.1: Einstieg für das Bündel «regelkette» (QuickJS-Sandbox): Regeln R0–R3 und das Lesen des Pakets aus dem Kern, mit Comunica als
// Regelmotor (reines JS, wie PRUEF_MOTOR=comunica der CLI) statt oxigraph (WASM). Dieselben Comunica-Teile wie test/browser/eintrag.mjs.
import { ladeOntologie, pruefeGraph, lesePaket, comunicaMitAngleichungen } from '../../pakete/baurecht/src/index.ts';
import n3m from 'n3';
import { Validator } from 'shacl-engine';
import * as sparql from 'shacl-engine/sparql.js';
import rdf from 'rdf-ext';
import { QueryEngine } from '@comunica/query-sparql-rdfjs-lite';
import * as auswerter from '@comunica/utils-expression-evaluator';
import * as traqula from 'traqula-algebra-cjs';
import * as pushdown from '@comunica/actor-optimize-query-operation-filter-pushdown';
import * as internal from '@comunica/actor-expression-evaluator-factory-default/lib/InternalEvaluator.js';
import * as algebra from '@comunica/utils-algebra';
import * as gruppe from '@comunica/actor-query-operation-group';
import bindingsToString from '@comunica/utils-bindings-factory/lib/bindingsToString.js';
import fehlerKlassen from '@comunica/utils-expression-evaluator/lib/util/Errors.js';

export const n3 = n3m.default ?? n3m;
export function werkzeuge() {
  const motor = comunicaMitAngleichungen({ QueryEngine, auswerter, traqula, pushdown, internal, algebra, gruppe,
    bindingsToString: bindingsToString.default ?? bindingsToString, fehler: fehlerKlassen.default ?? fehlerKlassen });
  return { n3, motor, motorName: 'comunica', Validator, sparql, fabrik: rdf };
}
export { ladeOntologie, pruefeGraph, lesePaket };
