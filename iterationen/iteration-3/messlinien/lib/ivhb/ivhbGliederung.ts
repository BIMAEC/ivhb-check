/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check ordered like the IVHB (Anhang 1: Begriffe und Messweisen, chapters 1 to 8). Each point
 * carries its IVHB number, the verdict, the measured value against the limit and a «Kontrolle»: what the reader can look at
 * to check the measurement (a drawing in the panel, or the elements in the 3D view).
 *
 * ALT.1/D42: a pure function of the Prüfpaket of a kern run alone (`baueIvhbAusPaket`); the viewer's own check and with it
 * chapters 1 to 3 are gone. No viewer state. The panel is `components/viewer/IvhbRueckmeldung.tsx`.
 */

import type { Herkunft } from './grenzwertHerkunft';
import { massTitel } from './massTitel';
import type { Urteil } from '@/lib/rdf/klartext';
import type { HoehenschemaDaten } from '@/lib/geo/hoehenSchemaSvg';
import type { GrenzabstandPlanDaten } from '@/lib/geo/grenzabstandPlanSvg';
import type { KernDarstellung, KernFlaeche, KernOrt, LinienPunkt } from '@/lib/baurecht-kern/darstellung';
import { ohneFundstelle, rechtsgrundlagenAus, ZUSTAND_GRUND, type PaketRechtsgrundlage } from '@/lib/pruefergebnis/pruefergebnis';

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

export type MasslinieArt = 'laenge' | 'breite' | 'gesamthoehe' | 'fassadenhoehe' | 'giebelhoehe' | 'lichteHoehe' | 'grenzabstand' | 'ausnuetzung' | 'vollgeschosse'
  // DAR.1: lines of any other Mass, areas, elements, Seiten, and rooms by their share of Gewerbe
  | 'messlinie' | 'flaeche' | 'bauteil' | 'seite' | 'raeume';

/** A line of the kern with the Urteil it belongs to: value, limit and whether it is kept (LV95; heights LN02). */
export interface PunktMesslinie { fokus: string; von: LinienPunkt; nach: LinienPunkt; laenge: number; soll?: number; ok: boolean; text?: string; /** DAR.8: no Urteil (grey), e.g. «nicht geregelt» */ zustand?: string }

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
  /** The lines of the kern that are not drawn because their length is not the Istwert, with the values (some of the others are drawn). */
  masslinieVerworfen?: string;
  /** The lines the kern measured the Urteile of this point on (4.1, 4.2, 5.1, 5.2, 7.1), from the Prüfpaket. */
  messlinien?: PunktMesslinie[];
  /** DAR.1: the areas of the kern (Ziffern), the elements measured on, and the Seiten of the Urteile without a line (only the place). */
  flaechen?: Array<KernFlaeche & { ok: boolean }>;
  bauteile?: Array<{ guid: string; ok: boolean; zustand?: string }>;
  /** DAR.7: `zustand`: a Seite without Urteil (e.g. «nicht anwendbar»), drawn grey with the Zustand as its label. */
  orte?: Array<KernOrt & { ok: boolean; text: string; zustand?: string }>;
  /**
   * DAR.7: the point has no Urteil, only Zustände or R3 of the Prüfpaket (this text, e.g. «nicht geregelt»): its 3D view is
   * grey and says the Zustand; no Istwert is shown.
   */
  zustand?: string;
  /** The measured value of a height in metres (the vertical line is drawn this long, as the check measured it). */
  masslinieWert?: number;
  /** GlobalId of the room that decides the lichte Höhe (5.4): the view starts in it. */
  masslinieRaum?: string;
  /** Ausnützungsziffer (8.2): the storeys (order and names) for the 3D view of the counted rooms. */
  azGeschosse?: Array<{ guid: string; name: string; art: string }>;
  /** Where the limit comes from (level, article, source) with links to the documents. */
  herkunft?: Herkunft;
  /** UI.2: the Fundstellen of the limits of this point's Urteile, each once, as the Prüfpaket has them (ivhb:fundstelle). */
  fundstellen?: string[];
  /** REC.1: the Rechtsgrundlagen of these limits (Stelle with label and link, or reason), each once in the order of the Urteile. */
  rechtsgrundlagen?: PaketRechtsgrundlage[];
  /** Geschosszahlen (6.1 to 6.3 and the others): the storeys with their kind, whether they count, the reason and their height (to sort them). */
  vgGeschosse?: Array<{ guid: string; name: string; art: string; zaehlt: boolean; grund: string; hoehe: number }>;
  /** All rooms with a measured lichte Höhe (5.4), the deciding one first: each gets its own line. */
  masslinieRaeume?: Array<{ guid: string; name: string; hoeheM: number; ok: boolean; zustand?: string; zusatz?: string }>;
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
  /** DAR.9: the Geschossfläche R1n2 divides (ivhb:anrechenbareGeschossflaeche of the rule graph of the run), m²; not summed here */
  flaecheM2?: number;
  /** ivhb:anrechenbareGrundstuecksflaeche, m² */
  grundstueckM2?: number;
}

/**
 * The Ausnützungsziffer from the Urteile of a Prüfpaket, `undefined` without one; with several limits the worst verdict.
 * `darstellung` (the values of the rule graph, `lib/baurecht-kern/darstellung.ts`) adds the areas the quotient is made of.
 */
