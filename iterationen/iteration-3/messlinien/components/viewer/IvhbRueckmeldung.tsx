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
import { ChevronDown, ChevronRight, Download, ExternalLink, Eye, RotateCcw, Ruler } from 'lucide-react';
import { addTopicToProject, addViewpointToTopic, createBCFProject, createBCFTopic, createViewpoint, writeBCF } from '@ifc-lite/bcf';
import { useBCF } from '@/hooks/useBCF';
import { downloadBlob, sanitizeFilename } from '@/lib/export/download';
import { rueckmeldungAlsHtml, rueckmeldungAlsPdf } from '@/lib/ivhb/rueckmeldungExport';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { useViewerStore } from '@/store';
import { gatherModelStores } from '@/hooks/gatherModelStores';
import { listBuildings } from '@/hooks/baurechtBuildings';
import { findHighestPoint } from '@/utils/viewportUtils';
import { bestimmeBezugsebene, fassadenAnFlucht, FOOTPRINT_EXCLUDE_TYPES } from '@/lib/geo/gebaeudeMessung';
import { computeFacadeTops } from '@/lib/geo/fassadenhoehe';
import { projectedPointToViewer } from '@/lib/geo/pick-to-geo';
import { reprojectLv95ToPoint } from '@/lib/geo/reproject';
import { totalYupOffset } from '@/lib/geo/ifc-origin';
import { selectAnchorGeoref } from '@/lib/geo/useAnchorGeoreference';
import type { DachMesh } from '@/lib/geo/kniestock';
import { azGeschosseAusPruefpaket, azRaeume, NICHT_IM_PRUEFPAKET, type AzRaum, type AzStatus } from '@/lib/ivhb/azRaeume';
import { applyLevelDisplayMode } from '@/store/levelDisplay';
import { computeStoreyOffsets } from '@/lib/level-offsets';
import type { LevelDisplayMode } from '@/store/slices/levelDisplaySlice';
import { kanteAnEcke, laengeBreiteLinien } from '@/lib/ivhb/masslinien';
import { baueIvhbGliederung, paketWerteAus, type IvhbKapitel, type IvhbPunkt, type Kontrolle, type MasslinieArt } from '@/lib/ivhb/ivhbGliederung';
import type { Urteil } from '@/lib/rdf/klartext';
import { URTEIL_TEXT } from '@/lib/rdf/klartext';
import { GrenzabstandPlan } from './GrenzabstandPlan';
import { useKernLauf, type KernLauf } from '@/lib/baurecht-kern/paket';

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
function axonometrie(meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> }>, extra: Punkt3[] = []) {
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
  for (const q of extra) {
    min.x = Math.min(min.x, q.x); max.x = Math.max(max.x, q.x);
    min.y = Math.min(min.y, q.y); max.y = Math.max(max.y, q.y);
    min.z = Math.min(min.z, q.z); max.z = Math.max(max.z, q.z);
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
  grenzabstand: 'Grenzabstand',
  ausnuetzung: 'Ausnützungsziffer',
  vollgeschosse: 'Vollgeschosse',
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
  // One point at a time: the lines, rooms and walking of the point shown before go away.
  zuruecksetzen();
  const state = useViewerStore.getState();
  const model = [...state.models.values()][0];
  const alle = model?.geometryResult?.meshes ?? [];
  if (alle.length === 0) return 'Keine Geometrie geladen.';
  const store = gatherModelStores(state)[0]?.store;
  const haus = store?.spatialHierarchy ? listBuildings(store.spatialHierarchy.project)[0] : undefined;
  const eigene = haus ? alle.filter((m) => haus.elementIds.has(m.expressId)) : [];
  const meshes = eigene.length > 0 ? eigene : alle;
  if (art === 'lichteHoehe') return zeigeLichteHoehen(p, alle, store);
  if (art === 'ausnuetzung') return zeigeAzRaeume(p, alle, haus);
  if (art === 'vollgeschosse') return zeigeVollgeschosse(p, alle, haus);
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
  const y = bodenY + 0.05;
  if (art === 'grenzabstand') return zeigeGrenzabstand(p, meshes, y);
  // The outline the check measured on (its Fassadenflucht, in the result), not one built here (TS.V10).
  const ring = (p.grundrissRing ?? []).map((q) => [q[0], q[1]] as [number, number]);
  if (ring.length < 3) return 'Der Grundriss (Fassadenflucht) ist nicht im Prüfergebnis.';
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
    // Drawn from the viewer geometry, not from the kern: the line lies on the front edge of the outline (vordereKante, or the
    // edge of linien[art]); only its label is the Prüfpaket's value where the point has one (TS.V10b). Likewise from the
    // viewer geometry below: the foot of the Gesamthöhe (highest point of the meshes) and the facade of the Fassadenhöhe
    // (fassadenAnFlucht / computeFacadeTops); their length is the Prüfpaket's value. The kern gives no such points.
    if (linie && wert !== undefined && Number.isFinite(wert)) linie = { ...linie, mass: wert };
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
  }
  if (!linie) return '';
  // Drawn by our own overlay, not by the measure tool: with the measure tool on, a drag measures instead of turning the
  // view, so the normal navigation stays as it is.
  setzeMasslinien(art, [{ key: art, von: linie.von, bis: linie.bis, mass: linie.mass }]);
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
  setzeMasslinien(null, []);
  if (azAnsicht.isoliert) state.setIsolatedEntities(null);
  if (azAnsicht.gefaerbt) state.setPendingColorUpdates(new Map());
  if (azAnsicht.raeumeEingeschaltet && state.typeVisibility.spaces) state.toggleTypeVisibility('spaces');
  if (azAnsicht.vorherigeEbenen) applyLevelDisplayMode(azAnsicht.vorherigeEbenen);
  if (azAnsicht.vorherigerAbstand !== null) state.setExplodedGap(azAnsicht.vorherigerAbstand);
  Object.assign(azAnsicht, { raeumeEingeschaltet: false, isoliert: false, gefaerbt: false, vorherigeEbenen: null, vorherigerAbstand: null });
  setzeAzLegende(null);
  setzeVgLegende(null);
  if (state.activeTool === 'walk') state.setActiveTool('select');
  if (state.measurements.some((m) => m.id.startsWith(MASSLINIE_ID))) {
    useViewerStore.setState({ measurements: state.measurements.filter((m) => !m.id.startsWith(MASSLINIE_ID)) });
  }
}

