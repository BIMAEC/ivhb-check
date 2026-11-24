/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check ordered like the IVHB (Anhang 1, chapters 1 to 8). Each chapter folds open; each point shows
 * the verdict and the measured value against the limit, and a «Kontrolle» with a drawing of the measurement (plan, section,
 * sketch); for Länge, Breite and the heights also a dimension line in the 3D view. Data: `lib/ivhb/ivhbGliederung.ts`.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Eye, RotateCcw, Ruler } from 'lucide-react';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { useViewerStore } from '@/store';
import { gatherModelStores } from '@/hooks/gatherModelStores';
import { listBuildings } from '@/hooks/baurechtBuildings';
import { collectFootprintPoints2D, findHighestPoint } from '@/utils/viewportUtils';
import { bestimmeBezugsebene, fassadenAnFlucht, FOOTPRINT_EXCLUDE_TYPES } from '@/lib/geo/gebaeudeMessung';
import { computeFacadeTops } from '@/lib/geo/fassadenhoehe';
import type { DachMesh } from '@/lib/geo/kniestock';
import { fassadenfluchtRing, kanteAnEcke, laengeBreiteLinien } from '@/lib/ivhb/masslinien';
import { baueIvhbGliederung, type IvhbKapitel, type IvhbPunkt, type Kontrolle, type MasslinieArt } from '@/lib/ivhb/ivhbGliederung';
import { skizzeAlsSvg } from '@/lib/ivhb/ivhbSkizzen';
import type { Urteil } from '@/lib/rdf/klartext';
import { URTEIL_TEXT } from '@/lib/rdf/klartext';
import { GrenzabstandPlan } from './GrenzabstandPlan';
import { HoehenSchema } from './HoehenSchema';

const FARBE: Record<Urteil, string> = { ok: '#16a34a', verletzt: '#dc2626', knapp: '#d97706', offen: '#6b7280' };
const SYMBOL: Record<Urteil, string> = { ok: '✓', verletzt: '✗', knapp: '≈', offen: '–' };

function Urteilspunkt({ urteil }: { urteil: Urteil }) {
  return (
    <span
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
      style={{ background: FARBE[urteil] }}
      title={URTEIL_TEXT[urteil]}
    >
      {SYMBOL[urteil]}
    </span>
  );
}

const MASSLINIE_ID = 'ivhb-masslinie';

/**
 * Axonometric view onto the whole building: the viewer's isometric pose (from the south-east above), fitted to the
 * building with some air around it. The elements stay as they are: nothing ghosted, nothing coloured. (The parallel
 * projection of the viewer cuts the roof off for this model, so the perspective is kept.)
 */
function axonometrie(meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> }>) {
  const state = useViewerStore.getState();
  state.setGhostExceptEntities(null);
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const m of meshes) {
    if (m.ifcType && FOOTPRINT_EXCLUDE_TYPES.has(m.ifcType)) continue;
    const o = m.origin ?? [0, 0, 0];
    for (let i = 0; i + 2 < m.positions.length; i += 3) {
      const x = m.positions[i] + o[0], y = m.positions[i + 1] + o[1], z = m.positions[i + 2] + o[2];
      if (!Number.isFinite(x + y + z)) continue;
      min.x = Math.min(min.x, x); max.x = Math.max(max.x, x);
      min.y = Math.min(min.y, y); max.y = Math.max(max.y, y);
      min.z = Math.min(min.z, z); max.z = Math.max(max.z, z);
    }
  }
  if (!Number.isFinite(min.x)) return;
  const luft = 0.2 * Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
  state.cameraCallbacks.frameClashRegion?.(
    { x: min.x - luft, y: min.y - luft, z: min.z - luft },
    { x: max.x + luft, y: max.y + luft, z: max.z + luft },
  );
}

type Punkt3 = { x: number; y: number; z: number };

