/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The result of the Baurecht check in plain language: every measured value with its limit, verdict, how it was measured and
 * where the limit comes from, then the elements of the model it rests on (storeys, spaces) with their GlobalIds, the sides
 * of the Grenzabstand and the Baulinien. Meant for reading the result next to the model and the plans and for checking
 * whether it is right; the same content is available as text to copy.
 *
 * Pure: it only reads the result (`BaurechtCheckResult`), it measures and checks nothing itself.
 */

import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { PRUEFGROESSEN, type PruefKey } from './ivhbRegistry';
import { ebeneText } from './ebenen';
import { giebelGrenzeText } from '../geo/giebelfassade';

export type Urteil = 'ok' | 'verletzt' | 'knapp' | 'offen';

export interface KlartextTabelle {
  kopf: string[];
  zeilen: string[][];
  /** Column indices that hold a verdict (`Urteil` text): drawn in colour. */
  urteilsSpalte?: number;
  /** One verdict per row, parallel to `zeilen`, for the colour. */
  urteile?: Urteil[];
}

export interface KlartextAbschnitt {
  titel: string;
  /** One sentence under the title. */
  einleitung?: string;
  tabelle?: KlartextTabelle;
  punkte?: string[];
}

const zahl = (n: number, stellen = 2): string => n.toFixed(stellen);
const mitEinheit = (n: number, einheit: string, stellen = 2): string => `${zahl(n, stellen)}${einheit ? ` ${einheit}` : ''}`;

export const URTEIL_TEXT: Record<Urteil, string> = {
  ok: '✓ eingehalten',
  verletzt: '✗ nicht eingehalten',
  knapp: '≈ knapp, nicht entscheidbar',
  offen: '– kein Grenzwert',
};

function urteilVon(conforming: boolean | undefined, knapp?: boolean): Urteil {
  if (conforming === undefined) return 'offen';
  if (knapp) return 'knapp';
  return conforming ? 'ok' : 'verletzt';
}

/** Where the limit of a quantity comes from, from the explanations of the check (`begruendungen`). */
function herkunft(r: BaurechtCheckResult, key: PruefKey): string {
  const label = PRUEFGROESSEN[key].anzeigeLabel;
  const b = r.begruendungen?.find((x) => x.label.startsWith(label));
  if (!b) return '';
  // Rank of the sources: the municipality, then the canton, then the Bund. The Baurechtsbot names the level of a limit
  // that is not the municipality's; without such a note the limit is the municipality's (BZO).
  const e = r.ebenen?.[key];
  const ebene = e ? ebeneText(e) : /baurechtsbot/i.test(b.quelle ?? '') ? 'Gemeinde (BZO)' : '';
  const quelle = b.quelle ? `${b.quelle}${b.ersatz ? ', ersatzweise' : ''}` : '';
  const normen = b.normen.length > 0 ? ` (${b.normen.join(', ')})` : '';
  return [ebene, `${quelle}${normen}`.trim()].filter((x) => x !== '').join(' · ');
}

/** A ratio as the BZO writes it: «0.35 (35 %)». */
const ziffer = (n: number): string => `${zahl(n)} (${(n * 100).toFixed(n * 100 < 10 ? 1 : 0)} %)`;