type RaumMesh = { expressId: number; positions: ArrayLike<number>; origin?: ArrayLike<number> };

/** Lichte Höhe: rooms below the minimum red, the others light green; both see-through. */
const LH_FARBE = { ok: [0.2, 0.66, 0.38, 0.3], zuTief: [0.86, 0.15, 0.15, 0.55] } satisfies Record<string, [number, number, number, number]>;

/**
 * Lichte Höhe (5.4): a vertical line in the middle of every measured room, from its floor up as high as the check measured
 * it. The camera goes into the deciding room (eye height 1.60 m, looking at its line) and the viewer switches to walking
 * (W A S D or arrow keys, drag to look round), so one can walk through the building and see each room's line.
 */
function zeigeLichteHoehen(p: IvhbPunkt, alle: ReadonlyArray<RaumMesh>, store: ReturnType<typeof gatherModelStores>[number]['store'] | undefined): string {
  const raeume = p.masslinieRaeume ?? [];
  if (raeume.length === 0 || !store) return 'Keine Räume mit lichter Höhe.';
  const idVon = new Map<string, number>();
  for (const e of store.getEntitiesByType('IfcSpace')) {
    const g = store.entities.getGlobalId(e.expressId);
    if (g) idVon.set(g, e.expressId);
  }
  const raumIds = new Set(idVon.values());
  type Box = { lo: number; x0: number; x1: number; z0: number; z1: number };
  const boxVon = new Map<number, Box>();
  for (const m of alle) {
    if (!raumIds.has(m.expressId)) continue;
    const b = boxVon.get(m.expressId) ?? { lo: Infinity, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    const o = m.origin ?? [0, 0, 0];
    for (let i = 0; i + 2 < m.positions.length; i += 3) {
      const x = m.positions[i] + o[0];
      const z = m.positions[i + 2] + o[2];
      b.lo = Math.min(b.lo, m.positions[i + 1] + o[1]);
      b.x0 = Math.min(b.x0, x);
      b.x1 = Math.max(b.x1, x);
      b.z0 = Math.min(b.z0, z);
      b.z1 = Math.max(b.z1, z);
    }
    boxVon.set(m.expressId, b);
  }
  const linien: Masslinie3D[] = [];
  let start: { box: Box; linie: Masslinie3D } | null = null;
  for (const r of raeume) {
    const id = idVon.get(r.guid);
    const b = id !== undefined ? boxVon.get(id) : undefined;
    if (!b || !Number.isFinite(b.lo)) continue;
    const mx = (b.x0 + b.x1) / 2;
    const mz = (b.z0 + b.z1) / 2;
    const l: Masslinie3D = {
      key: r.guid,
      von: { x: mx, y: b.lo, z: mz },
      bis: { x: mx, y: b.lo + r.hoeheM, z: mz },
      mass: r.hoeheM,
      name: r.name,
      verletzt: !r.ok,
      raum: true,
    };
    linien.push(l);
    if (!start) start = { box: b, linie: l };
  }
  if (!start) return 'Die Räume sind im Modell nicht gefunden.';
  setzeMasslinien('lichteHoehe', linien);
  const st = useViewerStore.getState();
  st.setGhostExceptEntities(null);
  // Only the rooms and the slabs and ceilings (walls, windows, roofs and the rest hidden); the rooms below the minimum red,
  // the others light green. See-through, so the line in the room stays visible when walking through it.
  const modelId = gatherModelStores(st)[0]?.modelId;
  if (modelId !== undefined) {
    const gid = (expressId: number) => st.toGlobalId(modelId, expressId);
    const decken = [...store.getEntitiesByType('IfcSlab'), ...store.getEntitiesByType('IfcCovering')].map((e) => gid(e.expressId));
    if (!st.typeVisibility.spaces) {
      st.toggleTypeVisibility('spaces');
      azAnsicht.raeumeEingeschaltet = true;
    }
    st.clearEntitySelection();
    st.setIsolatedEntities(new Set([...[...raumIds].map(gid), ...decken]));
    azAnsicht.isoliert = true;
    const farben = new Map<number, RGBA>();
    for (const r of raeume) {
      const id = idVon.get(r.guid);
      if (id !== undefined) farben.set(gid(id), r.ok ? LH_FARBE.ok : LH_FARBE.zuTief);
    }
    st.setPendingColorUpdates(farben);
    azAnsicht.gefaerbt = true;
  }
  // Stand in a corner of the deciding room and look at its line.
  const { box, linie } = start;
  const kamera = st.cameraCallbacks;
  kamera.applyViewpoint?.(
    {
      position: { x: linie.von.x + (box.x0 - linie.von.x) * 0.7, y: box.lo + 1.6, z: linie.von.z + (box.z0 - linie.von.z) * 0.7 },
      target: { x: linie.von.x, y: box.lo + linie.mass / 2, z: linie.von.z },
      up: { x: 0, y: 1, z: 0 },
      fov: kamera.getViewpoint?.()?.fov ?? 60,
      projectionMode: 'perspective',
    },
    true,
    900,
  );
  st.setActiveTool('walk');
  const zuTief = raeume.filter((r) => !r.ok).length;
  return `Lichte Höhe: ${linien.length} Räume mit Messlinie (Mitte des Raums, vom Boden aufwärts)${zuTief ? `, ${zuTief} zu niedrig (Raum und Linie rot)` : ''}. Gezeigt werden nur Räume und Decken. Du stehst im Raum «${linie.name}». Gehen: W A S D oder Pfeiltasten, Umschauen: Maus ziehen. Gezeigt werden die Linien des Geschosses, auf dem du stehst. Zurücksetzen entfernt die Linien.`;
}

/**
 * Grenzabstand (7.1): the lines of the site plan (from the building to the parcel boundary, in LV95) drawn on the ground in
 * the 3D view, each with its length and limit; red where the distance is too small. Needs a georeferenced model (the same
 * anchor the check measured with); the view frames the building and the lines.
 */
async function zeigeGrenzabstand(
  p: IvhbPunkt,
  meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> }>,
  y: number,
): Promise<string> {
  const plan = p.kontrolle?.art === 'lageplan' ? p.kontrolle.plan : undefined;
  if (!plan || plan.linien.length === 0) return 'Keine Messlinien des Grenzabstands.';
  const state = useViewerStore.getState();
  const anchor = selectAnchorGeoref({
    models: state.models,
    legacyDataStore: state.ifcDataStore as Parameters<typeof selectAnchorGeoref>[0]['legacyDataStore'],
    legacyCoordinateInfo: state.geometryResult?.coordinateInfo,
    anchorModelIdOverride: state.anchorModelIdOverride,
    georefMutations: state.georefMutations,
  });
  if (!anchor) return 'Das Modell ist nicht georeferenziert: die Linien lassen sich nicht ins 3D legen.';
  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const insModell = async ([e, n]: [number, number]): Promise<Punkt3 | null> => {
    const proj = await reprojectLv95ToPoint(e, n, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
    if (!proj) return null;
    const v = projectedPointToViewer(proj, anchor.eff, originViewer);
    return { x: v.x, y, z: v.z };
  };
  const liste: Masslinie3D[] = [];
  for (const [i, l] of plan.linien.entries()) {
    const [von, bis] = await Promise.all([insModell(l.von), insModell(l.nach)]);
    if (!von || !bis) continue;
    liste.push({ key: `${i}`, von, bis, mass: l.laenge, soll: l.soll, verletzt: !l.ok });
  }
  if (liste.length === 0) return 'Die Linien liessen sich nicht ins Modell umrechnen.';
  setzeMasslinien('grenzabstand', liste);
  axonometrie(meshes, liste.flatMap((l) => [l.von, l.bis]));
  if (useViewerStore.getState().activeTool === 'measure') useViewerStore.getState().setActiveTool('select');
  const rot = liste.filter((l) => l.verletzt).length;
  return `Grenzabstand: ${liste.length} Messlinien am Boden, vom Gebäude zur Parzellengrenze, mit Soll${rot ? `; ${rot} unterschritten (rot)` : ''}. Zurücksetzen entfernt die Linien.`;
}

/** What the view of the Ausnützungsziffer changed, so «Zurücksetzen» can put it back. */
const azAnsicht: {
  raeumeEingeschaltet: boolean;
  isoliert: boolean;
  gefaerbt: boolean;
  vorherigeEbenen: LevelDisplayMode | null;
  vorherigerAbstand: number | null;
} = {
  raeumeEingeschaltet: false,
  isoliert: false,
  gefaerbt: false,
  vorherigeEbenen: null,
  vorherigerAbstand: null,
};
/** Gap between the storeys pulled apart for the rooms of the Ausnützungsziffer, m. */
const AZ_EXPLOSION_M = 6;

/**
 * Three colours, as the check counts: green the rooms that count in full (Vollgeschoss), orange the rooms of a storey that
 * counts only with its part above the Normalgeschossfläche, grey the rooms that do not count (the room itself is not
 * anrechenbar, or its storey stays within the Normalgeschossfläche). Opaque: see-through grey looked white.
 */
const AZ_FARBE: Record<AzStatus, [number, number, number, number]> = {
  voll: [0.2, 0.66, 0.38, 1],
  teilweise: [0.96, 0.62, 0.2, 1],
  nicht: [0.5, 0.5, 0.53, 1],
  // TS.V10: a storey the Prüfpaket has no value for
  fehlt: [0.8, 0.8, 0.83, 1],
};
const alsCss = (f: [number, number, number, number]) => `rgb(${Math.round(f[0] * 255)}, ${Math.round(f[1] * 255)}, ${Math.round(f[2] * 255)})`;

type RGBA = [number, number, number, number];
type RaumBox = { lo: number; hi: number; x0: number; x1: number; z0: number; z1: number };

/** The extent of each room (IfcSpace) in render space. */
function raumBoxen(alle: ReadonlyArray<RaumMesh & { ifcType?: string }>): Map<number, RaumBox> {
  const boxVon = new Map<number, RaumBox>();
  for (const m of alle) {
    if (m.ifcType !== 'IfcSpace') continue;
    const b = boxVon.get(m.expressId) ?? { lo: Infinity, hi: -Infinity, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    const o = m.origin ?? [0, 0, 0];
    for (let i = 0; i + 2 < m.positions.length; i += 3) {
      const x = m.positions[i] + o[0];
      const z = m.positions[i + 2] + o[2];
      b.lo = Math.min(b.lo, m.positions[i + 1] + o[1]);
      b.hi = Math.max(b.hi, m.positions[i + 1] + o[1]);
      b.x0 = Math.min(b.x0, x);
      b.x1 = Math.max(b.x1, x);
      b.z0 = Math.min(b.z0, z);
      b.z1 = Math.max(b.z1, z);
    }
    boxVon.set(m.expressId, b);
  }
  return boxVon;
}

/**
 * The room view shared by the Ausnützungsziffer and the Vollgeschosse: only the rooms shown (everything else hidden), the
 * storeys pulled apart by `AZ_EXPLOSION_M`, each room in its colour; optionally a label hanging from the ceiling in the
 * middle of each room.
 */
async function zeigeRaeumeExplodiert(args: {
  store: NonNullable<ReturnType<typeof gatherModelStores>[number]['store']>;
  modelId: string;
  raeume: ReadonlyArray<{ expressId: number; guid: string }>;
  boxVon: ReadonlyMap<number, RaumBox>;
  farbeVon: (expressId: number) => RGBA;
  schildVon?: (expressId: number) => { mass: number; name: string } | null;
  art: MasslinieArt;
}): Promise<void> {
  const { store, modelId, raeume, boxVon, farbeVon, schildVon, art } = args;
  const state = useViewerStore.getState();
  // The storeys pulled apart (the viewer's «Exploded»), so the rooms of every storey can be seen; the labels and the frame
  // follow the lift of each storey.
  if (state.explodedGap !== AZ_EXPLOSION_M) {
    azAnsicht.vorherigerAbstand = state.explodedGap;
    state.setExplodedGap(AZ_EXPLOSION_M);
  }
  if (state.levelDisplayMode !== 'exploded') {
    azAnsicht.vorherigeEbenen = state.levelDisplayMode;
    applyLevelDisplayMode('exploded');
  }
  const hebungen = computeStoreyOffsets(store, useViewerStore.getState().explodedGap);
  const hebung = (expressId: number) => {
    const geschoss = store.spatialHierarchy?.elementToStorey.get(expressId);
    return geschoss === undefined ? 0 : (hebungen.get(geschoss) ?? 0);
  };

  // Labels, and the view framed on the rooms first (framing resets the ghosting, and with it the isolation).
  const schilder: Masslinie3D[] = [];
  const punkte: Punkt3[] = [];
  for (const r of raeume) {
    const b = boxVon.get(r.expressId);
    if (!b || !Number.isFinite(b.lo)) continue;
    const h = hebung(r.expressId);
    punkte.push({ x: b.x0, y: b.lo + h, z: b.z0 }, { x: b.x1, y: b.hi + h, z: b.z1 });
    const s = schildVon?.(r.expressId);
    if (!s) continue;
    // Hanging from the ceiling, in the middle of the room.
    const q = { x: (b.x0 + b.x1) / 2, y: b.hi + h, z: (b.z0 + b.z1) / 2 };
    schilder.push({ key: r.guid, von: q, bis: q, mass: s.mass, name: s.name, einheit: 'm²', nurText: true, farbe: alsCss(farbeVon(r.expressId)) });
  }
  axonometrie([], punkte);

  if (!state.typeVisibility.spaces) {
    state.toggleTypeVisibility('spaces');
    azAnsicht.raeumeEingeschaltet = true;
  }
  const id = (expressId: number) => state.toGlobalId(modelId, expressId);
  state.clearEntitySelection();
  state.setIsolatedEntities(new Set(raeume.map((r) => id(r.expressId))));
  azAnsicht.isoliert = true;
  const farben = new Map(raeume.map((r) => [id(r.expressId), farbeVon(r.expressId)]));
  state.setPendingColorUpdates(farben);
  // Moving the storeys apart rebuilds their geometry and drops the colours of the lifted storeys: once the move is done,
  // the colours are set again.
  await new Promise((r) => setTimeout(r, 200)); // the level effect pushes the move after the next render
  for (let i = 0; i < 40 && useViewerStore.getState().pendingMeshTranslations !== null; i++) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 100));
  useViewerStore.getState().setPendingColorUpdates(new Map(farben));
  azAnsicht.gefaerbt = true;
  setzeMasslinien(art, schilder);
  if (state.activeTool === 'measure') state.setActiveTool('select');
}

