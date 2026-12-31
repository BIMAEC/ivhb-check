/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Renders a real RDF graph (`RdfGraphData` — actual triples, converted by
 * `lib/rdf/graphLayout.ts`) as an interactive, draggable SVG node-link
 * diagram. Used by `BaurechtCheckGraphPanel` for both the Soll-graph (SHACL
 * shapes) and Ist-graph (checked data) — replaces the earlier
 * hand-positioned, illustrative SVGs with a layout computed from the data
 * itself.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { computeForceLayout, type RdfGraphData } from '@/lib/rdf/graphLayout';

const KIND_COLOR: Record<string, string> = {
  shape: '#818cf8',
  instance: '#818cf8',
  blank: '#94a3b8',
  literal: '#94a3b8',
};
const OK_COLOR = '#22c55e';
const VIOLATION_COLOR = '#ef4444';

function colorForNode(kind: string, status?: 'ok' | 'violation'): string {
  if (status === 'ok') return OK_COLOR;
  if (status === 'violation') return VIOLATION_COLOR;
  return KIND_COLOR[kind] ?? '#818cf8';
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function RdfGraphView({
  graph,
  width = 480,
  height = 240,
}: {
  graph: RdfGraphData;
  width?: number;
  height?: number;
}) {
  const layout = useMemo(() => computeForceLayout(graph, width, height), [graph, width, height]);
  const [positions, setPositions] = useState(layout);
  const draggingRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => setPositions(layout), [layout]);

  function toLocalPoint(e: React.PointerEvent) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerMove(e: React.PointerEvent) {
    const id = draggingRef.current;
    if (!id) return;
    const point = toLocalPoint(e);
    if (!point) return;
    setPositions((prev) => {
      const next = new Map(prev);
      next.set(id, point);
      return next;
    });
  }

  if (graph.nodes.length === 0) {
    return <p className="text-xs text-muted-foreground">Keine Triples.</p>;
  }

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label="RDF-Graph, gezeichnet aus den echten Triples"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="block touch-none select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerLeave={() => {
        draggingRef.current = null;
      }}
    >
      {graph.edges.map((edge) => {
        const s = positions.get(edge.source);
        const t = positions.get(edge.target);
        if (!s || !t) return null;
        const mx = (s.x + t.x) / 2;
        const my = (s.y + t.y) / 2;
        const edgeLength = Math.hypot(t.x - s.x, t.y - s.y);
        const label = truncate(edge.label, 20);
        // Below this length the label box is wider than the edge itself and
        // just collides with both endpoint nodes — worse than omitting it.
        const showLabel = edgeLength > 55;
        return (
          <g key={edge.id}>
            <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="currentColor" strokeOpacity={0.3} strokeWidth={1.2} />
            {showLabel && (
              <>
                <rect
                  x={mx - label.length * 2.6}
                  y={my - 8}
                  width={label.length * 5.2}
                  height={12}
                  fill="var(--popover, #fff)"
                  fillOpacity={0.85}
                />
                <text x={mx} y={my + 2} fontSize={8} fill="currentColor" fillOpacity={0.75} fontStyle="italic" textAnchor="middle">
                  {label}
                </text>
              </>
            )}
          </g>
        );
      })}

      {graph.nodes.map((node) => {
        const p = positions.get(node.id);
        if (!p) return null;
        const color = colorForNode(node.kind, node.status);

        const onPointerDown = (e: React.PointerEvent) => {
          e.stopPropagation();
          draggingRef.current = node.id;
        };

        if (node.kind === 'literal') {
          const w = Math.max(60, Math.min(140, node.label.length * 6 + 20));
          return (
            <g key={node.id} onPointerDown={onPointerDown} style={{ cursor: 'grab' }}>
              <rect x={p.x - w / 2} y={p.y - 14} width={w} height={28} rx={6} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={1.5} />
              <text x={p.x} y={p.y + 4} fontSize={10} fill="currentColor" textAnchor="middle" fontWeight={600}>
                {truncate(node.label, 26)}
              </text>
            </g>
          );
        }

        if (node.kind === 'blank') {
          return (
            <g key={node.id} onPointerDown={onPointerDown} style={{ cursor: 'grab' }}>
              <circle cx={p.x} cy={p.y} r={5} fill={color} fillOpacity={0.7} />
            </g>
          );
        }

        return (
          <g key={node.id} onPointerDown={onPointerDown} style={{ cursor: 'grab' }}>
            <circle cx={p.x} cy={p.y} r={24} fill={color} fillOpacity={0.85} stroke={color} strokeWidth={2} />
            {node.status && (
              <text x={p.x} y={p.y + 4} fontSize={11} fill="#ffffff" textAnchor="middle" fontWeight={600}>
                {node.status === 'ok' ? 'OK' : '⚠'}
              </text>
            )}
            {/* 32 chars, not 22: truncating "ivhb:VollgeschosszahlShape" down
                to "ivhb:Vollgeschosszahl…" chops exactly the "Shape" suffix
                that distinguishes it from the unrelated property node
                "ivhb:vollgeschossZahl" — a real, reported confusion, not a
                data bug (they really are two different, connected nodes). */}
            <text x={p.x} y={p.y - 30} fontSize={10} fill="currentColor" textAnchor="middle" fontWeight={500}>
              {truncate(node.label, 32)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
