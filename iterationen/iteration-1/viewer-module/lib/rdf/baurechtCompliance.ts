/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Real RDF/SHACL translation of the full Baurecht check — Geschosszahl,
 * Ausnützungsziffer, Gebäudehöhe, the IVHB 2.40 m Raumhöhen-Anforderung,
 * Gebäudelänge/-breite, and Grenzabstand, all in one combined graph — same
 * pattern as the standalone Python PoC: the checked building/plot/rooms/
 * neighbor parcels become `ivhb:`/`bot:` triples, each threshold becomes a
 * SHACL shape, and `rdf-validate-shacl` decides conformance — not a
 * hand-rolled comparison. Uses the exact same `ivhb:` terms as
 * `ontologie/ivhb.ttl` (`vollgeschossZahl`, `Ausnuetzungsziffer`,
 * `gesamtHoehe`, `fassadenHoehe`, `lichteHoehe`, `gebaeudeLaenge`, `gebaeudeBreite`,
 * `grenzAbstand`, and the `ivhb:Hauptwohnseite`/`ivhb:AndereGebaeudeseite`
 * classes added there for the two-stage Grenzabstand rule), so this is a
 * live consumer of that ontology's vocabulary, not a parallel one.
 * Gebäudelänge/-breite carry no SHACL shape — IVHB defines them as pure
 * measurements, not limits to validate against. Grenzabstand's two-stage
 * neighbor SELECTION (which one is the Hauptwohnseite) is resolved in plain
 * TypeScript (`lib/geo/grenzabstand.ts`'s `computeGrenzabstand`) — SHACL
 * only validates the already-resolved per-neighbor outcome, same pattern as
 * Raumhöhen keeping its per-room resolution in TS. The graph *structure*
 * (which shapes exist, what they constrain) is fixed in `buildGraphs` below;
 * only the threshold numbers are dynamic, taken from the pasted Baurechtsbot
 * JSON-LD — there is no JSON-LD-to-RDF parsing and no loading of
 * `ontologie/ivhb.ttl` at runtime (see chat: "kommt der Graph aus dem
 * JSON-LD?" — no, only the numbers do).
 */

import rdf from '@zazuko/env/web.js';
import SHACLValidator from 'rdf-validate-shacl';
import type { DatasetCore, Term } from '@rdfjs/types';
import { datasetToGraph, prefixedLabel, type RdfGraphData } from './graphLayout';

const ivhb = rdf.namespace('http://example.org/ivhb#');
const bot = rdf.namespace('https://w3id.org/bot#');
const sh = rdf.namespace('http://www.w3.org/ns/shacl#');
const xsd = rdf.namespace('http://www.w3.org/2001/XMLSchema#');
const ex = rdf.namespace('http://example.org/model#');
const RDF_TYPE = rdf.namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');

const GEBAEUDE = ex('GeprueftesGebaeude');
const GRUNDSTUECK = ex('GeprueftesGrundstueck');

/** IVHB minimum clear room height, in metres — fixed, unlike the other
 *  three criteria whose "soll" comes from the pasted JSON-LD. */
export const LICHTE_HOEHE_THRESHOLD_M = 2.4;

function roomUri(guid: string) {
  return ex(`Raum_${guid}`);
}

function neighborUri(neighborId: string) {
  return ex(`Nachbar_${neighborId}`);
}

const MODEL_NS = 'http://example.org/model#';

/** Reverses `roomUri`: pulls the guid back out of a Raum_<guid> subject
 *  URI, or `null` if it isn't one — used by `validateAgainstShapes` to
 *  recover room identity from a bare `data` graph. */
function guidFromRoomUri(uri: string): string | null {
  const prefix = `${MODEL_NS}Raum_`;
  return uri.startsWith(prefix) ? uri.slice(prefix.length) : null;
}

/** Reverses `neighborUri`, same idea as `guidFromRoomUri`. */
function neighborIdFromUri(uri: string): string | null {
  const prefix = `${MODEL_NS}Nachbar_`;
  return uri.startsWith(prefix) ? uri.slice(prefix.length) : null;
}

function hasTriple(dataset: DatasetCore, subject: Term, predicate: Term): boolean {
  for (const quad of dataset) {
    if (quad.subject.equals(subject) && quad.predicate.equals(predicate)) return true;
  }
  return false;
}

function shapesReferencePath(shapes: DatasetCore, pathUri: string): boolean {
  const SH_PATH = 'http://www.w3.org/ns/shacl#path';
  for (const quad of shapes) {
    if (quad.predicate.value === SH_PATH && quad.object.value === pathUri) return true;
  }
  return false;
}

/**
 * A caller-supplied custom Soll-Graph (the "Baurecht prüfen" dialog's
 * optional Soll-Graph field, or the Soll-Graph editor's "Anwenden")
 * REPLACES the auto-generated shapes wholesale, not additively — see
 * `validateAgainstShapes` callers. That's right for Vollgeschosszahl/
 * Ausnützungsziffer/Gebäudehöhe/Grenzabstand, which only ever come from a
 * zone-specific bot answer anyway. But `LichteHoeheShape` (the fixed
 * IVHB 2.40 m Raumhöhen minimum) isn't zone-specific — it's a constant this
 * app always checks, with real room-height data always available
 * regardless of what got pasted. Omitting it from a custom Soll-Graph
 * (easy to do — no bot prompt is likely to think to include it) would
 * otherwise silently stop checking every room's height, which is *not*
 * the "I don't have data for this" case the other criteria's absence
 * means — it's just an easy-to-miss shape. This merges the auto-generated
 * `LichteHoeheShape` back in, unless `customShapes` already defines its
 * own shape for `ivhb:lichteHoehe` (an intentional override).
 */
export function withStandardRaumhoehenShape(customShapes: DatasetCore, generatedShapes: DatasetCore): DatasetCore {
  if (shapesReferencePath(customShapes, ivhb.lichteHoehe.value)) return customShapes;

  const shapeQuads = [...generatedShapes].filter((q) => q.subject.value === ivhb.LichteHoeheShape.value);
  if (shapeQuads.length === 0) return customShapes; // no rooms this run -> nothing to merge in

  const propertyIds = new Set(
    shapeQuads.filter((q) => q.predicate.value === sh.property.value).map((q) => q.object.value),
  );
  const propertyQuads = [...generatedShapes].filter((q) => propertyIds.has(q.subject.value));

  const merged = rdf.dataset([...customShapes]);
  for (const q of [...shapeQuads, ...propertyQuads]) merged.add(q);
  return merged;
}

export interface BaurechtGraphRoom {
  guid: string;
  name: string;
  heightMeters: number;
}

export interface BaurechtGraphInput {
  vollgeschossZahl: { ist: number; soll: number };
  /** Absent when the pasted rule carried no `baurecht:grundstuecksflaeche`. */
  ausnuetzungsziffer?: { ist: number; soll?: number };
  /** Baumassenziffer (IVHB 8.3 / § 258 PBG): Bauvolumen über dem massgebenden
   *  Terrain / Grundstücksfläche, in m³/m². Absent without plot area. */
  baumassenziffer?: { ist: number; soll?: number };
  /** Absent when the loaded model has no geometry bounds yet. */
  gesamtHoehe?: { ist: number; soll?: number };
  /** Fassadenhöhe traufseitig bzw. Flachdach (§ 278 PBG / IVHB 5.2): upper
   *  edge of the facade (Schnittlinie mit der Oberkante der Dachkonstruktion,
   *  bei Flachdach inkl. Brüstung) minus massgebendes Terrain. */
  fassadenHoehe?: { ist: number; soll?: number };
  /** Pure measurement, no "soll" — IVHB defines these as the min-area
   *  bounding box of the above-ground footprint, not a limit to check
   *  against. Absent when no footprint could be derived. */
  gebaeudeLaengeBreite?: { laenge: number; breite: number };
  /** Every IfcSpace whose lichte Höhe could be resolved (property, Qto, or
   *  geometry bounding box — same fallback chain as the other metrics). */
  raeume: BaurechtGraphRoom[];
  /** Absent when no parcel GeoJSON was pasted. `hauptwohnseite` is `null`
   *  when NO neighbor clears `grossSoll` at all — in that case every
   *  neighbor in `andereSeiten` is still checked against `grossSoll` (not
   *  `kleinSoll`), so the graph correctly shows all of them failing the
   *  bar none of them reached (see `computeGrenzabstand` in
   *  `lib/geo/grenzabstand.ts`). */
  grenzabstand?: {
    hauptwohnseite: { neighborId: string; distance: number } | null;
    andereSeiten: { neighborId: string; distance: number }[];
    grossSoll: number;
    kleinSoll: number;
  };
}

export interface BaurechtComplianceResult {
  geschosszahlConforming: boolean;
  /** `undefined` when no `soll` was given (measured, not evaluated). */
  ausnuetzungConforming?: boolean;
  gebaeudehoeheConforming?: boolean;
  /** Baumassenziffer; `undefined` when not measured or no shape. */
  baumassenzifferConforming?: boolean;
  /** Fassadenhöhe traufseitig; `undefined` when not measured or no shape. */
  fassadenhoeheConforming?: boolean;
  /** guid -> conforming, per the real SHACL validation report. */
  raumConformance: Map<string, boolean>;
  /** `undefined` when no parcel GeoJSON was given. */
  grenzabstandConforming?: boolean;
  /** neighborId -> conforming, per the real SHACL validation report. */
  grenzabstandDetails: Map<string, boolean>;
  /** N-Triples serialization of the Ist-graph, for display/verification. */
  dataTriples: string[];
  /** N-Triples serialization of the Soll-graph (SHACL shapes present). */
  shapeTriples: string[];
  /** Same Ist-graph, laid out as nodes/edges — the building/plot/room
   *  instance nodes carry `status` from the real validation report. */
  dataGraph: RdfGraphData;
  /** Same Soll-graph (SHACL shapes), as nodes/edges. */
  shapeGraph: RdfGraphData;
  /** The raw Ist-graph dataset — kept so the Soll-Graph editor can
   *  re-validate against a hand-edited `shapes` dataset without needing to
   *  rebuild the whole check (see `validateAgainstShapes`). */
  data: DatasetCore;
  /** The raw Soll-graph (SHACL shapes) dataset — what `SollGraphEditorDialog`
   *  serializes to Turtle/JSON-LD for viewing/editing. */
  shapes: DatasetCore;
}

function toNTriples(dataset: DatasetCore): string[] {
  const lines: string[] = [];
  for (const quad of dataset) {
    const subject = quad.subject.termType === 'BlankNode' ? `_:${quad.subject.value}` : `<${quad.subject.value}>`;
    const predicate = `<${quad.predicate.value}>`;
    let object: string;
    if (quad.object.termType === 'Literal') {
      const isPlainString = quad.object.datatype.value === 'http://www.w3.org/2001/XMLSchema#string';
      object = `"${quad.object.value}"${isPlainString ? '' : `^^<${quad.object.datatype.value}>`}`;
    } else if (quad.object.termType === 'BlankNode') {
      object = `_:${quad.object.value}`;
    } else {
      object = `<${quad.object.value}>`;
    }
    lines.push(`${subject} ${predicate} ${object} .`);
  }
  return lines;
}

/** One `sh:NodeShape` with a single `sh:maxInclusive` property constraint.
 *  `datatype` must match the one used for the corresponding data triple —
 *  SHACL numeric comparison is defined across compatible xsd numeric types,
 *  but there is no reason to rely on that when the exact type is known. */
function addMaxInclusiveShape(
  shapes: DatasetCore,
  shapeNode: ReturnType<typeof ex>,
  targetClass: ReturnType<typeof ivhb>,
  path: ReturnType<typeof ivhb>,
  maxValue: number,
  message: string,
  decimals: number,
  datatype: ReturnType<typeof xsd> = xsd.decimal,
) {
  const propertyShape = rdf.blankNode();
  shapes.add(rdf.quad(shapeNode, RDF_TYPE, sh.NodeShape));
  shapes.add(rdf.quad(shapeNode, sh.targetClass, targetClass));
  shapes.add(rdf.quad(shapeNode, sh.property, propertyShape));
  shapes.add(rdf.quad(propertyShape, sh.path, path));
  shapes.add(rdf.quad(propertyShape, sh.maxInclusive, rdf.literal(maxValue.toFixed(decimals), datatype)));
  shapes.add(rdf.quad(propertyShape, sh.message, rdf.literal(message)));
}

/** One `sh:NodeShape` with a single `sh:minInclusive` property constraint —
 *  the "at least" counterpart to `addMaxInclusiveShape`, for a floor rather
 *  than a ceiling (Raumhöhen, Grenzabstand). */
function addMinInclusiveShape(
  shapes: DatasetCore,
  shapeNode: ReturnType<typeof ex>,
  targetClass: ReturnType<typeof ivhb>,
  path: ReturnType<typeof ivhb>,
  minValue: number,
  message: string,
  decimals: number,
  datatype: ReturnType<typeof xsd> = xsd.decimal,
) {
  const propertyShape = rdf.blankNode();
  shapes.add(rdf.quad(shapeNode, RDF_TYPE, sh.NodeShape));
  shapes.add(rdf.quad(shapeNode, sh.targetClass, targetClass));
  shapes.add(rdf.quad(shapeNode, sh.property, propertyShape));
  shapes.add(rdf.quad(propertyShape, sh.path, path));
  shapes.add(rdf.quad(propertyShape, sh.minInclusive, rdf.literal(minValue.toFixed(decimals), datatype)));
  shapes.add(rdf.quad(propertyShape, sh.message, rdf.literal(message)));
}

/** Builds the Ist-graph (`data`) and Soll-graph (`shapes`, the SHACL
 *  shapes) from a structured check input — exported so the Soll-Graph
 *  editor's "reset to generated" action can rebuild the original shapes
 *  without re-running `checkBaurechtCompliance`'s validation step. */
export function buildGraphs(input: BaurechtGraphInput): { data: DatasetCore; shapes: DatasetCore } {
  const data = rdf.dataset();
  const shapes = rdf.dataset();

  data.add(rdf.quad(GEBAEUDE, RDF_TYPE, ivhb.Gebaeude));
  data.add(
    rdf.quad(GEBAEUDE, ivhb.vollgeschossZahl, rdf.literal(String(input.vollgeschossZahl.ist), xsd.integer)),
  );
  addMaxInclusiveShape(
    shapes,
    ivhb.VollgeschosszahlShape,
    ivhb.Gebaeude,
    ivhb.vollgeschossZahl,
    input.vollgeschossZahl.soll,
    `Die Vollgeschosszahl darf ${input.vollgeschossZahl.soll} nicht überschreiten.`,
    0,
    xsd.integer,
  );

  if (input.gesamtHoehe) {
    data.add(rdf.quad(GEBAEUDE, ivhb.gesamtHoehe, rdf.literal(input.gesamtHoehe.ist.toFixed(2), xsd.decimal)));
    if (input.gesamtHoehe.soll !== undefined) {
      addMaxInclusiveShape(
        shapes,
        ivhb.GesamtHoeheShape,
        ivhb.Gebaeude,
        ivhb.gesamtHoehe,
        input.gesamtHoehe.soll,
        `Die Gesamthöhe darf ${input.gesamtHoehe.soll.toFixed(2)} m nicht überschreiten.`,
        2,
      );
    }
  }

  if (input.fassadenHoehe) {
    data.add(rdf.quad(GEBAEUDE, ivhb.fassadenHoehe, rdf.literal(input.fassadenHoehe.ist.toFixed(2), xsd.decimal)));
    if (input.fassadenHoehe.soll !== undefined) {
      addMaxInclusiveShape(
        shapes,
        ivhb.FassadenHoeheShape,
        ivhb.Gebaeude,
        ivhb.fassadenHoehe,
        input.fassadenHoehe.soll,
        `Die Fassadenhöhe darf ${input.fassadenHoehe.soll.toFixed(2)} m nicht überschreiten.`,
        2,
      );
    }
  }

  if (input.ausnuetzungsziffer) {
    data.add(rdf.quad(GRUNDSTUECK, RDF_TYPE, ivhb.Grundstueck));
    data.add(
      rdf.quad(GRUNDSTUECK, ivhb.Ausnuetzungsziffer, rdf.literal(input.ausnuetzungsziffer.ist.toFixed(2), xsd.decimal)),
    );
    if (input.ausnuetzungsziffer.soll !== undefined) {
      addMaxInclusiveShape(
        shapes,
        ivhb.AusnuetzungszifferShape,
        ivhb.Grundstueck,
        ivhb.Ausnuetzungsziffer,
        input.ausnuetzungsziffer.soll,
        `Die Ausnützungsziffer darf ${input.ausnuetzungsziffer.soll.toFixed(2)} nicht überschreiten.`,
        2,
      );
    }
  }

  if (input.baumassenziffer) {
    data.add(rdf.quad(GRUNDSTUECK, RDF_TYPE, ivhb.Grundstueck));
    data.add(rdf.quad(GRUNDSTUECK, ivhb.baumassenziffer, rdf.literal(input.baumassenziffer.ist.toFixed(2), xsd.decimal)));
    if (input.baumassenziffer.soll !== undefined) {
      addMaxInclusiveShape(
        shapes,
        ivhb.BaumassenzifferShape,
        ivhb.Grundstueck,
        ivhb.baumassenziffer,
        input.baumassenziffer.soll,
        `Die Baumassenziffer darf ${input.baumassenziffer.soll.toFixed(2)} m³/m² nicht überschreiten.`,
        2,
      );
    }
  }

  if (input.gebaeudeLaengeBreite) {
    data.add(
      rdf.quad(GEBAEUDE, ivhb.gebaeudeLaenge, rdf.literal(input.gebaeudeLaengeBreite.laenge.toFixed(2), xsd.decimal)),
    );
    data.add(
      rdf.quad(GEBAEUDE, ivhb.gebaeudeBreite, rdf.literal(input.gebaeudeLaengeBreite.breite.toFixed(2), xsd.decimal)),
    );
  }

  for (const raum of input.raeume) {
    const uri = roomUri(raum.guid);
    data.add(rdf.quad(uri, RDF_TYPE, bot.Space));
    data.add(rdf.quad(uri, ivhb.raumName, rdf.literal(raum.name)));
    data.add(rdf.quad(uri, ivhb.lichteHoehe, rdf.literal(raum.heightMeters.toFixed(2), xsd.decimal)));
  }
  if (input.raeume.length > 0) {
    addMinInclusiveShape(
      shapes,
      ivhb.LichteHoeheShape,
      bot.Space,
      ivhb.lichteHoehe,
      LICHTE_HOEHE_THRESHOLD_M,
      `Die lichte Höhe muss gemäss IVHB mindestens ${LICHTE_HOEHE_THRESHOLD_M.toFixed(2)} m betragen.`,
      2,
    );
  }

  if (input.grenzabstand) {
    const { hauptwohnseite, andereSeiten, grossSoll, kleinSoll } = input.grenzabstand;
    // No neighbor clears grossSoll at all: everyone stays classified as a
    // Hauptwohnseite CANDIDATE, checked against grossSoll — the bar none of
    // them reached — so the graph correctly shows every one of them failing,
    // instead of misrepresenting them as passing the (lower) kleinSoll bar.
    const hauptGroup = hauptwohnseite ? [hauptwohnseite] : andereSeiten;
    const andereGroup = hauptwohnseite ? andereSeiten : [];

    for (const nb of hauptGroup) {
      const uri = neighborUri(nb.neighborId);
      data.add(rdf.quad(uri, RDF_TYPE, ivhb.Hauptwohnseite));
      data.add(rdf.quad(uri, ivhb.grenzAbstand, rdf.literal(nb.distance.toFixed(2), xsd.decimal)));
    }
    for (const nb of andereGroup) {
      const uri = neighborUri(nb.neighborId);
      data.add(rdf.quad(uri, RDF_TYPE, ivhb.AndereGebaeudeseite));
      data.add(rdf.quad(uri, ivhb.grenzAbstand, rdf.literal(nb.distance.toFixed(2), xsd.decimal)));
    }
    if (hauptGroup.length > 0) {
      addMinInclusiveShape(
        shapes,
        ivhb.HauptwohnseiteShape,
        ivhb.Hauptwohnseite,
        ivhb.grenzAbstand,
        grossSoll,
        `Der grosse Grenzabstand zur Hauptwohnseite muss mindestens ${grossSoll.toFixed(2)} m betragen.`,
        2,
      );
    }
    if (andereGroup.length > 0) {
      addMinInclusiveShape(
        shapes,
        ivhb.AndereGebaeudeseiteShape,
        ivhb.AndereGebaeudeseite,
        ivhb.grenzAbstand,
        kleinSoll,
        `Der kleine Grenzabstand muss mindestens ${kleinSoll.toFixed(2)} m betragen.`,
        2,
      );
    }
  }

  return { data, shapes };
}

/**
 * Validates `data` (an Ist-graph) against `shapes` (a Soll-graph of SHACL
 * NodeShapes) and derives the same conformance flags / colored graph views
 * `checkBaurechtCompliance` returns. Conformance is the real validator's
 * verdict, read back off `report.results[].focusNode` — never a re-derived
 * comparison.
 *
 * Room and Grenzabstand-neighbor identities are read back out of `data`
 * itself (via the fixed `Raum_<guid>` / `Nachbar_<id>` subject-URI
 * convention `buildGraphs` uses — see `guidFromRoomUri`/
 * `neighborIdFromUri`) rather than taken from a caller-supplied list. That
 * makes this function usable standalone against just the two RDF datasets,
 * with no structured `BaurechtGraphInput` at hand — exactly the situation
 * the Soll-Graph editor is in: it only has the last check's `data`/`shapes`
 * datasets, and revalidates `data` against a user-edited `shapes`.
 */
export async function validateAgainstShapes(data: DatasetCore, shapes: DatasetCore): Promise<BaurechtComplianceResult> {
  const validator = new SHACLValidator(shapes, { factory: rdf });
  const report = await validator.validate(data);

  const roomGuidByUri = new Map<string, string>();
  const neighborIdByUri = new Map<string, string>();
  for (const quad of data) {
    if (quad.predicate.value !== RDF_TYPE.value) continue;
    const guid = guidFromRoomUri(quad.subject.value);
    if (guid !== null && quad.object.value === bot.Space.value) roomGuidByUri.set(quad.subject.value, guid);
    const neighborId = neighborIdFromUri(quad.subject.value);
    if (neighborId !== null && (quad.object.value === ivhb.Hauptwohnseite.value || quad.object.value === ivhb.AndereGebaeudeseite.value)) {
      neighborIdByUri.set(quad.subject.value, neighborId);
    }
  }

  let geschosszahlConforming = true;
  let ausnuetzungConforming: boolean | undefined =
    hasTriple(data, GRUNDSTUECK, ivhb.Ausnuetzungsziffer) && shapesReferencePath(shapes, ivhb.Ausnuetzungsziffer.value)
      ? true
      : undefined;
  let baumassenzifferConforming: boolean | undefined =
    hasTriple(data, GRUNDSTUECK, ivhb.baumassenziffer) && shapesReferencePath(shapes, ivhb.baumassenziffer.value)
      ? true
      : undefined;
  let gebaeudehoeheConforming: boolean | undefined =
    hasTriple(data, GEBAEUDE, ivhb.gesamtHoehe) && shapesReferencePath(shapes, ivhb.gesamtHoehe.value) ? true : undefined;
  let fassadenhoeheConforming: boolean | undefined =
    hasTriple(data, GEBAEUDE, ivhb.fassadenHoehe) && shapesReferencePath(shapes, ivhb.fassadenHoehe.value) ? true : undefined;
  const raumConformance = new Map<string, boolean>();
  for (const guid of roomGuidByUri.values()) raumConformance.set(guid, true);

  let grenzabstandConforming: boolean | undefined =
    neighborIdByUri.size > 0 && shapesReferencePath(shapes, ivhb.grenzAbstand.value) ? true : undefined;
  const grenzabstandDetails = new Map<string, boolean>();
  for (const neighborId of neighborIdByUri.values()) grenzabstandDetails.set(neighborId, true);

  for (const result of report.results) {
    const path = result.path?.value;
    const focusUri = result.focusNode?.value;
    if (path === ivhb.vollgeschossZahl.value) geschosszahlConforming = false;
    else if (path === ivhb.Ausnuetzungsziffer.value) ausnuetzungConforming = false;
    else if (path === ivhb.baumassenziffer.value) baumassenzifferConforming = false;
    else if (path === ivhb.gesamtHoehe.value) gebaeudehoeheConforming = false;
    else if (path === ivhb.fassadenHoehe.value) fassadenhoeheConforming = false;
    else if (path === ivhb.lichteHoehe.value) {
      const guid = focusUri ? roomGuidByUri.get(focusUri) : undefined;
      if (guid !== undefined) raumConformance.set(guid, false);
    } else if (path === ivhb.grenzAbstand.value) {
      grenzabstandConforming = false;
      const neighborId = focusUri ? neighborIdByUri.get(focusUri) : undefined;
      if (neighborId !== undefined) grenzabstandDetails.set(neighborId, false);
    }
  }

  // Color the checked *value* node for each property (not the shared
  // Gebaeude/Grundstueck subject node, which can carry two differently-
  // conforming properties at once — e.g. Geschosszahl violated but
  // Gebäudehöhe fine) by matching on the predicate, not the literal value.
  const dataGraphView = datasetToGraph(data);
  const statusByPath: Array<[string, boolean | undefined]> = [
    [ivhb.vollgeschossZahl.value, geschosszahlConforming],
    [ivhb.Ausnuetzungsziffer.value, ausnuetzungConforming],
    [ivhb.baumassenziffer.value, baumassenzifferConforming],
    [ivhb.gesamtHoehe.value, gebaeudehoeheConforming],
    [ivhb.fassadenHoehe.value, fassadenhoeheConforming],
  ];
  for (const edge of dataGraphView.edges) {
    const match = statusByPath.find(([path]) => edge.label === prefixedLabel(path));
    if (!match || match[1] === undefined) continue;
    const targetNode = dataGraphView.nodes.find((n) => n.id === edge.target);
    if (targetNode) targetNode.status = match[1] ? 'ok' : 'violation';
  }
  // Each room, and each Grenzabstand neighbor, has only one checked property
  // (lichteHoehe / grenzAbstand), so — unlike Gebaeude/Grundstueck above —
  // their own subject nodes can be colored directly without ambiguity.
  for (const node of dataGraphView.nodes) {
    const guid = roomGuidByUri.get(node.id);
    if (guid !== undefined) { node.status = raumConformance.get(guid) === false ? 'violation' : 'ok'; continue; }
    const neighborId = neighborIdByUri.get(node.id);
    if (neighborId !== undefined) node.status = grenzabstandDetails.get(neighborId) === false ? 'violation' : 'ok';
  }

  return {
    geschosszahlConforming,
    ausnuetzungConforming,
    baumassenzifferConforming,
    gebaeudehoeheConforming,
    fassadenhoeheConforming,
    raumConformance,
    grenzabstandConforming,
    grenzabstandDetails,
    dataTriples: toNTriples(data),
    shapeTriples: toNTriples(shapes),
    dataGraph: dataGraphView,
    shapeGraph: datasetToGraph(shapes),
    data,
    shapes,
  };
}

/** Builds the Ist/Soll RDF graphs for the checked building/plot and
 *  validates the Ist-graph against whichever SHACL shapes apply (one per
 *  criterion that carries a `soll` value). Thin wrapper around
 *  `buildGraphs` + `validateAgainstShapes` — kept as the normal entry
 *  point so existing callers (`useBaurechtCheck.ts`) don't need to change. */
export async function checkBaurechtCompliance(input: BaurechtGraphInput): Promise<BaurechtComplianceResult> {
  const { data, shapes } = buildGraphs(input);
  return validateAgainstShapes(data, shapes);
}