const NAME: Record<MasslinieArt, string> = {
  laenge: 'Länge',
  breite: 'Breite',
  gesamthoehe: 'Gesamthöhe',
  fassadenhoehe: 'Fassadenhöhe traufseitig',
  giebelhoehe: 'Fassadenhöhe giebelseitig',
  lichteHoehe: 'Lichte Höhe',
};

/**
 * Draws the dimension line of a point into the 3D view with the viewer's measure tool, after turning the view to 45° onto
 * the two front facades. Länge and Breite: the sides of the smallest rectangle around the Fassadenflucht, on the front
 * edges. Heights: a vertical line exactly as long as the check measured it, from the measured top down to the terrain
 * (Gesamthöhe at the highest point, Fassadenhöhe in the middle of the front facade with the measured top), lichte Höhe from
 * the floor of the deciding room upward.
 */
async function zeigeMasslinie(p: IvhbPunkt): Promise<string> {
  const art = p.masslinie;
  if (!art) return '';
  const state = useViewerStore.getState();
  const model = [...state.models.values()][0];
  const alle = model?.geometryResult?.meshes ?? [];
  if (alle.length === 0) return 'Keine Geometrie geladen.';
  const store = gatherModelStores(state)[0]?.store;
  const haus = store?.spatialHierarchy ? listBuildings(store.spatialHierarchy.project)[0] : undefined;
  const eigene = haus ? alle.filter((m) => haus.elementIds.has(m.expressId)) : [];
  const meshes = eigene.length > 0 ? eigene : alle;
  // ±0.00 as in the check (the IFC origin, the usual case): the footprint is taken above it, the line is drawn on it.
  const koord = model?.geometryResult?.coordinateInfo;
  const hierarchie = store?.spatialHierarchy;
  const geschosse = (store?.getEntitiesByType('IfcBuildingStorey') ?? []).map((e) => ({
    elevation: hierarchie?.storeyElevations.get(e.expressId) ?? 0,
    elementIds: hierarchie?.getStoreyElements(e.expressId) ?? [],
  }));
  const bodenY = bestimmeBezugsebene({
    nullpunktRenderY: -((koord?.wasmRtcOffset?.z ?? 0) + (koord?.originShift?.y ?? 0)),
    storeys: geschosse,
    meshes: alle,
  }).renderY;
  // Measured on the Fassadenflucht as in the check: roof overhangs and Vorsprünge are not part of Länge and Breite.
  const geschosseDesHauses = (store?.getEntitiesByType('IfcBuildingStorey') ?? []).filter((e) => !haus || haus.storeyIds.has(e.expressId));
  const oberstes = geschosseDesHauses.reduce((mx, e) => Math.max(mx, hierarchie?.storeyElevations.get(e.expressId) ?? -Infinity), -Infinity);
  const ring = fassadenfluchtRing(meshes, bodenY, oberstes, collectFootprintPoints2D(meshes, FOOTPRINT_EXCLUDE_TYPES, bodenY));
  const y = bodenY + 0.05;
  const linien = laengeBreiteLinien(ring, y);
  if (!linien) return 'Kein Grundriss gefunden.';

  // ── The view: axonometric onto the whole building, 45° to the two front facades, the short side to the left. ──
  axonometrie(meshes);
  const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await warte(1100);
  const kamera = useViewerStore.getState().cameraCallbacks;
  const projekt = kamera.projectToScreen;
  // Front corner: the one lowest on the screen (nearest to the viewer). Its two sides are the front edges.
  const vordereKante = (a: 'laenge' | 'breite') => {
    let vorn = 0;
    let tiefstes = -Infinity;
    linien.ecken.forEach((e, i) => {
      const sp = projekt?.({ x: e[0], y, z: e[1] });
      if (sp && sp.y > tiefstes) { tiefstes = sp.y; vorn = i; }
    });
    return kanteAnEcke(linien, vorn, a, y);
  };
  // 45° to both facades: turn round the building until the long and the short side slant equally on the screen (each side,
  // per metre, runs the same distance sideways). Measured on the screen, so no knowledge of the camera is needed.
  const [c0, c1, , c3] = linien.ecken;
  const laenge = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
  const breite = Math.hypot(c3[0] - c0[0], c3[1] - c0[1]);
  const winkel = (): number | null => {
    const p0 = projekt?.({ x: c0[0], y, z: c0[1] });
    const p1 = projekt?.({ x: c1[0], y, z: c1[1] });
    const p3 = projekt?.({ x: c3[0], y, z: c3[1] });
    if (!p0 || !p1 || !p3) return null;
    return (Math.atan2((p1.x - p0.x) / laenge, (p3.x - p0.x) / breite) * 180) / Math.PI;
  };
  const abweichung = (w: number) => w - (Math.round((w - 45) / 90) * 90 + 45); // to the nearest of the four diagonal views
  // The camera turn is immediate with `orbit` (the 90° buttons of the viewer animate, and measuring during the animation
  // put the line on the wrong side). A test turn gives the degrees per pixel, sign included.
  let w = winkel();
  let gradProPixel = 0;
  if (projekt && kamera.orbit && w !== null) {
    kamera.orbit(30, 0);
    await warte(250);
    const w1 = winkel();
    gradProPixel = w1 !== null ? ((w1 - w + 540) % 360 - 180) / 30 : 0;
    w = w1;
  }
  const drehe = async (grad: number) => {
    kamera.orbit?.(grad / gradProPixel, 0);
    await warte(250);
    w = winkel();
  };
  if (Math.abs(gradProPixel) > 1e-3) {
    for (let i = 0; i < 6 && w !== null && Math.abs(abweichung(w)) > 1.5; i++) await drehe(-abweichung(w));
    // Of the four diagonal views take the one where the short side runs to the left from the front corner.
    const kurzeSeiteLinks = () => {
      const k = vordereKante('breite');
      const v = projekt?.(k.von);
      const b = projekt?.(k.bis);
      return !v || !b || b.x <= v.x;
    };
    for (let i = 0; i < 3 && !kurzeSeiteLinks(); i++) await drehe(90);
    for (let i = 0; i < 3 && w !== null && Math.abs(abweichung(w)) > 1.5; i++) await drehe(-abweichung(w));
  }

  // ── The line. ──
  const wert = p.masslinieWert;
  let linie: { von: Punkt3; bis: Punkt3; mass: number } | null = null;
  let hinweis = '';
  if (art === 'laenge' || art === 'breite') {
    linie = projekt ? vordereKante(art) : linien[art];
  } else if (wert === undefined || !Number.isFinite(wert)) {
    return 'Kein Messwert für diese Höhe.';
  } else if (art === 'gesamthoehe') {
    const top = findHighestPoint(meshes, FOOTPRINT_EXCLUDE_TYPES);
    if (!top) return 'Kein höchster Punkt gefunden.';
    linie = { von: { x: top.x, y: top.y - wert, z: top.z }, bis: top, mass: wert };
    hinweis = ' Die Linie steht am höchsten Punkt und reicht so weit hinunter, wie die Prüfung gemessen hat (bis zum Terrain).';
  } else if (art === 'fassadenhoehe' || art === 'giebelhoehe') {
    // The facades as the check cuts them from the roof at the Fassadenflucht; without roof the upper edges of the walls.
    const dach = meshes.filter((m) => m.ifcType === 'IfcRoof') as unknown as DachMesh[];
    const fassaden = (dach.length > 0 ? fassadenAnFlucht(dach, ring, bodenY) : null) ?? computeFacadeTops(meshes).facades;
    const passend = fassaden.filter((f) => f.sloped === (art === 'giebelhoehe'));
    if (passend.length === 0) return art === 'giebelhoehe' ? 'Keine giebelseitige Fassade gefunden.' : 'Keine traufseitige Fassade gefunden.';
    const hoechste = Math.max(...passend.map((f) => f.topY));
    const kandidaten = passend.filter((f) => f.topY >= hoechste - 0.05);
    // Of the facades with the measured top, the one at the front of the view.
    const mitte = (f: (typeof kandidaten)[number]) => ({ x: (f.ends[0][0] + f.ends[1][0]) / 2, y, z: (f.ends[0][1] + f.ends[1][1]) / 2 });
    const vorne = kandidaten.reduce((best, f) => ((projekt?.(mitte(f))?.y ?? 0) > (projekt?.(mitte(best))?.y ?? 0) ? f : best), kandidaten[0]);
    const m = mitte(vorne);
    const top = { x: m.x, y: vorne.topY, z: m.z };
    linie = { von: { x: top.x, y: top.y - wert, z: top.z }, bis: top, mass: wert };
    hinweis = ' Die Linie steht in der Mitte der vorderen Fassade, von ihrer Oberkante so weit hinunter, wie die Prüfung gemessen hat (bis zum Terrain).';
  } else if (art === 'lichteHoehe') {
    const raum = p.masslinieRaum;
    const id = raum && store ? store.getEntitiesByType('IfcSpace').find((e) => store.entities.getGlobalId(e.expressId) === raum)?.expressId : undefined;
    const raumMeshes = id !== undefined ? alle.filter((m) => m.expressId === id) : [];
    let lo = Infinity;
    let sx = 0;
    let sz = 0;
    let n = 0;
    for (const m of raumMeshes) {
      const o = m.origin ?? [0, 0, 0];
      for (let i = 0; i + 2 < m.positions.length; i += 3) {
        lo = Math.min(lo, m.positions[i + 1] + o[1]);
        sx += m.positions[i] + o[0];
        sz += m.positions[i + 2] + o[2];
        n++;
      }
    }
    if (n === 0) return 'Der Raum ist im Modell nicht gefunden.';
    const name = (id !== undefined && store?.entities.getName(id)) || 'Raum';
    linie = { von: { x: sx / n, y: lo, z: sz / n }, bis: { x: sx / n, y: lo + wert, z: sz / n }, mass: wert };
    hinweis = ` Die Linie steht im Raum «${name}», dem niedrigsten (zu niedrige zuerst).`;
  }
  if (!linie) return '';
  // Drawn by our own overlay, not by the measure tool: with the measure tool on, a drag measures instead of turning the
  // view, so the normal navigation stays as it is.
  setzeMasslinie({ art, von: linie.von, bis: linie.bis, mass: linie.mass });
  if (useViewerStore.getState().activeTool === 'measure') useViewerStore.getState().setActiveTool('select');
  return `${NAME[art]} im 3D gezeichnet: ${linie.mass.toFixed(2).replace('.', ',')} m${p.ist ? ` (Prüfung: ${p.ist})` : ''}.${hinweis} Das Fenster wird durchsichtig, sobald die Maus draussen ist. Zurücksetzen entfernt die Linie.`;
}