/** The storey (GlobalId) of an element, `''` without one. */
function geschossGuid(store: NonNullable<ReturnType<typeof gatherModelStores>[number]['store']>, expressId: number): string {
  const s = store.spatialHierarchy?.elementToStorey.get(expressId);
  return s === undefined ? '' : store.entities.getGlobalId(s);
}

/**
 * Ausnützungsziffer (8.2): the room view, each room coloured by how the check counts it, with its name and area written on
 * it; the legend lists the storeys with the reason.
 */
async function zeigeAzRaeume(
  p: IvhbPunkt,
  alle: ReadonlyArray<RaumMesh & { ifcType?: string }>,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): Promise<string> {
  const eintrag = gatherModelStores(useViewerStore.getState())[0];
  if (!eintrag) return 'Kein Modell geladen.';
  const { modelId, store } = eintrag;
  // TS.V10: the kern leads. Areas, whether a room counts and how a storey counts come from the last kern run for this
  // model (its rule graph, lib/baurecht-kern/darstellung.ts); the model gives only the geometry and the names.
  const kern = kernLaufFuerGeladenesModell()?.darstellung;
  if (!kern) return `Ausnützungsziffer je Geschoss und Raum: ${NICHT_IM_PRUEFPAKET}. Zuerst den Prüfkern laufen lassen (Prüfergebnis, «Prüfen (A)»).`;
  const boxVon = raumBoxen(alle);
  const kernRaum = new Map(kern.raeume.map((r) => [r.guid, r]));
  const raeume: AzRaum[] = store
    .getEntitiesByType('IfcSpace')
    .filter((e) => !haus || haus.elementIds.has(e.expressId))
    .flatMap((e) => {
      const guid = store.entities.getGlobalId(e.expressId);
      const k = kernRaum.get(guid);
      return k ? [{ expressId: e.expressId, guid, name: store.entities.getName(e.expressId) || 'Raum', flaecheM2: k.flaecheM2 ?? null, anrechenbar: k.anrechenbar === true }] : [];
    });
  if (raeume.length === 0) return `Keine Räume im Prüfpaket (${NICHT_IM_PRUEFPAKET}).`;

  // The storey of each room (as the kern assigns it), and how that storey counts in the Prüfpaket.
  const geschossVon = (expressId: number) => kernRaum.get(store.entities.getGlobalId(expressId))?.geschoss ?? geschossGuid(store, expressId);
  const geschosse = azGeschosseAusPruefpaket(p.azGeschosse ?? [], kern);
  const geschossNach = new Map(geschosse.map((g) => [g.guid, g]));
  const raumNach = new Map(raeume.map((r) => [r.expressId, r]));
  const statusVon = (r: (typeof raeume)[number]): AzStatus => (!r.anrechenbar ? 'nicht' : (geschossNach.get(geschossVon(r.expressId))?.status ?? 'fehlt'));

  await zeigeRaeumeExplodiert({
    store,
    modelId,
    raeume,
    boxVon,
    farbeVon: (e) => AZ_FARBE[statusVon(raumNach.get(e)!)],
    schildVon: (e) => {
      const r = raumNach.get(e);
      return r && r.flaecheM2 !== null ? { mass: r.flaecheM2, name: r.name } : null;
    },
    art: 'ausnuetzung',
  });

  // The legend: storey by storey, top down, with the reason and its rooms.
  const reihenfolge = new Map((p.azGeschosse ?? []).map((g, i) => [g.guid, i]));
  const gruppen: AzLegende['geschosse'] = [...new Set(raeume.map((r) => geschossVon(r.expressId)))]
    .sort((a, b) => (reihenfolge.get(b) ?? -1) - (reihenfolge.get(a) ?? -1))
    .map((guid) => {
      const g = geschossNach.get(guid);
      return {
        name: g?.name ?? 'Ohne Geschoss',
        grund: g?.grund ?? `${NICHT_IM_PRUEFPAKET}.`,
        zaehltM2: g?.zaehltM2,
        raeume: raeume
          .filter((r) => geschossVon(r.expressId) === guid)
          .map((r) => ({ name: r.name, flaecheM2: r.flaecheM2, farbe: alsCss(AZ_FARBE[statusVon(r)]), hinweis: r.anrechenbar ? undefined : 'Raum nicht anrechenbar' })),
      };
    });
  const summe = geschosse.reduce((s, g) => s + (g.zaehltM2 ?? 0), 0);
  setzeAzLegende({ geschosse: gruppen, summeM2: summe });

  const zahl = (st: AzStatus) => raeume.filter((r) => statusVon(r) === st).length;
  return (
    `Ausnützungsziffer (Werte aus dem Prüfpaket): grün ${zahl('voll')} Räume zählen ganz, orange ${zahl('teilweise')} nur über der Normalgeschossfläche, ` +
    `grau ${zahl('nicht')} zählen nicht${zahl('fehlt') ? `, hellgrau ${zahl('fehlt')} ${NICHT_IM_PRUEFPAKET}` : ''}. ` +
    `Die Legende unten nennt je Geschoss den Grund. Zurücksetzen blendet wieder alles ein.`
  );
}

