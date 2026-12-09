/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Projektteam 04.12.: the title of a Prüfgrösse for reading: its German label from the ontology (rdfs:label@de of the ivhb:Pruefgroesse,
 * e.g. «Anteil der Dachaufbauten an der Fassadenlänge» for `dachaufbautenAnteil`), not its name. Read from the generated copy of the
 * ontology, so it stays what the ontology says. A Prüfgrösse without a label gets its name split into words with a capital letter.
 */
import { ZIELBILD_IVHB_TTL } from '@/lib/rdf/ivhbZielbild.generated';

let labels: Map<string, string> | undefined;

function leseLabels(): Map<string, string> {
  const m = new Map<string, string>();
  // one block per subject: it starts at the beginning of a line with `ivhb:name` and goes on with indented lines
  for (const block of ZIELBILD_IVHB_TTL.split(/\r?\n(?=ivhb:\w)/)) {
    const name = /^ivhb:(\w+)\s/.exec(block)?.[1];
    if (!name || m.has(name)) continue;
    const label = /rdfs:label\s+"([^"]+)"@de/.exec(block)?.[1];
    if (label) m.set(name, label);
  }
  return m;
}

/** «dachaufbautenAnteil» → «Anteil der Dachaufbauten an der Fassadenlänge»; without a label «Dachaufbauten Anteil». */
export function massTitel(mass: string): string {
  labels ??= leseLabels();
  const l = labels.get(mass);
  if (l) return l;
  const worte = mass.replace(/([a-zäöü0-9])([A-ZÄÖÜ])/g, '$1 $2').split(' ');
  return worte.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase())).join(' ');
}
