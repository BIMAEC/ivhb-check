/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Two requests to the Atlas API, one answer: the Atlas chat takes at most about 10 000 characters per message, so the
 * app asks the core limits first and the remaining ones second (`buildTriplesPrompt(…, teil)`), at the same time, and
 * joins both JSON-LD answers into the one Soll-Graph the check reads.
 *
 * The first request decides: if it fails the whole query fails. A failing or unreadable second request costs only the
 * limits it carries; the check goes on with the first and says so.
 */

import { AtlasIvhbError, fetchAtlasSollGraph, type FetchAtlasSollGraphOptions } from './ivhbApi';

type Knoten = Record<string, unknown>;

const ohnePrefix = (id: unknown): string => String(id ?? '').replace(/^ivhb:/, '');

function graphVon(dokument: unknown): Knoten[] | undefined {
  const graph = (dokument as { '@graph'?: unknown } | null)?.['@graph'];
  return Array.isArray(graph) ? (graph as Knoten[]) : undefined;
}

const leer = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/** The `ivhb:Eingabedaten` of two answers in one: the first non-empty value of each field; reasons and legal bases are joined. */
function verbindeEingabedaten(a: Knoten, b: Knoten): Knoten {
  const out: Knoten = { ...a };
  for (const [schluessel, wert] of Object.entries(b)) {
    if (leer(wert)) continue;
    const bisher = out[schluessel];
    if (leer(bisher)) {
      out[schluessel] = wert;
      continue;
    }
    if (schluessel === 'ivhb:ohneGrenzwert' || schluessel === 'ivhb:rechtsgrundlage') {
      const x = String(bisher).trim().replace(/[;\s]+$/, '');
      const y = String(wert).trim();
      if (y !== '' && !x.includes(y)) out[schluessel] = `${x}; ${y}`;
    }
  }
  return out;
}

/**
 * Joins JSON-LD answers (each `{"@context", "@graph": […]}`) into one document: shapes by their `@id` (the first one wins),
 * `ivhb:Eingabedaten` field by field. Returns `undefined` when an answer is not such a document.
 */
export function verbindeAntworten(antworten: readonly string[]): string | undefined {
  const dokumente: unknown[] = [];
  for (const text of antworten) {
    try {
      dokumente.push(JSON.parse(text));
    } catch {
      return undefined;
    }
  }
  const graphen = dokumente.map(graphVon);
  if (graphen.some((g) => g === undefined)) return undefined;
  const kontext = (dokumente[0] as { '@context'?: unknown })['@context'];
  const knoten = new Map<string, Knoten>();
  for (const graph of graphen as Knoten[][]) {
    for (const k of graph) {
      const id = ohnePrefix(k['@id']);
      const bisher = knoten.get(id);
      if (!bisher) knoten.set(id, k);
      else if (id === 'Eingabedaten') knoten.set(id, verbindeEingabedaten(bisher, k));
    }
  }
  return JSON.stringify({ ...(kontext ? { '@context': kontext } : {}), '@graph': [...knoten.values()] }, null, 2);
}

export interface AtlasZweiteiligErgebnis {
  address: string;
  /** The joined JSON-LD, or the first answer as it is where the second could not be joined. */
  jsonLd: string;
  promptVersion?: string;
  requestId?: string;
  durationMs: number;
  /** German notes on what the second request did not deliver; empty where both did. */
  warnungen: string[];
  /** `true` where both answers are in `jsonLd`. */
  vollstaendig: boolean;
}

export type FetchEinzeln = typeof fetchAtlasSollGraph;

/**
 * Asks the API with each prompt of `prompts` at the same time and joins the answers. A single prompt behaves like a
 * plain query.
 */
export async function fetchAtlasZweiteilig(
  address: string,
  prompts: readonly string[],
  options: Omit<FetchAtlasSollGraphOptions, 'prompt'> = {},
  fetchEinzeln: FetchEinzeln = fetchAtlasSollGraph,
): Promise<AtlasZweiteiligErgebnis> {
  if (prompts.length === 0) throw new AtlasIvhbError('bad-request', 'Kein Prompt für die Abfrage.');
  const started = Date.now();
  const ergebnisse = await Promise.allSettled(prompts.map((prompt) => fetchEinzeln(address, { ...options, prompt })));
  const erstes = ergebnisse[0];
  if (erstes.status === 'rejected') throw erstes.reason;
  const warnungen: string[] = [];
  const antworten = [erstes.value.jsonLd];
  ergebnisse.slice(1).forEach((r, i) => {
    const nr = i + 2;
    if (r.status === 'rejected') {
      if (r.reason instanceof AtlasIvhbError && r.reason.kind === 'cancelled') throw r.reason;
      warnungen.push(`Teil ${nr} der Abfrage fehlgeschlagen (${r.reason instanceof Error ? r.reason.message : 'unbekannt'}): die weiteren Grenzwerte fehlen.`);
    } else {
      antworten.push(r.value.jsonLd);
    }
  });
  let jsonLd = erstes.value.jsonLd;
  let vollstaendig = antworten.length === prompts.length;
  if (antworten.length > 1) {
    const verbunden = verbindeAntworten(antworten);
    if (verbunden) {
      jsonLd = verbunden;
    } else {
      vollstaendig = false;
      warnungen.push('Die Antworten der weiteren Teile liessen sich nicht mit der ersten verbinden (kein gültiges JSON-LD): es gilt nur der erste Teil.');
    }
  }
  return {
    address: erstes.value.address,
    jsonLd,
    promptVersion: erstes.value.promptVersion,
    requestId: erstes.value.requestId,
    durationMs: Date.now() - started,
    warnungen,
    vollstaendig,
  };
}
