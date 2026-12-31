/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Tiny standalone store carrying the last Baurecht check result to the
 * `BaurechtCheckGraphPanel` overlay — Geschosszahl, Ausnützungsziffer,
 * Gebäudehöhe, Gebäudelänge/-breite (whole-building aggregates), Raumhöhen
 * (per-room, merged in from the former standalone "Höhenprüfung" check), and
 * Grenzabstand (per-neighbor-parcel, only when a parcel GeoJSON was pasted)
 * in one combined result.
 */

import { create } from 'zustand';
import type { DatasetCore } from '@rdfjs/types';
import { downloadBlob, buildExportFilename } from '@/lib/export/download';
import type { RdfGraphData } from '@/lib/rdf/graphLayout';
import { pruefumfang, type BaurechtComplianceResult, type BaurechtGraphTerrain, type UmfangEintrag } from '@/lib/rdf/baurechtCompliance';
import { extractShapeThreshold } from '@/lib/rdf/shaclSerialize';
import { parseOhneGrenzwert } from '@/lib/rdf/ohneGrenzwert';
import { istKnapp, PRUEFGROESSEN, type PruefKey } from '@/lib/rdf/ivhbRegistry';
import type { SollFinding } from '@/lib/rdf/sollPlausibilitaet';
import type { ParcelZones } from '@/lib/geo/nutzungsplanung';
import { giebelUrteil } from '@/lib/geo/giebelfassade';
import type { EbenenAngabe, Sondersache } from '@/lib/rdf/ebenen';
import type { Begruendung } from '@/lib/rdf/baurechtCompliance';
import type { GrenzabstandPlanDaten } from '@/components/viewer/GrenzabstandPlan';
import type { HoehenschemaDaten } from '@/components/viewer/HoehenSchema';

