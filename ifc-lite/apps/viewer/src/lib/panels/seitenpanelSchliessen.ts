/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Baurecht fork, UI.9 (David 23.12.: «das baurechtsprüffenster und atlas lassen sich weiterhin nicht schliessen»).
 *
 * Das Kreuz der eigenen Panels in der Seitenleiste (Baurecht, Atlas). `closePanel` von LTplus (usePanelControls) leert nur die untere
 * Hälfte einer Teilung, schliesst Schwebendes und blendet die Analyse-Panels von LTplus aus; ein eigenes Panel oben in der Seitenleiste
 * bleibt stehen, und `rightPanelCollapsed` wirkt dort nicht mehr. Darum hier:
 * - unten in der Teilung: closePanel leert die untere Hälfte (wie bisher);
 * - oben mit einem Panel darunter: das untere Panel rückt nach oben;
 * - oben allein: die Seitenleiste klappt auf die Symbole zu (wie der Pfeil «Seitenleiste auf Symbole reduzieren»).
 * Atlas: wer ihn schliesst, bekommt ihn nicht gleich wieder. Das Baurecht-Panel öffnet ihn sonst beim Einhängen unten (David 16.12.),
 * und es wird neu eingehängt, sobald die Teilung wegfällt. Das Atlas-Symbol oder der Knopf «Atlas» öffnen ihn wieder (atlasWiederZeigen).
 */
import { useViewerStore } from '@/store';
import type { WorkspacePanelId } from './registry';

let atlasGeschlossen = false;

/** Ob Atlas in dieser Sitzung von Hand geschlossen wurde (dann öffnet das Baurecht-Panel ihn nicht von selbst unten). */
export function atlasVonHandGeschlossen(): boolean {
  return atlasGeschlossen;
}

/** Atlas wurde ausdrücklich geöffnet: das Baurecht-Panel darf ihn wieder von selbst unten zeigen. */
export function atlasWiederZeigen(): void {
  atlasGeschlossen = false;
}

/** Schliesst ein eigenes Panel der Seitenleiste; `onClose` ist das closePanel des Hosts. */
export function schliesseSeitenpanel(id: WorkspacePanelId, onClose?: () => void): void {
  const vorher = useViewerStore.getState();
  const unten = vorher.sidebarSecondaryPanel === id;
  const oben = !unten && vorher.sidebarActivePanel === id && !vorher.floatingPanels.some((f) => f.id === id);
  if (id === 'atlas') atlasGeschlossen = true;
  onClose?.();
  if (!oben) return;
  const st = useViewerStore.getState();
  const darunter = st.sidebarSecondaryPanel;
  if (darunter && darunter !== id) {
    if (darunter === 'atlas') atlasGeschlossen = false;
    st.setSidebarSecondaryPanel(null);
    st.showWorkspacePanel(darunter);
  } else {
    st.setSidebarMode('collapsed');
  }
}
