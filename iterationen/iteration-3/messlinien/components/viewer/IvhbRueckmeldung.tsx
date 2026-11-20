/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check ordered like the IVHB (Anhang 1, chapters 1 to 8). Each chapter folds open; each point shows
 * the verdict and the measured value against the limit, and a «Kontrolle» with a drawing of the measurement (plan, section,
 * sketch) and a button that shows the elements in the 3D view. Data: `lib/ivhb/ivhbGliederung.ts`.
 */

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, RotateCcw, Ruler } from 'lucide-react';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { useViewerStore } from '@/store';
import { gatherModelStores } from '@/hooks/gatherModelStores';
import { listBuildings } from '@/hooks/baurechtBuildings';
import { collectFootprintPoints2D } from '@/utils/viewportUtils';
import { bestimmeBezugsebene, FOOTPRINT_EXCLUDE_TYPES } from '@/lib/geo/gebaeudeMessung';
import { fassadenfluchtRing, kanteAnEcke, laengeBreiteLinien } from '@/lib/ivhb/masslinien';
import { ALLE, baueIvhbGliederung, type Bauteilziel, type IvhbKapitel, type IvhbPunkt, type Kontrolle } from '@/lib/ivhb/ivhbGliederung';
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

const ROT_RGBA: [number, number, number, number] = [1, 0, 0, 0.85];
const GRUEN_RGBA: [number, number, number, number] = [0, 0.8, 0, 0.85];
const BLAU_RGBA: [number, number, number, number] = [0.2, 0.5, 1, 0.85];