/**
 * The result window floats over the 3D view and would hide the line. Once the pointer leaves it, it turns see-through;
 * when the pointer comes back it is opaque again.
 */
function blendeFensterAus(aus: HTMLElement) {
  const fenster = aus.closest<HTMLElement>('.fixed');
  if (!fenster) return;
  const zurueck = () => {
    fenster.style.opacity = '';
    fenster.removeEventListener('pointerenter', zurueck);
  };
  fenster.addEventListener('pointerleave', () => { fenster.style.opacity = '0.2'; fenster.addEventListener('pointerenter', zurueck); }, { once: true });
}

function zuruecksetzen() {
  const state = useViewerStore.getState();
  state.clearEntitySelection();
  state.setGhostExceptEntities(null);
  setzeMasslinie(null);
  if (state.measurements.some((m) => m.id.startsWith(MASSLINIE_ID))) {
    useViewerStore.setState({ measurements: state.measurements.filter((m) => !m.id.startsWith(MASSLINIE_ID)) });
  }
}

// ── The dimension lines in the 3D view: one per art, drawn over the canvas, the pointer goes through them. ──
type Masslinie3D = { art: MasslinieArt; von: Punkt3; bis: Punkt3; mass: number };
let masslinien: Masslinie3D[] = [];
const hoerer = new Set<() => void>();
function setzeMasslinie(l: Masslinie3D | null) {
  masslinien = l ? [...masslinien.filter((m) => m.art !== l.art), l] : [];
  hoerer.forEach((h) => h());
}
const abonniere = (h: () => void) => { hoerer.add(h); return () => { hoerer.delete(h); }; };