export function azAusPruefpaket(
  urteile: ReadonlyArray<{ mass?: unknown; ist?: unknown; grenze?: unknown; verletzt?: unknown }> | undefined,
  darstellung?: { grundstueckM2?: number; azFlaecheM2?: number },
): PruefpaketAz | undefined {
  const az = (urteile ?? []).filter((u) => u.mass === 'Ausnuetzungsziffer' && Number.isFinite(Number(u.ist)));
  if (az.length === 0) return undefined;
  const u = az.find((x) => x.verletzt === true) ?? az[0];
  return {
    ist: Number(u.ist),
    grenze: Number.isFinite(Number(u.grenze)) ? Number(u.grenze) : undefined,
    verletzt: u.verletzt === true,
    ...(darstellung?.azFlaecheM2 !== undefined ? { flaecheM2: darstellung.azFlaecheM2 } : {}),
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
  /** UI.2: ivhb:fundstelle of the limit the Urteil stands on, as the Prüfpaket has it. */
  fundstelle?: string;
  /** REC.1: Urteil.rechtsgrundlage of the Prüfpaket (only well-formed entries). */
  rechtsgrundlage?: PaketRechtsgrundlage[];
}

/**
 * What the feedback takes from a kern run (TS.V10b): the Urteile of the Prüfpaket and the values of its graphs
 * (`lib/baurecht-kern/darstellung.ts`). With it, chapters 4 to 8 show only these; what is not in them is «nicht im Prüfpaket».
 */
export interface PaketWerte {
  urteile: PaketUrteil[];
  darstellung?: KernDarstellung;
  /** DAR.7: the Zustände and the R3 of the Prüfpaket that are shown (grey, no Urteil); see `ohneUrteilAus`. */
  ohneUrteil?: PaketOhneUrteil[];
}

/** DAR.7: a Mass at a fokus without Urteil, as the Prüfpaket says it: its Zustand, or an R3 (not prüfbar), as text. */
export interface PaketOhneUrteil { mass: string; fokus: string; zustand: string; grund?: string }

/** DAR.7: the texts of the Zustände of the Prüfpaket (as `lib/pruefergebnis`). */
const ZUSTAND_TEXT: Record<string, string> = { nichtGeregelt: 'nicht geregelt', nichtAnwendbar: 'nicht anwendbar', keineLinie: 'keine Linie vorhanden' };
/** DAR.7: R3 carry no Mass; the one shown is found by the start of its reason (as DAR.2 abdeckung.cjs). */
const R3_MASS: ReadonlyArray<[RegExp, string]> = [
  [/^Zahl der anrechenbaren Untergeschosse/, 'untergeschossZahl'],
  // DAR.8: at the building; shown on its Seiten (ivhb:seiteVon)
  [/^Hauptwohnseite:/, 'grenzAbstand'],
  [/^Kleinbaute:/, 'gebaeudeAbstandKleinbaute'],
];
export const R3_TEXT = 'nicht prüfbar (R3)';

/** DAR.7: the Zustände and the R3 of a Prüfpaket, with the Mass they are about; R3 without a known Mass are left out. */
export function ohneUrteilAus(
  zustaende: ReadonlyArray<{ mass?: unknown; fokus?: unknown; zustand?: unknown; grund?: unknown }> | undefined,
  r3: ReadonlyArray<{ mass?: unknown; fokus?: unknown; grund?: unknown }> | undefined,
): PaketOhneUrteil[] {
  const grundVon = (g: unknown) => (typeof g === 'string' && g.trim() ? { grund: g.trim() } : {});
  return [
    ...(zustaende ?? []).flatMap((z) => (typeof z.mass === 'string' && typeof z.zustand === 'string' && ZUSTAND_TEXT[z.zustand]
      ? [{ mass: z.mass, fokus: String(z.fokus ?? ''), zustand: ZUSTAND_TEXT[z.zustand], ...grundVon(z.grund) }] : [])),
    ...(r3 ?? []).flatMap((r) => {
      const grund = typeof r.grund === 'string' ? r.grund : '';
      const mass = typeof r.mass === 'string' ? r.mass : R3_MASS.find(([re]) => re.test(grund))?.[1];
      return mass ? [{ mass, fokus: String(r.fokus ?? ''), zustand: R3_TEXT, ...grundVon(grund) }] : [];
    }),
  ];
}

/** The Urteile of a Prüfpaket with a numeric `ist`, for `baueIvhbGliederung`; DAR.7: with its Zustände and R3 (`ohneUrteilAus`). */
export function paketWerteAus(
  urteile: ReadonlyArray<{ mass?: unknown; fokus?: unknown; ist?: unknown; grenze?: unknown; verletzt?: unknown; fundstelle?: unknown; rechtsgrundlage?: unknown }> | undefined,
  darstellung?: KernDarstellung,
  ohne?: { zustaende?: Parameters<typeof ohneUrteilAus>[0]; r3?: Parameters<typeof ohneUrteilAus>[1] },
): PaketWerte {
  const ohneUrteil = ohne ? ohneUrteilAus(ohne.zustaende, ohne.r3) : [];
  return {
    ...(ohneUrteil.length > 0 ? { ohneUrteil } : {}),
    urteile: (urteile ?? [])
      .filter((u) => typeof u.mass === 'string' && Number.isFinite(Number(u.ist)))
      .map((u) => ({
        mass: String(u.mass),
        fokus: String(u.fokus ?? ''),
        ist: Number(u.ist),
        ...(Number.isFinite(Number(u.grenze)) && u.grenze !== undefined && u.grenze !== null ? { grenze: Number(u.grenze) } : {}),
        verletzt: u.verletzt === true,
        ...(typeof u.fundstelle === 'string' && u.fundstelle.trim() ? { fundstelle: u.fundstelle.trim() } : {}),
        ...((r) => (r.length ? { rechtsgrundlage: r } : {}))(rechtsgrundlagenAus(u.rechtsgrundlage)),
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

/** UI.2: the Fundstellen of the Urteile, each once in the order of the Urteile (none: no field). Nothing is added or guessed. */
export const fundstellenVon = (us: readonly PaketUrteil[]): { fundstellen?: string[]; rechtsgrundlagen?: PaketRechtsgrundlage[] } => {
  const f = [...new Set(us.flatMap((u) => (u.fundstelle ? [u.fundstelle] : [])))];
  // REC.1: each Stelle (by IRI) and each reason (by text) once, in the order of the Urteile
  const gesehen = new Set<string>();
  // a reason equal to one of the Fundstellen shown above it is not repeated (ohneFundstelle)
  const rg = ohneFundstelle(us.flatMap((u) => u.rechtsgrundlage ?? []), f).filter((r) => {
    const k = r.art === 'stelle' ? 's:' + r.stelle : 'b:' + r.text;
    return !gesehen.has(k) && !!gesehen.add(k);
  });
  return { ...(f.length > 0 ? { fundstellen: f } : {}), ...(rg.length > 0 ? { rechtsgrundlagen: rg } : {}) };
};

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
 * there where the Prüfpaket has its Urteil (Länge/Breite and 6.1 also without one: then «nicht im Prüfpaket»).
 */
function kapitelAusPaket(
  k: (nr: string) => IvhbPunkt[],
  paket: PaketWerte,
  gebaeudeZiele: Bauteilziel[],
): void {
  const alle = (...m: string[]) => paket.urteile.filter((u) => m.includes(u.mass));
  const d = paket.darstellung;
  const seiten = d?.seiten ?? [];
  /** DAR.7: the Zustände and R3 of these Masse (no Urteil). */
  const ohne = (...m: string[]) => (paket.ohneUrteil ?? []).filter((z) => m.includes(z.mass));
  /** DAR.7: their texts, each once («nicht geregelt, nicht prüfbar (R3)»). */
  const zustandText = (zs: readonly PaketOhneUrteil[]) => [...new Set(zs.map((z) => z.zustand))].join(', ');
  /** Projektteam 04.12.: every Zustand says why (the reason of the Prüfpaket, each once; without one the definition of the Zustand), as sentences. */
  const gruendeVon = (zs: readonly PaketOhneUrteil[]): string[] => [...new Set(zs.map((z) => (z.grund ?? (z.zustand === R3_TEXT ? '' : (ZUSTAND_GRUND as Record<string, string>)[z.zustand] ?? '')).replace(/\.$/, '')).filter(Boolean))].map((g) => `${g}.`);
  /** DAR.7: the Seiten of Zustände (e.g. Grenzabstand «nicht anwendbar»), grey, with the Zustand as label; only Seiten with a line. */
  const zustandOrte = (zs: readonly PaketOhneUrteil[]): NonNullable<IvhbPunkt['orte']> =>
    zs.flatMap((z) => {
      const s = seiten.find((x) => x.fokus === z.fokus);
      return s?.von && s.nach ? [{ mass: z.mass, fokus: z.fokus, seite: z.fokus, von: s.von, nach: s.nach, ok: true, text: z.zustand, zustand: z.zustand }] : [];
    });
  /** DAR.7: «Seite 2, Seite 3: nicht anwendbar.» */
  const zustandSeitenText = (zs: readonly PaketOhneUrteil[]) =>
    [...new Set(zs.map((z) => z.zustand))].map((t) => `${[...new Set(zs.filter((z) => z.zustand === t).map((z) => (seiteVon(z.fokus) !== undefined ? `Seite ${seiteVon(z.fokus)}` : z.fokus)))].join(', ')}: ${t}.`).join(' ');
  /** DAR.8: an R3 at a building (Hauptwohnseite, Kleinbaute) as one per Seite of the building (ivhb:seiteVon), with its reason. */
  const r3Seiten = (m: string): PaketOhneUrteil[] =>
    ohne(m).filter((z) => z.zustand === R3_TEXT).flatMap((z) => seiten.filter((s) => s.gebaeude === z.fokus).map((s) => ({ ...z, fokus: s.fokus })));
  /** DAR.7: a point of Urteile with the grey Seiten of the Zustände of its Mass added; without Urteile a point of its own. */
  const mitZustandSeiten = (k7: IvhbPunkt[], nr: string, titel: string, zs: readonly PaketOhneUrteil[]) => {
    const zo = zustandOrte(zs);
    if (zo.length === 0) return;
    // DAR.8: the reasons of the R3, each once
    const gruende = gruendeVon(zs).map((g) => ` ${g}`).join('');
    const i = k7.findIndex((p) => p.nr === nr);
    if (i < 0) {
      k7.push({ nr, titel, urteil: 'offen', zustand: zustandText(zs), ist: zustandText(zs), text: `${zustandSeitenText(zs)}${gruende} ${AUS_PAKET}`, masslinie: 'seite', orte: zo });
      return;
    }
    const { masslinieFehlt: _fehlt, ...p } = k7[i];
    k7[i] = { ...p, text: `${zustandSeitenText(zs)}${gruende} ${p.text ?? ''}`.trim(), orte: [...(p.orte ?? []), ...zo], masslinie: p.masslinie ?? 'seite' };
  };
  // LIN.1: the lines of the Urteile come only from the Prüfpaket; nothing is placed or measured here (D42).
  const linien = (us: readonly PaketUrteil[]): PunktMesslinie[] =>
    us.flatMap((u): PunktMesslinie[] => {
      const l = d?.messlinien?.find((x) => x.mass === u.mass && x.fokus === u.fokus);
      if (!l) return [];
      // an Überschreitung of 0 has no line of its own: the Abstand of the nearest Seite, said so
      if (l.abstand !== undefined) return [{ fokus: u.fokus, von: l.von, nach: l.nach, laenge: l.abstand, ok: !u.verletzt, text: `Überschreitung 0, Abstand ${mass(l.abstand, 'm')}` }];
      return [{ fokus: u.fokus, von: l.von, nach: l.nach, laenge: u.ist, ...(u.grenze !== undefined ? { soll: u.grenze } : {}), ok: !u.verletzt }];
    });
  /** DAR.1: the Seiten of the Urteile that have no line. */
  const orte = (us: readonly PaketUrteil[]): IvhbPunkt['orte'] =>
    us.flatMap((u) => {
      if (d?.messlinien?.some((x) => x.mass === u.mass && x.fokus === u.fokus)) return [];
      // DAR.7: Dachaufbauten with Ist 0: there are none, so there is nothing to measure at the Seite; the label says so
      const keine = u.mass === 'dachaufbautenAnteil' && u.ist === 0;
      return (d?.orte ?? []).filter((x) => x.mass === u.mass && x.fokus === u.fokus)
        .map((x) => ({ ...x, ok: !u.verletzt, text: `${keine ? 'keine Dachaufbauten' : zahl(u.ist)}${u.grenze !== undefined ? ` (Grenze ${zahl(u.grenze)})` : ''}` }));
    });
  /** The lines whose length is not the Istwert (darstellung.ts): not drawn, with the reason. */
  const verworfenText = (us: readonly PaketUrteil[]): string | undefined => {
    const v = us.flatMap((u) => d?.linienVerworfen?.find((x) => x.mass === u.mass && x.fokus === u.fokus) ?? []);
    if (v.length === 0) return undefined;
    return `Nicht gezeichnet, weil die Länge der Linie nicht der Istwert ist: ${v.map((x) => `Linie ${zahl(x.laenge, 3)} m, Istwert ${zahl(x.ist, 3)} m`).join('; ')}`;
  };
  /** The button with its lines, or greyed with the reason. */
  const mitLinie = (art: MasslinieArt, us: readonly PaketUrteil[]): Partial<IvhbPunkt> => {
    const l = linien(us);
    const verworfen = verworfenText(us);
    const ort = orte(us) ?? [];
    const bruestung = (x: { mass: string; fokus: string }) => x.mass === 'fassadenHoehe' && seiten.find((s) => s.fokus === x.fokus)?.bruestung === true;
    const ABSTURZ = 'Massgebend ist eine Absturzsicherung, dafür liefert der Kern keine Linie';
    const warum = verworfen ?? (ort.some(bruestung) ? ABSTURZ : undefined);
    if (l.length > 0) return { masslinie: art, messlinien: l, ...(ort.length > 0 ? { orte: ort } : {}), ...(warum ? { masslinieVerworfen: warum } : {}) };
    if (ort.length > 0) return { masslinie: 'seite', orte: ort, ...(warum ? { masslinieVerworfen: warum } : {}) };
    const grund = verworfen ?? (us.every(bruestung) ? ABSTURZ : NICHT_IM_PAKET);
    return { masslinieFehlt: `Messlinie im 3D: ${grund}.` };
  };
  /** DAR.1: what the kern gives for a Mass without an own view: the lines, else the areas, the elements, or the Seiten. */
  const mitBild = (us: readonly PaketUrteil[]): Partial<IvhbPunkt> => {
    const zu = <T extends { mass: string; fokus: string }>(liste: readonly T[] | undefined): Array<T & { ok: boolean }> => {
      const verletzt = new Map<string, boolean>();
      for (const u of us) verletzt.set(`${u.mass}|${u.fokus}`, u.verletzt || (verletzt.get(`${u.mass}|${u.fokus}`) ?? false));
      return (liste ?? []).flatMap((x) => { const v = verletzt.get(`${x.mass}|${x.fokus}`); return v === undefined ? [] : [{ ...x, ok: !v }]; });
    };
    if (linien(us).length > 0) return mitLinie('messlinie', us);
    const flaechen = zu(d?.flaechen);
    const ort = orte(us) ?? [];
    if (flaechen.length > 0) return { masslinie: 'flaeche', flaechen, ...(ort.length > 0 ? { orte: ort } : {}) };
    const bauteile = zu(d?.bauteile).flatMap((b) => b.guids.map((guid) => ({ guid, ok: b.ok })));
    if (bauteile.length > 0) return { masslinie: 'bauteil', bauteile };
    return mitLinie('messlinie', us);
  };
  /** DAR.1: the storeys, those the Mass counts (ivhb:zaehlt) marked. */
  const mitGeschossen = (m: string): Partial<IvhbPunkt> => {
    const arten = d?.zaehlt?.[m] ?? (m === 'vollgeschossZahl' ? ['Vollgeschoss'] : []);
    if (kernGeschosse.length === 0 || arten.length === 0) return {};
    const nurMit = d?.zaehltNurMit?.[m];
    return {
      masslinie: 'vollgeschosse',
      vgGeschosse: kernGeschosse.map((g, i) => {
        const ohne = arten.includes(g.art!) && nurMit !== undefined && !nurMit.includes(g.guid);
        return { guid: g.guid, name: g.name ?? g.guid, art: g.art!, zaehlt: arten.includes(g.art!) && !ohne, grund: `${g.art}${ohne ? ' ohne anrechenbaren Raum' : ''} (Prüfpaket)`, hoehe: i };
      }),
    };
  };
  /** DAR.7: a point of Geschosse without Urteil: its Zustand (with the reason of an R3), the storeys grey; no number shown. */
  const zustandGeschosse = (nr: string, titel: string, zs: readonly PaketOhneUrteil[], ziele: Bauteilziel[], g: Partial<IvhbPunkt>): IvhbPunkt => {
    const gruende = gruendeVon(zs);
    return {
      nr, titel, urteil: 'offen', zustand: zustandText(zs), ist: zustandText(zs),
      text: `${titel}: ${zustandText(zs)}.${gruende.length > 0 ? ` ${gruende.join(' ')}` : ''} Im 3D grau: die Geschosse, die das Mass zählt (dunkel), und die übrigen (hell). ${AUS_PAKET}`,
      ziele, ...g,
    };
  };
  const nichtDa = (nr: string, titel: string, kap: string, extra: Partial<IvhbPunkt> = {}) =>
    k(kap).push({ nr, titel, urteil: 'offen', ist: NICHT_IM_PAKET, text: `${titel}: ${NICHT_IM_PAKET}.`, ...extra });
  /**
   * DAR.8: a Mass «nicht geregelt» without Urteil, with the Istwert the kern wrote at its fokus (darstellung.ts):
   * taken as Urteile without Grenzwert only to find its geometry here; they never go into the Prüfpaket or an Urteil.
   */
  const NG = ZUSTAND_TEXT.nichtGeregelt;
  const ngAls = (m: string): PaketUrteil[] =>
    paket.urteile.some((u) => u.mass === m) || !ohne(m).some((z) => z.zustand === NG) ? []
      : (d?.nichtGeregelt ?? []).filter((x) => x.mass === m && ohne(m).some((z) => z.fokus === x.fokus && z.zustand === NG)).map((x) => ({ mass: x.mass, fokus: x.fokus, ist: x.ist, verletzt: false }));
  /** DAR.8: its point: grey, the Zustand and the Istwert in the label («nicht geregelt, Ist 10,47 m»), no Grenzwert; undefined without geometry. */
  const ngPunkt = (nr: string, titel: string, m: string, einheit: string, bild: (us: readonly PaketUrteil[]) => Partial<IvhbPunkt>, extra: Partial<IvhbPunkt> = {}): IvhbPunkt | undefined => {
    const us = ngAls(m);
    if (us.length === 0) return undefined;
    const g = bild(us);
    if (!g.masslinie) return undefined;
    const ist = (v: number, e = einheit) => `${NG}, Ist ${mass(v, e) ?? zahl(v)}`;
    const werte = [...new Set([...us].sort((a, b) => b.ist - a.ist).map((u) => mass(u.ist, einheit) ?? zahl(u.ist)))];
    return {
      nr, titel, urteil: 'offen', zustand: NG,
      ist: `${NG}, Ist ${werte.join('; ')}`,
      text: `${titel}: ${NG} (kein Grenzwert, kein Urteil). Im 3D grau, mit dem Istwert des Kerns. ${AUS_PAKET}`,
      ...extra,
      ...g,
      ...(g.messlinien ? { messlinien: g.messlinien.map((l) => ({ ...l, ok: true, zustand: NG, text: ist(l.laenge, 'm') })) } : {}),
      ...(g.flaechen ? { flaechen: g.flaechen.map((f) => ({ ...f, ok: true })) } : {}),
      ...(g.bauteile ? { bauteile: g.bauteile.map((b) => ({ ...b, ok: true, zustand: NG })) } : {}),
      ...(g.orte ? { orte: g.orte.map((o) => ({ ...o, ok: true, zustand: NG, text: `${NG}, Ist ${o.text}` })) } : {}),
    };
  };

  // 4 Längenmasse: Länge and Breite where the Prüfpaket has them, else «nicht im Prüfpaket».
  const laengen = [
    ['4.1', 'Gebäudelänge', 'Länge des Gebäudes.', alle('gebaeudeLaenge'), 'laenge'],
    ['4.2', 'Gebäudebreite', 'Breite des Gebäudes.', alle('gebaeudeBreite'), 'breite'],
  ] as const;
  const laengeDa = laengen.some(([, , , us]) => us.length > 0);
  for (const [nr, titel, was, us, art] of laengen) {
    const m = massgebend(us, true);
    if (!m) {
      const p = ngPunkt(nr, titel, art === 'laenge' ? 'gebaeudeLaenge' : 'gebaeudeBreite', 'm', (x) => mitLinie(art, x), { ziele: gebaeudeZiele }); // DAR.8
      if (p) k('4').push(p);
      else if (laengeDa) nichtDa(nr, titel, '4', { ziele: gebaeudeZiele });
      continue;
    }
    k('4').push({
      nr,
      titel,
      urteil: urteilAus(us), ...fundstellenVon(us),
      ist: mass(m.ist, 'm'),
      soll: mass(m.grenze, 'm'),
      text: `${was} ${AUS_PAKET}`,
      ziele: gebaeudeZiele,
      ...mitLinie(art, us),
      masslinieWert: m.ist,
    });
  }

  // 5 Höhenmasse
  const gh = alle('gesamtHoehe');
  const mgh = massgebend(gh, true);
  if (mgh) {
    k('5').push({
      nr: '5.1',
      titel: 'Gesamthöhe',
      urteil: urteilAus(gh), ...fundstellenVon(gh),
      ist: mass(mgh.ist, 'm'),
      soll: mass(mgh.grenze, 'm'),
      text: `Höchster Punkt über dem Terrain. ${AUS_PAKET}`,
      ziele: gebaeudeZiele,
      ...mitLinie('gesamthoehe', gh),
      masslinieWert: mgh.ist,
    });
  } else {
    const p = ngPunkt('5.1', 'Gesamthöhe', 'gesamtHoehe', 'm', (x) => mitLinie('gesamthoehe', x), { ziele: gebaeudeZiele }); // DAR.8
    if (p) k('5').push(p);
  }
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
        urteil: urteilAus(us), ...fundstellenVon(us),
        ist: mass(m.ist, 'm'),
        soll: mass(m.grenze, 'm'),
        text: `${jeSeite(us, 'm')}.${art ? '' : ` Ob trauf- oder giebelseitig: ${NICHT_IM_PAKET}.`} ${AUS_PAKET}`,
        ziele: gebaeudeZiele,
        ...(art ? { ...mitLinie(art, us), masslinieWert: m.ist } : {}),
      });
    }
  }
  const lh = alle('lichteHoehe', 'lichteHoeheHalbeFlaeche');
  // DAR.7: the rooms where the lichte Höhe is «nicht anwendbar» (no Urteil), each once and only if it has no Urteil: grey
  const lhOhne = ohne('lichteHoehe', 'lichteHoeheHalbeFlaeche').filter((z) => z.zustand === ZUSTAND_TEXT.nichtAnwendbar && !lh.some((u) => u.fokus === z.fokus));
  const nameVon = new Map<string, string>([
    ...(d?.raeume ?? []).filter((x) => x.name).map((x) => [x.guid, x.name!] as [string, string]),
  ]);
  const graueRaeume = [...new Map(lhOhne.map((z) => [z.fokus, { guid: z.fokus, name: nameVon.get(z.fokus) ?? z.fokus, hoeheM: 0, ok: true, zustand: z.zustand }])).values()];
  if (lh.length === 0 && graueRaeume.length > 0) {
    k('5').push({
      nr: '5.4',
      titel: 'Lichte Höhe',
      urteil: 'offen',
      zustand: ZUSTAND_TEXT.nichtAnwendbar,
      ist: `${graueRaeume.length} Räume: ${ZUSTAND_TEXT.nichtAnwendbar}`,
      text: `Lichte Höhe in ${graueRaeume.length} Räumen ${ZUSTAND_TEXT.nichtAnwendbar} (im 3D grau). ${AUS_PAKET}`,
      ziele: graueRaeume.map((x) => ({ guid: x.guid, typ: 'IfcSpace' as const, label: x.name, urteil: 'offen' as const })),
      masslinie: 'lichteHoehe',
      masslinieRaum: graueRaeume[0].guid,
      masslinieRaeume: graueRaeume,
    });
  }
  const zusatzVon = (u: { mass: string; fokus: string }): { zusatz?: string } => {
    const anderes = u.mass === 'lichteHoehe' ? 'lichteHoeheHalbeFlaeche' : 'lichteHoehe';
    const z = ohne(anderes).find((x) => x.fokus === u.fokus && x.zustand === ZUSTAND_TEXT.nichtAnwendbar);
    return z ? { zusatz: `${anderes === 'lichteHoehe' ? 'lichte Höhe' : 'halbe Fläche'}: ${z.zustand}` } : {};
  };
  if (lh.length > 0) {
    const raeume = lh.map((u) => ({
      guid: u.fokus,
      name: `${nameVon.get(u.fokus) ?? u.fokus}${u.mass === 'lichteHoeheHalbeFlaeche' ? ' (über der halben Fläche)' : ''}`,
      hoeheM: u.ist,
      ok: !u.verletzt,
      // DAR.7: the other lichte-Höhe Mass of the same room «nicht anwendbar»: said in the label of the line (display only)
      ...zusatzVon(u),
    }));
    const zuTief = lh.filter((u) => u.verletzt).length;
    const mindest = lh.find((u) => u.grenze !== undefined)?.grenze;
    const sortiert = [...raeume].sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM);
    k('5').push({
      nr: '5.4',
      titel: 'Lichte Höhe',
      urteil: urteilAus(lh), ...fundstellenVon(lh),
      ist: `${lh.length - zuTief} von ${lh.length} Räumen ≥ Mindestmass`,
      soll: grenzenText(lh, 'm'),
      text: `${zuTief} Räume zu niedrig.${graueRaeume.length > 0 ? ` In ${graueRaeume.length} Räumen ${ZUSTAND_TEXT.nichtAnwendbar} (im 3D grau).` : ''} Urteile aus dem Prüfpaket.`,
      ...(mindest !== undefined ? { kontrolle: { art: 'raumhoehen' as const, mindest, raeume: raeume.map((x) => ({ name: x.name, hoeheM: x.hoeheM, ok: x.ok })) } } : {}),
      ziele: raeume.map((x) => ({ guid: x.guid, typ: 'IfcSpace' as const, label: x.name, urteil: x.ok ? ('ok' as const) : ('verletzt' as const) })),
      masslinie: 'lichteHoehe',
      masslinieWert: sortiert[0].hoeheM,
      masslinieRaum: sortiert[0].guid,
      // DAR.7: the rooms «nicht anwendbar» after those with an Urteil
      masslinieRaeume: [...sortiert, ...graueRaeume],
    });
  }

  // 6 Geschosse: the numbers of the Prüfpaket; the storeys and their kind as the kern has them.
  const kernGeschosse = (d?.geschosse ?? []).filter((g) => g.art);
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
      // DAR.7: no Urteil, but a Zustand or an R3: the storeys grey, the Zustand said
      const zs = ohne(m).filter((z) => z.zustand !== ZUSTAND_TEXT.keineLinie);
      const g = zs.length > 0 ? mitGeschossen(m) : {};
      if (g.masslinie) k('6').push(zustandGeschosse(nr, titel, zs, geschossZiele(art), g));
      else if (nr === '6.1') nichtDa(nr, titel, '6');
      continue;
    }
    k('6').push({
      nr,
      titel,
      urteil: urteilAus(us), ...fundstellenVon(us),
      ist: String(u.ist),
      soll: u.grenze !== undefined ? String(u.grenze) : undefined,
      text: AUS_PAKET,
      ziele: geschossZiele(art),
      // The 3D view colours the rooms of each storey: green where the Mass counts it.
      ...mitGeschossen(m),
    });
  }

  // 7 Abstände: per Seite of the Prüfpaket.
  const ga = alle('grenzAbstand');
  const mg = massgebend(ga, false);
  if (mg) {
    // Since ALT.1 there is no site plan (its parcel and outline came from the viewer's own check): the lines are drawn in 3D
    // only, and without a line from the kern the 3D button stays greyed.
    const mitLinien = linien(ga).length > 0;
    const hws = seiten.filter((s) => s.hauptwohnseite).map((s) => seiteVon(s.fokus));
    k('7').push({
      nr: '7.1',
      titel: 'Grenzabstand',
      urteil: urteilAus(ga), ...fundstellenVon(ga),
      ist: mass(mg.ist, 'm'),
      soll: grenzenText(ga, 'm'),
      text: `${jeSeite(ga, 'm')}.${hws.length > 0 ? ` Hauptwohnseite: Seite ${hws.join(', ')}.` : ''}${mitLinien ? '' : ` Messlinien im Plan: ${verworfenText(ga) ?? NICHT_IM_PAKET}.`} ${AUS_PAKET}`,
      ziele: gebaeudeZiele,
      ...mitLinie('grenzabstand', ga),
    });
  }
  // DAR.7: the Seiten where the Grenzabstand is «nicht anwendbar», grey
  // DAR.8: and the Seiten of a building whose Hauptwohnseite is not determinable (R3)
  mitZustandSeiten(k('7'), '7.1', 'Grenzabstand', [...ohne('grenzAbstand').filter((z) => z.zustand === ZUSTAND_TEXT.nichtAnwendbar), ...r3Seiten('grenzAbstand')]);
  const gab = alle('gebaeudeAbstandGebaeude');
  const mgab = massgebend(gab, false);
  if (mgab) {
    const nr = seiteVon(mgab.fokus);
    k('7').push({
      nr: '7.2',
      titel: 'Gebäudeabstand',
      urteil: urteilAus(gab), ...fundstellenVon(gab),
      ist: mass(mgab.ist, 'm'),
      soll: grenzenText(gab, 'm'),
      text: `${jeSeite(gab, 'm')}. ${AUS_PAKET}`,
      kontrolle: mgab.grenze !== undefined ? { art: 'abstand', ist: mgab.ist, soll: mgab.grenze, nachbar: `nächstes Gebäude${nr !== undefined ? ` (Seite ${nr})` : ''}` } : undefined,
      ziele: gebaeudeZiele,
      ...mitBild(gab),
    });
  }
  mitZustandSeiten(k('7'), '7.2', 'Gebäudeabstand', ohne('gebaeudeAbstandGebaeude').filter((z) => z.zustand === ZUSTAND_TEXT.nichtAnwendbar));
  // 7.3: baulinienAbstand is no Prüfgrösse (its point never showed); the Urteil is the Überschreitung (DAR.1)
  const bl = alle('baulinienUeberschreitung');
  const mbl = massgebend(bl, true);
  if (mbl) {
    k('7').push({
      nr: '7.3',
      titel: 'Baulinien (Überschreitung)',
      urteil: urteilAus(bl), ...fundstellenVon(bl),
      ist: mass(mbl.ist, 'm'),
      soll: grenzenText(bl, 'm'),
      text: `${bl.length > 1 ? `${bl.length} Urteile, ${bl.filter((u) => u.verletzt).length} verletzt. ` : ''}${AUS_PAKET}`,
      ...mitBild(bl),
    });
  }

  // 8 Nutzungsziffern
  const az = azAusPruefpaket(paket.urteile, d);
  const bmz = alle('baumassenziffer');
  if (az || bmz.length > 0) {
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
      urteil: az.verletzt ? 'verletzt' : 'ok', ...fundstellenVon(alle('Ausnuetzungsziffer')),
      ist: zahl(az.ist),
      soll: az.grenze !== undefined ? zahl(az.grenze) : undefined,
      text: `${flaeche !== undefined ? `Anrechenbare Geschossfläche ${mass(flaeche, 'm²', 1)}` : `Anrechenbare Geschossfläche (${NICHT_IM_PAKET})`} geteilt durch die Grundstücksfläche${grundstueck !== undefined ? ` ${mass(grundstueck, 'm²', 2)}` : ''}. ${AUS_PAKET}`,
      kontrolle: {
        art: 'ziffer', name: 'Ausnützungsziffer', ist: az.ist, soll: az.grenze, einheit: '',
        erklaerung: flaeche !== undefined && grundstueck !== undefined ? `${zahl(flaeche, 1)} m² ÷ ${zahl(grundstueck, 2)} m²` : NICHT_IM_PAKET,
      },
      ziele: geschossZiele((a) => a !== 'Untergeschoss'),
      // The 3D view shows the rooms the kern counted, each with its area (`IvhbRueckmeldung.tsx`, from the kern run).
      masslinie: 'ausnuetzung',
      azGeschosse: kernGeschosse.map((g) => ({ guid: g.guid, name: g.name ?? g.guid, art: g.art! })),
    });
  }
  // DAR.7: no Urteil of the Ausnützungsziffer, but «nicht geregelt»: the rooms of the Prüfpaket grey, no value
  const azOhne = ohne('Ausnuetzungsziffer').filter((z) => z.zustand === ZUSTAND_TEXT.nichtGeregelt);
  if (!az && azOhne.length > 0 && (d?.raeume.length ?? 0) > 0) {
    k('8').push({
      nr: '8.2', titel: 'Ausnützungs-/Geschossflächenziffer', urteil: 'offen', zustand: zustandText(azOhne), ist: zustandText(azOhne),
      text: `Ausnützungsziffer: ${zustandText(azOhne)}. ${gruendeVon(azOhne).join(' ')} Im 3D grau: die Räume des Prüfpakets. ${AUS_PAKET}`,
      masslinie: 'ausnuetzung', azGeschosse: kernGeschosse.map((g) => ({ guid: g.guid, name: g.name ?? g.guid, art: g.art! })),
    });
  }
  const mb = massgebend(bmz, true);
  if (mb) {
    k('8').push({
      nr: '8.3',
      titel: 'Baumassenziffer',
      urteil: urteilAus(bmz), ...fundstellenVon(bmz),
      ist: `${zahl(mb.ist)} m³/m²`,
      soll: grenzenText(bmz, 'm³/m²'),
      // DAR.9: the Baumasse R1n4 divides, as the kern gives it (ivhb:bauvolumenUeberTerrainGrundstueck); nothing summed here
      text: `${d?.baumasseM3 !== undefined ? `Baumasse über dem Terrain ${mass(d.baumasseM3, 'm³', 1)}` : `Baumasse über dem Terrain (${NICHT_IM_PAKET})`} geteilt durch die Grundstücksfläche${d?.grundstueckM2 !== undefined ? ` ${mass(d.grundstueckM2, 'm²', 2)}` : ''}.${bmz.length > 1 ? ` ${bmz.length} Grenzwerte im Prüfpaket, ${bmz.filter((u) => u.verletzt).length} verletzt.` : ''} ${AUS_PAKET}`,
      kontrolle: { art: 'ziffer', name: 'Baumassenziffer', ist: mb.ist, soll: mb.grenze, einheit: 'm³/m²',
        erklaerung: d?.baumasseM3 !== undefined && d?.grundstueckM2 !== undefined ? `${zahl(d.baumasseM3, 1)} m³ ÷ ${zahl(d.grundstueckM2, 2)} m²` : NICHT_IM_PAKET },
      ziele: gebaeudeZiele,
      ...mitBild(bmz),
    });
  } else {
    const p = ngPunkt('8.3', 'Baumassenziffer', 'baumassenziffer', 'm³/m²', mitBild, { ziele: gebaeudeZiele }); // DAR.8
    if (p) k('8').push(p);
  }

  // 9 every other Urteil of the Prüfpaket, with what the kern gives to show it (DAR.1)
  const weitere = new Map<string, PaketUrteil[]>();
  for (const u of paket.urteile) if (!IVHB_MASSE.has(u.mass)) weitere.set(u.mass, [...(weitere.get(u.mass) ?? []), u]);
  let i = 0;
  for (const [m, us] of weitere) {
    const g = massgebend(us, true);
    k('9').push({
      nr: `9.${++i}`,
      titel: massTitel(m),
      urteil: urteilAus(us), ...fundstellenVon(us),
      ist: g ? zahl(g.ist) : undefined,
      soll: grenzenText(us, ''),
      text: `${us.length > 1 ? `${us.length} Urteile, ${us.filter((u) => u.verletzt).length} verletzt. ` : ''}${AUS_PAKET}`,
      ...(RAUM_MASSE.has(m) ? { masslinie: 'raeume' as const } : d?.zaehlt?.[m] ? mitGeschossen(m) : mitBild(us)),
    });
  }
  // DAR.7: the other Masse without Urteil whose view needs no value: the Geschosszahlen (storeys) and the shares (rooms), grey
  const ohneUrteil = new Map<string, PaketOhneUrteil[]>();
  for (const z of paket.ohneUrteil ?? []) {
    if (IVHB_MASSE.has(z.mass) || weitere.has(z.mass) || z.zustand === ZUSTAND_TEXT.keineLinie) continue;
    if (!RAUM_MASSE.has(z.mass) && !d?.zaehlt?.[z.mass]) continue;
    ohneUrteil.set(z.mass, [...(ohneUrteil.get(z.mass) ?? []), z]);
  }
  for (const [m, zs] of ohneUrteil) {
    if (RAUM_MASSE.has(m)) {
      if ((d?.raeume.length ?? 0) === 0) continue;
      k('9').push({ nr: `9.${++i}`, titel: massTitel(m), urteil: 'offen', zustand: zustandText(zs), ist: zustandText(zs), text: `${massTitel(m)}: ${zustandText(zs)}. ${gruendeVon(zs).join(' ')} Im 3D grau: die Räume des Prüfpakets. ${AUS_PAKET}`, masslinie: 'raeume' });
      continue;
    }
    const g = mitGeschossen(m);
    if (g.masslinie) k('9').push(zustandGeschosse(`9.${++i}`, massTitel(m), zs, [], g));
  }
  // DAR.8: the Kleinbaute whose use is not checkable (R3): its Seiten grey, at the point of its Gebäudeabstand or a point of its own
  const kb = 'gebaeudeAbstandKleinbaute';
  if (zustandOrte(r3Seiten(kb)).length > 0) mitZustandSeiten(k('9'), k('9').find((p) => p.titel === massTitel(kb))?.nr ?? `9.${++i}`, massTitel(kb), r3Seiten(kb));
  // DAR.8: the other Masse «nicht geregelt» with an Istwert and geometry (Überbauungsziffer, Kniestock, Dachneigung …), grey
  for (const m of new Set((d?.nichtGeregelt ?? []).map((x) => x.mass))) {
    if (IVHB_MASSE.has(m) || weitere.has(m) || ohneUrteil.has(m) || RAUM_MASSE.has(m) || d?.zaehlt?.[m]) continue;
    const p = ngPunkt(`9.${i + 1}`, massTitel(m), m, '', mitBild);
    if (p) { k('9').push(p); i++; }
  }
}

