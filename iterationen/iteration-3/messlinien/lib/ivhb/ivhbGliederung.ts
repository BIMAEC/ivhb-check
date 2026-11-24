/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check ordered like the IVHB (Anhang 1: Begriffe und Messweisen, chapters 1 to 8). Each point
 * carries its IVHB number, the verdict, the measured value against the limit and a «Kontrolle»: what the reader can look at
 * to check the measurement (a drawing in the panel, or the elements in the 3D view).
 *
 * A pure function of `BaurechtCheckResult`; no viewer state. The drawings are in `ivhbSkizzen.ts`, the panel in
 * `components/viewer/IvhbRueckmeldung.tsx`.
 */

import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import type { Urteil } from '@/lib/rdf/klartext';
import type { HoehenschemaDaten } from '@/lib/geo/hoehenSchemaSvg';
import type { GrenzabstandPlanDaten } from '@/lib/geo/grenzabstandPlanSvg';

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

export type MasslinieArt = 'laenge' | 'breite' | 'gesamthoehe' | 'fassadenhoehe' | 'giebelhoehe' | 'lichteHoehe';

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
  /** The measured value of a height in metres (the vertical line is drawn this long, as the check measured it). */
  masslinieWert?: number;
  /** GlobalId of the room whose lichte Höhe is drawn (5.4). */
  masslinieRaum?: string;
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

export function baueIvhbGliederung(r: BaurechtCheckResult, nurThemen = true): IvhbKapitel[] {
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
    k('5').push({
      nr: '5.4',
      titel: 'Lichte Höhe',
      urteil: rh.totalCount === 0 ? 'offen' : rh.nonConformingCount > 0 ? 'verletzt' : 'ok',
      ist: `${rh.totalCount - rh.nonConformingCount} von ${rh.totalCount} Räumen ≥ Mindestmass`,
      soll: mass(rh.thresholdMeters, 'm'),
      text: `${rh.nonConformingCount} Räume zu niedrig${rh.unresolvedCount ? `, ${rh.unresolvedCount} ohne messbare Höhe` : ''}.`,
      kontrolle: { art: 'raumhoehen', mindest: rh.thresholdMeters, raeume: el.raeume.map((x) => ({ name: x.name, hoeheM: x.hoeheM, ok: x.ok })) },
      ziele: el.raeume.map((x) => ({ guid: x.guid, typ: 'IfcSpace' as const, label: x.name, urteil: x.ok ? ('ok' as const) : ('verletzt' as const) })),
      // The line goes into the lowest room (a too low one first): that is the one that decides.
      ...(() => {
        const r0 = [...el.raeume].filter((x) => Number.isFinite(x.hoeheM)).sort((a, b) => Number(a.ok) - Number(b.ok) || a.hoeheM - b.hoeheM)[0];
        return r0 ? { masslinie: 'lichteHoehe' as const, masslinieWert: r0.hoeheM, masslinieRaum: r0.guid } : {};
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
    kontrolle: geschosseSchnitt.length > 0 ? { art: 'geschossschnitt', geschosse: geschosseSchnitt, bezug } : undefined,
    ziele: geschossZiele(() => true),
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
    k('8').push({
      nr: '8.2',
      titel: 'Ausnützungs-/Geschossflächenziffer',
      urteil: urteilVon(az.conforming),
      ist: zahl(az.ist),
      soll: az.soll !== undefined ? zahl(az.soll) : undefined,
      text: `Anrechenbare Geschossfläche ${mass(az.flaeche, 'm²', 1)} geteilt durch die Grundstücksfläche.${az.flaecheGekuerzt ? ` ${mass(az.flaecheGekuerzt, 'm²', 1)} zählen nicht (Normalgeschossfläche).` : ''}`,
      kontrolle: { art: 'ziffer', name: 'Ausnützungsziffer', ist: az.ist, soll: az.soll, einheit: '', erklaerung: `${zahl(az.flaeche, 1)} m² ÷ ${zahl(az.grundstuecksflaeche, 1)} m²` },
      ziele: geschossZiele((a) => !/untergeschoss/i.test(a)),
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
  const gr = r.gruenflaechenziffer;
  if (gr) {
    k('8').push({
      nr: '8.5',
      titel: 'Grünflächenziffer',
      urteil: urteilVon(gr.conforming),
      ist: zahl(gr.ist),
      soll: gr.soll !== undefined ? zahl(gr.soll) : undefined,
      text: 'Grünfläche der Bodenbedeckung (heutiger Zustand), ohne die vom Gebäude bedeckte Fläche: eine Näherung.',
      kontrolle: { art: 'ziffer', name: 'Grünflächenziffer', ist: gr.ist, soll: gr.soll, einheit: '', erklaerung: `${zahl(gr.gruenflaeche, 1)} m² ÷ ${zahl(gr.grundstuecksflaeche, 1)} m²` },
    });
  }

  const gewaehlt = nurThemen ? waehleThemen(kapitel, r) : kapitel;
  return gewaehlt
    .filter((c) => c.punkte.length > 0)
    .map((c) => ({ ...c, urteil: schlechtestes(c.punkte.map((p) => p.urteil)) }));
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
