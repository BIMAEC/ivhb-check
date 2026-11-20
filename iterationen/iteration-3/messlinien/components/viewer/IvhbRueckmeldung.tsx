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
import { laengeBreiteLinien } from '@/lib/ivhb/masslinien';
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

/** Draws the dimension line of Länge or Breite (smallest rectangle around the footprint) into the 3D view with the viewer's measure tool. */
function zeigeMasslinie(art: 'laenge' | 'breite', geprueft?: string): string {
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
  const linien = laengeBreiteLinien(collectFootprintPoints2D(meshes, FOOTPRINT_EXCLUDE_TYPES, bodenY), bodenY + 0.05);
  if (!linien) return 'Kein Grundriss gefunden.';
  const l = linien[art];
  const mp =(p: { x: number; y: number; z: number }) => {
    const s = state.cameraCallbacks.projectToScreen?.(p);
    return { x: p.x, y: p.y, z: p.z, screenX: s?.x ?? 0, screenY: s?.y ?? 0 };
  };
  const id = `${MASSLINIE_ID}-${art}`;
  useViewerStore.setState({
    measurements: [...state.measurements.filter((m) => m.id !== id), { id, start: mp(l.von), end: mp(l.bis), distance: l.mass }],
  });
  state.setActiveTool('measure');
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
                  onClick={(e) => {
                    // Frame the building first, so the line is not off-screen; the line is drawn on top of the 3D view.
                    if (p.ziele?.length) zeigeIm3D(p.ziele);
                    blendeFensterAus(e.currentTarget);
                    setMeldung(zeigeMasslinie(p.masslinie!, p.ist));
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