export interface BaurechtCheckResult {
  adresse: string;
  zone?: string;
  rechtsgrundlage?: string;
  /** Spaces left out of the area (totals over a storey), when there were any. */
  flaechenHinweis?: string;
  /** The ±0.00 level came from the lowest storey, not from the IFC origin (models with absolute heights). */
  hoehenbezugHinweis?: string;
  /** Why the heights could not be measured against the terrain (absent when they were). */
  terrainFehler?: string;
  /** What the Baurechtsbot says about the limits it left out. */
  ohneGrenzwert?: string;
  /**
   * Where a limit comes from when it is not the municipality's (rank: Gemeinde, then Kanton, then Bund): level and article per
   * quantity. A quantity without an entry has its limit from the municipality (or from the app's own cantonal norm).
   */
  ebenen?: Partial<Record<PruefKey, EbenenAngabe>>;
  /** The special rules of the zone as the Baurechtsbot names them (Attikazuschlag, Mehrlängenzuschlag, Arealüberbauung …); display only. */
  sondersachen?: Sondersache[];
  /** Plausibility findings about the Soll-Graph itself (SHACL rules in `ontologie/ivhb-regeln.ttl`). */
  sollHinweise?: SollFinding[];
  /** Zones of the land-use plan the parcel lies in, with share and the limits they carry (GIS-ZH). */
  gis?: ParcelZones;
  /** Buildings of the model that stand on other parcels (surroundings) and were not examined. */
  ausgeschlosseneGebaeude?: string[];
  /** Dach-, Attika-, Untergeschosse (counts) and the Kniestockhöhe: only where measured / the bot names a limit. */
  geschossgrenzen?: Array<{
    label: string;
    ist: number;
    soll?: number;
    einheit: string;
    /** Decimals to show (0 for counts of storeys, 2 for measures and the anrechenbare Untergeschosse). */
    stellen: number;
    conforming?: boolean;
    /** Within the measurement uncertainty of the limit: the verdict cannot be decided. */
    knapp?: boolean;
  }>;
  /** Storeys whose kind changed because of a limit (a Dachgeschoss over the Kniestock measure counts as a Vollgeschoss). */
  geschossHinweise?: string[];
  /** Buildings on the parcel without any storey (nothing to examine). */
  gebaeudeOhneGeschosse?: string[];
  /** Each building on the parcel on its own; absent when only one is examined. The summary below
   *  shows the worst case, the verdicts are given per building. */
  gebaeude?: Array<{
    /** GlobalId of the IfcBuilding; matches the verdicts of the graph. */
    id: string;
    name: string;
    vollgeschosse: { ist: number; conforming: boolean };
    gesamthoehe?: { ist: number; conforming?: boolean };
    fassadenhoehe?: { ist: number; conforming?: boolean };
    laenge?: number;
    breite?: number;
    kleinsterGrenzabstand?: { ist: number; conforming?: boolean };
    /** Anrechenbare Nutzfläche of this building, m². */
    flaeche: number;
  }>;
  /** Why each evaluated value passes or fails: value, limit and the chain of relations between them. */
  begruendungen?: Begruendung[];
  /** One entry per Prüfgrösse — checked or not — each with one sentence of explanation. */
  umfang?: UmfangEintrag[];
  /** Reasons only the run knows for a missing value (e.g. no parcel area); kept for the re-validation. */
  umfangGruende?: Partial<Record<PruefKey, string>>;
  /** The terrain the heights were measured against (source, resolution, range). */
  terrain?: BaurechtGraphTerrain;
  /** Plausibility findings about the measured Ist-Graph (outliers usually mean a measuring error). */
  istHinweise?: SollFinding[];
  /** Which Ausnützungsbeschränkung the Soll-Graph defines for the parcel:
   *  Ausnützungsziffer or Baumassenziffer. `undefined` when it names neither
   *  or both (then both Ist values are shown). */
  dichteArt?: 'AZ' | 'BMZ';
  geschosszahl: {
    zulaessigeVollgeschosse: number;
    untergeschossAngerechnet: boolean;
    actualCount: number;
    conforming: boolean;
    excessCount: number;
    /** Every storey with its kind, why, and whether it counts toward the Vollgeschosszahl. */
    geschosse?: { name: string; art: string; zaehlt: boolean; grund: string; gebaeude?: string }[];
  };
  /** Absent when the pasted rule carried no `baurecht:grundstuecksflaeche`. */
  ausnuetzung?: {
    flaeche: number;
    /** Normalgeschossfläche (Grundstücksfläche × AZ ÷ Vollgeschosse), m²: Dach-, Attika- and Untergeschosse count only above it (§ 255 Abs. 3 PBG). */
    normalgeschossflaeche?: number;
    /** Area that did not count because it stays within the Normalgeschossfläche, m². */
    flaecheGekuerzt?: number;
    grundstuecksflaeche: number;
    ist: number;
    /** Absent when the rule carried no `baurecht:zulaessigeAusnuetzungsziffer`
     *  — the ist value is still shown, just without a pass/fail verdict. */
    soll?: number;
    conforming?: boolean;
  };
  /** Baumassenziffer (IVHB 8.3 / § 258 PBG), an approximation from the model
   *  geometry. Absent without a plot area. */
  baumassenziffer?: {
    /** Envelope volume above the model's ±0.00 level, m³. */
    volumen: number;
    grundstuecksflaeche: number;
    /** m³/m². */
    ist: number;
    soll?: number;
    conforming?: boolean;
    /** Open building parts (less than half enclosed by walls) left out of `volumen` (§ 258 Abs. 3 PBG). */
    offeneTeile?: { volumen: number; flaeche: number };
    /** The open parts were so large that the walls of the model are taken to be incomplete: the rule was not applied. */
    offeneTeileVerworfen?: boolean;
  };
  /**
   * Überbauungsziffer (IVHB 8.4 / § 256 PBG): the area inside the projizierte Fassadenlinie of all buildings on the
   * parcel divided by the plot area. Absent without a plot area. Measured whenever the area is known, checked where
   * the bot names a limit.
   */
  ueberbauungsziffer?: {
    /** Anrechenbare Gebäudefläche, m². */
    gebaeudeflaeche: number;
    grundstuecksflaeche: number;
    ist: number;
    soll?: number;
    conforming?: boolean;
    /** The areas are those of the Fassadenflucht (walls without Vorsprünge); otherwise of the convex hull of all parts. */
    ausFassadenflucht: boolean;
  };
  /**
   * Gebäudeabstand (IVHB 5.3): the shortest distance of the building to the nearest neighbouring building of the survey
   * (Bodenbedeckung der amtlichen Vermessung). Absent without a georeference, outside the canton or with no building within
   * the search radius. The survey shows today's buildings, not the state after the project.
   */
  gebaeudeabstand?: {
    ist: number;
    soll?: number;
    conforming?: boolean;
    /** Name of the nearest neighbouring building as the survey gives it. */
    nachbar: string;
    /** Further buildings within the search radius, nearest first (without the first). */
    weitere: number;
  };
  /**
   * Grünflächenziffer (IVHB 8.5 / § 257 PBG-ähnlich): the green share of the parcel from the survey's land cover, without
   * the area the building covers. A today's land cover: a Näherung, as paths and terraces of the project are not in it.
   */
  gruenflaechenziffer?: {
    /** Grünfläche, m². */
    gruenflaeche: number;
    grundstuecksflaeche: number;
    ist: number;
    soll?: number;
    conforming?: boolean;
  };
  /**
   * Giebelseitige Fassadenhöhe (§ 280 Abs. 1 PBG): the ridge over the terrain at the gable wall that is worst off, against the
   * Fassadenhöhe of the BZO plus the raise of 45° (half the wall width, at most 7 m). The subsidiary rule: a limit the
   * municipality sets itself for the gable side is not known. Absent without gable walls, terrain or Fassadenhöhe limit.
   */
  giebelfassade?: {
    ist: number;
    soll: number;
    /** `BZO`: the municipality names its own maximum for the gable side; `PBG`: the subsidiary rule (Fassadenhöhe plus raise). */
    quelle: 'BZO' | 'PBG';
    /** The Fassadenhöhe of the BZO the raise is added to (subsidiary rule only). */
    fassadenSoll?: number;
    /** The raise of the subsidiary rule. */
    zuschlag?: number;
    breiteM: number;
    conforming: boolean;
  };
  /**
   * Kleinbauten und Anbauten (§ 2a ABV) against the Grenzabstand the BZO names for them. Only buildings with the measures of
   * one (≤ 50 m², low) and only where the bot names such a Grenzabstand; whether they hold only Nebennutzflächen is not
   * known. The Hauptgebäude's Grenzabstand does not apply to these buildings then.
   */
  kleinbauten?: Array<{
    name: string;
    art: 'kleinbaute' | 'anbaute';
    flaeche: number;
    /** Smallest distance of the building to a boundary, m. */
    ist: number;
    soll: number;
    conforming: boolean;
  }>;
  /**
   * The elements of the model the verdicts rest on, for the plain-language overview (`lib/rdf/klartext.ts`): so a reader can
   * look each one up in the model or the plans and compare.
   */
  elemente?: {
    geschosse: Array<{
      gebaeude?: string;
      name: string;
      guid: string;
      art: string;
      zaehlt: boolean;
      grund: string;
      /** Height of the storey floor above the model's ±0.00 level, m. */
      hoeheUeberNullM: number;
      /** Height of the storey floor over the terrain, m (where the terrain is known). */
      bodenUeberTerrainM?: number;
      kniestockHoeheM?: number;
      /** Anrechenbare Nutzfläche of its spaces, m². */
      flaecheM2?: number;
    }>;
    raeume: Array<{ name: string; guid: string; geschossGuid?: string; hoeheM: number; ok: boolean }>;
  };
  /** Notes on the surroundings that do not enter a verdict (overlaying plans, Baulinien at the Grenzabstand): German, ready to show. */
  umgebungsHinweise?: string[];
  /** Absent when the loaded model has no geometry bounds yet. */
  gebaeudehoehe?: {
    ist: number;
    soll?: number;
    conforming?: boolean;
    /** Within the measurement uncertainty of the limit (terrain accuracy): the verdict cannot be decided. */
    knapp?: boolean;
    /** `true` when `ist` is the naive whole-model bounding-box height (no
     *  georeferencing/terrain reference could be resolved), not IVHB's
     *  actual "highest point minus massgebendes Terrain" definition. */
    approximate: boolean;
  };
  /** Fassadenhöhe traufseitig / Flachdach (§ 278 PBG, IVHB 5.2): upper edge
   *  of the facade minus massgebendes Terrain. Absent when no wall geometry
   *  was found. */
  fassadenhoehe?: {
    ist: number;
    soll?: number;
    conforming?: boolean;
    /** Within the measurement uncertainty of the limit (terrain accuracy): the verdict cannot be decided. */
    knapp?: boolean;
    /** `true` when no terrain reference could be resolved (fell back to the
     *  model's own height difference). */
    approximate: boolean;
    /** Number of parapets/railings (set back < 1 m) that raised the facade. */
    parapetsApplied: number;
    /** Ist exceeds soll but stays within soll + 3.3 m: allowed only if the
     *  excess is a facade-flush Attikageschoss (§ 280 Abs. 2 PBG). */
    attikaZuschlagMoeglich: boolean;
  };
  /** Technically required roof structures (chimneys, solar, ventilation) left out of the heights (IVHB 5.1); absent when none. */
  dachaufbautenAusgenommen?: number;
  /** Side view of the heights (Gesamt-, Fassaden-, Kniestockhöhe against their limits), see `HoehenSchema`. */
  hoehenschema?: HoehenschemaDaten;
  /** Minimum-area oriented bounding box of the above-ground footprint — a
   *  pure measurement, no "soll"/conforming verdict. Absent when no
   *  footprint could be derived from the loaded geometry. */
  gebaeudeLaengeBreite?: {
    laenge: number;
    breite: number;
    /** Limits of the zone (the Baurechtsbot names one only where the BZO sets a Höchstmass), and the verdicts. */
    laengeSoll?: number;
    breiteSoll?: number;
    laengeConforming?: boolean;
    breiteConforming?: boolean;
  };
  /** IVHB Raumhöhen check (fixed 2.40 m threshold, unlike the other three
   *  criteria) — merged in from the former standalone "Höhenprüfung"
   *  button. Absent when the model has no IfcSpace with a resolvable
   *  height. */
  raumhoehen?: {
    thresholdMeters: number;
    nonConformingCount: number;
    totalCount: number;
    unresolvedCount: number;
  };
  /** Absent when no parcel GeoJSON was pasted. `hauptwohnseite` is `null`
   *  when no neighbor cleared the large Grenzabstand at all. `neighborId`
   *  is the raw cadastral id (matches `BaurechtComplianceResult.
   *  grenzabstandDetails`'s keys) — kept alongside the display `label` so
   *  the Soll-Graph editor's re-validation can look conformance back up
   *  after the user edits the Grenzabstand shapes. */
  grenzabstand?: {
    hauptwohnseite: { neighborId: string; label: string; distance: number; knapp?: boolean } | null;
    /** `schluessel`: key of the side in the verdicts (`seitenSchluessel`); the neighbor id alone when one building is examined. */
    andereSeiten: { neighborId: string; schluessel?: string; label: string; distance: number; conforming: boolean; knapp?: boolean }[];
    grossSoll: number;
    kleinSoll: number;
    conforming: boolean;
    insideOwnParcel: boolean;
    /** Site plan: footprint, parcels and the measuring line of each neighbour (LV95), see `GrenzabstandPlan`. */
    plan?: GrenzabstandPlanDaten;
  };
  /**
   * The footprint (Fassadenflucht, § 6 ABV) was taken from the walls, without the vorspringenden and the
   * unbedeutend rückspringenden Gebäudeteile counted here; absent where no walls gave an outline (the convex
   * hull of all parts of the model is used then, balconies and roof overhangs included).
   */
  fassadenflucht?: {
    vorspruenge: number;
    ruecksprunge: number;
    /** Roof overhangs up to 2 m left out. */
    dachvorspruenge: number;
    /** Roof parts and other parts that reach beyond the walls and count (deeper than 2 m, or too wide). */
    bauteileEingerechnet: number;
    /** Other parts (balconies and the like) left out as Vorsprünge. */
    teileAusgenommen: number;
    /** Strict reading: everything counts. */
    streng: boolean;
  };
  /**
   * The building is an unterirdische Baute (§ 2b ABV) or an Unterniveaubaute (§ 2c ABV): it reaches at most 0.5 m
   * above the terrain. Information only: the verdicts are not changed by it.
   */
  bauart?: { art: string; grund: string };
  /**
   * Baulinien (GIS-ZH) near the building: geometry against geometry, no Soll-Graph. Absent where the
   * service covers no area / is unreachable or the footprint cannot be placed in LV95.
   */
  baulinien?: {
    quelle: string;
    /** The footprint reaches over a Baulinie onto the side with the building ban. */
    verletzt: boolean;
    /** Lines within reach of the building (violated first, then nearest); empty = none near. */
    linien: {
      art: string;
      /** `baulinie`, `wald` (Waldabstandslinie), `waldgrenze`, `gewaesser` (Gewässerabstandslinie) or `gewaesserraum` (area). */
      kategorie: string;
      wirksamkeit?: 'rechts' | 'links' | 'beidseitig';
      gemeinde?: string;
      dokument?: string;
      /** Shortest distance footprint ↔ line, m. */
      abstand: number;
      /** How far the footprint reaches onto the banned side, m. */
      eindringtiefe: number;
      verletzt: boolean;
    }[];
    /** What the site plan draws. */
    plan: { gebaeude: [number, number][]; eigene: [number, number][]; linien: { punkte: [number, number][]; verletzt: boolean; abstand: number; kategorie: string }[] };
  };
  /** RDF triples backing this result (N-Triples), for display/verification —
   *  real data, not illustrative filler. See `lib/rdf/baurechtCompliance.ts`. */
  rdf: {
    dataTriples: string[];
    shapeTriples: string[];
    dataGraph: RdfGraphData;
    shapeGraph: RdfGraphData;
    /** The law as facts: zones with limits and their links (see `rechtView`). */
    rechtGraph: RdfGraphData;
    /** Raw datasets behind the two views above — what the Soll-Graph
     *  editor serializes to Turtle/JSON-LD and re-validates against. */
    data: DatasetCore;
    shapes: DatasetCore;
  };
}