/** The shares of Gewerbe and Wohnen: their 3D view colours the rooms by ivhb-ableitung:teilGewerbeanteil (DAR.1). */
const RAUM_MASSE = new Set(['gewerbeanteilGeschossflaeche', 'gewerbeanteil', 'wohnanteil', 'gewerbeanteilZulaessig']);

/** The masses chapters 4 to 8 show (`kapitelAusPaket`); every other Urteil of the Prüfpaket goes to chapter 9. */
const IVHB_MASSE = new Set([
  'gebaeudeLaenge', 'gebaeudeBreite', 'gesamtHoehe', 'fassadenHoehe', 'lichteHoehe', 'lichteHoeheHalbeFlaeche',
  'vollgeschossZahl', 'untergeschossZahl', 'dachUndAttikageschossZahl', 'grenzAbstand', 'gebaeudeAbstandGebaeude',
  'baulinienUeberschreitung', 'Ausnuetzungsziffer', 'baumassenziffer',
]);

/**
 * ALT.1/D42 (Projektteam 1.12.: «alle fenster und panel umstellen auf unseren prüfweg»): the feedback «Ergebnis nach IVHB» from the
 * Prüfpaket alone, without the viewer's own check. Chapters 4 to 8 as `kapitelAusPaket`; chapter 9 «Weitere Prüfgrössen» has
 * every other Urteil of the Prüfpaket (e.g. Dachaufbauten), so that no Urteil is missing. Chapters 1
 * to 3 (Terrain, Gebäude, Gebäudeteile) came only from the old check and are not shown. `quelle`: where the limits come from
 * (the Soll of the run, e.g. «Zonendatei Bassersdorf W2L 1.5»).
 */