/** The «Messwerte gegen Grenzwerte» table: one row per value that was measured or checked. */
function messwerte(r: BaurechtCheckResult): KlartextTabelle {
  const zeilen: string[][] = [];
  const urteile: Urteil[] = [];
  const zeile = (
    groesse: string,
    ist: string,
    grenze: string | undefined,
    urteil: Urteil,
    messweise: string,
    key?: PruefKey,
  ) => {
    zeilen.push([groesse, ist, grenze ?? '–', URTEIL_TEXT[urteil], messweise, key && grenze ? herkunft(r, key) || '–' : '–']);
    urteile.push(urteil);
  };
  const max = (n?: number, einheit = '', stellen = 2) => (n === undefined ? undefined : `höchstens ${mitEinheit(n, einheit, stellen)}`);
  const min = (n?: number, einheit = '', stellen = 2) => (n === undefined ? undefined : `mindestens ${mitEinheit(n, einheit, stellen)}`);

  const gz = r.geschosszahl;
  zeile('Vollgeschosse', String(gz.actualCount), max(gz.zulaessigeVollgeschosse, '', 0), urteilVon(gz.conforming), 'Geschosse ohne Unter-, Dach- und Attikageschosse (siehe «Geschosse im Modell»)', 'vollgeschossZahl');
  for (const g of r.geschossgrenzen ?? []) {
    zeile(g.label, mitEinheit(g.ist, g.einheit, g.stellen), max(g.soll, g.einheit, g.stellen), urteilVon(g.conforming, g.knapp), 'Aus den Geschossen des Modells (Definition IVHB 6.2–6.4, § 275 PBG)');
  }
  if (r.ausnuetzung) {
    const a = r.ausnuetzung;
    zeile('Ausnützungsziffer', ziffer(a.ist), a.soll === undefined ? undefined : `höchstens ${ziffer(a.soll)}`, urteilVon(a.conforming), `Anrechenbare Geschossfläche ${zahl(a.flaeche, 1)} m² ÷ Grundstücksfläche ${zahl(a.grundstuecksflaeche, 1)} m²${a.flaecheGekuerzt ? `; ${zahl(a.flaecheGekuerzt, 1)} m² Dach-/Attika-/Untergeschoss unter der Normalgeschossfläche nicht angerechnet` : ''}`, 'ausnuetzungsziffer');
  }
  if (r.baumassenziffer) {
    const b = r.baumassenziffer;
    zeile('Baumassenziffer', mitEinheit(b.ist, 'm³/m²'), max(b.soll, 'm³/m²'), urteilVon(b.conforming), `Bauvolumen über dem Gelände ${zahl(b.volumen, 0)} m³ ÷ Grundstücksfläche ${zahl(b.grundstuecksflaeche, 1)} m²${b.offeneTeile ? `; offene Gebäudeteile ${zahl(b.offeneTeile.volumen, 0)} m³ nicht angerechnet` : ''}`, 'baumassenziffer');
  }
  if (r.ueberbauungsziffer) {
    const u = r.ueberbauungsziffer;
    zeile('Überbauungsziffer', ziffer(u.ist), u.soll === undefined ? undefined : `höchstens ${ziffer(u.soll)}`, urteilVon(u.conforming), `Gebäudefläche ${zahl(u.gebaeudeflaeche, 1)} m² innerhalb der projizierten Fassadenlinie ÷ Grundstücksfläche ${zahl(u.grundstuecksflaeche, 1)} m²`, 'ueberbauungsziffer');
  }
  if (r.gruenflaechenziffer) {
    const g = r.gruenflaechenziffer;
    zeile('Grünflächenziffer', ziffer(g.ist), g.soll === undefined ? undefined : `mindestens ${ziffer(g.soll)}`, urteilVon(g.conforming), `Grüne Bodenbedeckung der amtlichen Vermessung ${zahl(g.gruenflaeche, 0)} m² ohne die Gebäudefläche ÷ Parzelle ${zahl(g.grundstuecksflaeche, 0)} m² (heutiger Bestand, Näherung)`, 'gruenflaechenziffer');
  }
  if (r.gebaeudeabstand) {
    const g = r.gebaeudeabstand;
    zeile('Gebäudeabstand', mitEinheit(g.ist, 'm'), min(g.soll, 'm'), urteilVon(g.conforming), `Kürzeste Entfernung zum Nachbargebäude «${g.nachbar}» der amtlichen Vermessung${g.weitere > 0 ? ` (${g.weitere} weitere im Umkreis)` : ''}`, 'gebaeudeAbstand');
  }
  if (r.gebaeudehoehe) {
    const h = r.gebaeudehoehe;
    zeile('Gesamthöhe', mitEinheit(h.ist, 'm'), max(h.soll, 'm'), urteilVon(h.conforming, h.knapp), h.approximate ? 'Näherung: Höhe der Bounding-Box, kein Geländebezug' : 'Höchster Punkt über dem Gelände direkt darunter (swissALTI3D), ohne technische Dachaufbauten', 'gesamtHoehe');
  }
  if (r.fassadenhoehe) {
    const h = r.fassadenhoehe;
    zeile('Fassadenhöhe traufseitig', mitEinheit(h.ist, 'm'), max(h.soll, 'm'), urteilVon(h.conforming, h.knapp), h.approximate ? 'Näherung, kein Geländebezug' : 'Wandoberkante über dem Gelände, alle 3 m entlang der Fassadenlinie', 'fassadenHoehe');
  }
  if (r.giebelfassade) {
    const g = r.giebelfassade;
    zeile('Fassadenhöhe giebelseitig', mitEinheit(g.ist, 'm'), max(g.soll, 'm'), urteilVon(g.conforming), `First der Giebelwand (${zahl(g.breiteM, 1)} m breit) in der Wandmitte. ${giebelGrenzeText(g)}`);
  }
  if (r.gebaeudeLaengeBreite) {
    const l = r.gebaeudeLaengeBreite;
    zeile('Gebäudelänge', mitEinheit(l.laenge, 'm'), max(l.laengeSoll, 'm'), urteilVon(l.laengeConforming), 'Längere Seite des flächenkleinsten Rechtecks um die projizierte Fassadenlinie', 'gebaeudeLaenge');
    zeile('Gebäudebreite', mitEinheit(l.breite, 'm'), max(l.breiteSoll, 'm'), urteilVon(l.breiteConforming), 'Kürzere Seite desselben Rechtecks', 'gebaeudeBreite');
  }
  if (r.raumhoehen) {
    const h = r.raumhoehen;
    const gut = h.totalCount - h.nonConformingCount;
    zeile('Raumhöhen (lichte Höhe)', `${gut} von ${h.totalCount} Räumen`, min(h.thresholdMeters, 'm'), h.nonConformingCount === 0 ? 'ok' : 'verletzt', `Höhe je IfcSpace (Quantity «Height» oder Geometrie)${h.unresolvedCount > 0 ? `; ${h.unresolvedCount} Räume ohne auswertbare Höhe` : ''}`);
  }
  const ga = r.grenzabstand;
  if (ga) {
    const haupt = ga.hauptwohnseite;
    zeile('Grosser Grenzabstand (Hauptwohnseite)', haupt ? mitEinheit(haupt.distance, 'm') : 'keine Seite erreicht ihn', min(ga.grossSoll, 'm'), haupt ? 'ok' : 'offen', 'Kürzester Abstand der projizierten Fassadenlinie zur Grenze, rechnerisch die längste Seite');
    const schlecht = ga.andereSeiten.filter((s) => !s.conforming).length;
    zeile('Kleiner Grenzabstand (übrige Seiten)', ga.andereSeiten.length > 0 ? `${ga.andereSeiten.length - schlecht} von ${ga.andereSeiten.length} Seiten` : 'keine weitere Seite', min(ga.kleinSoll, 'm'), ga.andereSeiten.length === 0 ? 'offen' : schlecht === 0 ? 'ok' : 'verletzt', 'Je Nachbarparzelle der kürzeste Abstand (siehe «Grenzabstand je Seite»)');
  }
  for (const k of r.kleinbauten ?? []) {
    zeile(`Grenzabstand ${k.art === 'kleinbaute' ? 'Kleinbaute' : 'Anbaute'} «${k.name}»`, mitEinheit(k.ist, 'm'), min(k.soll, 'm'), urteilVon(k.conforming), `Kleinster Abstand zur Grenze; ${zahl(k.flaeche, 0)} m² Grundfläche (§ 2a ABV)`);
  }
  if (r.baulinien) {
    const verletzt = r.baulinien.linien.filter((l) => l.verletzt).length;
    zeile('Baulinien und Abstandslinien', `${r.baulinien.linien.length} in der Nähe`, 'Gebäude nicht über der Linie', verletzt > 0 ? 'verletzt' : 'ok', `Fassadenflucht gegen die Linien des Kantons (${r.baulinien.quelle})`);
  }
  return {
    kopf: ['Grösse', 'Messwert', 'Grenzwert', 'Urteil', 'Wie gemessen', 'Grenzwert aus'],
    zeilen,
    urteilsSpalte: 3,
    urteile,
  };
}