/** Shows the elements in the 3D view: everything else ghosted, the elements coloured by verdict, the camera on them. */
function zeigeIm3D(ziele: readonly Bauteilziel[]): number {
  const state = useViewerStore.getState();
  const stores = gatherModelStores(state);
  const typen = [...new Set(ziele.map((z) => z.typ))];
  const nachGuid = new Map<string, Bauteilziel>(ziele.map((z) => [z.guid, z]));
  const ids: number[] = [];
  const farben = new Map<number, [number, number, number, number]>();
  const refs: Array<{ modelId: string; expressId: number }> = [];
  for (const { modelId, store } of stores) {
    for (const typ of typen) {
      for (const entity of store.getEntitiesByType(typ)) {
        const ziel = nachGuid.get(store.entities.getGlobalId(entity.expressId)) ?? ziele.find((z) => z.guid === ALLE && z.typ === typ);
        if (!ziel) continue;
        const gid = state.toGlobalId(modelId, entity.expressId);
        ids.push(gid);
        refs.push({ modelId, expressId: entity.expressId });
        farben.set(gid, ziel.urteil === 'verletzt' ? ROT_RGBA : ziel.urteil === 'ok' ? GRUEN_RGBA : BLAU_RGBA);
      }
    }
  }
  if (ids.length === 0) return 0;
  state.clearEntitySelection();
  state.setGhostExceptEntities(new Set(ids));
  state.setPendingColorUpdates(farben);
  state.setSelectedEntityIds(ids);
  state.addEntitiesToSelection(refs);
  requestAnimationFrame(() => state.cameraCallbacks.frameSelection?.());
  return ids.length;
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

/** Draws the dimension line of Länge or Breite (smallest rectangle around the Fassadenflucht) into the 3D view with the viewer's measure tool. */
async function zeigeMasslinie(art: 'laenge' | 'breite', geprueft?: string): Promise<string> {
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
  const linien = laengeBreiteLinien(ring, bodenY + 0.05);
  if (!linien) return 'Kein Grundriss gefunden.';
  axonometrie(meshes);
  // The line goes on the front edge: wait for the camera, then take the corner that is lowest on the screen (nearest to
  // the viewer) and the side of the rectangle that starts there.
  await new Promise((r) => setTimeout(r, 1100));
  const projekt = useViewerStore.getState().cameraCallbacks.projectToScreen;
  const y = bodenY + 0.05;
  // Front corner: the one lowest on the screen. Its two sides are the front edges.
  const vordereKante = (a: 'laenge' | 'breite') => {
    let vorn = 0;
    let tiefstes = -Infinity;
    linien.ecken.forEach((e, i) => {
      const sp = projekt?.({ x: e[0], y, z: e[1] });
      if (sp && sp.y > tiefstes) { tiefstes = sp.y; vorn = i; }
    });
    return kanteAnEcke(linien, vorn, a, y);
  };
  // 45° to both facades: turn the camera round the building until the long and the short side of the rectangle slant
  // equally on the screen (each side, per metre, runs the same distance sideways). The angle of the view to the long
  // side follows from the sideways runs; it is measured on the screen, so no knowledge of the camera is needed.
  const kamera = useViewerStore.getState().cameraCallbacks;
  const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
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
  const abweichung = (w: number) => {
    const ziel = Math.round((w - 45) / 90) * 90 + 45; // the nearest of the four diagonal views
    return w - ziel;
  };
  let w = winkel();
  if (projekt && kamera.orbit && w !== null && Math.abs(abweichung(w)) > 1.5) {
    kamera.orbit(30, 0); // a test turn gives the degrees per pixel (sign included)
    await warte(250);
    const w1 = winkel();
    let gradProPixel = w1 !== null ? ((w1 - w + 540) % 360 - 180) / 30 : 0;
    w = w1;
    for (let i = 0; i < 6 && w !== null && Math.abs(gradProPixel) > 1e-3 && Math.abs(abweichung(w)) > 1.5; i++) {
      kamera.orbit(-abweichung(w) / gradProPixel, 0);
      await warte(250);
      const wNeu = winkel();
      if (wNeu === null) break;
      w = wNeu;
    }
  }
  // Of the four diagonal views take the one where the short side runs to the left from the front corner.
  const kurzeSeiteLinks = () => {
    const k = vordereKante('breite');
    const v = projekt?.(k.von);
    const b = projekt?.(k.bis);
    return !v || !b || b.x <= v.x;
  };
  for (let i = 0; i < 3 && projekt && !kurzeSeiteLinks(); i++) {
    kamera.rotateRight?.();
    await warte(800);
  }
  const l = projekt ? vordereKante(art) : linien[art];
  const mp = (p: { x: number; y: number; z: number }) => {
    const sp = projekt?.(p);
    return { x: p.x, y: p.y, z: p.z, screenX: sp?.x ?? 0, screenY: sp?.y ?? 0 };
  };
  const id = `${MASSLINIE_ID}-${art}`;
  useViewerStore.setState({
    measurements: [...useViewerStore.getState().measurements.filter((m) => m.id !== id), { id, start: mp(l.von), end: mp(l.bis), distance: l.mass }],
  });
  useViewerStore.getState().setActiveTool('measure');
  const ziel = art === 'laenge' ? 'Länge' : 'Breite';
  return `${ziel} im 3D gezeichnet: ${l.mass.toFixed(2).replace('.', ',')} m${geprueft ? ` (Prüfung: ${geprueft})` : ''}. Das Fenster wird durchsichtig, sobald die Maus draussen ist. Zurücksetzen entfernt die Linie.`;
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
  if (state.measurements.some((m) => m.id.startsWith(MASSLINIE_ID))) {
    useViewerStore.setState({ measurements: state.measurements.filter((m) => !m.id.startsWith(MASSLINIE_ID)) });
  }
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
  const hatKontrolle = p.kontrolle !== undefined || (p.ziele?.length ?? 0) > 0 || p.masslinie !== undefined;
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
          {((p.ziele && p.ziele.length > 0) || p.masslinie) && (
            <div className="flex flex-wrap items-center gap-2">
              {p.masslinie && (
                <button
                  type="button"
                  onClick={async (e) => {
                    blendeFensterAus(e.currentTarget);
                    setMeldung('Ansicht wird eingestellt …');
                    setMeldung(await zeigeMasslinie(p.masslinie!, p.ist));
                  }}
                  className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90"
                >
                  <Ruler className="h-3 w-3" />
                  Messlinie im 3D
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const n = zeigeIm3D(p.ziele ?? []);
                  setMeldung(n > 0 ? `${n} Bauteile im 3D markiert.` : 'Im geladenen Modell nicht gefunden (GlobalId passt zu keinem Bauteil).');
                }}
                className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90"
              >
                <Eye className="h-3 w-3" />
                Im 3D zeigen
              </button>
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
        Gegliedert wie die IVHB (Anhang 1, Begriffe und Messweisen), nur die gewählten Themen. Kapitel mit einer Verletzung sind offen. «Kontrolle» zeigt die Messung als Zeichnung und im 3D.
      </p>
      {kapitel.map((c) => (
        <Kapitel key={c.nr} kapitel={c} offenStart={c.urteil === 'verletzt'} />
      ))}
    </div>
  );
}