/** Vollgeschosse (6.1): green the storeys that count as Vollgeschoss, grey the others. */
const VG_FARBE = { ja: [0.2, 0.66, 0.38, 1] as RGBA, nein: [0.5, 0.5, 0.53, 1] as RGBA };

/**
 * Vollgeschosse (6.1): the same room view without labels, each room coloured by its storey: green where the storey counts
 * as Vollgeschoss, grey where it does not; the legend lists the storeys with the check's reason.
 */
async function zeigeVollgeschosse(
  p: IvhbPunkt,
  alle: ReadonlyArray<RaumMesh & { ifcType?: string }>,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): Promise<string> {
  const eintrag = gatherModelStores(useViewerStore.getState())[0];
  if (!eintrag) return 'Kein Modell geladen.';
  const { modelId, store } = eintrag;
  const geschosse = p.vgGeschosse ?? [];
  if (geschosse.length === 0) return 'Keine Geschosse im Ergebnis.';
  const boxVon = raumBoxen(alle);
  const raeume = azRaeume(store, haus ? (id) => haus.elementIds.has(id) : undefined);
  if (raeume.length === 0) return 'Keine Räume im Modell gefunden: die Geschosse lassen sich so nicht zeigen.';
  const geschossNach = new Map(geschosse.map((g) => [g.guid, g]));
  const zaehlt = (expressId: number) => geschossNach.get(geschossGuid(store, expressId))?.zaehlt ?? false;

  await zeigeRaeumeExplodiert({ store, modelId, raeume, boxVon, farbeVon: (e) => (zaehlt(e) ? VG_FARBE.ja : VG_FARBE.nein), art: 'vollgeschosse' });

  // Top down, as the storeys stand.
  const mitRaeumen = new Set(raeume.map((r) => geschossGuid(store, r.expressId)));
  setzeVgLegende(
    [...geschosse]
      .sort((a, b) => b.hoehe - a.hoehe)
      .map((g) => ({ name: g.name, art: g.art, zaehlt: g.zaehlt, grund: g.grund, ohneRaeume: !mitRaeumen.has(g.guid) })),
  );
  const n = geschosse.filter((g) => g.zaehlt).length;
  return `Vollgeschosse: ${n} von ${geschosse.length} Geschossen zählen (grün), die anderen grau. Gezeigt werden die Räume jedes Geschosses; die Legende unten nennt je Geschoss den Grund. Zurücksetzen blendet wieder alles ein.`;
}