function geschosse(r: BaurechtCheckResult): KlartextTabelle | undefined {
  const g = r.elemente?.geschosse;
  if (!g || g.length === 0) return undefined;
  const mehrere = g.some((x) => x.gebaeude);
  return {
    kopf: [...(mehrere ? ['Gebäude'] : []), 'Geschoss', 'GlobalId', 'Boden über ±0.00', 'Boden über Gelände', 'Art', 'zählt zu den Vollgeschossen', 'Nutzfläche', 'Begründung'],
    zeilen: g.map((x) => [
      ...(mehrere ? [x.gebaeude ?? ''] : []),
      `«${x.name}»`,
      x.guid,
      mitEinheit(x.hoeheUeberNullM, 'm'),
      x.bodenUeberTerrainM === undefined ? '–' : mitEinheit(x.bodenUeberTerrainM, 'm'),
      x.art + (x.kniestockHoeheM !== undefined ? `, Kniestock ${zahl(x.kniestockHoeheM)} m` : ''),
      x.zaehlt ? 'ja' : 'nein',
      x.flaecheM2 === undefined ? '–' : mitEinheit(x.flaecheM2, 'm²', 1),
      x.grund,
    ]),
  };
}

function raeume(r: BaurechtCheckResult): KlartextTabelle | undefined {
  const e = r.elemente;
  if (!e || e.raeume.length === 0) return undefined;
  const geschossName = new Map(e.geschosse.map((g) => [g.guid, g.name]));
  // The ones below the limit first, then by storey and name.
  const sortiert = [...e.raeume].sort((a, b) => Number(a.ok) - Number(b.ok) || (geschossName.get(a.geschossGuid ?? '') ?? '').localeCompare(geschossName.get(b.geschossGuid ?? '') ?? '') || a.name.localeCompare(b.name));
  return {
    kopf: ['Raum', 'GlobalId', 'Geschoss', 'Lichte Höhe', 'Urteil'],
    zeilen: sortiert.map((x) => [`«${x.name}»`, x.guid, x.geschossGuid ? `«${geschossName.get(x.geschossGuid) ?? '?'}»` : '–', mitEinheit(x.hoeheM, 'm'), URTEIL_TEXT[x.ok ? 'ok' : 'verletzt']]),
    urteilsSpalte: 4,
    urteile: sortiert.map((x) => (x.ok ? 'ok' : 'verletzt')),
  };
}