export function baueIvhbAusPaket(paket: PaketWerte, quelle?: string): IvhbKapitel[] {
  const kapitel: Array<{ nr: string; titel: string; punkte: IvhbPunkt[] }> = [
    { nr: '4', titel: 'Längenbegriffe, Längenmasse', punkte: [] },
    { nr: '5', titel: 'Höhenbegriffe, Höhenmasse', punkte: [] },
    { nr: '6', titel: 'Geschosse', punkte: [] },
    { nr: '7', titel: 'Abstände und Abstandsbereiche', punkte: [] },
    { nr: '8', titel: 'Nutzungsziffern', punkte: [] },
    { nr: '9', titel: 'Weitere Prüfgrössen', punkte: [] },
  ];
  const k = (nr: string) => kapitel.find((c) => c.nr === nr)!.punkte;
  // the model's buildings («*»: every IfcBuilding), as without a building list in the old result
  kapitelAusPaket(k, paket, [{ guid: ALLE, typ: 'IfcBuilding', label: 'Gebäude' }]);
  const herkunft: Herkunft | undefined = quelle ? { text: quelle, links: [] } : undefined;
  return kapitel
    .filter((c) => c.punkte.length > 0)
    .map((c) => ({
      ...c,
      punkte: c.punkte.map((p) => (herkunft && p.soll !== undefined ? { ...p, herkunft } : p)),
      urteil: schlechtestes(c.punkte.map((p) => p.urteil)),
    }));
}