/** The canvas of the 3D view: the largest one on the page (`projectToScreen` gives pixels inside it). */
function viewerCanvas(): HTMLCanvasElement | null {
  let best: HTMLCanvasElement | null = null;
  let flaeche = 0;
  document.querySelectorAll('canvas').forEach((c) => {
    const r = c.getBoundingClientRect();
    if (r.width * r.height > flaeche) { flaeche = r.width * r.height; best = c; }
  });
  return best;
}

type Bildlinie = { key: string; x1: number; y1: number; x2: number; y2: number; text: string };

function Masslinien3D() {
  const linien = useSyncExternalStore(abonniere, () => masslinien);
  const [bild, setBild] = useState<Bildlinie[]>([]);
  useEffect(() => {
    if (linien.length === 0) { setBild([]); return; }
    let lauf = 0;
    let letzt = '';
    const schritt = () => {
      const projekt = useViewerStore.getState().cameraCallbacks.projectToScreen;
      const r = viewerCanvas()?.getBoundingClientRect();
      const neu: Bildlinie[] = [];
      if (projekt && r) {
        for (const l of linien) {
          const a = projekt(l.von);
          const b = projekt(l.bis);
          if (!a || !b) continue;
          neu.push({ key: l.art, x1: r.left + a.x, y1: r.top + a.y, x2: r.left + b.x, y2: r.top + b.y, text: `${l.mass.toFixed(2).replace('.', ',')} m` });
        }
      }
      const sig = neu.map((n) => `${n.x1.toFixed(1)},${n.y1.toFixed(1)},${n.x2.toFixed(1)},${n.y2.toFixed(1)}`).join(';');
      if (sig !== letzt) { letzt = sig; setBild(neu); }
      lauf = requestAnimationFrame(schritt);
    };
    lauf = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(lauf);
  }, [linien]);
  if (bild.length === 0) return null;
  return createPortal(
    <svg className="pointer-events-none fixed inset-0 z-[35] h-full w-full">
      {bild.map((l) => {
        const lang = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) || 1;
        // Short ticks across the line at both ends.
        const nx = (-(l.y2 - l.y1) / lang) * 6;
        const ny = ((l.x2 - l.x1) / lang) * 6;
        const mx = (l.x1 + l.x2) / 2;
        const my = (l.y1 + l.y2) / 2;
        return (
          <g key={l.key} stroke="var(--color-primary)" strokeWidth={2}>
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
            <line x1={l.x1 - nx} y1={l.y1 - ny} x2={l.x1 + nx} y2={l.y1 + ny} />
            <line x1={l.x2 - nx} y1={l.y2 - ny} x2={l.x2 + nx} y2={l.y2 + ny} />
            <rect x={mx - 30} y={my - 10} width={60} height={20} rx={4} fill="var(--color-primary)" stroke="none" />
            <text x={mx} y={my + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="white" stroke="none">{l.text}</text>
          </g>
        );
      })}
    </svg>,
    document.body,
  );
}