function seiten(r: BaurechtCheckResult): KlartextTabelle | undefined {
  const ga = r.grenzabstand;
  if (!ga) return undefined;
  const zeilen: string[][] = [];
  const urteile: Urteil[] = [];
  if (ga.hauptwohnseite) {
    zeilen.push([ga.hauptwohnseite.label, 'Hauptwohnseite (gross)', mitEinheit(ga.hauptwohnseite.distance, 'm'), mitEinheit(ga.grossSoll, 'm'), URTEIL_TEXT.ok]);
    urteile.push('ok');
  }
  for (const s of ga.andereSeiten) {
    zeilen.push([s.label, 'übrige Seite (klein)', mitEinheit(s.distance, 'm'), mitEinheit(ga.kleinSoll, 'm'), URTEIL_TEXT[s.conforming ? 'ok' : 'verletzt']]);
    urteile.push(s.conforming ? 'ok' : 'verletzt');
  }
  return { kopf: ['Nachbarparzelle', 'Seite', 'Abstand', 'verlangt', 'Urteil'], zeilen, urteilsSpalte: 4, urteile };
}

function linien(r: BaurechtCheckResult): KlartextTabelle | undefined {
  const l = r.baulinien?.linien;
  if (!l || l.length === 0) return undefined;
  return {
    kopf: ['Linie', 'Art', 'Abstand', 'Eindringtiefe', 'Urteil'],
    zeilen: l.map((x) => [x.art, x.kategorie, mitEinheit(x.abstand, 'm'), x.eindringtiefe > 0 ? mitEinheit(x.eindringtiefe, 'm') : '–', URTEIL_TEXT[x.verletzt ? 'verletzt' : 'ok']]),
    urteilsSpalte: 4,
    urteile: l.map((x) => (x.verletzt ? 'verletzt' : 'ok')),
  };
}

