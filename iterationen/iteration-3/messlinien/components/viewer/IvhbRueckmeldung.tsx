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
import { useViewerStore } from '@/store';
import { gatherModelStores } from '@/hooks/gatherModelStores';
import { listBuildings } from '@/hooks/baurechtBuildings';
import { oberflaecheAus, obersteHoeheBei } from '@/lib/baurecht-kern/dachHoehe';
import { bestimmeBezugsebene, FOOTPRINT_EXCLUDE_TYPES } from '@/lib/geo/gebaeudeMessung';
import { projectedPointToViewer } from '@/lib/geo/projected-to-viewer';
import { metersToMapUnits } from '@/lib/geo/cesium-placement';
import { reprojectLv95ToPoint } from '@/lib/geo/lv95';
import { totalYupOffset } from '@/lib/geo/coordinate-frame';
import { selectAnchorGeoref } from '@/lib/geo/useAnchorGeoreference';
import { azGeschosseAusPruefpaket, azStatusVonRaum, NICHT_IM_PRUEFPAKET, type AzRaum, type AzStatus } from '@/lib/ivhb/azRaeume';
import { applyLevelDisplayMode } from '@/store/levelDisplay';
import { computeStoreyOffsets } from '@/lib/level-offsets';
import type { LevelDisplayMode } from '@/store/slices/levelDisplaySlice';
import { baueIvhbAusPaket, paketWerteAus, type IvhbKapitel, type IvhbPunkt, type Kontrolle, type MasslinieArt } from '@/lib/ivhb/ivhbGliederung';
import type { Urteil } from '@/lib/rdf/klartext';
import { URTEIL_TEXT } from '@/lib/rdf/klartext';
import { GrenzabstandPlan } from './GrenzabstandPlan';
import type { KernDarstellung } from '@/lib/baurecht-kern/darstellung';
import { useKernLauf, type KernLauf } from '@/lib/baurecht-kern/paket';
import { kernGelaende, kernGelaendeAbonnieren } from '@/lib/baurecht-kern/kernGelaende';
import { lageText, legeKernLinien, ZUSTAND_FARBE, type GelegteKernLinien, type VorbereiteteLinien, type ViewerPunkt } from '@/lib/baurecht-kern/kernLinien';
import { entflechteBeschriftungen, imRahmen, schildRahmen, stelleImBild, stuecke, verdeckerAus, type Stueck } from '@/lib/baurecht-kern/masslinienBild';
import { MasslinienSvg, type Bildlinie } from '@/lib/baurecht-kern/masslinienSvg';
import { RechtsgrundlageText } from './RechtsgrundlageText';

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
function kasten(meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> }>, extra: Punkt3[] = []): { min: Punkt3; max: Punkt3 } | null {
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
  return Number.isFinite(min.x) ? { min, max } : null;
}

function axonometrie(meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; origin?: ArrayLike<number> }>, extra: Punkt3[] = []) {
  const state = useViewerStore.getState();
  state.setGhostExceptEntities(null);
  const k = kasten(meshes, extra);
  if (!k) return;
  const { min, max } = k;
  const luft = 0.2 * Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
  const kamera = state.cameraCallbacks;
  kamera.frameClashRegion?.(
    { x: min.x - luft, y: min.y - luft, z: min.z - luft },
    { x: max.x + luft, y: max.y + luft, z: max.z + luft },
  );
  // Projektteam 03.12.: as large as possible. Once the camera stands in the isometric pose, it moves in along its direction until
  // the box (building, rooms, lines) fills the view with a small margin.
  const auftrag = ++einrahmung;
  void (async () => {
    for (let i = 0; i < 40 && kamera.isCameraTweening?.(); i++) await new Promise((r) => setTimeout(r, 50));
    if (auftrag !== einrahmung) return;
    await kamera.frameBounds?.(min, max, { padding: EINRAHMUNG_RAND, durationMs: 250 });
  })();
}

/**
 * Projektteam 04.12.: the view for a line one wants to read directly. Länge and Breite: the camera stands in front of the line, outside
 * the building, and looks at it at a right angle (a little from above). Heights: the camera stands in front of the facade the
 * lines are on, nearly level. Then the view is fitted tight onto the building and the lines. `false` where there is no clear
 * direction (a single line in the middle of the building): the axonometric view is taken then.
 */
const MIT_SENKRECHTER_ANSICHT: ReadonlySet<MasslinieArt> = new Set(['laenge', 'breite', 'fassadenhoehe', 'giebelhoehe', 'gesamthoehe']);
function senkrechteAnsicht(art: MasslinieArt, meshes: Parameters<typeof axonometrie>[0], liste: ReadonlyArray<{ von: Punkt3; bis: Punkt3 }>): boolean {
  if (!MIT_SENKRECHTER_ANSICHT.has(art) || liste.length === 0) return false;
  const state = useViewerStore.getState();
  const kamera = state.cameraCallbacks;
  const aktuell = kamera.getViewpoint?.();
  if (!kamera.applyViewpoint || !aktuell) return false;
  const haus = kasten(meshes);
  const alles = kasten(meshes, liste.flatMap((l) => [l.von, l.bis]));
  if (!haus || !alles) return false;
  const mitte = { x: (haus.min.x + haus.max.x) / 2, z: (haus.min.z + haus.max.z) / 2 };
  const waagrecht = (l: { von: Punkt3; bis: Punkt3 }) => Math.hypot(l.bis.x - l.von.x, l.bis.z - l.von.z);
  let n: { x: number; z: number };
  let hoehenwinkel: number;
  if (art === 'laenge' || art === 'breite') {
    // in front of the longest line: at a right angle to it, on the side away from the building
    const l = [...liste].sort((a, b) => waagrecht(b) - waagrecht(a))[0];
    const lang = waagrecht(l);
    if (lang < 0.1) return false;
    const dx = (l.bis.x - l.von.x) / lang, dz = (l.bis.z - l.von.z) / lang;
    n = { x: -dz, z: dx };
    const mx = (l.von.x + l.bis.x) / 2 - mitte.x, mz = (l.von.z + l.bis.z) / 2 - mitte.z;
    if (n.x * mx + n.z * mz < 0) n = { x: -n.x, z: -n.z };
    hoehenwinkel = 28;
  } else {
    // in front of the facade: from the middle of the building to the middle of the lines
    const cx = liste.reduce((s, l) => s + (l.von.x + l.bis.x) / 2, 0) / liste.length - mitte.x;
    const cz = liste.reduce((s, l) => s + (l.von.z + l.bis.z) / 2, 0) / liste.length - mitte.z;
    const lang = Math.hypot(cx, cz);
    if (lang < 0.5) return false;
    n = { x: cx / lang, z: cz / lang };
    hoehenwinkel = 10;
  }
  const w = (hoehenwinkel * Math.PI) / 180;
  const ziel = { x: (alles.min.x + alles.max.x) / 2, y: (alles.min.y + alles.max.y) / 2, z: (alles.min.z + alles.max.z) / 2 };
  const abstand = 3 * Math.max(alles.max.x - alles.min.x, alles.max.y - alles.min.y, alles.max.z - alles.min.z, 1);
  state.setGhostExceptEntities(null);
  kamera.applyViewpoint({
    position: { x: ziel.x + n.x * Math.cos(w) * abstand, y: ziel.y + Math.sin(w) * abstand, z: ziel.z + n.z * Math.cos(w) * abstand },
    target: ziel,
    up: { x: 0, y: 1, z: 0 },
    fov: aktuell.fov,
    projectionMode: 'perspective',
  }, true, 300);
  const auftrag = ++einrahmung;
  void (async () => {
    await new Promise((r) => setTimeout(r, 350));
    for (let i = 0; i < 40 && kamera.isCameraTweening?.(); i++) await new Promise((r) => setTimeout(r, 50));
    if (auftrag !== einrahmung) return;
    await kamera.frameBounds?.(alles.min, alles.max, { padding: EINRAHMUNG_RAND, durationMs: 250 });
  })();
  return true;
}

