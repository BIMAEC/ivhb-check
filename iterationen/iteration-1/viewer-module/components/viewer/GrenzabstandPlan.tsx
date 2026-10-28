/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Site plan of the Grenzabstand: target parcel, the neighbours that touch it, the building footprint and one
 * measuring line per neighbour (green: limit kept, red: too small), each with its distance and limit. North is up.
 */

import type { Pt } from '@/lib/geo/grenzabstand-geometry';

const RED = '#ef4444';
const GREEN = '#22c55e';

export interface GrenzabstandPlanDaten {
  /** Building footprint (convex hull), LV95. */
  gebaeude: Pt[];
  /** Outline of the target parcel, LV95. */
  eigene: Pt[];
  nachbarn: { id: string; label: string; ring: Pt[] }[];
  linien: { neighborId: string; von: Pt; nach: Pt; laenge: number; soll: number; ok: boolean; haupt: boolean }[];
  /** Baulinien near the building (orange; red where the building reaches over them). */
  baulinien?: { punkte: Pt[]; verletzt: boolean; abstand: number; kategorie?: string }[];
}

const BREITE = 640;
/** Metres around the target parcel shown in the plan. */
const RAND_M = 8;
/** Vertices of a Baulinie this near (m) to the parcel and building widen the map. */
const BAULINIE_REICHWEITE_M = 25;
const ORANGE = '#f97316';
/** Colours of the lines by category; a violated one is red. Baulinie orange, forest violet, water cyan. */
const LINIENFARBE: Record<string, string> = {
  baulinie: ORANGE,
  wald: '#a855f7',
  waldgrenze: '#7e22ce',
  gewaesser: '#06b6d4',
  gewaesserraum: '#0891b2',
};

/** The part of the map shown: the target parcel (and what the lines reach) plus a margin. */
export function planAusschnitt(daten: GrenzabstandPlanDaten): { minE: number; maxE: number; minN: number; maxN: number } {
  const kern: Pt[] = [...daten.eigene, ...daten.gebaeude];
  const kernE = kern.map((p) => p[0]);
  const kernN = kern.map((p) => p[1]);
  const nah = (p: Pt) =>
    p[0] >= Math.min(...kernE) - BAULINIE_REICHWEITE_M &&
    p[0] <= Math.max(...kernE) + BAULINIE_REICHWEITE_M &&
    p[1] >= Math.min(...kernN) - BAULINIE_REICHWEITE_M &&
    p[1] <= Math.max(...kernN) + BAULINIE_REICHWEITE_M;
  const punkte: Pt[] = [
    ...kern,
    ...daten.linien.flatMap((l) => [l.von, l.nach]),
    ...(daten.baulinien ?? []).flatMap((b) => b.punkte.filter(nah)),
  ];
  const es = punkte.map((p) => p[0]);
  const ns = punkte.map((p) => p[1]);
  return { minE: Math.min(...es) - RAND_M, maxE: Math.max(...es) + RAND_M, minN: Math.min(...ns) - RAND_M, maxN: Math.max(...ns) + RAND_M };
}

function schwerpunkt(ring: Pt[]): Pt {
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
}

export function GrenzabstandPlan({ daten }: { daten: GrenzabstandPlanDaten }) {
  if (daten.gebaeude.length < 3) return null;
  const a = planAusschnitt(daten);
  const massstab = BREITE / (a.maxE - a.minE);
  const hoehe = Math.max(80, (a.maxN - a.minN) * massstab);
  const x = (e: number) => (e - a.minE) * massstab;
  const y = (n: number) => (a.maxN - n) * massstab;
  const pfad = (ring: Pt[]) => `${ring.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')} Z`;
  const innen = (p: Pt) => p[0] >= a.minE && p[0] <= a.maxE && p[1] >= a.minN && p[1] <= a.maxN;

  return (
    <svg
      viewBox={`0 0 ${BREITE} ${hoehe.toFixed(0)}`}
      className="w-full rounded-md border bg-background"
      role="img"
      aria-label="Lageplan Grenzabstand"
    >
      <defs>
        <clipPath id="grenzabstand-plan-clip">
          <rect x="0" y="0" width={BREITE} height={hoehe} />
        </clipPath>
      </defs>
      <g clipPath="url(#grenzabstand-plan-clip)">
        {daten.nachbarn.map((nb) => {
          const mitte = schwerpunkt(nb.ring);
          return (
            <g key={nb.id}>
              <path d={pfad(nb.ring)} className="fill-muted stroke-muted-foreground" strokeWidth="1" fillOpacity="0.5" />
              {innen(mitte) && (
                <text x={x(mitte[0])} y={y(mitte[1])} textAnchor="middle" className="fill-muted-foreground" fontSize="11">
                  {nb.label}
                </text>
              )}
            </g>
          );
        })}
        {(daten.baulinien ?? []).map((b, i) => (
          <polyline
            key={`bl${i}`}
            points={b.punkte.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')}
            fill="none"
            stroke={b.verletzt ? RED : (LINIENFARBE[b.kategorie ?? ''] ?? ORANGE)}
            strokeWidth={b.verletzt ? 3 : 2}
            strokeDasharray="10 4 2 4"
          />
        ))}
        {daten.eigene.length >= 3 && (
          <path d={pfad(daten.eigene)} fill="none" className="stroke-foreground" strokeWidth="2" strokeDasharray="6 3" />
        )}
        <path d={pfad(daten.gebaeude)} fill="#818cf8" fillOpacity="0.35" stroke="#818cf8" strokeWidth="1.5" />
        {daten.linien.map((l) => {
          const farbe = l.ok ? GREEN : RED;
          const mx = (x(l.von[0]) + x(l.nach[0])) / 2;
          const my = (y(l.von[1]) + y(l.nach[1])) / 2;
          const text = `${l.haupt ? 'Hauptwohnseite ' : ''}${l.laenge.toFixed(2)} m ${l.ok ? `(≥ ${l.soll.toFixed(2)})` : `✗ (< ${l.soll.toFixed(2)})`}`;
          return (
            <g key={l.neighborId}>
              <line x1={x(l.von[0])} y1={y(l.von[1])} x2={x(l.nach[0])} y2={y(l.nach[1])} stroke={farbe} strokeWidth={l.ok ? 2 : 3} />
              <circle cx={x(l.von[0])} cy={y(l.von[1])} r="3" fill={farbe} />
              <circle cx={x(l.nach[0])} cy={y(l.nach[1])} r="3" fill={farbe} />
              <text
                x={mx}
                y={my - 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight={l.ok ? 500 : 700}
                fill={farbe}
                stroke="var(--background, #fff)"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {text}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
