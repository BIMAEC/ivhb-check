/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Client for the Atlas / Squaretech IVHB API: address in, Soll-Graph out.
 *
 * What the API returns (verified against the live staging endpoint):
 *
 *   200  application/ld+json — the same document the "Direkt als JSON-LD"
 *        prompt asks the Atlas chat for: `@graph` with the SHACL shapes
 *        (`ivhb:VollgeschosszahlShape`, `…AusnuetzungszifferShape`,
 *        `…HauptwohnseiteShape`, `…AndereGebaeudeseiteShape`; a shape is simply
 *        absent when the zone has no such limit) plus an `ivhb:Eingabedaten`
 *        node (`adresse`, `grundstuecksflaeche`, `untergeschossAngerechnet`).
 *        Takes ~40 s. Diagnostics in `X-Prompt-Version` / `X-Request-Id`.
 *   404  `{"detail":"Address could not be resolved"}`
 *   401  `{"detail":"Missing X-API-Key header"}` (or invalid key)
 *   400/422  body not parseable / `address` missing
 *
 * The browser cannot call the upstream directly (no CORS, preflight rejects
 * `X-API-Key`), so the call goes through the same-origin relay
 * `/api/atlas-ivhb` (`server/sources/atlas-ivhb-relay.ts`).
 *
 * Because the document has the same shape as a pasted bot answer, it feeds
 * the existing Soll-Graph path unchanged (`parseShapesAutoDetect` →
 * `runBaurechtCheck(..., customShapes)`); this module only fetches and
 * sanity-checks it.
 */

export const ATLAS_IVHB_RELAY_PATH = '/api/atlas-ivhb';
const API_KEY_STORAGE_KEY = 'ifc-lite.atlasIvhbApiKey';
/** Client-side ceiling; the relay's own upstream timeout is slightly lower. */
const DEFAULT_TIMEOUT_MS = 125_000;

export type AtlasIvhbErrorKind =
  | 'not-found'
  | 'unauthorized'
  | 'bad-request'
  | 'timeout'
  | 'cancelled'
  | 'network'
  | 'upstream'
  | 'invalid-response';

export class AtlasIvhbError extends Error {
  constructor(
    readonly kind: AtlasIvhbErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AtlasIvhbError';
  }
}

export interface AtlasSollGraph {
  /** The address as sent. */
  readonly address: string;
  /** Pretty-printed JSON-LD, ready for the Soll-Graph field. */
  readonly jsonLd: string;
  readonly promptVersion?: string;
  readonly requestId?: string;
  readonly durationMs: number;
}

export interface FetchAtlasSollGraphOptions {
  readonly apiKey?: string;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly relayPath?: string;
}

function detailOf(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const o = body as { detail?: unknown; error?: unknown };
  const d = o.detail ?? o.error;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) {
    return d
      .map((e) => (e && typeof e === 'object' && 'msg' in e ? String((e as { msg: unknown }).msg) : null))
      .filter((m): m is string => m !== null)
      .join('; ') || null;
  }
  return null;
}