function KontrolleAnsicht({ k }: { k: Kontrolle }) {
  const svg = useMemo(() => skizzeAlsSvg(k), [k]);
  if (k.art === 'hoehenschema') return <HoehenSchema daten={k.daten} />;
  if (k.art === 'lageplan') return <GrenzabstandPlan daten={k.plan} />;
  // The text of the drawing is built from numbers and escaped names (`ivhbSkizzen.ts`); nothing of it comes from markup.
  return svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : null;
}

function Punkt({ p }: { p: IvhbPunkt }) {
  const [offen, setOffen] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const hatKontrolle = p.kontrolle !== undefined || p.masslinie !== undefined;
  return (
    <div className="border-t first:border-t-0">
      <div className="flex items-start gap-2 px-2 py-1.5">
        <Urteilspunkt urteil={p.urteil} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[11px] tabular-nums text-muted-foreground">{p.nr}</span>
            <span className="text-xs font-medium">{p.titel}</span>
            {p.ist && (
              <span className="text-xs">
                <span className="font-semibold" style={{ color: FARBE[p.urteil] }}>
                  {p.ist}
                </span>
                {p.soll && <span className="text-muted-foreground"> / {p.soll}</span>}
              </span>
            )}
          </div>
          {p.text && <p className="mt-0.5 text-[11px] text-muted-foreground">{p.text}</p>}
        </div>
        {hatKontrolle && (
          <button
            type="button"
            onClick={() => setOffen(!offen)}
            aria-expanded={offen}
            className="flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] hover:bg-muted"
          >
            <Eye className="h-3 w-3" />
            Kontrolle
          </button>
        )}
      </div>
      {offen && hatKontrolle && (
        <div className="space-y-2 bg-muted/20 px-3 py-2">
          {p.kontrolle && <KontrolleAnsicht k={p.kontrolle} />}
          {p.masslinie && (
            <div className="flex flex-wrap items-center gap-2">
              {p.masslinie && (
                <button
                  type="button"
                  onClick={async (e) => {
                    blendeFensterAus(e.currentTarget);
                    setMeldung('Ansicht wird eingestellt …');
                    setMeldung(await zeigeMasslinie(p));
                  }}
                  className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90"
                >
                  <Ruler className="h-3 w-3" />
                  Messlinie im 3D
                </button>
              )}
              <button type="button" onClick={() => { zuruecksetzen(); setMeldung(null); }} className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-muted">
                <RotateCcw className="h-3 w-3" />
                Zurücksetzen
              </button>
              {meldung && <span className="text-[11px] text-muted-foreground">{meldung}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Kapitel({ kapitel, offenStart }: { kapitel: IvhbKapitel; offenStart: boolean }) {
  const [offen, setOffen] = useState(offenStart);
  const Pfeil = offen ? ChevronDown : ChevronRight;
  return (
    <div className="rounded-md border">
      <button type="button" aria-expanded={offen} onClick={() => setOffen(!offen)} className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-muted/40">
        <Pfeil className="h-3.5 w-3.5 shrink-0" />
        <Urteilspunkt urteil={kapitel.urteil} />
        <span className="text-xs font-semibold">
          {kapitel.nr}. {kapitel.titel}
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground">{kapitel.punkte.length} Punkte</span>
      </button>
      {offen && (
        <div className="border-t">
          {kapitel.punkte.map((p, i) => (
            <Punkt key={`${p.nr}-${p.titel}-${i}`} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}

export function IvhbRueckmeldung({ result }: { result: BaurechtCheckResult }) {
  const kapitel = useMemo(() => baueIvhbGliederung(result), [result]);
  if (kapitel.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted-foreground">
        Gegliedert wie die IVHB (Anhang 1, Begriffe und Messweisen), nur die gewählten Themen. Kapitel mit einer Verletzung sind offen. «Kontrolle» zeigt die Messung als Zeichnung, bei Länge, Breite und den Höhen auch als Messlinie im 3D.
      </p>
      {kapitel.map((c) => (
        <Kapitel key={c.nr} kapitel={c} offenStart={c.urteil === 'verletzt'} />
      ))}
      <Masslinien3D />
    </div>
  );
}