export function baueKlartext(r: BaurechtCheckResult): KlartextAbschnitt[] {
  const out: KlartextAbschnitt[] = [];

  const parzelle: string[] = [`Adresse: ${r.adresse}`];
  if (r.zone) parzelle.push(`Zone laut Baurechtsbot: ${r.zone}`);
  if (r.gis && r.gis.zonen.length > 0) {
    parzelle.push(
      `Zone laut Nutzungsplan des Kantons: ${r.gis.zonen.map((z) => `${z.code} ${z.bezeichnung} (${Math.round(z.anteil * 100)} %)`).join('; ')}`,
    );
    parzelle.push(`Parzellenfläche aus der Geometrie: ${zahl(r.gis.parzellenFlaecheM2, 0)} m²`);
    const dokumente = [...new Set(r.gis.zonen.map((z) => z.dokument).filter((d): d is string => !!d))];
    if (dokumente.length > 0) parzelle.push(`Bau- und Zonenordnung: ${dokumente.join(', ')}`);
  }
  if (r.rechtsgrundlage) parzelle.push(`Rechtsgrundlage laut Baurechtsbot: ${r.rechtsgrundlage}`);
  if (r.terrain) {
    parzelle.push(
      `Gelände: ${r.terrain.quelle}${r.terrain.rasterweiteM ? `, Raster ${r.terrain.rasterweiteM} m` : ''}, ${r.terrain.punkte} Punkte, ${zahl(r.terrain.hoeheMin, 1)} bis ${zahl(r.terrain.hoeheMax, 1)} m ü. M.${
        r.terrain.modellNullUeberTerrainM !== undefined ? `; ±0.00 des Modells liegt ${zahl(r.terrain.modellNullUeberTerrainM, 2)} m über dem Gelände` : ''
      }`,
    );
  }
  out.push({ titel: 'Parzelle, Zone und Gelände', punkte: parzelle });

  out.push({
    titel: 'Messwerte gegen Grenzwerte',
    einleitung: 'Jede Zeile: was gemessen wurde, welcher Grenzwert gilt, woher er stammt und wie die Messung geht.',
    tabelle: messwerte(r),
  });

  const g = geschosse(r);
  if (g) out.push({ titel: 'Geschosse im Modell', einleitung: 'Mit der GlobalId lässt sich jedes Geschoss im Modell suchen und mit dem Plan vergleichen.', tabelle: g });
  const rm = raeume(r);
  if (rm) out.push({ titel: 'Räume (lichte Höhe)', einleitung: 'Räume unter dem Mindestmass stehen zuerst.', tabelle: rm });
  const s = seiten(r);
  if (s) out.push({ titel: 'Grenzabstand je Seite', tabelle: s });
  const l = linien(r);
  if (l) out.push({ titel: 'Baulinien und Abstandslinien in der Nähe', tabelle: l });

  const nichtGeprueft = (r.umfang ?? []).filter((e) => e.status !== 'geprueft');
  if (nichtGeprueft.length > 0) {
    out.push({
      titel: 'Nicht geprüft, und warum',
      punkte: nichtGeprueft.map((e) => `${e.label}: ${e.erklaerung}`),
    });
  }
  if (r.ohneGrenzwert && r.ohneGrenzwert.trim() !== '') {
    out.push({
      titel: 'Was der Baurechtsbot zu weggelassenen Grenzwerten sagt',
      punkte: r.ohneGrenzwert.split(';').map((x) => x.trim()).filter(Boolean),
    });
  }

  if (r.sondersachen && r.sondersachen.length > 0) {
    out.push({
      titel: 'Sondersachen der Zone',
      einleitung: 'Sonderregeln, die der Baurechtsbot nennt. Sie fliessen nicht in die Urteile ein, ausser wo die Zeile oben es sagt; bitte beim Vergleich mitlesen.',
      tabelle: { kopf: ['Thema', 'Regel (Artikel)'], zeilen: r.sondersachen.map((s) => [s.thema, s.regel]) },
    });
  }

  const hinweise: string[] = [];
  if (r.bauart) hinweise.push(`${r.bauart.art}: ${r.bauart.grund}`);
  if (r.flaechenHinweis) hinweise.push(r.flaechenHinweis);
  if (r.hoehenbezugHinweis) hinweise.push(r.hoehenbezugHinweis);
  if (r.terrainFehler) hinweise.push(`Gelände nicht verfügbar: ${r.terrainFehler}`);
  for (const h of r.geschossHinweise ?? []) hinweise.push(h);
  if (r.dachaufbautenAusgenommen) hinweise.push(`${r.dachaufbautenAusgenommen} technische Dachaufbauten (Kamin, Solar, Lüftung) zählen nicht zur Höhe.`);
  if (r.fassadenflucht) {
    const f = r.fassadenflucht;
    hinweise.push(
      `Fassadenflucht: ${f.vorspruenge} Vorsprünge und ${f.ruecksprunge} Rücksprünge, ${f.dachvorspruenge} Dachvorsprünge ausgenommen, ${f.teileAusgenommen} weitere Teile ausgenommen, ${f.bauteileEingerechnet} Teile eingerechnet${f.streng ? ' (strenge Lesart: alles zählt)' : ''}.`,
    );
  }
  for (const h of r.umgebungsHinweise ?? []) hinweise.push(h);
  for (const h of [...(r.sollHinweise ?? []), ...(r.istHinweise ?? [])]) hinweise.push(h.message);
  if (r.ausgeschlosseneGebaeude && r.ausgeschlosseneGebaeude.length > 0) hinweise.push(`Nicht geprüft, da auf anderen Parzellen: ${r.ausgeschlosseneGebaeude.join(', ')}`);
  if (r.gebaeudeOhneGeschosse && r.gebaeudeOhneGeschosse.length > 0) hinweise.push(`Gebäude ohne Geschosse: ${r.gebaeudeOhneGeschosse.join(', ')}`);
  if (hinweise.length > 0) out.push({ titel: 'Hinweise und Annahmen', punkte: hinweise });
  return out;
}

/** The overview as plain text (Markdown tables), for copying next to the plans. */
export function klartextAlsText(abschnitte: readonly KlartextAbschnitt[], kopf: { adresse: string; zone?: string }): string {
  const z = (s: string) => s.replace(/\|/g, '/').replace(/\r?\n/g, ' ');
  const teile: string[] = [`# Baurecht-Prüfung: ${kopf.adresse}${kopf.zone ? ` · ${kopf.zone}` : ''}`];
  for (const a of abschnitte) {
    teile.push('', `## ${a.titel}`);
    if (a.einleitung) teile.push('', a.einleitung);
    if (a.punkte) teile.push('', ...a.punkte.map((p) => `- ${z(p)}`));
    if (a.tabelle) {
      teile.push('', `| ${a.tabelle.kopf.map(z).join(' | ')} |`, `|${a.tabelle.kopf.map(() => '---').join('|')}|`);
      for (const zeile of a.tabelle.zeilen) teile.push(`| ${zeile.map(z).join(' | ')} |`);
    }
  }
  return `${teile.join('\n')}\n`;
}