export async function fetchAtlasSollGraph(
  address: string,
  options: FetchAtlasSollGraphOptions = {},
): Promise<AtlasSollGraph> {
  const trimmed = address.trim();
  if (trimmed.length < 3) throw new AtlasIvhbError('bad-request', 'Bitte eine Adresse eingeben (z. B. «Im Boden 3, 8353 Elgg»).');

  // An already-aborted signal never fires its 'abort' event, so check it here.
  if (options.signal?.aborted) throw new AtlasIvhbError('cancelled', 'Abfrage abgebrochen.');

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  const started = Date.now();
  try {
    const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/ld+json, application/json' };
    if (options.apiKey?.trim()) headers['x-api-key'] = options.apiKey.trim();

    let response: Response;
    try {
      response = await fetchImpl(options.relayPath ?? ATLAS_IVHB_RELAY_PATH, {
        method: 'POST',
        headers,
        body: JSON.stringify({ address: trimmed }),
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOut) throw new AtlasIvhbError('timeout', 'Atlas hat nicht rechtzeitig geantwortet (Zeitlimit).');
      if (options.signal?.aborted) throw new AtlasIvhbError('cancelled', 'Abfrage abgebrochen.');
      throw new AtlasIvhbError('network', `Atlas-API nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
    }

    const text = await response.text();
    const durationMs = Date.now() - started;

    if (!response.ok) {
      let detail: string | null = null;
      try {
        detail = detailOf(JSON.parse(text));
      } catch {
        // non-JSON error body
      }
      const status = response.status;
      if (status === 404) {
        throw new AtlasIvhbError('not-found', 'Atlas konnte diese Adresse nicht auflösen. Schreibweise/Hausnummer prüfen.', status);
      }
      if (status === 401 || status === 403) {
        throw new AtlasIvhbError('unauthorized', detail ?? 'API-Key fehlt oder ist ungültig.', status);
      }
      if (status === 400 || status === 413 || status === 422) {
        throw new AtlasIvhbError('bad-request', detail ?? 'Ungültige Anfrage.', status);
      }
      if (status === 504) throw new AtlasIvhbError('timeout', detail ?? 'Atlas hat nicht rechtzeitig geantwortet.', status);
      throw new AtlasIvhbError('upstream', `Atlas-API Fehler (HTTP ${status})${detail ? `: ${detail}` : ''}`, status);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new AtlasIvhbError('invalid-response', 'Antwort der Atlas-API ist kein gültiges JSON.', response.status);
    }
    const graph = (parsed as { '@graph'?: unknown } | null)?.['@graph'];
    if (!Array.isArray(graph)) {
      throw new AtlasIvhbError('invalid-response', 'Antwort der Atlas-API enthält keinen @graph.', response.status);
    }

    return {
      address: trimmed,
      jsonLd: JSON.stringify(parsed, null, 2),
      promptVersion: response.headers.get('x-prompt-version') ?? undefined,
      requestId: response.headers.get('x-request-id') ?? undefined,
      durationMs,
    };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** One-line German summary of what an Atlas Soll-Graph contains, for the UI. */
export function describeSollGraph(jsonLd: string): string {
  let doc: { '@graph'?: unknown };
  try {
    doc = JSON.parse(jsonLd);
  } catch {
    return '';
  }
  const graph = Array.isArray(doc['@graph']) ? (doc['@graph'] as Record<string, unknown>[]) : [];
  const parts: string[] = [];
  const num = (id: string, key: string): unknown => {
    const node = graph.find((n) => String(n['@id'] ?? '').replace(/^ivhb:/, '') === id);
    const prop = node?.['sh:property'] as Record<string, unknown> | undefined;
    return prop?.[key];
  };
  const vg = num('VollgeschosszahlShape', 'sh:maxInclusive');
  const fh = num('FassadenHoeheShape', 'sh:maxInclusive');
  const gh = num('GesamtHoeheShape', 'sh:maxInclusive');
  const az = num('AusnuetzungszifferShape', 'sh:maxInclusive');
  const bmz = num('BaumassenzifferShape', 'sh:maxInclusive');
  const gr = num('HauptwohnseiteShape', 'sh:minInclusive');
  const kl = num('AndereGebaeudeseiteShape', 'sh:minInclusive');
  if (vg !== undefined) parts.push(`Vollgeschosse ≤ ${vg}`);
  if (gh !== undefined) parts.push(`Gesamthöhe ≤ ${gh} m`);
  if (fh !== undefined) parts.push(`Fassadenhöhe ≤ ${fh} m`);
  const kn = num('KniestockHoeheShape', 'sh:maxInclusive');
  const dg = num('DachgeschosszahlShape', 'sh:maxInclusive');
  const ag = num('AttikageschosszahlShape', 'sh:maxInclusive');
  const ug = num('UntergeschosszahlShape', 'sh:maxInclusive');
  if (kn !== undefined) parts.push(`Kniestock ≤ ${kn} m`);
  if (dg !== undefined) parts.push(`Dachgeschosse ≤ ${dg}`);
  if (ag !== undefined) parts.push(`Attikageschosse ≤ ${ag}`);
  if (ug !== undefined) parts.push(`Untergeschosse ≤ ${ug}`);
  if (az !== undefined) parts.push(`AZ ≤ ${az}`);
  if (bmz !== undefined) parts.push(`BMZ ≤ ${bmz}`);
  if (gr !== undefined || kl !== undefined) parts.push(`Grenzabstand ≥ ${gr ?? '–'} / ${kl ?? '–'} m`);
  const aux = graph.find((n) => String(n['@id'] ?? '').replace(/^ivhb:/, '') === 'Eingabedaten');
  const area = aux?.['ivhb:grundstuecksflaeche'];
  if (typeof area === 'number') parts.push(`Fläche ${area} m²`);
  if (parts.length === 0) return 'Keine Grenzwerte geliefert.';
  return parts.join(' · ');
}

export function loadAtlasApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveAtlasApiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(API_KEY_STORAGE_KEY, key.trim());
    else localStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    // storage unavailable (private mode etc.) — the key then only lives in component state
  }
}
