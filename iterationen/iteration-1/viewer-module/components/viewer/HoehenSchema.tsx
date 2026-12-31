/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Side view of the heights: the building from the ground up with its storeys, the Gesamthöhe and the Fassadenhöhe
 * as marks against their limits, and the Kniestockhöhe at the floor of the Dachgeschoss. Green: limit kept,
 * red: exceeded. Heights are metres above the massgebendes Terrain; where the model cannot be tied to the terrain
 * they are metres above the model's ±0.00 (`bezug`).
 */

const RED = '#ef4444';
const GREEN = '#22c55e';
const NEUTRAL = '#818cf8';

export interface HoehenMarke {
  ist: number;
  soll?: number;
  conforming?: boolean;
}

export interface HoehenschemaDaten {
  gesamt?: HoehenMarke;
  fassade?: HoehenMarke;
  /** Kniestockhöhe of a Dachgeschoss, drawn from `boden` (floor of that storey) upward. */
  kniestock?: HoehenMarke & { boden: number };
  /** Floors of the storeys, metres, bottom to top. */
  geschosse: { name: string; boden: number; art: string; zaehlt: boolean }[];
  bezug: 'terrain' | 'modell';
}

const BREITE = 460;
const HOEHE_PX = 300;
const RAND_OBEN = 14;
const RAND_UNTEN = 10;
const HAUS_X0 = 150;
const HAUS_X1 = 270;

/** The metres the drawing spans: lowest storey floor (or 0) up to the highest mark, plus a little air. */
export function schemaBereich(daten: HoehenschemaDaten): { min: number; max: number } {
  const oben = [daten.gesamt?.ist, daten.gesamt?.soll, daten.fassade?.ist, daten.fassade?.soll, ...daten.geschosse.map((g) => g.boden)].filter(
    (v): v is number => v !== undefined && Number.isFinite(v),
  );
  const unten = daten.geschosse.map((g) => g.boden);
  return { min: Math.min(0, ...unten) - 0.3, max: Math.max(1, ...oben) + 0.8 };
}

const farbe = (m: HoehenMarke): string => (m.conforming === undefined ? NEUTRAL : m.conforming ? GREEN : RED);
const meter = (v: number): string => `${v.toFixed(2)} m`;

export function HoehenSchema({ daten }: { daten: HoehenschemaDaten }) {
  if (!daten.gesamt && !daten.fassade) return null;
  const { min, max } = schemaBereich(daten);
  const nutz = HOEHE_PX - RAND_OBEN - RAND_UNTEN;
  const y = (m: number) => RAND_OBEN + (max - m) * (nutz / (max - min));
  const dach = daten.gesamt?.ist ?? daten.fassade?.ist ?? 0;
  const boeden = [...daten.geschosse].sort((a, b) => a.boden - b.boden);

  const marke = (m: HoehenMarke, label: string, seite: 'links' | 'rechts') => {
    const c = farbe(m);
    const x0 = seite === 'links' ? 8 : HAUS_X1 + 6;
    const x1 = seite === 'links' ? HAUS_X0 - 6 : BREITE - 8;
    const yText = (v: number) => y(v) - 4;
    const anker = seite === 'links' ? 'start' : 'end';
    const xText = seite === 'links' ? x0 : x1;
    return (
      <g key={label}>
        {m.soll !== undefined && (
          <>
            <line x1={x0} x2={x1} y1={y(m.soll)} y2={y(m.soll)} stroke={c} strokeWidth="1.5" strokeDasharray="5 3" />
            <text x={xText} y={yText(m.soll)} textAnchor={anker} fontSize="10" fill={c}>
              zulässig {meter(m.soll)}
            </text>
          </>
        )}
        <line x1={x0} x2={x1} y1={y(m.ist)} y2={y(m.ist)} stroke={c} strokeWidth="2.5" />
        <circle cx={seite === 'links' ? x1 : x0} cy={y(m.ist)} r="3" fill={c} />
        <text
          x={xText}
          y={y(m.ist) + (m.soll !== undefined && m.soll > m.ist ? 13 : -4)}
          textAnchor={anker}
          fontSize="11"
          fontWeight="600"
          fill={c}
        >
          {label} {meter(m.ist)} {m.conforming === undefined ? '' : m.conforming ? '✓' : '✗'}
        </text>
      </g>
    );
  };

  return (
    <svg viewBox={`0 0 ${BREITE} ${HOEHE_PX}`} className="w-full max-w-xl rounded-md border bg-background" role="img" aria-label="Höhenschema">
      {/* terrain */}
      <line x1="0" x2={BREITE} y1={y(0)} y2={y(0)} className="stroke-foreground" strokeWidth="2" />
      <rect x="0" y={y(0)} width={BREITE} height={Math.max(0, HOEHE_PX - y(0))} className="fill-muted" fillOpacity="0.5" />
      <text x={BREITE / 2} y={y(0) + 12} textAnchor="middle" fontSize="10" className="fill-muted-foreground">
        {daten.bezug === 'terrain' ? 'massgebendes Terrain' : '±0.00 des Modells (Terrain nicht bestimmbar)'}
      </text>
      {/* building */}
      <rect x={HAUS_X0} y={y(dach)} width={HAUS_X1 - HAUS_X0} height={Math.max(0, y(Math.min(0, boeden[0]?.boden ?? 0)) - y(dach))} fill={NEUTRAL} fillOpacity="0.25" stroke={NEUTRAL} strokeWidth="1.5" />
      {boeden.map((g, i) => (
        <g key={`${g.name}${i}`}>
          <line x1={HAUS_X0} x2={HAUS_X1} y1={y(g.boden)} y2={y(g.boden)} stroke={NEUTRAL} strokeWidth="1" />
          <text x={(HAUS_X0 + HAUS_X1) / 2} y={y(g.boden) - 4} textAnchor="middle" fontSize="10" className={g.zaehlt ? 'fill-foreground' : 'fill-muted-foreground'}>
            {g.name} ({g.art}{g.zaehlt ? '' : ', zählt nicht'})
          </text>
        </g>
      ))}
      {/* Kniestock: bracket at the floor of the Dachgeschoss */}
      {daten.kniestock && (
        <g>
          <line x1={HAUS_X1 - 14} x2={HAUS_X1 - 14} y1={y(daten.kniestock.boden)} y2={y(daten.kniestock.boden + daten.kniestock.ist)} stroke={farbe(daten.kniestock)} strokeWidth="4" />
          {daten.kniestock.soll !== undefined && (
            <line x1={HAUS_X1 - 22} x2={HAUS_X1 - 6} y1={y(daten.kniestock.boden + daten.kniestock.soll)} y2={y(daten.kniestock.boden + daten.kniestock.soll)} stroke={farbe(daten.kniestock)} strokeWidth="1.5" strokeDasharray="3 2" />
          )}
          <text x={HAUS_X1 + 6} y={y(daten.kniestock.boden + daten.kniestock.ist / 2) + 3} fontSize="10" fontWeight="600" fill={farbe(daten.kniestock)}>
            Kniestock {meter(daten.kniestock.ist)}
            {daten.kniestock.soll !== undefined ? ` (≤ ${daten.kniestock.soll.toFixed(2)})` : ''}
            {daten.kniestock.conforming === undefined ? '' : daten.kniestock.conforming ? ' ✓' : ' ✗'}
          </text>
        </g>
      )}
      {daten.fassade && marke(daten.fassade, 'Fassadenhöhe', 'links')}
      {daten.gesamt && marke(daten.gesamt, 'Gesamthöhe', 'rechts')}
    </svg>
  );
}