interface BaurechtCheckGraphState {
  result: BaurechtCheckResult | null;
  visible: boolean;
  bcfBlob: Blob | null;
  bcfFilename: string | null;
  setResult: (result: BaurechtCheckResult) => void;
  setBcf: (blob: Blob, filename: string) => void;
  downloadBcf: () => void;
  close: () => void;
  /** Re-applies a fresh `validateAgainstShapes` verdict (from the Soll-Graph
   *  editor) onto the current result — updates every conforming flag / the
   *  RDF graph views, leaves the ist values, labels and everything else
   *  untouched. No-op if there's no current result to update onto. */
  applyRevalidation: (compliance: BaurechtComplianceResult) => void;
}

export const useBaurechtCheckGraphStore = create<BaurechtCheckGraphState>((set, get) => ({
  result: null,
  visible: false,
  bcfBlob: null,
  bcfFilename: null,
  setResult: (result) => set({ result, visible: true, bcfBlob: null, bcfFilename: null }),
  setBcf: (blob, filename) => set({ bcfBlob: blob, bcfFilename: filename }),
  downloadBcf: () => {
    const { bcfBlob, bcfFilename } = get();
    if (!bcfBlob || !bcfFilename) return;
    downloadBlob(bcfBlob, buildExportFilename(bcfFilename, 'bcfzip'));
  },
  close: () => set({ visible: false }),
  applyRevalidation: (compliance) => {
    const { result } = get();
    if (!result) return;
    const nonConformingCount = [...compliance.raumConformance.values()].filter((v) => v === false).length;
    // Re-derive the displayed "soll" numbers from the edited shapes too —
    // the checkmarks above already reflect real re-validation, but without
    // this the number next to them would keep showing the ORIGINAL pasted
    // JSON-LD's threshold even after the user changes it in the editor.
    // `undefined` (shape removed, or its property has no min/maxInclusive)
    // leaves the previous displayed value in place rather than blanking it.
    const vollgeschosseSoll = extractShapeThreshold(compliance.shapes, 'VollgeschosszahlShape');
    const ausnuetzungSoll = extractShapeThreshold(compliance.shapes, 'AusnuetzungszifferShape');
    const baumassenzifferSoll = extractShapeThreshold(compliance.shapes, 'BaumassenzifferShape');
    const gebaeudehoeheSoll = extractShapeThreshold(compliance.shapes, 'GesamtHoeheShape');
    const fassadenhoeheSoll = extractShapeThreshold(compliance.shapes, 'FassadenHoeheShape');
    const laengeSoll = extractShapeThreshold(compliance.shapes, 'GebaeudeLaengeShape');
    const breiteSoll = extractShapeThreshold(compliance.shapes, 'GebaeudeBreiteShape');
    const grossSoll = extractShapeThreshold(compliance.shapes, 'HauptwohnseiteShape');
    const kleinSoll = extractShapeThreshold(compliance.shapes, 'AndereGebaeudeseiteShape');
    const lichteHoeheSoll = extractShapeThreshold(compliance.shapes, 'LichteHoeheShape');
    set({
      result: {
        ...result,
        geschosszahl: {
          ...result.geschosszahl,
          conforming: compliance.geschosszahlConforming,
          zulaessigeVollgeschosse: vollgeschosseSoll ?? result.geschosszahl.zulaessigeVollgeschosse,
          excessCount: Math.max(
            0,
            result.geschosszahl.actualCount - (vollgeschosseSoll ?? result.geschosszahl.zulaessigeVollgeschosse),
          ),
        },
        ausnuetzung: result.ausnuetzung
          ? { ...result.ausnuetzung, conforming: compliance.ausnuetzungConforming, soll: ausnuetzungSoll ?? result.ausnuetzung.soll }
          : result.ausnuetzung,
        baumassenziffer: result.baumassenziffer
          ? { ...result.baumassenziffer, conforming: compliance.baumassenzifferConforming, soll: baumassenzifferSoll ?? result.baumassenziffer.soll }
          : result.baumassenziffer,
        ueberbauungsziffer: result.ueberbauungsziffer
          ? {
              ...result.ueberbauungsziffer,
              conforming: compliance.ueberbauungszifferConforming,
              soll: extractShapeThreshold(compliance.shapes, 'UeberbauungszifferShape') ?? result.ueberbauungsziffer.soll,
            }
          : result.ueberbauungsziffer,
        gebaeudeabstand: result.gebaeudeabstand
          ? {
              ...result.gebaeudeabstand,
              conforming: compliance.grenzen.gebaeudeAbstand,
              soll: extractShapeThreshold(compliance.shapes, 'GebaeudeabstandShape') ?? result.gebaeudeabstand.soll,
            }
          : result.gebaeudeabstand,
        kleinbauten: result.kleinbauten?.map((k) => {
          const soll = extractShapeThreshold(compliance.shapes, 'KleinbauteGrenzabstandShape') ?? k.soll;
          return { ...k, soll, conforming: k.ist >= soll - 0.001 };
        }),
        giebelfassade: result.giebelfassade
          ? (() => {
              // a measure for the gable side that the municipality names (now or before the edit) decides; else the subsidiary rule
              const bzoSoll = extractShapeThreshold(compliance.shapes, 'GiebelFassadenHoeheShape');
              const fassadenSoll = fassadenhoeheSoll ?? result.giebelfassade.fassadenSoll;
              const u = giebelUrteil({ ist: result.giebelfassade.ist, breiteM: result.giebelfassade.breiteM }, fassadenSoll, bzoSoll);
              return u ? { ...u, fassadenSoll } : result.giebelfassade;
            })()
          : result.giebelfassade,
        gruenflaechenziffer: result.gruenflaechenziffer
          ? {
              ...result.gruenflaechenziffer,
              conforming: compliance.gruenflaechenzifferConforming,
              soll: extractShapeThreshold(compliance.shapes, 'GruenflaechenzifferShape') ?? result.gruenflaechenziffer.soll,
            }
          : result.gruenflaechenziffer,
        gebaeudehoehe: result.gebaeudehoehe
          ? {
              ...result.gebaeudehoehe,
              conforming: compliance.gebaeudehoeheConforming,
              soll: gebaeudehoeheSoll ?? result.gebaeudehoehe.soll,
              knapp: (gebaeudehoeheSoll ?? result.gebaeudehoehe.soll) !== undefined && istKnapp(PRUEFGROESSEN.gesamtHoehe, result.gebaeudehoehe.ist, (gebaeudehoeheSoll ?? result.gebaeudehoehe.soll) as number),
            }
          : result.gebaeudehoehe,
        fassadenhoehe: result.fassadenhoehe
          ? {
              ...result.fassadenhoehe,
              conforming: compliance.fassadenhoeheConforming,
              soll: fassadenhoeheSoll ?? result.fassadenhoehe.soll,
              knapp: (fassadenhoeheSoll ?? result.fassadenhoehe.soll) !== undefined && istKnapp(PRUEFGROESSEN.fassadenHoehe, result.fassadenhoehe.ist, (fassadenhoeheSoll ?? result.fassadenhoehe.soll) as number),
            }
          : result.fassadenhoehe,
        hoehenschema: result.hoehenschema
          ? {
              ...result.hoehenschema,
              gesamt: result.hoehenschema.gesamt
                ? { ...result.hoehenschema.gesamt, soll: gebaeudehoeheSoll ?? result.hoehenschema.gesamt.soll, conforming: compliance.gebaeudehoeheConforming }
                : undefined,
              fassade: result.hoehenschema.fassade
                ? { ...result.hoehenschema.fassade, soll: fassadenhoeheSoll ?? result.hoehenschema.fassade.soll, conforming: compliance.fassadenhoeheConforming }
                : undefined,
            }
          : result.hoehenschema,
        gebaeudeLaengeBreite: result.gebaeudeLaengeBreite
          ? {
              ...result.gebaeudeLaengeBreite,
              laengeSoll: laengeSoll ?? result.gebaeudeLaengeBreite.laengeSoll,
              breiteSoll: breiteSoll ?? result.gebaeudeLaengeBreite.breiteSoll,
              laengeConforming: compliance.grenzen.gebaeudeLaenge,
              breiteConforming: compliance.grenzen.gebaeudeBreite,
            }
          : result.gebaeudeLaengeBreite,
        raumhoehen: result.raumhoehen
          ? { ...result.raumhoehen, nonConformingCount, thresholdMeters: lichteHoeheSoll ?? result.raumhoehen.thresholdMeters }
          : result.raumhoehen,
        grenzabstand: result.grenzabstand
          ? {
              ...result.grenzabstand,
              conforming: compliance.grenzabstandConforming ?? true,
              grossSoll: grossSoll ?? result.grenzabstand.grossSoll,
              kleinSoll: kleinSoll ?? result.grenzabstand.kleinSoll,
              hauptwohnseite: result.grenzabstand.hauptwohnseite
                ? {
                    ...result.grenzabstand.hauptwohnseite,
                    knapp: istKnapp(PRUEFGROESSEN.grenzAbstandHauptwohnseite, result.grenzabstand.hauptwohnseite.distance, grossSoll ?? result.grenzabstand.grossSoll),
                  }
                : null,
              andereSeiten: result.grenzabstand.andereSeiten.map((nb) => ({
                ...nb,
                conforming: compliance.grenzabstandDetails.get(nb.schluessel ?? nb.neighborId) !== false,
                knapp: istKnapp(PRUEFGROESSEN.grenzAbstandAndereSeite, nb.distance, kleinSoll ?? result.grenzabstand!.kleinSoll),
              })),
            }
          : result.grenzabstand,
        gebaeude: result.gebaeude?.map((g) => {
          const urteil = compliance.gebaeude.find((u) => u.id === g.id);
          return urteil
            ? {
                ...g,
                vollgeschosse: { ...g.vollgeschosse, conforming: urteil.geschosszahlConforming },
                gesamthoehe: g.gesamthoehe ? { ...g.gesamthoehe, conforming: urteil.gebaeudehoeheConforming } : g.gesamthoehe,
                fassadenhoehe: g.fassadenhoehe ? { ...g.fassadenhoehe, conforming: urteil.fassadenhoeheConforming } : g.fassadenhoehe,
                kleinsterGrenzabstand: g.kleinsterGrenzabstand
                  ? { ...g.kleinsterGrenzabstand, conforming: urteil.grenzabstandConforming }
                  : g.kleinsterGrenzabstand,
              }
            : g;
        }),
        geschossgrenzen: result.geschossgrenzen?.map((g) => {
          const key = (['dachgeschossZahl', 'attikageschossZahl', 'untergeschossZahl', 'kniestockHoehe'] as const).find(
            (k) => PRUEFGROESSEN[k].anzeigeLabel === g.label,
          );
          if (!key) return g;
          return {
            ...g,
            conforming: compliance.grenzen[key],
            soll: extractShapeThreshold(compliance.shapes, PRUEFGROESSEN[key].shapeName) ?? g.soll,
          };
        }),
        begruendungen: compliance.begruendungen,
        umfang: pruefumfang(compliance.facts, compliance.begruendungen, result.umfangGruende, parseOhneGrenzwert(result.ohneGrenzwert)),
        rdf: {
          dataTriples: compliance.dataTriples,
          shapeTriples: compliance.shapeTriples,
          dataGraph: compliance.dataGraph,
          shapeGraph: compliance.shapeGraph,
          rechtGraph: compliance.rechtGraph,
          data: compliance.data,
          shapes: compliance.shapes,
        },
      },
    });
  },
}));
