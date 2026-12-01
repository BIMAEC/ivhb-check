/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check ordered like the IVHB (Anhang 1: Begriffe und Messweisen, chapters 1 to 8). Each point
 * carries its IVHB number, the verdict, the measured value against the limit and a «Kontrolle»: what the reader can look at
 * to check the measurement (a drawing in the panel, or the elements in the 3D view).
 *
 * A pure function of `BaurechtCheckResult` and, with a kern run, of the Prüfpaket (TS.V10b: then chapters 4 to 8 show only the
 * Prüfpaket's values); no viewer state. The drawings are in `ivhbSkizzen.ts`, the panel in
 * `components/viewer/IvhbRueckmeldung.tsx`.
 */

import { herkunftFuerPunkt, type Herkunft } from './grenzwertHerkunft';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import type { Urteil } from '@/lib/rdf/klartext';
import type { HoehenschemaDaten } from '@/lib/geo/hoehenSchemaSvg';
import type { GrenzabstandPlanDaten } from '@/lib/geo/grenzabstandPlanSvg';
import type { KernDarstellung } from '@/lib/baurecht-kern/darstellung';

/** Elements of the model to show in 3D, by IFC GlobalId. */
export interface Bauteilziel {
  guid: string;
  typ: 'IfcBuildingStorey' | 'IfcSpace' | 'IfcBuilding';
  label: string;
  urteil?: Urteil;
}

export type Kontrolle =
  | { art: 'hoehenschema'; daten: HoehenschemaDaten }
  | { art: 'lageplan'; plan: GrenzabstandPlanDaten; titel?: string }
  | { art: 'geschossschnitt'; geschosse: Array<{ name: string; boden: number; art: string; zaehlt: boolean }>; bezug: 'terrain' | 'modell' }
  | { art: 'raumhoehen'; mindest: number; raeume: Array<{ name: string; hoeheM: number; ok: boolean }> }
  | { art: 'grundriss'; laenge: number; breite: number; laengeSoll?: number; breiteSoll?: number }
  | { art: 'ziffer'; name: string; ist: number; soll?: number; einheit: string; erklaerung: string }
  | { art: 'abstand'; ist: number; soll: number; nachbar: string };

export type MasslinieArt = 'laenge' | 'breite' | 'gesamthoehe' | 'fassadenhoehe' | 'giebelhoehe' | 'lichteHoehe' | 'grenzabstand' | 'ausnuetzung' | 'vollgeschosse';

export interface IvhbPunkt {
  /** IVHB number, e.g. «5.2». */
  nr: string;
  titel: string;
  urteil: Urteil;
  /** Measured value with unit, ready to show. */
  ist?: string;
  /** Limit with unit, ready to show. */
  soll?: string;
  /** One or two sentences: how it was measured, what to note. */
  text?: string;
  kontrolle?: Kontrolle;
  /** Elements to show in 3D for this point. */
  ziele?: Bauteilziel[];
  /**
   * Draw a dimension line in the 3D view: the long side (Länge) or the short side (Breite) of the footprint rectangle, or a
   * height (Gesamthöhe, Fassadenhöhe trauf- or giebelseitig, lichte Höhe of one room).
   */
  masslinie?: MasslinieArt;
  /** Why the 3D line of this point cannot be drawn (e.g. the Prüfpaket has no line): the button stays, greyed, with this text. */
  masslinieFehlt?: string;
  /** The measured value of a height in metres (the vertical line is drawn this long, as the check measured it). */
  masslinieWert?: number;
  /** GlobalId of the room that decides the lichte Höhe (5.4): the view starts in it. */
  masslinieRaum?: string;
  /** Ausnützungsziffer (8.2): the storeys (order and names) for the 3D view of the counted rooms. */
  azGeschosse?: Array<{ guid: string; name: string; art: string }>;
  /** Where the limit comes from (level, article, source) with links to the documents. */
  herkunft?: Herkunft;
  /** Vollgeschosse (6.1): the storeys with their kind, whether they count, the reason and their height (to sort them). */
  vgGeschosse?: Array<{ guid: string; name: string; art: string; zaehlt: boolean; grund: string; hoehe: number }>;
  /** The outline the check measured on (render space x, z), for drawing Länge, Breite and the heights (TS.V10). */
  grundrissRing?: ReadonlyArray<readonly [number, number]>;
  /** All rooms with a measured lichte Höhe (5.4), the deciding one first: each gets its own line. */
  masslinieRaeume?: Array<{ guid: string; name: string; hoeheM: number; ok: boolean }>;
}

export interface IvhbKapitel {
  nr: string;
  titel: string;
  punkte: IvhbPunkt[];
  /** Worst verdict of the points that have one (violated > knapp > ok > offen). */
  urteil: Urteil;
}

/** `Bauteilziel.guid` meaning «every element of that type». */
export const ALLE = '*';

const RANG: Record<Urteil, number> = { verletzt: 3, knapp: 2, ok: 1, offen: 0 };

export function schlechtestes(urteile: readonly Urteil[]): Urteil {
  return urteile.reduce<Urteil>((a, b) => (RANG[b] > RANG[a] ? b : a), 'offen');
}

/** Verdict of a measure: a missing limit or verdict is «offen». */
export function urteilVon(conforming: boolean | undefined, knapp?: boolean): Urteil {
  if (knapp) return 'knapp';
  if (conforming === undefined) return 'offen';
  return conforming ? 'ok' : 'verletzt';
}

const zahl = (v: number, stellen = 2): string => v.toFixed(stellen).replace('.', ',');
const mass = (v: number | undefined, einheit: string, stellen = 2): string | undefined =>
  v === undefined || !Number.isFinite(v) ? undefined : `${zahl(v, stellen)} ${einheit}`.trim();

/** The Ausnützungsziffer of the Prüfpaket (the kern leads, TS.V10): what the feedback shows at 8.1 and 8.2. */
export interface PruefpaketAz {
  ist: number;
  grenze?: number;
  verletzt: boolean;
  /** Sum of ivhb:azGeschossflaecheAngerechnet over the storeys, m² (from the rule graph of the run) */
  flaecheM2?: number;
  /** The part of ivhb:azGeschossflaeche that does not count (Normalgeschossfläche, § 255 Abs. 3 PBG), m² */
  gekuerztM2?: number;
  /** ivhb:anrechenbareGrundstuecksflaeche, m² */
  grundstueckM2?: number;
}

/**
 * The Ausnützungsziffer from the Urteile of a Prüfpaket, `undefined` without one; with several limits the worst verdict.
 * `darstellung` (the values of the rule graph, `lib/baurecht-kern/darstellung.ts`) adds the areas the quotient is made of.
 */
export function azAusPruefpaket(
  urteile: ReadonlyArray<{ mass?: unknown; ist?: unknown; grenze?: unknown; verletzt?: unknown }> | undefined,
  darstellung?: { grundstueckM2?: number; geschosse: ReadonlyArray<{ flaecheM2?: number; angerechnetM2?: number }> },
): PruefpaketAz | undefined {
  const az = (urteile ?? []).filter((u) => u.mass === 'Ausnuetzungsziffer' && Number.isFinite(Number(u.ist)));
  if (az.length === 0) return undefined;
  const u = az.find((x) => x.verletzt === true) ?? az[0];
  const mit = (darstellung?.geschosse ?? []).filter((g) => g.angerechnetM2 !== undefined);
  return {
    ist: Number(u.ist),
    grenze: Number.isFinite(Number(u.grenze)) ? Number(u.grenze) : undefined,
    verletzt: u.verletzt === true,
    ...(mit.length > 0
      ? {
          flaecheM2: mit.reduce((s, g) => s + (g.angerechnetM2 ?? 0), 0),
          gekuerztM2: mit.reduce((s, g) => s + Math.max(0, (g.flaecheM2 ?? 0) - (g.angerechnetM2 ?? 0)), 0),
        }
      : {}),
    ...(darstellung?.grundstueckM2 !== undefined ? { grundstueckM2: darstellung.grundstueckM2 } : {}),
  };
}

/** One Urteil of the Prüfpaket, as the feedback reads it (TS.V10b). */
export interface PaketUrteil {
  mass: string;
  fokus: string;
  ist: number;
  grenze?: number;
  verletzt: boolean;
}

/**
 * What the feedback takes from a kern run (TS.V10b): the Urteile of the Prüfpaket and the values of its graphs
 * (`lib/baurecht-kern/darstellung.ts`). With it, chapters 4 to 8 show only these; what is not in them is «nicht im Prüfpaket».
 */
export interface PaketWerte {
  urteile: PaketUrteil[];
  darstellung?: KernDarstellung;
}

/** The Urteile of a Prüfpaket with a numeric `ist`, for `baueIvhbGliederung`. */
export function paketWerteAus(
  urteile: ReadonlyArray<{ mass?: unknown; fokus?: unknown; ist?: unknown; grenze?: unknown; verletzt?: unknown }> | undefined,
  darstellung?: KernDarstellung,
): PaketWerte {
  return {
    urteile: (urteile ?? [])
      .filter((u) => typeof u.mass === 'string' && Number.isFinite(Number(u.ist)))
      .map((u) => ({
        mass: String(u.mass),
        fokus: String(u.fokus ?? ''),
        ist: Number(u.ist),
        ...(Number.isFinite(Number(u.grenze)) && u.grenze !== undefined && u.grenze !== null ? { grenze: Number(u.grenze) } : {}),
        verletzt: u.verletzt === true,
      })),
    ...(darstellung ? { darstellung } : {}),
  };
}

/** Text for a value the Prüfpaket does not have. */
export const NICHT_IM_PAKET = 'nicht im Prüfpaket';
const AUS_PAKET = 'Werte aus dem Prüfpaket.';

const seiteVon = (fokus: string): number | undefined => {
  const m = /seite:(\d+)$/.exec(fokus);
  return m ? Number(m[1]) : undefined;
};

/** The deciding Urteil: a violated one first, then the one nearest to its limit (`obergrenze`: the limit is a maximum). */
function massgebend(us: readonly PaketUrteil[], obergrenze: boolean): PaketUrteil | undefined {
  const marge = (u: PaketUrteil) => (u.grenze === undefined ? Infinity : obergrenze ? u.grenze - u.ist : u.ist - u.grenze);
  return [...us].sort((a, b) => Number(b.verletzt) - Number(a.verletzt) || marge(a) - marge(b))[0];
}

const urteilAus = (us: readonly PaketUrteil[]): Urteil => (us.length === 0 ? 'offen' : us.some((u) => u.verletzt) ? 'verletzt' : 'ok');

/** The limits of several Urteile, each once, small to large. */
const grenzenText = (us: readonly PaketUrteil[], einheit: string, stellen = 2): string | undefined => {
  const g = [...new Set(us.map((u) => u.grenze).filter((x): x is number => x !== undefined))].sort((a, b) => a - b);
  return g.length > 0 ? g.map((x) => mass(x, einheit, stellen)).join(' / ') : undefined;
};

/** «Seite 1: 6,42 m (Grenze 7,50 m); Seite 3: 8,63 m (Grenze 7,50 m), verletzt.» */
function jeSeite(us: readonly PaketUrteil[], einheit: string): string {
  const s = [...us].sort((a, b) => (seiteVon(a.fokus) ?? 0) - (seiteVon(b.fokus) ?? 0));
  return s
    .map((u) => {
      const nr = seiteVon(u.fokus);
      return `${nr !== undefined ? `Seite ${nr}` : u.fokus}: ${mass(u.ist, einheit)}${u.grenze !== undefined ? ` (Grenze ${mass(u.grenze, einheit)})` : ''}${u.verletzt ? ', verletzt' : ''}`;
    })
    .join('; ');
}

/**
 * Chapters 4 to 8 from the Prüfpaket (TS.V10b, Projektteam 27.11.: the kern leads, the feedback only shows its values). A point is
 * there where the Prüfpaket has its Urteil, or where the check shows the topic; then «nicht im Prüfpaket». The result of the
 * check only gives what is drawn (outline, plan, rooms), never a value or a verdict.
 */
function kapitelAusPaket(
  k: (nr: string) => IvhbPunkt[],
  r: BaurechtCheckResult,
  paket: PaketWerte,
  gebaeudeZiele: Bauteilziel[],
): void {
  const alle = (...m: string[]) => paket.urteile.filter((u) => m.includes(u.mass));
  const d = paket.darstellung;
  const seiten = d?.seiten ?? [];
  const nichtDa = (nr: string, titel: string, kap: string, extra: Partial<IvhbPunkt> = {}) =>
    k(kap).push({ nr, titel, urteil: 'offen', ist: NICHT_IM_PAKET, text: `${titel}: ${NICHT_IM_PAKET}.`, ...extra });
  const el = r.elemente;

  // 4 Längenmasse: Länge and Breite where the Prüfpaket has them, else «nicht im Prüfpaket». The line in 3D lies on the
  // outline of the viewer geometry; only its label is the Prüfpaket's value.
  const laengen = [
    ['4.1', 'Gebäudelänge', 'Länge des Gebäudes.', alle('gebaeudeLaenge'), 'laenge'],
    ['4.2', 'Gebäudebreite', 'Breite des Gebäudes.', alle('gebaeudeBreite'), 'breite'],
  ] as const;
  const laengeDa = r.gebaeudeLaengeBreite !== undefined || laengen.some(([, , , us]) => us.length > 0);
  for (const [nr, titel, was, us, art] of laengen) {
    const m = massgebend(us, true);
    if (!m) {
      if (laengeDa) nichtDa(nr, titel, '4', { ziele: gebaeudeZiele });
      continue;
    }
    k('4').push({
      nr,
      titel,
      urteil: urteilAus(us),
      ist: mass(m.ist, 'm'),
      soll: mass(m.grenze, 'm'),
      text: `${was} ${AUS_PAKET}`,
      ziele: gebaeudeZiele,
      masslinie: art,
      masslinieWert: m.ist,
      grundrissRing: r.grundrissRing,
    });
  }

  // 5 Höhenmasse
  const gh = alle('gesamtHoehe');
  const mgh = massgebend(gh, true);
  if (mgh) {
    k('5').push({
      nr: '5.1',
      titel: 'Gesamthöhe',
      urteil: urteilAus(gh),
      ist: mass(mgh.ist, 'm'),
      soll: mass(mgh.grenze, 'm'),
      text: `Höchster Punkt über dem Terrain. ${AUS_PAKET}`,
      ziele: gebaeudeZiele,
      masslinie: 'gesamthoehe',
      masslinieWert: mgh.ist,
    });
  } else if (r.gebaeudehoehe) nichtDa('5.1', 'Gesamthöhe', '5', { ziele: gebaeudeZiele });
  const fh = alle('fassadenHoehe');
  if (fh.length > 0) {
    // Trauf- and giebelseitig only as the kern says (ivhb:giebelseite of the Seite). A Seite without it is not taken as
    // traufseitig: its point says that trauf or giebel is «nicht im Prüfpaket» and draws no line.
    const giebel = (u: PaketUrteil) => seiten.find((s) => s.fokus === u.fokus)?.giebelseite;
    const gruppen: Array<[string, PaketUrteil[], MasslinieArt | undefined]> = [
      ['Fassadenhöhe', fh.filter((u) => giebel(u) === false), 'fassadenhoehe'],
      ['Fassadenhöhe giebelseitig', fh.filter((u) => giebel(u) === true), 'giebelhoehe'],
      [`Fassadenhöhe (trauf- oder giebelseitig: ${NICHT_IM_PAKET})`, fh.filter((u) => giebel(u) === undefined), undefined],
    ];
    for (const [titel, us, art] of gruppen) {
      const m = massgebend(us, true);
      if (!m) continue;
      k('5').push({
        nr: '5.2',
        titel,
        urteil: urteilAus(us),
        ist: mass(m.ist, 'm'),
        soll: mass(m.grenze, 'm'),
        text: `${jeSeite(us, 'm')}.${art ? '' : ` Ob trauf- oder giebelseitig: ${NICHT_IM_PAKET}.`} ${AUS_PAKET}`,
        ziele: gebaeudeZiele,
        ...(art ? { masslinie: art, grundrissRing: r.grundrissRing, masslinieWert: m.ist } : {}),
      });
    }
  } else if (r.fassadenhoehe) nichtDa('5.2', 'Fassadenhöhe', '5', { ziele: gebaeudeZiele });
  if (r.geschossgrenzen?.some((g) => /kniestock/i.test(g.label))) nichtDa('5.3', 'Kniestockhöhe', '5');
  const lh = alle('lichteHoehe', 'lichteHoeheHalbeFlaeche');
  if (lh.length > 0) {
    const nameVon = new Map<string, string>([
      ...(el?.raeume ?? []).map((x) => [x.guid, x.name] as [string, string]),
      ...(d?.raeume ?? []).filter((x) => x.name).map((x) => [x.guid, x.name!] as [string, string]),
    ]);
    const raeume = lh.map((u) => ({
      guid: u.fokus,
      name: `${nameVon.get(u.fokus) ?? u.fokus}${u.mass === 'lichteHoeheHalbeFlaeche' ? ' (über der halben Fläche)' : ''}`,
      hoeheM: u.ist,
      ok: !u.verletzt,
    }));
    const zuTief = lh.filter((u) => u.verletzt).length;
    const mindest = lh.find((u) => u.grenze !== undefined)?.grenze;
    const sortiert = [...raeume].sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM);
    k('5').push({
      nr: '5.4',
      titel: 'Lichte Höhe',
      urteil: urteilAus(lh),
      ist: `${lh.length - zuTief} von ${lh.length} Räumen ≥ Mindestmass`,
      soll: grenzenText(lh, 'm'),
      text: `${zuTief} Räume zu niedrig. Urteile aus dem Prüfpaket.`,
      ...(mindest !== undefined ? { kontrolle: { art: 'raumhoehen' as const, mindest, raeume: raeume.map((x) => ({ name: x.name, hoeheM: x.hoeheM, ok: x.ok })) } } : {}),
      ziele: raeume.map((x) => ({ guid: x.guid, typ: 'IfcSpace' as const, label: x.name, urteil: x.ok ? ('ok' as const) : ('verletzt' as const) })),
      masslinie: 'lichteHoehe',
      masslinieWert: sortiert[0].hoeheM,
      masslinieRaum: sortiert[0].guid,
      masslinieRaeume: sortiert,
    });
  } else if (r.raumhoehen) nichtDa('5.4', 'Lichte Höhe', '5');

  // 6 Geschosse: the numbers of the Prüfpaket; the storeys and their kind as the kern has them.
  const kernGeschosse = (d?.geschosse ?? []).filter((g) => g.art);
  const hoeheVon = new Map((el?.geschosse ?? []).map((g) => [g.guid, g.hoeheUeberNullM]));
  const geschossZiele = (art: (a: string) => boolean): Bauteilziel[] =>
    kernGeschosse
      .filter((g) => art(g.art!))
      .map((g) => ({ guid: g.guid, typ: 'IfcBuildingStorey' as const, label: g.name ?? g.guid, urteil: g.art === 'Vollgeschoss' ? 'ok' : 'offen' }));
  for (const [nr, titel, m, art] of [
    ['6.1', 'Vollgeschosse', 'vollgeschossZahl', () => true],
    ['6.2', 'Untergeschosse', 'untergeschossZahl', (a: string) => a === 'Untergeschoss'],
    ['6.3', 'Dach- und Attikageschosse', 'dachUndAttikageschossZahl', (a: string) => a === 'Dachgeschoss' || a === 'Attikageschoss'],
  ] as const) {
    const us = alle(m);
    const u = massgebend(us, true);
    if (!u) {
      if (nr === '6.1' || r.geschossgrenzen?.some((g) => new RegExp(nr === '6.2' ? 'untergeschoss' : 'dach|attika', 'i').test(g.label))) nichtDa(nr, titel, '6');
      continue;
    }
    k('6').push({
      nr,
      titel,
      urteil: urteilAus(us),
      ist: String(u.ist),
      soll: u.grenze !== undefined ? String(u.grenze) : undefined,
      text: AUS_PAKET,
      ziele: geschossZiele(art),
      // The 3D view colours the rooms of each storey: green where the kern takes it as Vollgeschoss.
      ...(nr === '6.1' && kernGeschosse.length > 0
        ? {
            masslinie: 'vollgeschosse' as const,
            vgGeschosse: kernGeschosse.map((g, i) => ({
              guid: g.guid,
              name: g.name ?? g.guid,
              art: g.art!,
              zaehlt: g.art === 'Vollgeschoss',
              grund: `${g.art} (Prüfpaket)`,
              hoehe: hoeheVon.get(g.guid) ?? i,
            })),
          }
        : {}),
    });
  }

  // 7 Abstände: per Seite of the Prüfpaket.
  const ga = alle('grenzAbstand');
  const mg = massgebend(ga, false);
  if (mg) {
    // The Messlinien come only from the Prüfpaket: per Seite the line the kern measured on (`ivhb:grenzAbstandMesslinie`,
    // darstellung.ts), with the kern's value, limit and Urteil of that Seite. Nothing is placed or measured here; without a
    // line from the kern the plan draws none and the 3D button stays greyed. Parcel and outline come from the viewer geometry
    // and are only the background. The Baulinien of the viewer check stay out, their verdict is not the kern's.
    const linienAusPaket = ga.flatMap((u) => {
      const s = seiten.find((x) => x.fokus === u.fokus);
      if (!s?.grenzAbstandLinie || u.grenze === undefined) return [];
      return [{ neighborId: u.fokus, von: s.grenzAbstandLinie.von, nach: s.grenzAbstandLinie.nach, laenge: u.ist, soll: u.grenze, ok: !u.verletzt, haupt: s.hauptwohnseite === true }];
    });
    const plan = r.grenzabstand?.plan ? { ...r.grenzabstand.plan, linien: linienAusPaket, baulinien: undefined } : undefined;
    const mitLinien = !!plan && linienAusPaket.length > 0;
    const hws = seiten.filter((s) => s.hauptwohnseite).map((s) => seiteVon(s.fokus));
    k('7').push({
      nr: '7.1',
      titel: 'Grenzabstand',
      urteil: urteilAus(ga),
      ist: mass(mg.ist, 'm'),
      soll: grenzenText(ga, 'm'),
      text: `${jeSeite(ga, 'm')}.${hws.length > 0 ? ` Hauptwohnseite: Seite ${hws.join(', ')}.` : ''}${mitLinien ? '' : ` Messlinien im Plan: ${NICHT_IM_PAKET}.`} ${AUS_PAKET}`,
      kontrolle: plan ? { art: 'lageplan', plan, titel: mitLinien ? 'Lageplan mit Messlinien' : `Lageplan (Messlinien: ${NICHT_IM_PAKET})` } : undefined,
      ziele: gebaeudeZiele,
      ...(mitLinien
        ? { masslinie: 'grenzabstand' as const }
        : { masslinieFehlt: `Messlinie im 3D: ${NICHT_IM_PAKET}. Der Kern liefert je Seite nur die Zahl, noch keine Linie (Wunsch in INTERFACES.md, Abschnitt 4).` }),
    });
  } else if (r.grenzabstand) nichtDa('7.1', 'Grenzabstand', '7', { ziele: gebaeudeZiele });
  const gab = alle('gebaeudeAbstandGebaeude');
  const mgab = massgebend(gab, false);
  if (mgab) {
    const nr = seiteVon(mgab.fokus);
    k('7').push({
      nr: '7.2',
      titel: 'Gebäudeabstand',
      urteil: urteilAus(gab),
      ist: mass(mgab.ist, 'm'),
      soll: grenzenText(gab, 'm'),
      text: `${jeSeite(gab, 'm')}. ${AUS_PAKET}`,
      kontrolle: mgab.grenze !== undefined ? { art: 'abstand', ist: mgab.ist, soll: mgab.grenze, nachbar: `nächstes Gebäude${nr !== undefined ? ` (Seite ${nr})` : ''}` } : undefined,
      ziele: gebaeudeZiele,
    });
  } else if (r.gebaeudeabstand) nichtDa('7.2', 'Gebäudeabstand', '7', { ziele: gebaeudeZiele });
  const bl = alle('baulinienAbstand');
  if (bl.length > 0) {
    k('7').push({
      nr: '7.3',
      titel: 'Baulinien',
      urteil: urteilAus(bl),
      ist: `${bl.length} Seiten gemessen`,
      text: `${jeSeite(bl, 'm')}. ${AUS_PAKET}`,
    });
  } else if (r.baulinien) nichtDa('7.3', 'Baulinien', '7');

  // 8 Nutzungsziffern
  const az = azAusPruefpaket(paket.urteile, d);
  const bmz = alle('baumassenziffer');
  if (az || r.ausnuetzung || bmz.length > 0 || r.baumassenziffer) {
    k('8').push({
      nr: '8.1',
      titel: 'Anrechenbare Grundstücksfläche',
      urteil: 'offen',
      ist: d?.grundstueckM2 !== undefined ? mass(d.grundstueckM2, 'm²', 2) : NICHT_IM_PAKET,
      text: `Fläche der Parzelle, auf die sich die Ziffern beziehen.${d?.grundstueckM2 !== undefined ? ` ${AUS_PAKET}` : ''}`,
    });
  }
  if (az) {
    const flaeche = az.flaecheM2;
    const grundstueck = az.grundstueckM2;
    k('8').push({
      nr: '8.2',
      titel: 'Ausnützungs-/Geschossflächenziffer',
      urteil: az.verletzt ? 'verletzt' : 'ok',
      ist: zahl(az.ist),
      soll: az.grenze !== undefined ? zahl(az.grenze) : undefined,
      text: `${flaeche !== undefined ? `Anrechenbare Geschossfläche ${mass(flaeche, 'm²', 1)}` : `Anrechenbare Geschossfläche (${NICHT_IM_PAKET})`} geteilt durch die Grundstücksfläche${grundstueck !== undefined ? ` ${mass(grundstueck, 'm²', 2)}` : ''}.${az.gekuerztM2 ? ` ${mass(az.gekuerztM2, 'm²', 1)} zählen nicht (Normalgeschossfläche).` : ''} ${AUS_PAKET}`,
      kontrolle: {
        art: 'ziffer', name: 'Ausnützungsziffer', ist: az.ist, soll: az.grenze, einheit: '',
        erklaerung: flaeche !== undefined && grundstueck !== undefined ? `${zahl(flaeche, 1)} m² ÷ ${zahl(grundstueck, 2)} m²` : NICHT_IM_PAKET,
      },
      ziele: geschossZiele((a) => a !== 'Untergeschoss'),
      // The 3D view shows the rooms the kern counted, each with its area (`IvhbRueckmeldung.tsx`, from the kern run).
      masslinie: 'ausnuetzung',
      azGeschosse: kernGeschosse.map((g) => ({ guid: g.guid, name: g.name ?? g.guid, art: g.art! })),
    });
  } else if (r.ausnuetzung) nichtDa('8.2', 'Ausnützungs-/Geschossflächenziffer', '8');
  const mb = massgebend(bmz, true);
  if (mb) {
    k('8').push({
      nr: '8.3',
      titel: 'Baumassenziffer',
      urteil: urteilAus(bmz),
      ist: `${zahl(mb.ist)} m³/m²`,
      soll: grenzenText(bmz, 'm³/m²'),
      text: `Baumasse über dem Terrain: ${NICHT_IM_PAKET}.${bmz.length > 1 ? ` ${bmz.length} Grenzwerte im Prüfpaket, ${bmz.filter((u) => u.verletzt).length} verletzt.` : ''} ${AUS_PAKET}`,
      kontrolle: { art: 'ziffer', name: 'Baumassenziffer', ist: mb.ist, soll: mb.grenze, einheit: 'm³/m²', erklaerung: NICHT_IM_PAKET },
      ziele: gebaeudeZiele,
    });
  } else if (r.baumassenziffer) nichtDa('8.3', 'Baumassenziffer', '8', { ziele: gebaeudeZiele });
  if (r.ueberbauungsziffer) nichtDa('8.4', 'Überbauungsziffer', '8', { ziele: gebaeudeZiele });
}