// ── The legend of the Vollgeschosse, in the result window under the message. ──
type VgZeile = { name: string; art: string; zaehlt: boolean; grund: string; ohneRaeume: boolean };
let vgLegende: VgZeile[] | null = null;
const vgHoerer = new Set<() => void>();
function setzeVgLegende(l: VgZeile[] | null) {
  vgLegende = l;
  vgHoerer.forEach((h) => h());
}
const abonniereVg = (h: () => void) => { vgHoerer.add(h); return () => { vgHoerer.delete(h); }; };

function VgLegendeAnsicht() {
  const l = useSyncExternalStore(abonniereVg, () => vgLegende);
  if (!l) return null;
  return (
    <div className="mt-1 w-full rounded-md border bg-muted/30 p-2 text-[11px]">
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(VG_FARBE.ja)} />zählt als Vollgeschoss</span>
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(VG_FARBE.nein)} />zählt nicht</span>
      </div>
      {l.map((g, i) => (
        <div key={`${g.name}-${i}`} className="mt-1.5 flex gap-1.5 border-t pt-1">
          <Farbfeld farbe={alsCss(g.zaehlt ? VG_FARBE.ja : VG_FARBE.nein)} />
          <div className="flex-1">
            <div>
              <span className="font-medium">{g.name}</span> · {g.art}
              {g.ohneRaeume && <span className="text-muted-foreground"> (keine Räume, im 3D nicht sichtbar)</span>}
            </div>
            {g.grund && <div className="text-muted-foreground">{g.grund}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── The legend of the room colours (Ausnützungsziffer), shown over the 3D view while the rooms are. ──
type AzRaumZeile = { name: string; flaecheM2: number | null; farbe: string; hinweis?: string };
type AzLegende = {
  geschosse: Array<{ name: string; grund: string; zaehltM2?: number; raeume: AzRaumZeile[] }>;
  summeM2: number;
  normalM2?: number;
};
let azLegende: AzLegende | null = null;
const legendenHoerer = new Set<() => void>();
function setzeAzLegende(l: AzLegende | null) {
  azLegende = l;
  legendenHoerer.forEach((h) => h());
}
const abonniereLegende = (h: () => void) => { legendenHoerer.add(h); return () => { legendenHoerer.delete(h); }; };

const flaecheText = (v: number | null | undefined) => (v === null || v === undefined ? '–' : `${v.toFixed(1).replace('.', ',')} m²`);

function Farbfeld({ farbe }: { farbe: string }) {
  return <span className="inline-block h-3 w-3 shrink-0 rounded-sm border" style={{ background: farbe }} />;
}

/** The legend in the result window, under the message of the Ausnützungsziffer: the colours, then storey by storey. */
function AzLegendeAnsicht() {
  const l = useSyncExternalStore(abonniereLegende, () => azLegende);
  if (!l) return null;
  return (
    <div className="mt-1 w-full rounded-md border bg-muted/30 p-2 text-[11px]">
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(AZ_FARBE.voll)} />zählt ganz</span>
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(AZ_FARBE.teilweise)} />zählt nur über der Normalgeschossfläche</span>
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(AZ_FARBE.nicht)} />zählt nicht</span>
        <span className="flex items-center gap-1.5"><Farbfeld farbe={alsCss(AZ_FARBE.fehlt)} />{NICHT_IM_PRUEFPAKET}</span>
      </div>
      {l.geschosse.map((g, i) => (
        <div key={`${g.name}-${i}`} className="mt-1.5 border-t pt-1">
          <div className="flex justify-between gap-2">
            <span className="font-medium">{g.name}</span>
            {g.zaehltM2 !== undefined && <span className="tabular-nums">zählt {flaecheText(g.zaehltM2)}</span>}
          </div>
          <div className="text-muted-foreground">{g.grund}</div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
            {g.raeume.map((r, j) => (
              <span key={`${r.name}-${j}`} className="flex items-center gap-1">
                <Farbfeld farbe={r.farbe} />
                {r.name}{r.hinweis ? ` (${r.hinweis})` : ''} <span className="tabular-nums">{flaecheText(r.flaecheM2)}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
      <div className="mt-1.5 flex justify-between border-t pt-1 font-semibold">
        <span>Angerechnet (Prüfpaket)</span>
        <span className="tabular-nums">{flaecheText(l.summeM2)}</span>
      </div>
    </div>
  );
}

// ── The dimension lines in the 3D view: one per art, drawn over the canvas, the pointer goes through them. ──
type Masslinie3D = {
  key: string;
  von: Punkt3;
  bis: Punkt3;
  mass: number;
  /** Shown before the value (the room name). */
  name?: string;
  /** Red for a value that breaks the rule. */
  verletzt?: boolean;
  /** Own colour of the label (a room's colour); the text is then dark. */
  farbe?: string;
  /** Unit of the value (default m). */
  einheit?: string;
  /** Only the label at `von` (no line): the area written on a room. */
  nurText?: boolean;
  /** The limit, shown after the value. */
  soll?: number;
  /** A room line: while the camera stands in a room, only the lines of that storey (floor to ceiling) are shown. */
  raum?: boolean;
};
type LinienArt = MasslinieArt;
let masslinien: Array<Masslinie3D & { art: LinienArt }> = [];
const hoerer = new Set<() => void>();
/** Replaces the lines of one art (`null`: removes all). */
function setzeMasslinien(art: LinienArt | null, liste: Masslinie3D[]) {
  masslinien = art ? [...masslinien.filter((m) => m.art !== art), ...liste.map((l) => ({ ...l, art }))] : [];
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

type Bildlinie = { key: string; x1: number; y1: number; x2: number; y2: number; text: string; farbe: string; textFarbe: string; nurText?: boolean };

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
        // Inside the building (walking): only the room lines of the storey the camera is on, else they shine through floors.
        const auge = useViewerStore.getState().cameraCallbacks.getViewpoint?.()?.position;
        const imGeschoss = (l: Masslinie3D) => !!auge && auge.y >= l.von.y - 0.2 && auge.y <= l.bis.y + 0.2;
        const drinnen = linien.some((l) => l.raum && imGeschoss(l));
        for (const l of linien) {
          if (l.raum && drinnen && !imGeschoss(l)) continue;
          const a = projekt(l.von);
          const b = projekt(l.bis);
          if (!a || !b) continue;
          const wert = `${l.mass.toFixed(l.einheit === 'm²' ? 1 : 2).replace('.', ',')} ${l.einheit ?? 'm'}`;
          neu.push({
            key: `${l.art}-${l.key}`,
            x1: r.left + a.x, y1: r.top + a.y, x2: r.left + b.x, y2: r.top + b.y,
            text: `${l.name ? `${l.name}: ` : ''}${wert}${l.soll !== undefined ? ` (Soll ${l.soll.toFixed(2).replace('.', ',')} m)` : ''}`,
            farbe: l.farbe ?? (l.verletzt ? '#dc2626' : 'var(--color-primary)'),
            textFarbe: l.farbe ? '#111827' : 'white',
            nurText: l.nurText,
          });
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
        // A label alone (a room) hangs below its point (the ceiling); a line's label sits on the middle of the line.
        const my = (l.y1 + l.y2) / 2 + (l.nurText ? 12 : 0);
        return (
          <g key={l.key} stroke={l.farbe} strokeWidth={2}>
            {!l.nurText && (
              <>
                <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
                <line x1={l.x1 - nx} y1={l.y1 - ny} x2={l.x1 + nx} y2={l.y1 + ny} />
                <line x1={l.x2 - nx} y1={l.y2 - ny} x2={l.x2 + nx} y2={l.y2 + ny} />
              </>
            )}
            <rect x={mx - (l.text.length * 7 + 12) / 2} y={my - 10} width={l.text.length * 7 + 12} height={20} rx={4} fill={l.farbe} stroke="none" />
            <text x={mx} y={my + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={l.textFarbe} stroke="none">{l.text}</text>
          </g>
        );
      })}
    </svg>,
    document.body,
  );
}

/** Lichte Höhe (5.4): every room with its measured height against the minimum, the too low ones first. */
function RaumhoehenTabelle({ k }: { k: Extract<Kontrolle, { art: 'raumhoehen' }> }) {
  const zeilen = [...k.raeume].sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM);
  const m = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;
  return (
    <table className="w-full text-[11px]">
      <thead>
        <tr className="border-b text-left text-muted-foreground">
          <th className="py-0.5 font-medium">Raum</th>
          <th className="py-0.5 text-right font-medium">Lichte Höhe</th>
          <th className="py-0.5 pl-3 font-medium">Mindestens {m(k.mindest)}</th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map((r, i) => (
          <tr key={`${r.name}-${i}`} className="border-b border-border/50">
            <td className="py-0.5">{r.name}</td>
            <td className="py-0.5 text-right tabular-nums">{m(r.hoeheM)}</td>
            <td className="py-0.5 pl-3" style={{ color: r.ok ? FARBE.ok : FARBE.verletzt }}>{r.ok ? '✓ erfüllt' : '✗ zu niedrig'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The 2D drawings kept: only the plan of the Grenzabstand (7.1); the room heights stay as a table. */
function behaltenIn2D(p: IvhbPunkt): boolean {
  return (p.nr === '7.1' && p.kontrolle?.art === 'lageplan') || p.kontrolle?.art === 'raumhoehen';
}

/**
 * Lichte Höhe (5.4): a BCF file with one topic per room below the minimum, so each can be assigned and followed up. The
 * viewpoint of a topic stands in the room (eye height 1.60 m, looking at its middle), the room selected and red; the first
 * topic carries a picture of the current view.
 */
async function raumhoehenBcf(p: IvhbPunkt, mindest: number, bild: string | null): Promise<string> {
  const zuTief = (p.masslinieRaeume ?? []).filter((r) => !r.ok);
  if (zuTief.length === 0) return 'Alle Räume halten die lichte Höhe ein: kein BCF nötig.';
  const state = useViewerStore.getState();
  const model = [...state.models.values()][0];
  const eintrag = gatherModelStores(state)[0];
  const boxVon = raumBoxen(model?.geometryResult?.meshes ?? []);
  const idVon = new Map<string, number>();
  for (const e of eintrag?.store.getEntitiesByType('IfcSpace') ?? []) idVon.set(eintrag!.store.entities.getGlobalId(e.expressId), e.expressId);
  const jetzt = state.cameraCallbacks.getViewpoint?.();
  const fov = jetzt?.fov ?? Math.PI / 4;
  const m = (v: number) => `${v.toFixed(2)} m`;
  const herkunft = p.herkunft ? `Grenzwert ${m(mindest)}, Herkunft: ${p.herkunft.text}${p.herkunft.links.length ? ` (${p.herkunft.links.map((l) => l.url).join(', ')})` : ''}` : `Grenzwert ${m(mindest)}`;

  const project = createBCFProject({ name: 'Baurecht-Prüfung: lichte Höhe' });
  zuTief.forEach((r, i) => {
    const id = idVon.get(r.guid);
    const b = id !== undefined ? boxVon.get(id) : undefined;
    // In the room when its extent is known, else the current view.
    const kamera =
      b && Number.isFinite(b.lo)
        ? {
            position: { x: b.x0 + (b.x1 - b.x0) * 0.15, y: b.lo + 1.6, z: b.z0 + (b.z1 - b.z0) * 0.15 },
            target: { x: (b.x0 + b.x1) / 2, y: b.lo + r.hoeheM / 2, z: (b.z0 + b.z1) / 2 },
            up: { x: 0, y: 1, z: 0 },
            fov,
            isOrthographic: false,
          }
        : jetzt
          ? { position: jetzt.position, target: jetzt.target, up: jetzt.up, fov, isOrthographic: false }
          : undefined;
    const topic = createBCFTopic({
      title: `Lichte Höhe zu niedrig: ${r.name} (${m(r.hoeheM)} < ${m(mindest)})`,
      description: [
        `Raum: ${r.name} (GlobalId ${r.guid})`,
        `Gemessene lichte Höhe: ${m(r.hoeheM)}`,
        `Mindestens: ${m(mindest)} — fehlt ${m(mindest - r.hoeheM)}`,
        herkunft,
      ].join('\n'),
      author: 'IFC-Lite Baurecht-Prüfung',
      topicType: 'Issue',
      topicStatus: 'Open',
      labels: ['Baurecht', 'Lichte Höhe'],
    });
    if (kamera) {
      addViewpointToTopic(
        topic,
        createViewpoint({
          camera: kamera,
          snapshot: i === 0 && bild ? bild : undefined,
          selectedGuids: [r.guid],
          coloredGuids: [{ color: 'FFFF0000', guids: [r.guid] }],
        }),
      );
    }
    addTopicToProject(project, topic);
  });
  const blob = await writeBCF(project);
  downloadBlob(blob, `${sanitizeFilename('Lichte-Hoehe-zu-niedrig')}.bcfzip`);
  return `BCF mit ${zuTief.length} ${zuTief.length === 1 ? 'Thema' : 'Themen'} heruntergeladen (ein Thema je zu niedrigem Raum, Ansicht im Raum).`;
}

/** The button of 5.4: exports the rooms below the minimum as BCF. */
function RaumhoehenBcfKnopf({ p, mindest }: { p: IvhbPunkt; mindest: number }) {
  const { captureSnapshot } = useBCF();
  const [meldung, setMeldung] = useState<string | null>(null);
  const anzahl = (p.masslinieRaeume ?? []).filter((r) => !r.ok).length;
  if (anzahl === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={async () => {
          setMeldung('BCF wird erstellt …');
          try {
            setMeldung(await raumhoehenBcf(p, mindest, await captureSnapshot()));
          } catch (e) {
            setMeldung(`BCF konnte nicht erstellt werden: ${e instanceof Error ? e.message : String(e)}`);
          }
        }}
        className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-muted"
      >
        <Download className="h-3 w-3" />
        BCF der {anzahl} zu niedrigen {anzahl === 1 ? 'Raums' : 'Räume'}
      </button>
      {meldung && <span className="text-[11px] text-muted-foreground">{meldung}</span>}
    </div>
  );
}

function KontrolleAnsicht({ k }: { k: Kontrolle }) {
  if (k.art === 'raumhoehen') return <RaumhoehenTabelle k={k} />;
  if (k.art === 'lageplan') return <GrenzabstandPlan daten={k.plan} />;
  return null;
}

/** Ziffern (Ausnützungsziffer and the others): only the current value and the limit, no bar. */
function ZifferWerte({ k }: { k: Extract<Kontrolle, { art: 'ziffer' }> }) {
  const z = (v: number) => `${v.toFixed(2).replace('.', ',')}${k.einheit ? ` ${k.einheit}` : ''}`;
  return (
    <p className="mt-0.5 text-[11px]">
      Aktuell: <span className="font-medium tabular-nums">{z(k.ist)}</span>
      <span className="text-muted-foreground"> · </span>
      Grenzwert: <span className="font-medium tabular-nums">{k.soll !== undefined ? z(k.soll) : 'nicht angegeben'}</span>
    </p>
  );
}

function Punkt({ p }: { p: IvhbPunkt }) {
  const [offen, setOffen] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const hatKontrolle = behaltenIn2D(p);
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
          {p.kontrolle?.art === 'ziffer' && <ZifferWerte k={p.kontrolle} />}
          {p.soll && (
            <p className="mt-0.5 text-[11px]">
              <span className="font-medium">Grenzwert = {p.soll}</span>
              <span className="text-muted-foreground"> · Herkunft: {p.herkunft?.text ?? 'von der Prüfung nicht angegeben'}</span>
              {p.herkunft?.links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-primary underline-offset-2 hover:underline">
                  <ExternalLink className="h-3 w-3" />
                  {l.titel}
                </a>
              ))}
            </p>
          )}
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
      {offen && hatKontrolle && p.kontrolle && (
        <div className="space-y-2 bg-muted/20 px-3 py-2">
          <KontrolleAnsicht k={p.kontrolle} />
          {p.kontrolle.art === 'raumhoehen' && <RaumhoehenBcfKnopf p={p} mindest={p.kontrolle.mindest} />}
        </div>
      )}
      {!p.masslinie && p.masslinieFehlt && (
        <div className="px-3 pb-2">
          <button
            type="button"
            disabled
            title={p.masslinieFehlt}
            className="flex cursor-not-allowed items-center gap-1 rounded border px-2 py-1 text-[11px] text-muted-foreground opacity-60"
          >
            <Ruler className="h-3 w-3" />
            Messlinie im 3D
          </button>
          <p className="mt-1 text-[11px] text-muted-foreground">{p.masslinieFehlt}</p>
        </div>
      )}
      {p.masslinie && (
        <div className="px-3 pb-2">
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
                  {p.masslinie === 'ausnuetzung' ? 'Räume im 3D' : p.masslinie === 'vollgeschosse' ? 'Geschosse im 3D' : 'Messlinie im 3D'}
                </button>
              )}
              <button type="button" onClick={() => { zuruecksetzen(); setMeldung(null); }} className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-muted">
                <RotateCcw className="h-3 w-3" />
                Zurücksetzen
              </button>
              {meldung && <span className="text-[11px] text-muted-foreground">{meldung}</span>}
              {p.masslinie === 'ausnuetzung' && <AzLegendeAnsicht />}
              {p.masslinie === 'vollgeschosse' && <VgLegendeAnsicht />}
            </div>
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

/** Whether a kern run was for one of the models loaded now (by the model name, as KernPruefung writes it). */
function fuerGeladenesModell(lauf: KernLauf | undefined, models: ReadonlyMap<string, { name?: string }>): KernLauf | undefined {
  if (!lauf) return undefined;
  return [...models.values()].some((m) => (m.name ?? '').replace(/\.ifc$/i, '') === lauf.ergebnis.kopf.modell) ? lauf : undefined;
}

/** The last kern run for a model loaded now, outside React (the 3D views). */
function kernLaufFuerGeladenesModell(): KernLauf | undefined {
  return fuerGeladenesModell(useKernLauf.getState().lauf, useViewerStore.getState().models);
}

/**
 * The Prüfpaket of the last kern run when it was for a model loaded now: the kern leads (TS.V10b), so chapters 4 to 8 show
 * its values and verdicts instead of the check's own.
 */
function usePaketWerte() {
  const lauf = useKernLauf((s) => s.lauf);
  const models = useViewerStore((s) => s.models);
  return useMemo(() => {
    const l = fuerGeladenesModell(lauf, models);
    return l ? paketWerteAus(l.paket.urteile, l.darstellung) : undefined;
  }, [lauf, models]);
}

export function IvhbRueckmeldung({ result }: { result: BaurechtCheckResult }) {
  const paket = usePaketWerte();
  const kapitel = useMemo(() => baueIvhbGliederung(result, true, paket), [result, paket]);
  if (kapitel.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted-foreground">
        Gegliedert wie die IVHB (Anhang 1, Begriffe und Messweisen), nur die gewählten Themen. Kapitel mit einer Verletzung sind offen. «Messlinie im 3D» zeigt die Messung im Modell; «Kontrolle» gibt es nur noch beim Grenzabstand (Lageplan) und bei der lichten Höhe (Tabelle).
      </p>
      {kapitel.map((c) => (
        <Kapitel key={c.nr} kapitel={c} offenStart={c.urteil === 'verletzt'} />
      ))}
      <Masslinien3D />
    </div>
  );
}

/**
 * Two buttons for the head of the result window: the feedback «Ergebnis nach IVHB» as an HTML page or as a PDF to pass on
 * (`lib/ivhb/rueckmeldungExport.ts`).
 */
export function RueckmeldungExportKnoepfe({ result }: { result: BaurechtCheckResult }) {
  const paket = usePaketWerte();
  const kapitel = useMemo(() => baueIvhbGliederung(result, true, paket), [result, paket]);
  const [laeuft, setLaeuft] = useState(false);
  if (kapitel.length === 0) return null;
  const kopf = () => ({
    adresse: result.adresse,
    zone: result.zone,
    erstellt: new Date().toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }),
  });
  const name = sanitizeFilename(`Baurecht-Rueckmeldung ${result.adresse}`.slice(0, 80));
  const knopf = 'flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs hover:bg-muted disabled:opacity-50';
  return (
    <>
      <button
        type="button"
        className={knopf}
        title="Rückmeldung als HTML-Seite speichern"
        onClick={() => downloadBlob(new Blob([rueckmeldungAlsHtml(kapitel, kopf())], { type: 'text/html;charset=utf-8' }), `${name}.html`)}
      >
        <Download className="h-3.5 w-3.5" />
        HTML
      </button>
      <button
        type="button"
        className={knopf}
        title="Rückmeldung als PDF speichern"
        disabled={laeuft}
        onClick={async () => {
          setLaeuft(true);
          try {
            downloadBlob(await rueckmeldungAlsPdf(kapitel, kopf()), `${name}.pdf`);
          } finally {
            setLaeuft(false);
          }
        }}
      >
        <Download className="h-3.5 w-3.5" />
        PDF
      </button>
    </>
  );
}
