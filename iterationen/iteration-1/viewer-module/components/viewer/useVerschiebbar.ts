/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Makes a fixed panel movable by dragging its title bar (pointer events: mouse, pen and touch).
 *
 * The panel keeps its CSS position until it is moved; from then on `left`/`top` are set from the drag. The position is
 * kept inside the window (at least `MIN_SICHTBAR_PX` of the title bar stay reachable), remembered in the browser
 * (best effort: storage may be blocked) and reset by a double click on the title bar.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

export interface Position {
  x: number;
  y: number;
}

/** So much of the panel must stay inside the window, px: the title bar can always be grabbed again. */
export const MIN_SICHTBAR_PX = 80;

/** Keeps a panel of `groesse` inside a window of `fenster`: at least `MIN_SICHTBAR_PX` of it visible on every side, the top edge never above the window. */
export function begrenzePosition(pos: Position, groesse: { breite: number; hoehe: number }, fenster: { breite: number; hoehe: number }): Position {
  const minX = MIN_SICHTBAR_PX - groesse.breite;
  const maxX = fenster.breite - MIN_SICHTBAR_PX;
  const maxY = fenster.hoehe - MIN_SICHTBAR_PX / 2;
  return {
    x: Math.round(Math.min(Math.max(pos.x, Math.min(minX, 0)), Math.max(maxX, 0))),
    y: Math.round(Math.min(Math.max(pos.y, 0), Math.max(maxY, 0))),
  };
}

function lese(schluessel: string): Position | null {
  try {
    const roh = localStorage.getItem(schluessel);
    if (!roh) return null;
    const p = JSON.parse(roh) as Partial<Position>;
    return typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
  } catch {
    return null;
  }
}

function schreibe(schluessel: string, pos: Position | null): void {
  try {
    if (pos) localStorage.setItem(schluessel, JSON.stringify(pos));
    else localStorage.removeItem(schluessel);
  } catch {
    // storage unavailable (private mode, blocked): the position then only lives until the page is closed
  }
}

export interface Verschiebbar {
  /** Goes on the panel element. */
  panelRef: React.RefObject<HTMLDivElement | null>;
  /** Inline style of the panel: empty until it was moved. */
  panelStyle: CSSProperties;
  /** Spread on the title bar. */
  griff: {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => void;
    onDoubleClick: (e: ReactPointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => void;
    style: CSSProperties;
    title: string;
  };
  /** Whether the panel was moved off its default place. */
  verschoben: boolean;
}

/** Elements inside the title bar that keep their own click: a drag never starts on them. */
const BEDIENELEMENTE = 'button, a, input, select, textarea, [role="button"]';

export function useVerschiebbar(schluessel: string): Verschiebbar {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<Position | null>(() => lese(schluessel));
  const zug = useRef<{ dx: number; dy: number; id: number } | null>(null);
  const [zieht, setZieht] = useState(false);

  const groesse = useCallback(() => {
    const r = panelRef.current?.getBoundingClientRect();
    return { breite: r?.width ?? 0, hoehe: r?.height ?? 0 };
  }, []);
  const fenster = () => ({ breite: window.innerWidth, hoehe: window.innerHeight });

  // A window that got smaller must not leave the panel outside.
  useEffect(() => {
    if (!pos) return;
    const anpassen = () => setPos((p) => (p ? begrenzePosition(p, groesse(), fenster()) : p));
    window.addEventListener('resize', anpassen);
    return () => window.removeEventListener('resize', anpassen);
  }, [pos, groesse]);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest(BEDIENELEMENTE)) return;
    const r = panelRef.current?.getBoundingClientRect();
    if (!r) return;
    zug.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setZieht(true);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const z = zug.current;
    if (!z || z.id !== e.pointerId) return;
    setPos(begrenzePosition({ x: e.clientX - z.dx, y: e.clientY - z.dy }, groesse(), fenster()));
  };
  const beenden = (e: ReactPointerEvent<HTMLElement>) => {
    const z = zug.current;
    if (!z || z.id !== e.pointerId) return;
    zug.current = null;
    setZieht(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setPos((p) => {
      schreibe(schluessel, p);
      return p;
    });
  };
  const onDoubleClick = (e: { target: EventTarget }) => {
    if ((e.target as HTMLElement).closest(BEDIENELEMENTE)) return;
    setPos(null);
    schreibe(schluessel, null);
  };

  return {
    panelRef,
    // `bottom`/`right` of the default place are dropped as soon as the panel has its own `left`/`top`.
    panelStyle: pos ? { left: pos.x, top: pos.y, bottom: 'auto', right: 'auto' } : {},
    griff: {
      onPointerDown,
      onPointerMove,
      onPointerUp: beenden,
      onPointerCancel: beenden,
      onDoubleClick,
      style: { cursor: zieht ? 'grabbing' : 'grab', touchAction: 'none', userSelect: 'none' },
      title: 'Zum Verschieben ziehen, Doppelklick setzt die Position zurück',
    },
    verschoben: pos !== null,
  };
}