/** Marks a point of chapters 4 to 8 shown without a kern run: its values are the viewer's check, not the Prüfpaket's. */
const OHNE_PAKET = 'Anzeige der Viewer-Prüfung, nicht aus dem Prüfpaket.';

/**
 * `paket`: the Prüfpaket of a kern run for this model. With it, chapters 4 to 8 show only its values and verdicts
 * (`kapitelAusPaket`); without it they show the viewer's check, each point marked as such. The kern leads (TS.V10b).
 */
export function baueIvhbGliederung(r: BaurechtCheckResult, nurThemen = true, paket?: PaketWerte): IvhbKapitel[] {
  const kapitel: Array<{ nr: string; titel: string; punkte: IvhbPunkt[] }> = [
    { nr: '1', titel: 'Terrain', punkte: [] },
    { nr: '2', titel: 'Gebäude', punkte: [] },
    { nr: '3', titel: 'Gebäudeteile', punkte: [] },
    { nr: '4', titel: 'Längenbegriffe, Längenmasse', punkte: [] },
    { nr: '5', titel: 'Höhenbegriffe, Höhenmasse', punkte: [] },
    { nr: '6', titel: 'Geschosse', punkte: [] },
    { nr: '7', titel: 'Abstände und Abstandsbereiche', punkte: [] },
    { nr: '8', titel: 'Nutzungsziffern', punkte: [] },
  ];
  const k = (nr: string) => kapitel.find((c) => c.nr === nr)!.punkte;
  const el = r.elemente;
  const geschosseSchnitt = (r.hoehenschema?.geschosse ?? el?.geschosse.map((g) => ({ name: g.name, boden: g.bodenUeberTerrainM ?? g.hoeheUeberNullM, art: g.art, zaehlt: g.zaehlt }))) ?? [];
  const geschossZiele = (filter: (art: string) => boolean): Bauteilziel[] =>
    (el?.geschosse ?? [])
      .filter((g) => filter(g.art))
      .map((g) => ({ guid: g.guid, typ: 'IfcBuildingStorey' as const, label: g.name, urteil: g.zaehlt ? 'ok' : 'offen' }));
  // With one building examined the result has no building list: «*» then stands for every IfcBuilding of the model.
  const gebaeudeZiele: Bauteilziel[] =
    r.gebaeude && r.gebaeude.length > 0
      ? r.gebaeude.map((g) => ({ guid: g.id, typ: 'IfcBuilding' as const, label: g.name }))
      : [{ guid: ALLE, typ: 'IfcBuilding' as const, label: 'Gebäude' }];
  const bezug = r.hoehenschema?.bezug ?? 'modell';

  // 1 Terrain
  k('1').push({
    nr: '1.1',
    titel: 'Massgebendes Terrain',
    urteil: 'offen',
    ist: r.terrain ? `${mass(r.terrain.hoeheMin, 'm ü. M.', 1)} bis ${mass(r.terrain.hoeheMax, 'm ü. M.', 1)}` : undefined,
    text: r.terrain
      ? `${r.terrain.quelle}${r.terrain.rasterweiteM ? `, Raster ${r.terrain.rasterweiteM} m` : ''}; ${r.terrain.punkte} Messpunkte unter dem Gebäude.`
      : (r.terrainFehler ?? 'Kein Gelände verfügbar: die Höhen beziehen sich auf die Höhe ±0.00 des Modells.'),
  });

  // 2 Gebäude
  k('2').push({
    nr: '2.1',
    titel: 'Gebäude',
    urteil: 'offen',
    ist: gebaeudeZiele.length > 0 ? `${gebaeudeZiele.length} geprüft` : undefined,
    text:
      [
        r.ausgeschlosseneGebaeude?.length ? `${r.ausgeschlosseneGebaeude.length} Gebäude auf anderen Parzellen nicht geprüft.` : '',
        r.gebaeudeOhneGeschosse?.length ? `Ohne Geschoss, nicht geprüft: ${r.gebaeudeOhneGeschosse.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined,
    ziele: gebaeudeZiele,
  });
  for (const kb of r.kleinbauten ?? []) {
    k('2').push({
      nr: kb.art === 'kleinbaute' ? '2.2' : '2.3',
      titel: `${kb.art === 'kleinbaute' ? 'Kleinbaute' : 'Anbaute'} «${kb.name}»`,
      urteil: urteilVon(kb.conforming),
      ist: mass(kb.ist, 'm'),
      soll: mass(kb.soll, 'm'),
      text: `Kleinster Abstand zur Grenze, Fläche ${zahl(kb.flaeche, 1)} m².`,
      kontrolle: { art: 'abstand', ist: kb.ist, soll: kb.soll, nachbar: 'Parzellengrenze' },
    });
  }
  if (r.bauart) k('2').push({ nr: '2.4', titel: 'Unterirdische Bauten / Unterniveaubauten', urteil: 'offen', ist: r.bauart.art, text: r.bauart.grund });

  // 3 Gebäudeteile
  if (r.fassadenflucht) {
    const f = r.fassadenflucht;
    k('3').push({
      nr: '3.1',
      titel: 'Fassadenflucht',
      urteil: 'offen',
      text: `${f.vorspruenge} Vorsprünge und ${f.ruecksprunge} Rücksprünge, ${f.dachvorspruenge} Dachvorsprünge bis 2 m ausgenommen; ${f.bauteileEingerechnet} Teile eingerechnet.${f.streng ? ' Strenge Lesart: alles zählt.' : ''}`,
    });
  }

  // 4 Längenmasse
  const lb = r.gebaeudeLaengeBreite;
  if (lb) {
    for (const [nr, titel, ist, soll, ok] of [
      ['4.1', 'Gebäudelänge', lb.laenge, lb.laengeSoll, lb.laengeConforming],
      ['4.2', 'Gebäudebreite', lb.breite, lb.breiteSoll, lb.breiteConforming],
    ] as const) {
      k('4').push({
        nr,
        titel,
        urteil: urteilVon(ok),
        ist: mass(ist, 'm'),
        soll: mass(soll, 'm'),
        text: 'Kleinstes umschriebenes Rechteck des Grundrisses über dem Terrain.',
        kontrolle: { art: 'grundriss', laenge: lb.laenge, breite: lb.breite, laengeSoll: lb.laengeSoll, breiteSoll: lb.breiteSoll },
        ziele: gebaeudeZiele,
        masslinie: nr === '4.1' ? 'laenge' : 'breite',
        grundrissRing: r.grundrissRing,
      });
    }
  }

  // 5 Höhenmasse
  const gh = r.gebaeudehoehe;
  if (gh) {
    k('5').push({
      nr: '5.1',
      titel: 'Gesamthöhe',
      urteil: urteilVon(gh.conforming, gh.knapp),
      ist: mass(gh.ist, 'm'),
      soll: mass(gh.soll, 'm'),
      text: gh.approximate
        ? 'Näherung: Höhe der Umgrenzung des ganzen Modells, kein Terrain verfügbar.'
        : `Höchster Punkt minus massgebendes Terrain.${r.dachaufbautenAusgenommen ? ` ${r.dachaufbautenAusgenommen} technisch notwendige Dachaufbauten ausgenommen.` : ''}`,
      kontrolle: r.hoehenschema ? { art: 'hoehenschema', daten: r.hoehenschema } : undefined,
      ziele: gebaeudeZiele,
      masslinie: 'gesamthoehe',
      grundrissRing: r.grundrissRing,
      masslinieWert: gh.ist,
    });
  }
  const fh = r.fassadenhoehe;
  if (fh) {
    k('5').push({
      nr: '5.2',
      titel: 'Fassadenhöhe',
      urteil: urteilVon(fh.conforming, fh.knapp),
      ist: mass(fh.ist, 'm'),
      soll: mass(fh.soll, 'm'),
      text: [
        fh.approximate ? 'Näherung ohne Terrain.' : 'Oberkante Fassade minus massgebendes Terrain.',
        fh.parapetsApplied ? `${fh.parapetsApplied} Brüstungen/Geländer erhöhen die Fassade.` : '',
        fh.attikaZuschlagMoeglich ? 'Überschreitung nur zulässig, wenn es ein fassadenbündiges Attikageschoss ist (§ 280 Abs. 2 PBG).' : '',
      ]
        .filter(Boolean)
        .join(' '),
      kontrolle: r.hoehenschema ? { art: 'hoehenschema', daten: r.hoehenschema } : undefined,
      ziele: gebaeudeZiele,
      masslinie: 'fassadenhoehe',
      grundrissRing: r.grundrissRing,
      masslinieWert: fh.ist,
    });
  }
  const gf = r.giebelfassade;
  if (gf) {
    k('5').push({
      nr: '5.2',
      titel: 'Fassadenhöhe giebelseitig',
      urteil: urteilVon(gf.conforming),
      ist: mass(gf.ist, 'm'),
      soll: mass(gf.soll, 'm'),
      masslinie: 'giebelhoehe',
      grundrissRing: r.grundrissRing,
      masslinieWert: gf.ist,
      text: gf.quelle === 'PBG' ? `Ersatzregel: Fassadenhöhe plus Zuschlag ${mass(gf.zuschlag, 'm')} (45°, Wandbreite ${mass(gf.breiteM, 'm', 1)}).` : 'Höchstmass der BZO für die Giebelseite.',
      kontrolle: r.hoehenschema ? { art: 'hoehenschema', daten: r.hoehenschema } : undefined,
    });
  }
  const kn = r.geschossgrenzen?.find((g) => /kniestock/i.test(g.label));
  if (kn) {
    k('5').push({
      nr: '5.3',
      titel: 'Kniestockhöhe',
      urteil: urteilVon(kn.conforming, kn.knapp),
      ist: mass(kn.ist, kn.einheit || 'm', kn.stellen),
      soll: mass(kn.soll, kn.einheit || 'm', kn.stellen),
      kontrolle: r.hoehenschema ? { art: 'hoehenschema', daten: r.hoehenschema } : undefined,
      ziele: geschossZiele((a) => /dach/i.test(a)),
    });
  }
  if (r.raumhoehen && el) {
    const rh = r.raumhoehen;
    const raeumeAlle = el.raeume;
    const gesamt = rh.totalCount;
    const zuTief = rh.nonConformingCount;
    const mindest = rh.thresholdMeters;
    k('5').push({
      nr: '5.4',
      titel: 'Lichte Höhe',
      urteil: gesamt === 0 ? 'offen' : zuTief > 0 ? 'verletzt' : 'ok',
      ist: `${gesamt - zuTief} von ${gesamt} Räumen ≥ Mindestmass`,
      soll: mass(mindest, 'm'),
      text: `${zuTief} Räume zu niedrig${rh.unresolvedCount ? `, ${rh.unresolvedCount} ohne messbare Höhe` : ''}.`,
      kontrolle: { art: 'raumhoehen', mindest, raeume: raeumeAlle.map((x) => ({ name: x.name, hoeheM: x.hoeheM, ok: x.ok })) },
      ziele: raeumeAlle.map((x) => ({ guid: x.guid, typ: 'IfcSpace' as const, label: x.name, urteil: x.ok ? ('ok' as const) : ('verletzt' as const) })),
      // A line in every room; the view starts in the lowest room (a too low one first): that is the one that decides.
      ...(() => {
        const raeume = [...raeumeAlle].filter((x) => Number.isFinite(x.hoeheM)).sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM);
        const r0 = raeume[0];
        return r0
          ? {
              masslinie: 'lichteHoehe' as const,
              masslinieWert: r0.hoeheM,
              masslinieRaum: r0.guid,
              masslinieRaeume: raeume.map((x) => ({ guid: x.guid, name: x.name, hoeheM: x.hoeheM, ok: x.ok })),
            }
          : {};
      })(),
    });
  }

  // 6 Geschosse
  const gz = r.geschosszahl;
  k('6').push({
    nr: '6.1',
    titel: 'Vollgeschosse',
    urteil: urteilVon(gz.conforming),
    ist: String(gz.actualCount),
    soll: String(gz.zulaessigeVollgeschosse),
    text: `${gz.untergeschossAngerechnet ? 'Untergeschoss angerechnet.' : 'Untergeschoss nicht angerechnet.'}${gz.excessCount > 0 ? ` ${gz.excessCount} zu viel.` : ''}`,
    ziele: geschossZiele(() => true),
    // No drawing: the 3D view colours the rooms of each storey: green where it counts as Vollgeschoss.
    ...(el && el.geschosse.length > 0
      ? {
          masslinie: 'vollgeschosse' as const,
          vgGeschosse: el.geschosse.map((g) => ({ guid: g.guid, name: g.name, art: g.art, zaehlt: g.zaehlt, grund: g.grund, hoehe: g.hoeheUeberNullM })),
        }
      : {}),
  });
  for (const [nr, titel, muster, artMuster] of [
    ['6.2', 'Untergeschosse', /untergeschoss/i, /untergeschoss/i],
    ['6.3', 'Dachgeschosse', /dachgeschoss/i, /dach/i],
    ['6.4', 'Attikageschosse', /attika/i, /attika/i],
  ] as const) {
    const g = r.geschossgrenzen?.find((x) => muster.test(x.label));
    if (!g) continue;
    k('6').push({
      nr,
      titel,
      urteil: urteilVon(g.conforming, g.knapp),
      ist: mass(g.ist, g.einheit, g.stellen),
      soll: mass(g.soll, g.einheit, g.stellen),
      kontrolle: geschosseSchnitt.length > 0 ? { art: 'geschossschnitt', geschosse: geschosseSchnitt, bezug } : undefined,
      ziele: geschossZiele((a) => artMuster.test(a)),
    });
  }

  // 7 Abstände
  const ga = r.grenzabstand;
  if (ga) {
    const seiten = [...(ga.hauptwohnseite ? [{ ...ga.hauptwohnseite, haupt: true }] : []), ...ga.andereSeiten.map((s) => ({ ...s, haupt: false }))];
    const kleinster = seiten.reduce<number | undefined>((m, s) => (m === undefined || s.distance < m ? s.distance : m), undefined);
    k('7').push({
      nr: '7.1',
      titel: 'Grenzabstand',
      urteil: schlechtestes(seiten.map((s) => urteilVon(s.conforming, s.knapp))),
      ist: mass(kleinster, 'm'),
      soll: `${mass(ga.kleinSoll, 'm')} / ${mass(ga.grossSoll, 'm')}`,
      text: `${seiten.length} Seiten gemessen (kleiner / grosser Grenzabstand). Rote Linien im Plan: Abstand unterschritten.${ga.insideOwnParcel ? '' : ' Das Gebäude liegt nicht ganz auf der eigenen Parzelle.'}`,
      kontrolle: ga.plan ? { art: 'lageplan', plan: ga.plan, titel: 'Lageplan mit Messlinien' } : undefined,
      ziele: gebaeudeZiele,
      // The lines of the plan (LV95) are drawn into the 3D view too, where the model is georeferenced.
      ...(ga.plan && ga.plan.linien.length > 0 ? { masslinie: 'grenzabstand' as const } : {}),
    });
  }
  const gab = r.gebaeudeabstand;
  if (gab) {
    k('7').push({
      nr: '7.2',
      titel: 'Gebäudeabstand',
      urteil: urteilVon(gab.conforming),
      ist: mass(gab.ist, 'm'),
      soll: mass(gab.soll, 'm'),
      text: `Zum nächsten Gebäude der amtlichen Vermessung: ${gab.nachbar}${gab.weitere ? ` (${gab.weitere} weitere in der Nähe)` : ''}.`,
      kontrolle: gab.soll !== undefined ? { art: 'abstand', ist: gab.ist, soll: gab.soll, nachbar: gab.nachbar } : undefined,
      ziele: gebaeudeZiele,
    });
  }
  if (r.baulinien) {
    k('7').push({
      nr: '7.3',
      titel: 'Baulinien',
      urteil: r.baulinien.verletzt ? 'verletzt' : r.baulinien.linien.length > 0 ? 'ok' : 'offen',
      ist: r.baulinien.linien.length > 0 ? `${r.baulinien.linien.length} Linien in der Nähe` : 'keine in der Nähe',
      text: `Quelle: ${r.baulinien.quelle}. Orange: Baulinie, rot: überschritten.`,
      kontrolle: {
        art: 'lageplan',
        titel: 'Lageplan mit Baulinien',
        plan: {
          gebaeude: r.baulinien.plan.gebaeude,
          eigene: r.baulinien.plan.eigene,
          nachbarn: [],
          linien: [],
          baulinien: r.baulinien.plan.linien,
        },
      },
    });
  }

  // 8 Nutzungsziffern
  const az = r.ausnuetzung;
  if (az) {
    k('8').push({
      nr: '8.1',
      titel: 'Anrechenbare Grundstücksfläche',
      urteil: 'offen',
      ist: mass(az.grundstuecksflaeche, 'm²', 1),
      text: 'Fläche der Parzelle, auf die sich die Ziffern beziehen.',
    });
    const { ist, soll, flaeche, grundstuecksflaeche: grundstueck } = az;
    const gekuerzt = az.flaecheGekuerzt;
    const flaecheText = `Anrechenbare Geschossfläche ${mass(flaeche, 'm²', 1)}`;
    k('8').push({
      nr: '8.2',
      titel: 'Ausnützungs-/Geschossflächenziffer',
      urteil: urteilVon(az.conforming),
      ist: zahl(ist),
      soll: soll !== undefined ? zahl(soll) : undefined,
      text: `${flaecheText} geteilt durch die Grundstücksfläche${grundstueck !== undefined ? ` ${mass(grundstueck, 'm²', 2)}` : ''}.${gekuerzt ? ` ${mass(gekuerzt, 'm²', 1)} zählen nicht (Normalgeschossfläche).` : ''}`,
      kontrolle: {
        art: 'ziffer', name: 'Ausnützungsziffer', ist, soll, einheit: '',
        erklaerung: `${zahl(flaeche, 1)} m² ÷ ${zahl(grundstueck, 2)} m²`,
      },
      ziele: geschossZiele((a) => !/untergeschoss/i.test(a)),
      // The 3D view shows the rooms that were counted, each with its area.
      masslinie: 'ausnuetzung',
      azGeschosse: el?.geschosse.map((g) => ({ guid: g.guid, name: g.name, art: g.art })),
    });
  }
  const bmz = r.baumassenziffer;
  if (bmz) {
    k('8').push({
      nr: '8.3',
      titel: 'Baumassenziffer',
      urteil: urteilVon(bmz.conforming),
      ist: `${zahl(bmz.ist)} m³/m²`,
      soll: bmz.soll !== undefined ? `${zahl(bmz.soll)} m³/m²` : undefined,
      text: `Volumen über ±0.00: ${mass(bmz.volumen, 'm³', 0)}.${bmz.offeneTeile ? ` Offene Gebäudeteile (${mass(bmz.offeneTeile.volumen, 'm³', 0)}) nicht eingerechnet.` : ''}${bmz.offeneTeileVerworfen ? ' Offene Teile so gross, dass die Wände unvollständig scheinen: Regel nicht angewendet.' : ''}`,
      kontrolle: { art: 'ziffer', name: 'Baumassenziffer', ist: bmz.ist, soll: bmz.soll, einheit: 'm³/m²', erklaerung: `${zahl(bmz.volumen, 0)} m³ ÷ ${zahl(bmz.grundstuecksflaeche, 1)} m²` },
      ziele: gebaeudeZiele,
    });
  }
  const uz = r.ueberbauungsziffer;
  if (uz) {
    k('8').push({
      nr: '8.4',
      titel: 'Überbauungsziffer',
      urteil: urteilVon(uz.conforming),
      ist: zahl(uz.ist),
      soll: uz.soll !== undefined ? zahl(uz.soll) : undefined,
      text: `Fläche innerhalb der projizierten Fassadenlinie: ${mass(uz.gebaeudeflaeche, 'm²', 1)}${uz.ausFassadenflucht ? '' : ' (Näherung über die konvexe Hülle)'}.`,
      kontrolle: { art: 'ziffer', name: 'Überbauungsziffer', ist: uz.ist, soll: uz.soll, einheit: '', erklaerung: `${zahl(uz.gebaeudeflaeche, 1)} m² ÷ ${zahl(uz.grundstuecksflaeche, 1)} m²` },
      ziele: gebaeudeZiele,
    });
  }
  // 8.5 Grünflächenziffer: not in the check's result (our state, TS.V10), so not shown.

  // TS.V10b: with a kern run, chapters 4 to 8 come from the Prüfpaket alone; without, the points above are marked.
  if (paket) {
    for (const nr of ['4', '5', '6', '7', '8']) k(nr).length = 0;
    kapitelAusPaket(k, r, paket, gebaeudeZiele);
  } else {
    for (const nr of ['4', '5', '6', '7', '8']) for (const p of k(nr)) p.text = p.text ? `${p.text} ${OHNE_PAKET}` : OHNE_PAKET;
  }

  const gewaehlt = nurThemen ? waehleThemen(kapitel, r) : kapitel;
  return gewaehlt
    .filter((c) => c.punkte.length > 0)
    .map((c) => ({
      ...c,
      punkte: c.punkte.map((p) => {
        const herkunft = p.soll !== undefined ? herkunftFuerPunkt(r, p.nr, p.titel) : undefined;
        return herkunft ? { ...p, herkunft } : p;
      }),
      urteil: schlechtestes(c.punkte.map((p) => p.urteil)),
    }));
}

/**
 * The topics of the reduced feedback: Baumassen- OR Ausnützungsziffer (whichever is checked), Grenzabstand, lichte Höhe,
 * Gesamthöhe OR Fassadenhöhe (traufseitig and giebelseitig), number of Vollgeschosse, Länge and Breite. Everything else
 * (terrain, buildings, Kniestock, Unter-/Dach-/Attikageschosse, Gebäudeabstand, Baulinien, other Ziffern) is left out.
 */
const THEMEN_NR = new Set(['4.1', '4.2', '5.1', '5.2', '5.4', '6.1', '7.1', '8.2', '8.3']);

function waehleThemen(kapitel: Array<{ nr: string; titel: string; punkte: IvhbPunkt[] }>, r: BaurechtCheckResult) {
  const mitSoll = (p: IvhbPunkt) => p.soll !== undefined;
  return kapitel.map((c) => {
    let punkte = c.punkte.filter((p) => THEMEN_NR.has(p.nr));
    // Height: show the measures that have a limit; without any limit show all three so the values stay visible.
    if (c.nr === '5') {
      const hoehen = punkte.filter((p) => p.nr === '5.1' || p.nr === '5.2');
      if (hoehen.some(mitSoll)) punkte = punkte.filter((p) => !(hoehen.includes(p) && !mitSoll(p)));
    }
    // Density: the one the Soll-Graph names; if it names neither or both, the ones with a limit, else both.
    if (c.nr === '8') {
      if (r.dichteArt === 'AZ') punkte = punkte.filter((p) => p.nr === '8.2');
      else if (r.dichteArt === 'BMZ') punkte = punkte.filter((p) => p.nr === '8.3');
      else if (punkte.some(mitSoll)) punkte = punkte.filter(mitSoll);
    }
    return { ...c, punkte };
  });
}
