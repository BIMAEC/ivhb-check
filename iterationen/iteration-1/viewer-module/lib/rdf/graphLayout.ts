/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Converts a real RDF `DatasetCore` into a small node/edge graph, plus a
 * self-contained spring-embedder layout (no graph-viz dependency — these
 * compliance graphs are a few dozen nodes at most, well within what a
 * hand-rolled force simulation handles cleanly). Consumed by `RdfGraphView`
 * to render the *actual* Ist/Soll graphs (see `heightCompliance.ts` /
 * `baurechtCompliance.ts`), not an illustrative fixed diagram.
 */

import type { DatasetCore, Term } from '@rdfjs/types';

export type RdfNodeKind = 'shape' | 'instance' | 'blank' | 'literal';

export interface RdfGraphNode {
  id: string;
  label: string;
  kind: RdfNodeKind;
  /** Only set on `instance` nodes the compliance check evaluated — colors
   *  the node red/green in the view. Undefined = neutral (e.g. shape nodes,
   *  or an instance with no soll value to compare against). */
  status?: 'ok' | 'violation';
}

export interface RdfGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

export interface RdfGraphData {
  nodes: RdfGraphNode[];
  edges: RdfGraphEdge[];
}

const PREFIXES: Array<[string, string]> = [
  ['http://example.org/ivhb#', 'ivhb'],
  ['https://w3id.org/bot#', 'bot'],
  ['http://www.w3.org/ns/shacl#', 'sh'],
  ['http://www.w3.org/1999/02/22-rdf-syntax-ns#', 'rdf'],
  ['http://www.w3.org/2001/XMLSchema#', 'xsd'],
  ['http://www.w3.org/2000/01/rdf-schema#', 'rdfs'],
  ['http://www.w3.org/ns/prov#', 'prov'],
  ['urn:ifc:', 'ifc'],
  ['http://example.org/model#', ''],
];

/** Compact `prefix:localName` label for a URI, e.g. `ivhb:vollgeschossZahl` —
 *  exported so callers can match a graph edge's label back to a known
 *  predicate URI without duplicating the prefix table. */
export function prefixedLabel(uri: string): string {
  for (const [ns, prefix] of PREFIXES) {
    if (uri.startsWith(ns)) {
      const local = uri.slice(ns.length);
      return prefix ? `${prefix}:${local}` : local;
    }
  }
  const idx = Math.max(uri.lastIndexOf('#'), uri.lastIndexOf('/'));
  return idx >= 0 ? uri.slice(idx + 1) : uri;
}

function nodeIdFor(term: Term): string {
  return term.termType === 'BlankNode' ? `_:${term.value}` : term.value;
}

/** Nodes explicitly marked with a status (by the caller, after building the
 *  base graph) — see `heightCompliance.ts` / `baurechtCompliance.ts`. */
export function datasetToGraph(dataset: DatasetCore): RdfGraphData {
  const nodesById = new Map<string, RdfGraphNode>();
  const edges: RdfGraphEdge[] = [];
  let i = 0;

  function ensureNode(term: Term): string {
    const id = nodeIdFor(term);
    if (!nodesById.has(id)) {
      if (term.termType === 'Literal') {
        nodesById.set(id, { id, label: term.value, kind: 'literal' });
      } else if (term.termType === 'BlankNode') {
        nodesById.set(id, { id, label: '', kind: 'blank' });
      } else {
        const label = prefixedLabel(term.value);
        nodesById.set(id, { id, label, kind: label.endsWith('Shape') ? 'shape' : 'instance' });
      }
    }
    return id;
  }

  for (const quad of dataset) {
    const source = ensureNode(quad.subject);
    const target = ensureNode(quad.object);
    edges.push({ id: `e${i++}`, source, target, label: prefixedLabel(quad.predicate.value) });
  }

  return { nodes: [...nodesById.values()], edges };
}

/** Simple spring-embedder (Fruchterman-Reingold style): all-pairs repulsion,
 *  per-edge spring attraction, weak centering force. Deterministic (initial
 *  positions come from node index, not `Math.random`) so the same graph
 *  lays out the same way on every render. */
export function computeForceLayout(graph: RdfGraphData, width: number, height: number): Map<string, { x: number; y: number }> {
  interface P { x: number; y: number; vx: number; vy: number }
  const positions = new Map<string, P>();
  const n = graph.nodes.length || 1;

  graph.nodes.forEach((node, i) => {
    const angle = (i / n) * Math.PI * 2;
    const radius = Math.min(width, height) * 0.32;
    positions.set(node.id, {
      x: width / 2 + Math.cos(angle) * radius,
      y: height / 2 + Math.sin(angle) * radius,
      vx: 0,
      vy: 0,
    });
  });

  const REPULSION = 16000;
  const SPRING_LENGTH = 150;
  const SPRING_STRENGTH = 0.02;
  const CENTER_STRENGTH = 0.004;
  const DAMPING = 0.82;
  const ITERATIONS = 340;

  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (let i = 0; i < graph.nodes.length; i++) {
      const a = positions.get(graph.nodes[i].id)!;
      for (let j = i + 1; j < graph.nodes.length; j++) {
        const b = positions.get(graph.nodes[j].id)!;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distSq = Math.max(dx * dx + dy * dy, 1);
        const dist = Math.sqrt(distSq);
        const force = REPULSION / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
    }

    for (const edge of graph.edges) {
      const a = positions.get(edge.source);
      const b = positions.get(edge.target);
      if (!a || !b || edge.source === edge.target) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
      const force = (dist - SPRING_LENGTH) * SPRING_STRENGTH;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    // Padding keeps a node's own circle/box (not just its center point)
    // inside the canvas — without this, dense graphs push nodes past the
    // SVG edge where they get clipped and silently disappear.
    const padding = 46;
    for (const node of graph.nodes) {
      const p = positions.get(node.id)!;
      p.vx += (width / 2 - p.x) * CENTER_STRENGTH;
      p.vy += (height / 2 - p.y) * CENTER_STRENGTH;
      p.vx *= DAMPING;
      p.vy *= DAMPING;
      p.x = Math.min(width - padding, Math.max(padding, p.x + p.vx));
      p.y = Math.min(height - padding, Math.max(padding, p.y + p.vy));
    }
  }

  const result = new Map<string, { x: number; y: number }>();
  positions.forEach((p, id) => result.set(id, { x: p.x, y: p.y }));
  return result;
}

/** A canvas sized to the graph's node count, so a dense graph (e.g. three
 *  combined SHACL shapes) gets room instead of cramming into a fixed box —
 *  the fixed-size boxes this replaced are exactly why nodes were unreadable
 *  or landing outside the visible area. */
export function suggestCanvasSize(graph: RdfGraphData, minWidth = 520, minHeight = 260): { width: number; height: number } {
  const n = graph.nodes.length;
  const cell = 230;
  const width = Math.max(minWidth, Math.ceil(Math.sqrt(n)) * cell);
  const height = Math.max(minHeight, Math.ceil(n / Math.max(1, Math.round(width / cell))) * 170);
  return { width, height };
}
