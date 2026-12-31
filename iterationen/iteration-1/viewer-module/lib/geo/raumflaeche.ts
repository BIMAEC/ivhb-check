/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Spaces of the type `GFA` («Geschossraum EG»: one space over the whole storey, as the area scheme of Revit and
 * ArchiCAD makes them) are totals, not rooms. Counted on top of the rooms they double the area of the
 * Ausnützungsziffer and the room heights, so they are left out as long as the model has real rooms.
 */
export function istSammelraum(predefinedType: string | undefined): boolean {
  return (predefinedType ?? '').replace(/\./g, '').trim().toUpperCase() === 'GFA';
}

/**
 * Which spaces to leave out: the totals (`GFA`), but only when at least one real room exists; a model that
 * holds nothing but such spaces is measured with them.
 */
export function auszulassendeSammelraeume(typen: ReadonlyMap<number, string | undefined>): Set<number> {
  const raeume = [...typen.entries()];
  const hatEinzelraeume = raeume.some(([, t]) => !istSammelraum(t));
  return new Set(hatEinzelraeume ? raeume.filter(([, t]) => istSammelraum(t)).map(([id]) => id) : []);
}

/** A yes/no value of an IFC property as it arrives from the parser: boolean, `.T.`/`.F.`, «Ja»/«Nein», 1/0. */
function ifcJaNein(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value !== 'string') return undefined;
  const v = value.replace(/\./g, '').trim().toLowerCase();
  if (['t', 'true', 'ja', 'yes', 'wahr', '1'].includes(v)) return true;
  if (['f', 'false', 'nein', 'no', 'falsch', '0'].includes(v)) return false;
  return undefined;
}

/**
 * The model's own statement whether a space counts toward the Ausnützung: the yes/no property «Ausnutzbare
 * Geschossfläche» (`Pset_Ausnuetzung`, also in a Revit shared parameter «AusnutzbareGeschossflaeche»).
 * `undefined` when the space carries none, then the other signals decide.
 */
export function ausnutzbarLautModell(
  psets: ReadonlyArray<{ name: string; properties: ReadonlyArray<{ name: string; value: unknown }> }>,
): boolean | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');
  for (const pset of psets) {
    for (const prop of pset.properties) {
      const n = norm(prop.name);
      if (!n.startsWith('ausnutzbare') || !n.includes('geschossfl')) continue;
      const jaNein = ifcJaNein(prop.value);
      if (jaNein !== undefined) return jaNein;
    }
  }
  return undefined;
}

/**
 * Whether a property of a space is its floor area: the name says area, the value is a real number (not a yes/no
 * like «Ausnutzbare Geschossfläche», which `Number(true)` would turn into 1 m²), and it is not a per-person or
 * share figure.
 */
export function istFlaechenEigenschaft(name: string, value: unknown): boolean {
  const lower = name.toLowerCase();
  if (!(lower.includes('area') || lower.includes('fläche') || lower.includes('flaeche'))) return false;
  if (lower.includes('ausnutzbar') || /pro ?person|per ?person|anteil|ratio|prozent|percent/.test(lower)) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.trim() !== '' && Number.isFinite(Number(value.replace(',', '.')));
  return false;
}