/** Margin of the tight framing: multiple of the box (1 = edge to edge). */
const EINRAHMUNG_RAND = 1.08;
/** The last framing asked for; a newer one (or Zurücksetzen) cancels the step of an older one. */
let einrahmung = 0;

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
  vollgeschosse: 'Geschosse',
  messlinie: 'Messlinie',
  flaeche: 'Fläche',
  bauteil: 'Bauteile',
  seite: 'Seite',
  raeume: 'Räume',
};
/** Text of the button in the point. */
const KNOPF: Partial<Record<MasslinieArt, string>> = {
  ausnuetzung: 'Räume im 3D', raeume: 'Räume im 3D', vollgeschosse: 'Geschosse im 3D', flaeche: 'Fläche im 3D', bauteil: 'Dach im 3D', seite: 'Seite im 3D',
};

/**
 * Draws the dimension lines of a point into the 3D view. Länge, Breite, the heights and the Grenzabstand: the lines the kern
 * measured on, taken from the Prüfpaket (`zeigeKernLinien`); lichte Höhe from the floor of the deciding room upward.
 */
async function zeigeMasslinie(p: IvhbPunkt, melde?: (text: string) => void): Promise<string> {
  const art = p.masslinie;
  if (!art) return '';
  // One point at a time: the lines, rooms and walking of the point shown before go away.
  zuruecksetzen();
  const state = useViewerStore.getState();
  const [modelId, model] = [...state.models.entries()][0] ?? [];
  const alle = model?.geometryResult?.meshes ?? [];
  if (alle.length === 0) return 'Keine Geometrie geladen.';
  const store = gatherModelStores(state)[0]?.store;
  const haus = store?.spatialHierarchy ? listBuildings(store.spatialHierarchy.project)[0] : undefined;
  const eigene = haus ? alle.filter((m) => haus.elementIds.has(m.expressId)) : [];
  const meshes = eigene.length > 0 ? eigene : alle;
  if (art === 'lichteHoehe') return zeigeLichteHoehen(p, alle, store);
  if (art === 'ausnuetzung') return zeigeAzRaeume(p, alle, haus);
  if (art === 'vollgeschosse') return zeigeGeschosse(p, alle, haus);
  if (art === 'raeume') return zeigeGewerbeRaeume(p, alle, haus);
  if (art === 'bauteil') return zeigeBauteile(p, meshes);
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
  return zeigeKernLinien(p, art, meshes, y, modelId, melde);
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
  einrahmung++;
  farbAuftrag++;
  kernLinienNeu?.();
  kernLinienNeu = undefined;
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
const LH_FARBE = { ok: [0.2, 0.66, 0.38, 0.3], zuTief: [0.86, 0.15, 0.15, 0.55], zustand: [0.61, 0.64, 0.69, 0.35] } satisfies Record<string, [number, number, number, number]>;

/**
 * Lichte Höhe (5.4): a vertical line in the middle of every measured room, from its floor up as high as the check measured
 * it. Projektteam 03.12.: the camera looks from outside onto all storeys (axonometric, framed on the rooms and their lines); the
 * rooms are see-through, so the lines of every storey can be seen. Walking through the building stays possible («Begehen»).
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
  type Box = { lo: number; hi: number; x0: number; x1: number; z0: number; z1: number };
  const boxVon = new Map<number, Box>();
  for (const m of alle) {
    if (!raumIds.has(m.expressId)) continue;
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
  const linien: Masslinie3D[] = [];
  const punkte: Punkt3[] = [];
  for (const r of raeume) {
    const id = idVon.get(r.guid);
    const b = id !== undefined ? boxVon.get(id) : undefined;
    if (!b || !Number.isFinite(b.lo)) continue;
    const mx = (b.x0 + b.x1) / 2;
    const mz = (b.z0 + b.z1) / 2;
    // DAR.7: a room without Urteil («nicht anwendbar»): no line, only its label in grey at 2 m (no value shown)
    if (r.zustand) {
      linien.push({ key: r.guid, von: { x: mx, y: b.lo, z: mz }, bis: { x: mx, y: b.lo + 2, z: mz }, mass: 2, name: r.name, text: `${r.name}: ${r.zustand}`, farbe: ZUSTAND_FARBE, nurText: true, raum: true });
      continue;
    }
    const l: Masslinie3D = {
      key: r.guid,
      von: { x: mx, y: b.lo, z: mz },
      bis: { x: mx, y: b.lo + r.hoeheM, z: mz },
      mass: r.hoeheM,
      name: r.name,
      verletzt: !r.ok,
      raum: true,
      // DAR.7: the other lichte-Höhe Mass «nicht anwendbar» in the same label
      ...(r.zusatz ? { text: `${r.name}: ${r.hoeheM.toFixed(2).replace('.', ',')} m; ${r.zusatz}` } : {}),
    };
    linien.push(l);
    punkte.push({ x: b.x0, y: b.lo, z: b.z0 }, { x: b.x1, y: Math.max(b.hi, l.bis.y), z: b.z1 });
  }
  if (linien.length === 0) return 'Die Räume sind im Modell nicht gefunden.';
  setzeMasslinien('lichteHoehe', linien);
  const st = useViewerStore.getState();
  // From outside onto all storeys, framed on the rooms and the tops of their lines; first, as framing resets the isolation.
  axonometrie([], punkte);
  // Only the rooms (walls, slabs, roofs and the rest hidden, so no floor hides the storey below); the rooms below the
  // minimum red, the others light green. See-through, so the line in each room stays visible.
  const modelId = gatherModelStores(st)[0]?.modelId;
  if (modelId !== undefined) {
    const gid = (expressId: number) => st.toGlobalId(modelId, expressId);
    if (!st.typeVisibility.spaces) {
      st.toggleTypeVisibility('spaces');
      azAnsicht.raeumeEingeschaltet = true;
    }
    st.clearEntitySelection();
    st.setIsolatedEntities(new Set([...raumIds].map(gid)));
    azAnsicht.isoliert = true;
    const farben = new Map<number, RGBA>();
    for (const r of raeume) {
      const id = idVon.get(r.guid);
      // The violated Urteile come first in the list: a room with two Urteile keeps the worse one.
      if (id !== undefined && !farben.has(gid(id))) farben.set(gid(id), r.zustand ? LH_FARBE.zustand : r.ok ? LH_FARBE.ok : LH_FARBE.zuTief);
    }
    st.setPendingColorUpdates(farben);
    azAnsicht.gefaerbt = true;
  }
  if (st.activeTool === 'measure' || st.activeTool === 'walk') st.setActiveTool('select');
  const zuTief = raeume.filter((r) => !r.ok).length;
  const grau = linien.filter((l) => l.nurText).length;
  return `Lichte Höhe: ${linien.length > grau ? `${linien.length - grau} Räume mit Messlinie (Mitte des Raums, vom Boden aufwärts)${zuTief ? `, ${zuTief} zu niedrig (Raum und Linie rot)` : ''}${grau ? '; ' : ''}` : ''}${grau ? `${grau} Räume nicht anwendbar (grau, ohne Linie, kein Urteil)` : ''}. Gezeigt werden nur die Räume, von aussen auf alle Geschosse. Zum Durchgehen «Begehen» wählen: dann zeigt die Ansicht die Linien des Geschosses, auf dem du stehst. Zurücksetzen entfernt die Linien.`;
}

/**
 * LIN.1: the lines the kern measured on (Prüfpaket, LV95; heights LN02), placed in the viewer by the georeference of the model.
 * Nothing is measured here. Lines without a height (Länge, Breite, Grenzabstand) are drawn on the ground (`y`). DAR.1: the
 * areas of the kern and, dashed, the Seiten of the Urteile that have no line, on the ground too. DAR.2: «on the ground» is the
 * terrain of the surroundings (kernGelaende.ts) at each point; only where there is none, ±0.00 (`y`).
 */
async function zeigeKernLinien(
  p: IvhbPunkt,
  art: MasslinieArt,
  meshes: ReadonlyArray<{ ifcType?: string; positions: ArrayLike<number>; indices: ArrayLike<number>; origin?: ArrayLike<number> }>,
  y: number,
  modelId?: string,
  melde?: (text: string) => void,
): Promise<string> {
  const linien = p.messlinien ?? [];
  const flaechen = p.flaechen ?? [];
  const orte = p.orte ?? [];
  const name = art === 'messlinie' || art === 'flaeche' || art === 'seite' ? p.titel : NAME[art];
  if (linien.length + flaechen.length + orte.length === 0) return `${name}: keine Messlinie im Prüfpaket.`;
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
  // into viewer space; the height (y) only where the kern gave one, the rest is laid on the terrain by legeKernLinien
  const insModell = async ([e, n, h]: readonly number[]): Promise<ViewerPunkt | null> => {
    const proj = await reprojectLv95ToPoint(e, n, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
    if (!proj) return null;
    const height = h === undefined ? undefined : metersToMapUnits(h, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale);
    const v = projectedPointToViewer({ ...proj, height }, anchor.eff, originViewer);
    return h === undefined ? { x: v.x, z: v.z } : { x: v.x, y: v.y, z: v.z };
  };
  const vor: VorbereiteteLinien = { linien: [], flaechen: [], orte: [] };
  for (const l of linien) {
    const [von, bis] = await Promise.all([insModell(l.von), insModell(l.nach)]);
    if (von && bis) vor.linien.push({ von, bis, l });
  }
  for (const f of flaechen) {
    const ringe = await Promise.all(f.ringe.map(async (r) => (await Promise.all(r.map(insModell))).filter((q) => q !== null)));
    vor.flaechen.push({ ringe, f });
  }
  for (const o of orte) {
    const [von, bis] = await Promise.all([insModell(o.von), insModell(o.nach)]);
    if (von && bis) vor.orte.push({ von, bis, o });
  }
  const text = (g: GelegteKernLinien, mitGelaende: boolean) => {
    const rot = g.liste.filter((l) => l.verletzt).length;
    const was = [
      ...(g.nLinien ? [`${g.nLinien === 1 ? '1 Messlinie' : `${g.nLinien} Messlinien`} des Kerns`] : []),
      // DAR.9: the Teile of the Bauvolumen: their Grundriss coloured, the Volumen in the label
      ...(g.nFlaechen ? [flaechen.every((f) => f.koerper)
        ? `${g.nFlaechen === 1 ? 'der Körper' : `${g.nFlaechen} Körper`} des Bauvolumens über dem Umriss (eingefärbt, das gezählte Volumen im Schild)`
        : flaechen.every((f) => f.einheit === 'm³')
        ? `${g.nFlaechen === 1 ? '1 Teilvolumen' : `${g.nFlaechen} Teilvolumen`} des Kerns (Grundriss eingefärbt, Volumen im Schild)`
        : `${g.nFlaechen === 1 ? '1 Fläche' : `${g.nFlaechen} Flächen`} des Kerns`] : []),
      ...(g.nOrte ? [`${g.nOrte} ${g.nOrte === 1 ? 'Seite' : 'Seiten'} als Ort (gestrichelt, keine Messlinie)`] : []),
    ].join(', ');
    return `${name}: ${was} im 3D${rot ? `; ${rot} nicht eingehalten (rot)` : ''}${p.zustand ? `; grau: ${p.zustand}, kein Urteil` : ''}.${lageText(g, mitGelaende)}${
      art === 'gesamthoehe' ? ' Die Linie steht am massgebenden Punkt des Dachs (grösster Höhenunterschied); ihr Fuss liegt auf dem Terrain lotrecht darunter.' : ''
    }${p.masslinieVerworfen ? ` ${p.masslinieVerworfen}.` : ''} Zurücksetzen entfernt die Linien.`;
  };
  // Projektteam 04.12.: the Dachaufbauten are measured on the roof: their lines lie on it (the topmost surface of the building)
  const oberflaeche = /dachaufbau/i.test(p.titel) ? oberflaecheAus(meshes, FOOTPRINT_EXCLUDE_TYPES) : undefined;
  const dachBei = oberflaeche ? (x: number, z: number) => obersteHoeheBei(oberflaeche, x, z) : undefined;
  const gelaende = kernGelaende(modelId);
  const g = legeKernLinien(vor, art, gelaende, y, dachBei);
  if (g.liste.length === 0) return 'Die Linien liessen sich nicht ins Modell umrechnen.';
  setzeMasslinien(art, g.liste);
  const punkteDerLinien = g.liste.flatMap((l) => [l.von, l.bis, ...(l.ringe ?? []).flat()]);
  if (!senkrechteAnsicht(art, meshes, g.liste)) axonometrie(meshes, punkteDerLinien);
  if (useViewerStore.getState().activeTool === 'measure') useViewerStore.getState().setActiveTool('select');
  // DAR.2b: comes the terrain later (the large one after loading) or goes, the points without a height move with it; the view stays
  if (g.aufGelaende + g.aufNull > 0) {
    kernLinienNeu = kernGelaendeAbonnieren(() => {
      if (!masslinien.some((x) => x.art === art)) return;
      const jetzt = kernGelaende(modelId);
      const neu = legeKernLinien(vor, art, jetzt, y, dachBei);
      setzeMasslinien(art, neu.liste);
      melde?.(text(neu, !!jetzt));
    });
  }
  return text(g, !!gelaende);
}

/** DAR.2b: the unsubscribe of the lines that follow the terrain (one Prüfpunkt at a time, ended by zuruecksetzen). */
let kernLinienNeu: (() => void) | undefined;

/** DAR.1: the elements the Urteil was measured on (Dachneigung), coloured; nothing else changes. */
function zeigeBauteile(p: IvhbPunkt, meshes: Parameters<typeof axonometrie>[0]): string {
  const state = useViewerStore.getState();
  const eintrag = gatherModelStores(state)[0];
  if (!eintrag) return 'Kein Modell geladen.';
  const farben = new Map<number, RGBA>();
  for (const b of p.bauteile ?? []) {
    const e = eintrag.store.entities.getExpressIdByGlobalId(b.guid);
    if (e < 0) continue;
    const id = state.toGlobalId(eintrag.modelId, e);
    if (b.ok && farben.has(id)) continue; // the worse of two Urteile
    farben.set(id, b.zustand ? GRAU.dunkel : b.ok ? VG_FARBE.ja : VG_FARBE.rot); // DAR.8: «nicht geregelt» grey
  }
  if (farben.size === 0) return 'Die Bauteile sind im Modell nicht gefunden.';
  axonometrie(meshes);
  state.setPendingColorUpdates(farben);
  azAnsicht.gefaerbt = true;
  if (state.activeTool === 'measure') state.setActiveTool('select');
  const rot = [...farben.values()].filter((f) => f === VG_FARBE.rot).length;
  return `${p.titel}: ${farben.size} ${farben.size === 1 ? 'Bauteil' : 'Bauteile'}, an denen der Kern gemessen hat${p.zustand ? ` (grau: ${p.ist ?? p.zustand}, kein Urteil)` : rot ? `; ${rot} nicht eingehalten (rot)` : ' (grün)'}. Zurücksetzen entfernt die Farbe.`;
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
function raumBoxen(alle: ReadonlyArray<RaumMesh & { ifcType?: string }>, auch: ReadonlySet<number> = new Set()): Map<number, RaumBox> {
  const boxVon = new Map<number, RaumBox>();
  for (const m of alle) {
    if (m.ifcType !== 'IfcSpace' && !auch.has(m.expressId)) continue;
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

/** The last room view coloured; a newer one (or Zurücksetzen) stops the colours of an older one being set again. */
let farbAuftrag = 0;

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
  // Projektteam 03.12.: on a slower machine the lifted storeys are rebuilt later than the wait above, and the colours were gone (6.2:
  // the Untergeschoss grey, not green). They are set again a few times while the view is still shown.
  const auftrag = ++farbAuftrag;
  for (const ms of [500, 1200, 2500]) {
    setTimeout(() => { if (auftrag === farbAuftrag) useViewerStore.getState().setPendingColorUpdates(new Map(farben)); }, ms);
  }
  if (state.activeTool === 'measure') state.setActiveTool('select');
}

/**
 * The rooms of the kern run (Prüfpaket) that the model has, optionally only those of one building. Values and storey come
 * from the kern and are matched by GUID; the model gives only the element and its geometry (RAUM.2, D45, D60).
 */
function raeumeAusPruefpaket(
  store: NonNullable<ReturnType<typeof gatherModelStores>[number]['store']>,
  kern: KernDarstellung,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): AzRaum[] {
  const kernRaum = new Map(kern.raeume.map((r) => [r.guid, r]));
  return store
    .getEntitiesByType('IfcSpace')
    .filter((e) => !haus || haus.elementIds.has(e.expressId))
    .flatMap((e) => {
      const guid = store.entities.getGlobalId(e.expressId);
      const k = kernRaum.get(guid);
      return k ? [{ expressId: e.expressId, guid, name: k.name ?? (store.entities.getName(e.expressId) || 'Raum'), flaecheM2: k.flaecheM2 ?? null, anrechenbar: k.anrechenbar, geschoss: k.geschoss ?? '' }] : [];
    });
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
  if (p.zustand) return zeigeZustandRaeume(p, alle, haus);
  const kern = kernLaufFuerGeladenesModell()?.darstellung;
  if (!kern) return `Ausnützungsziffer je Geschoss und Raum: ${NICHT_IM_PRUEFPAKET}. Zuerst den Prüfkern laufen lassen (Prüfergebnis, «Prüfen (A)»).`;
  const boxVon = raumBoxen(alle);
  const raeume = raeumeAusPruefpaket(store, kern, haus);
  if (raeume.length === 0) return `Keine Räume im Prüfpaket (${NICHT_IM_PRUEFPAKET}).`;

  // The storey of each room (as the kern assigns it), and how that storey counts in the Prüfpaket.
  const geschosse = azGeschosseAusPruefpaket(p.azGeschosse ?? [], kern);
  const geschossNach = new Map(geschosse.map((g) => [g.guid, g]));
  const raumNach = new Map(raeume.map((r) => [r.expressId, r]));
  const statusVon = (r: AzRaum): AzStatus => azStatusVonRaum(r, geschossNach.get(r.geschoss));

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
  const gruppen: AzLegende['geschosse'] = [...new Set(raeume.map((r) => r.geschoss))]
    .sort((a, b) => (reihenfolge.get(b) ?? -1) - (reihenfolge.get(a) ?? -1))
    .map((guid) => {
      const g = geschossNach.get(guid);
      return {
        name: g?.name ?? 'Ohne Geschoss',
        grund: g?.grund ?? `${NICHT_IM_PRUEFPAKET}.`,
        zaehltM2: g?.zaehltM2,
        raeume: raeume
          .filter((r) => r.geschoss === guid)
          .map((r) => ({ name: r.name, flaecheM2: r.flaecheM2, farbe: alsCss(AZ_FARBE[statusVon(r)]), hinweis: r.anrechenbar === undefined ? `anrechenbar ${NICHT_IM_PRUEFPAKET}` : r.anrechenbar ? undefined : 'Raum nicht anrechenbar' })),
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

/** Geschosszahlen (6.1 to 6.3 and others): green (red where the Urteil is violated) the storeys that count, grey the others. */
const VG_FARBE = { ja: [0.2, 0.66, 0.38, 1] as RGBA, rot: [0.86, 0.15, 0.15, 1] as RGBA, nein: [0.5, 0.5, 0.53, 1] as RGBA };
/** DAR.7: the views of points without Urteil (Zustand, R3): only greys. */
const GRAU = { dunkel: [0.42, 0.45, 0.5, 1] as RGBA, hell: [0.82, 0.83, 0.86, 1] as RGBA };

/**
 * Geschosszahlen: the same room view without labels, each room coloured by its storey, whether it counts; the legend lists the
 * storeys with the check's reason. A storey without rooms is shown by its elements.
 */
async function zeigeGeschosse(
  p: IvhbPunkt,
  alle: ReadonlyArray<RaumMesh & { ifcType?: string }>,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): Promise<string> {
  const eintrag = gatherModelStores(useViewerStore.getState())[0];
  if (!eintrag) return 'Kein Modell geladen.';
  const { modelId, store } = eintrag;
  const geschosse = p.vgGeschosse ?? [];
  if (geschosse.length === 0) return 'Keine Geschosse im Ergebnis.';
  const kern = kernLaufFuerGeladenesModell()?.darstellung;
  if (!kern) return `${p.titel}: ${NICHT_IM_PRUEFPAKET}. Zuerst den Prüfkern laufen lassen (Prüfergebnis, «Prüfen (A)»).`;
  const raeume = raeumeAusPruefpaket(store, kern, haus);
  const mitRaeumen = new Set(raeume.map((r) => r.geschoss));
  const mitMesh = new Set(alle.map((m) => m.expressId));
  const ohne = geschosse.filter((g) => !mitRaeumen.has(g.guid));
  const bauteile = ohne.flatMap((g) => {
    const e = store.entities.getExpressIdByGlobalId(g.guid);
    return (e < 0 ? [] : (store.spatialHierarchy?.getStoreyElements(e) ?? [])).filter((x) => mitMesh.has(x)).map((expressId) => ({ expressId, guid: String(expressId), geschoss: g.guid }));
  });
  const mitBauteilen = new Set(bauteile.map((b) => b.geschoss));
  const teile: Array<{ expressId: number; guid: string; geschoss: string }> = [...raeume, ...bauteile];
  if (teile.length === 0) return `Weder Räume im Prüfpaket (${NICHT_IM_PRUEFPAKET}) noch Bauteile der Geschosse im Modell: die Geschosse lassen sich so nicht zeigen.`;
  const boxVon = raumBoxen(alle, new Set(bauteile.map((b) => b.expressId)));
  const geschossNach = new Map(geschosse.map((g) => [g.guid, g]));
  const teilNach = new Map(teile.map((r) => [r.expressId, r]));
  // DAR.7: without Urteil (p.zustand) grey: dark the storeys the Mass counts, light the others
  const ja = p.zustand ? GRAU.dunkel : p.urteil === 'verletzt' ? VG_FARBE.rot : VG_FARBE.ja;
  const nein = p.zustand ? GRAU.hell : VG_FARBE.nein;
  const farbeVon = (e: number): RGBA => {
    const g = geschossNach.get(teilNach.get(e)!.geschoss);
    return g === undefined ? AZ_FARBE.fehlt : g.zaehlt ? ja : nein;
  };

  await zeigeRaeumeExplodiert({ store, modelId, raeume: teile, boxVon, farbeVon, art: 'vollgeschosse' });

  // Top down, as the storeys stand.
  setzeVgLegende({
    farben: [
      { farbe: alsCss(ja), text: `zählt (${p.titel})${p.zustand ? `, ${p.zustand}` : ''}` },
      { farbe: alsCss(nein), text: 'zählt nicht' },
      { farbe: alsCss(AZ_FARBE.fehlt), text: `Geschossart ${NICHT_IM_PRUEFPAKET}` },
    ],
    zeilen: [...geschosse]
      .sort((a, b) => b.hoehe - a.hoehe)
      .map((g) => ({
        name: g.name, art: g.art, farbe: alsCss(g.zaehlt ? ja : nein), grund: g.grund,
        ...(mitRaeumen.has(g.guid) ? {} : { hinweis: mitBauteilen.has(g.guid) ? 'keine Räume, gezeigt sind die Bauteile' : 'keine Räume, im 3D nicht sichtbar' }),
      })),
  });
  if (p.zustand) return `${p.titel}: ${p.zustand}, kein Urteil. Grau: dunkel die Geschosse der Art, die das Mass zählt, hell die übrigen. Die Legende unten nennt je Geschoss den Grund. Zurücksetzen blendet wieder alles ein.`;
  const n = geschosse.filter((g) => g.zaehlt).length;
  return `${p.titel}: ${n} von ${geschosse.length} Geschossen ${n === 1 ? 'zählt' : 'zählen'} (${p.urteil === 'verletzt' ? 'rot, nicht eingehalten' : 'grün'}), die anderen grau.${p.ist !== undefined && p.ist !== String(n) ? ` Istwert im Prüfpaket: ${p.ist}.` : ''} Gezeigt werden die Räume jedes Geschosses; die Legende unten nennt je Geschoss den Grund. Zurücksetzen blendet wieder alles ein.`;
}

/** DAR.1: rooms by their share of Gewerbe (teilGewerbeanteil of the Prüfpaket). */
const GEWERBE_FARBE = { gewerbe: [0.23, 0.47, 0.85, 1] as RGBA, gemischt: [0.96, 0.62, 0.2, 1] as RGBA, wohnen: [0.2, 0.66, 0.38, 1] as RGBA };

/** DAR.1: Gewerbeanteil and Wohnanteil: the room view of the Ausnützungsziffer, each room coloured by its share of Gewerbe. */
async function zeigeGewerbeRaeume(
  p: IvhbPunkt,
  alle: ReadonlyArray<RaumMesh & { ifcType?: string }>,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): Promise<string> {
  if (p.zustand) return zeigeZustandRaeume(p, alle, haus);
  const eintrag = gatherModelStores(useViewerStore.getState())[0];
  const kern = kernLaufFuerGeladenesModell()?.darstellung;
  if (!eintrag || !kern) return `${p.titel}: ${NICHT_IM_PRUEFPAKET}.`;
  const raeume = raeumeAusPruefpaket(eintrag.store, kern, haus);
  if (raeume.length === 0) return `Keine Räume im Prüfpaket (${NICHT_IM_PRUEFPAKET}).`;
  const anteil = new Map(kern.raeume.map((r) => [r.guid, r.gewerbeanteil]));
  const raumNach = new Map(raeume.map((r) => [r.expressId, r]));
  const artVon = (r: AzRaum): { text: string; farbe: RGBA } => {
    const a = anteil.get(r.guid);
    if (r.anrechenbar === false) return { text: 'nicht anrechenbar', farbe: AZ_FARBE.nicht };
    if (a === undefined) return { text: `Gewerbeanteil ${NICHT_IM_PRUEFPAKET}`, farbe: AZ_FARBE.fehlt };
    return a >= 1 ? { text: 'Gewerbe', farbe: GEWERBE_FARBE.gewerbe } : a > 0 ? { text: 'anteilig Gewerbe', farbe: GEWERBE_FARBE.gemischt } : { text: 'Wohnen', farbe: GEWERBE_FARBE.wohnen };
  };
  await zeigeRaeumeExplodiert({
    store: eintrag.store,
    modelId: eintrag.modelId,
    raeume,
    boxVon: raumBoxen(alle),
    farbeVon: (e) => artVon(raumNach.get(e)!).farbe,
    schildVon: (e) => {
      const r = raumNach.get(e);
      return r && r.flaecheM2 !== null ? { mass: r.flaecheM2, name: r.name } : null;
    },
    art: 'raeume',
  });
  const zahl = new Map<string, { n: number; farbe: RGBA }>();
  for (const r of raeume) { const a = artVon(r); zahl.set(a.text, { n: (zahl.get(a.text)?.n ?? 0) + 1, farbe: a.farbe }); }
  setzeVgLegende({ farben: [...zahl].map(([text, x]) => ({ farbe: alsCss(x.farbe), text: `${text}: ${x.n} ${x.n === 1 ? 'Raum' : 'Räume'}` })), zeilen: [] });
  return `${p.titel}: ${p.ist ?? ''}${p.soll ? ` / ${p.soll}` : ''}${p.urteil === 'verletzt' ? ', nicht eingehalten' : ''}. Räume nach Gewerbeanteil (Prüfpaket); die Legende unten nennt die Farben. Zurücksetzen blendet wieder alles ein.`;
}

/**
 * DAR.7: the rooms of the Prüfpaket for a Mass without Urteil (Ausnützungsziffer, Gewerbe- or Wohnanteil «nicht geregelt»):
 * the room view in grey only, dark the rooms that are anrechenbar, light the others; no areas, no values.
 */
async function zeigeZustandRaeume(
  p: IvhbPunkt,
  alle: ReadonlyArray<RaumMesh & { ifcType?: string }>,
  haus: { elementIds: ReadonlySet<number> } | undefined,
): Promise<string> {
  const eintrag = gatherModelStores(useViewerStore.getState())[0];
  const kern = kernLaufFuerGeladenesModell()?.darstellung;
  if (!eintrag || !kern) return `${p.titel}: ${NICHT_IM_PRUEFPAKET}.`;
  const raeume = raeumeAusPruefpaket(eintrag.store, kern, haus);
  if (raeume.length === 0) return `Keine Räume im Prüfpaket (${NICHT_IM_PRUEFPAKET}).`;
  const raumNach = new Map(raeume.map((r) => [r.expressId, r]));
  const farbe = (r: AzRaum) => (r.anrechenbar === false ? GRAU.hell : GRAU.dunkel);
  await zeigeRaeumeExplodiert({ store: eintrag.store, modelId: eintrag.modelId, raeume, boxVon: raumBoxen(alle), farbeVon: (e) => farbe(raumNach.get(e)!), art: p.masslinie ?? 'raeume' });
  const n = raeume.filter((r) => r.anrechenbar !== false).length;
  setzeVgLegende({ farben: [
    { farbe: alsCss(GRAU.dunkel), text: `Raum: ${n}` },
    { farbe: alsCss(GRAU.hell), text: `nicht anrechenbar: ${raeume.length - n}` },
  ], zeilen: [] });
  return `${p.titel}: ${p.zustand}, kein Urteil. Gezeigt sind die Räume des Prüfpakets in Grau (hell: nicht anrechenbar). Zurücksetzen blendet wieder alles ein.`;
}

// ── The legend of the storeys and of the shares of Gewerbe, in the result window under the message. ──
type VgLegende = { farben: Array<{ farbe: string; text: string }>; zeilen: Array<{ name: string; art: string; farbe: string; grund: string; hinweis?: string }> };
let vgLegende: VgLegende | null = null;
const vgHoerer = new Set<() => void>();
function setzeVgLegende(l: VgLegende | null) {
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
        {l.farben.map((f) => (
          <span key={f.text} className="flex items-center gap-1.5"><Farbfeld farbe={f.farbe} />{f.text}</span>
        ))}
      </div>
      {l.zeilen.map((g, i) => (
        <div key={`${g.name}-${i}`} className="mt-1.5 flex gap-1.5 border-t pt-1">
          <Farbfeld farbe={g.farbe} />
          <div className="flex-1">
            <div>
              <span className="font-medium">{g.name}</span> · {g.art}
              {g.hinweis && <span className="text-muted-foreground"> ({g.hinweis})</span>}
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
/**
 * DAR.9: the outline of a column of a body in the picture: the convex hull of its points (Andrew's monotone chain), all turned the
 * same way, so that nonzero fills the columns as one.
 */
const huelle = <P extends { x: number; y: number }>(punkte: (P | null)[]): P[] => {
  const p = (punkte.filter((q) => q !== null) as P[]).sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const kreuz = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const unten: P[] = [], oben: P[] = [];
  for (const q of p) { while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop(); unten.push(q); }
  for (const q of [...p].reverse()) { while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop(); oben.push(q); }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)];
};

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
  /** DAR.1: the whole label in place of value and limit ('': no label). */
  text?: string;
  /** DAR.1: the rings of an area, filled half-transparent (holes by the even-odd rule). */
  ringe?: Punkt3[][];
  /** DAR.1: a Seite shown as place only. */
  gestrichelt?: boolean;
  /** DAR.9: a body: the rings filled as one (nonzero). */
  koerper?: true;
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

/** DAR.4: pixels between two labels moved apart. */
const SCHILD_LUFT = 4;
const einheit = (v: Punkt3): Punkt3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

function Masslinien3D() {
  const linien = useSyncExternalStore(abonniere, () => masslinien);
  const [bild, setBild] = useState<Bildlinie[]>([]);
  useEffect(() => {
    if (linien.length === 0) { setBild([]); return; }
    let lauf = 0;
    let letzt = '';
    // DAR.3 (A3): what hides the lines (the building of the loaded models), and the pieces per line for the last eye
    const verdecker = verdeckerAus([...useViewerStore.getState().models.values()].flatMap((m) => m.geometryResult?.meshes ?? []));
    let blick = '';
    const teileJe = new Map<string, Stueck[]>();
    const schritt = () => {
      const projekt = useViewerStore.getState().cameraCallbacks.projectToScreen;
      const r = viewerCanvas()?.getBoundingClientRect();
      const neu: Bildlinie[] = [];
      if (projekt && r) {
        // Inside the building (walking): only the room lines of the storey the camera is on, else they shine through floors.
        const vp = useViewerStore.getState().cameraCallbacks.getViewpoint?.();
        const auge = vp?.position;
        const imGeschoss = (l: Masslinie3D) => !!auge && auge.y >= l.von.y - 0.2 && auge.y <= l.bis.y + 0.2;
        const drinnen = linien.some((l) => l.raum && imGeschoss(l));
        const ortho = vp?.projectionMode === 'orthographic' && vp.target;
        const richtung = ortho ? einheit({ x: vp.target!.x - auge!.x, y: vp.target!.y - auge!.y, z: vp.target!.z - auge!.z }) : undefined;
        const b = auge ? `${auge.x.toFixed(2)},${auge.y.toFixed(2)},${auge.z.toFixed(2)},${richtung ? 'o' : 'p'}` : '';
        if (b !== blick) { blick = b; teileJe.clear(); }
        for (const l of linien) {
          if (l.raum && drinnen && !imGeschoss(l)) continue;
          const a = projekt(l.von);
          const z = projekt(l.bis);
          if (!a || !z) continue;
          const ringe = (l.ringe ?? []).map((ring) => ring.map((q) => projekt(q)));
          if (ringe.some((ring) => ring.some((q) => !q))) continue;
          const wert = `${l.mass.toFixed(l.einheit === 'm²' || l.einheit === 'm³' ? 1 : 2).replace('.', ',')} ${l.einheit ?? 'm'}`;
          const key = `${l.art}-${l.key}`;
          // A3: a line (not a label alone) in pieces seen and hidden; the label on the longest seen piece
          let stueck: Stueck[] | undefined;
          if (!l.nurText && auge && verdecker.teile.length) {
            stueck = teileJe.get(key) ?? stuecke(verdecker, l.von, l.bis, auge, richtung);
            teileJe.set(key, stueck);
          }
          const bei = (s: number) => projekt({ x: l.von.x + (l.bis.x - l.von.x) * s, y: l.von.y + (l.bis.y - l.von.y) * s, z: l.von.z + (l.bis.z - l.von.z) * s });
          const teile = stueck && stueck.some((s) => !s.sichtbar)
            ? stueck.flatMap((s) => { const p = bei(s.a), q = bei(s.b); return p && q ? [{ x1: r.left + p.x, y1: r.top + p.y, x2: r.left + q.x, y2: r.top + q.y, sichtbar: s.sichtbar }] : []; })
            : undefined;
          const text = l.text ?? `${l.name ? `${l.name}: ` : ''}${wert}${l.soll !== undefined ? ` (Soll ${l.soll.toFixed(2).replace('.', ',')} m)` : ''}`;
          // DAR.4: the label on a piece of the line that is seen and inside the picture (the canvas less half a label), so it does not
          // run out of the picture when the line does
          const stelle = l.nurText ? 0.5 : stelleImBild(stueck, imRahmen(bei, schildRahmen(text, r.width, r.height)));
          const anker = stelle === 0.5 ? { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 } : (bei(stelle) ?? { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 });
          // A label alone (a room) hangs below its point (the ceiling); a line's label sits on the line.
          const sx = r.left + anker.x, sy = r.top + anker.y + (l.nurText ? 12 : 0);
          neu.push({
            key,
            x1: r.left + a.x, y1: r.top + a.y, x2: r.left + z.x, y2: r.top + z.y,
            text,
            farbe: l.farbe ?? (l.verletzt ? '#dc2626' : 'var(--color-primary)'),
            textFarbe: l.farbe ? '#111827' : 'white',
            nurText: l.nurText,
            gestrichelt: l.gestrichelt,
            ...(l.koerper ? { koerper: true as const } : {}),
            // DAR.9: a body as the outlines of its columns
            ...(ringe.length > 0 ? { pfad: (l.koerper ? ringe.map(huelle) : ringe).map((ring) => `M${ring.map((q) => `${(r.left + q!.x).toFixed(1)} ${(r.top + q!.y).toFixed(1)}`).join('L')}Z`).join('') } : {}),
            ...(teile ? { teile } : {}),
            ...(stueck && stueck.every((s) => !s.sichtbar) ? { ganzVerdeckt: true } : {}),
            sx, sy, lx: sx, ly: sy,
          });
        }
        // A2: labels that cover one another are moved apart (the line stays). UI.1b: the labels are taken from `neu` itself, so the
        // place of label i always goes to line i (before, a second list had to stay in step with `neu`).
        // DAR.4: 4 px between two labels, so two stacked labels read as two
        entflechteBeschriftungen(neu, SCHILD_LUFT);
      }
      const sig = neu.map((n) => `${n.x1.toFixed(1)},${n.y1.toFixed(1)},${n.x2.toFixed(1)},${n.y2.toFixed(1)},${n.lx.toFixed(1)},${n.ly.toFixed(1)}${n.pfad ?? ''}${n.teile?.map((t) => `${t.x1.toFixed(1)}${t.sichtbar ? '+' : '-'}`).join('') ?? ''}`).join(';');
      if (sig !== letzt) { letzt = sig; setBild(neu); }
      lauf = requestAnimationFrame(schritt);
    };
    lauf = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(lauf);
  }, [linien]);
  if (bild.length === 0) return null;
  // DAR.5: the drawing itself is in masslinienSvg.tsx (tested there)
  return createPortal(<MasslinienSvg bild={bild} />, document.body);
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
          {p.fundstellen && (
            <p className="mt-0.5 text-[11px]" data-testid="punkt-fundstelle" title="Fundstelle des Grundwerts, wie sie das Prüfpaket nennt (ivhb:fundstelle); Zuschläge sind darin nicht genannt. Der Text kann auch eine Annahme oder einen Entscheid nennen.">
              <span className="text-muted-foreground">Fundstelle (Grundwert): </span>
              <span className="font-medium">{p.fundstellen.join('; ')}</span>
            </p>
          )}
          {p.rechtsgrundlagen && (
            <p className="mt-0.5 text-[11px]" data-testid="punkt-rechtsgrundlage" title="Rechtsgrundlage des Grundwerts (ivhb:rechtsgrundlage): Gesetzesstelle mit Link auf die amtliche Quelle, oder eine Begründung, wenn der Wert eine Annahme oder ein Entscheid ist. Zuschläge sind darin nicht genannt.">
              <span className="text-muted-foreground">Rechtsgrundlage (Grundwert): </span>
              <RechtsgrundlageText rg={p.rechtsgrundlagen} />
            </p>
          )}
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
                  title={p.masslinieVerworfen}
                  onClick={async (e) => {
                    blendeFensterAus(e.currentTarget);
                    setMeldung('Ansicht wird eingestellt …');
                    setMeldung(await zeigeMasslinie(p, setMeldung));
                  }}
                  className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90"
                  style={p.urteil === 'verletzt' ? { background: FARBE.verletzt, color: 'white' } : p.zustand ? { background: ZUSTAND_FARBE, color: '#111827' } : undefined}
                >
                  <Ruler className="h-3 w-3" />
                  {KNOPF[p.masslinie] ?? 'Messlinie im 3D'}
                </button>
              )}
              <button type="button" onClick={() => { zuruecksetzen(); setMeldung(null); }} className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-muted">
                <RotateCcw className="h-3 w-3" />
                Zurücksetzen
              </button>
              {meldung && <span className="text-[11px] text-muted-foreground">{meldung}</span>}
              {p.masslinie === 'ausnuetzung' && !p.zustand && <AzLegendeAnsicht />}
              {(p.masslinie === 'vollgeschosse' || p.masslinie === 'raeume' || (p.masslinie === 'ausnuetzung' && p.zustand)) && <VgLegendeAnsicht />}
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
 * ALT.1/D42: the feedback from the Prüfpaket of the last kern run alone, when it was for a model loaded now (the viewer's own
 * check is gone); without such a run no chapters.
 */
export function useIvhbKapitel(): IvhbKapitel[] {
  const lauf = useKernLauf((s) => s.lauf);
  const models = useViewerStore((s) => s.models);
  return useMemo(() => {
    const l = fuerGeladenesModell(lauf, models);
    return l ? mitRaumnamen(baueIvhbAusPaket(paketWerteAus(l.paket.urteile, l.darstellung, { zustaende: l.paket.zustaende, r3: l.paket.r3 }), l.quelle)) : [];
  }, [lauf, models]);
}

/**
 * Projektteam 04.12.: a room the Prüfpaket gives no name for (as in the UG) is shown by its Name in the model (not the LongName),
 * not by its GUID. Only names that are the GUID are replaced; the Prüfpaket stays as it is.
 */
function mitRaumnamen(kapitel: IvhbKapitel[]): IvhbKapitel[] {
  const guids = new Set<string>();
  for (const c of kapitel) for (const p of c.punkte) for (const r of p.masslinieRaeume ?? []) guids.add(r.guid);
  if (guids.size === 0) return kapitel;
  const store = gatherModelStores(useViewerStore.getState())[0]?.store;
  if (!store) return kapitel;
  const knoten = new Map<number, { name?: string; longName?: string }>();
  const gehe = (n: { expressId: number; name?: string; longName?: string; children?: unknown[] }) => {
    knoten.set(n.expressId, n);
    for (const k of n.children ?? []) gehe(k as Parameters<typeof gehe>[0]);
  };
  const wurzel = store.spatialHierarchy?.project;
  if (wurzel) gehe(wurzel as Parameters<typeof gehe>[0]);
  const namen = new Map<string, string>();
  for (const e of store.getEntitiesByType('IfcSpace')) {
    const g = store.entities.getGlobalId(e.expressId);
    if (!g || !guids.has(g)) continue;
    const k = knoten.get(e.expressId);
    const name = k?.name || store.entities.getName(e.expressId);
    if (name && name !== g) namen.set(g, name);
  }
  if (namen.size === 0) return kapitel;
  const ersetze = (text: string) => { let t = text; for (const [g, n] of namen) if (t.includes(g)) t = t.split(g).join(n); return t; };
  return kapitel.map((c) => ({
    ...c,
    punkte: c.punkte.map((p) => {
      if (!p.masslinieRaeume) return p;
      const k = p.kontrolle;
      return {
        ...p,
        masslinieRaeume: p.masslinieRaeume.map((r) => ({ ...r, name: ersetze(r.name) })),
        ...(k && k.art === 'raumhoehen' ? { kontrolle: { ...k, raeume: k.raeume.map((r) => ({ ...r, name: ersetze(r.name) })) } } : {}),
        ...(p.ziele ? { ziele: p.ziele.map((z) => ({ ...z, label: ersetze(z.label) })) } : {}),
      };
    }),
  }));
}

export function IvhbRueckmeldung() {
  const kapitel = useIvhbKapitel();
  if (kapitel.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted-foreground">
        Gegliedert wie die IVHB (Anhang 1, Begriffe und Messweisen), Werte und Urteile aus dem Prüfpaket des Prüfkerns; was die IVHB-Kapitel nicht fassen, steht unter «Weitere Prüfgrössen». Kapitel mit einer Verletzung sind offen. Der Knopf «… im 3D» (rot bei Verletzung) zeigt die Messung im Modell.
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
export function RueckmeldungExportKnoepfe({ adresse, zone }: { adresse: string; zone?: string }) {
  const kapitel = useIvhbKapitel();
  const [laeuft, setLaeuft] = useState(false);
  if (kapitel.length === 0) return null;
  const kopf = () => ({
    adresse,
    zone,
    erstellt: new Date().toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }),
  });
  const name = sanitizeFilename(`Baurecht-Rueckmeldung ${adresse}`.slice(0, 80));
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
