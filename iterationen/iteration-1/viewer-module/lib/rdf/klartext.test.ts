/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { baueKlartext, klartextAlsText, URTEIL_TEXT } from './klartext';
import type { BaurechtCheckResult } from '../../hooks/baurechtCheckGraphStore';

const ergebnis = {
  adresse: 'Im Boden 3, 8353 Elgg',
  zone: 'W2',
  rechtsgrundlage: 'Art. 20 BZO',
  geschosszahl: { zulaessigeVollgeschosse: 2, untergeschossAngerechnet: false, actualCount: 3, conforming: false, excessCount: 1 },
  ausnuetzung: { flaeche: 150, grundstuecksflaeche: 700, ist: 0.2, soll: 0.3, conforming: true },
  gruenflaechenziffer: { gruenflaeche: 610, grundstuecksflaeche: 701, ist: 0.87, conforming: undefined },
  gebaeudeabstand: { ist: 4, soll: 6, conforming: false, nachbar: 'Gebäude Wohnen', weitere: 2 },
  gebaeudehoehe: { ist: 11.24, soll: undefined, conforming: undefined, approximate: false },
  fassadenhoehe: { ist: 8.01, soll: 8.1, conforming: true, approximate: false, parapetsApplied: 0, attikaZuschlagMoeglich: false },
  giebelfassade: { ist: 10.7, soll: 12.24, fassadenSoll: 8.1, zuschlag: 4.14, breiteM: 8.3, conforming: true },
  raumhoehen: { thresholdMeters: 2.4, nonConformingCount: 1, totalCount: 5, unresolvedCount: 0 },
  grenzabstand: {
    hauptwohnseite: { neighborId: 'a', label: 'Parzelle 101', distance: 8.2 },
    andereSeiten: [
      { neighborId: 'b', label: 'Parzelle 102', distance: 3.1, conforming: true },
      { neighborId: 'c', label: 'Parzelle 103', distance: 2.2, conforming: false },
    ],
    grossSoll: 7,
    kleinSoll: 3.5,
    conforming: false,
    insideOwnParcel: true,
  },
  baulinien: { quelle: 'GIS-ZH', verletzt: true, linien: [{ art: 'Baulinie', kategorie: 'baulinie', abstand: 0, eindringtiefe: 0.4, verletzt: true }], plan: { gebaeude: [], eigene: [], linien: [] } },
  gis: { zonen: [{ code: 'W2', bezeichnung: 'Wohnzone 2', anteil: 1, flaecheM2: 701, limits: {}, dokument: 'https://example.org/bzo' }], parzellenFlaecheM2: 701 },
  begruendungen: [
    { label: 'Vollgeschosse', einheit: '', ist: 3, grenze: 2, vergleich: 'max', verletzt: true, kette: [], quelle: 'Baurechtsbot', normen: ['Art. 20 BZO'], ersatz: false, knapp: false },
    { label: 'Gebäudeabstand', einheit: 'm', ist: 4, grenze: 6, vergleich: 'min', verletzt: true, kette: [], quelle: 'Baurechtsbot', normen: [], ersatz: false, knapp: false },
  ],
  ebenen: { gebaeudeAbstand: { ebene: 'Kanton', fundstelle: '§ 271 PBG' } },
  sondersachen: [
    { thema: 'Attikazuschlag', regel: 'Fassadenhöhe +3.3 m auf fassadenbündigen Seiten (Art. 13 Abs. 3)' },
    { thema: 'Mehrlängenzuschlag', regel: 'über 12 m +1/3 der Mehrlänge (Art. 36)' },
  ],
  umfang: [
    { key: 'vollgeschossZahl', label: 'Vollgeschosse', status: 'geprueft', erklaerung: 'Grenzwert höchstens 2.' },
    { key: 'kniestockHoehe', label: 'Kniestockhöhe', status: 'kein-grenzwert', erklaerung: 'Kein Grenzwert genannt.' },
  ],
  ohneGrenzwert: 'Gesamthöhe: nicht geregelt (Art. 20 Abs. 1 BZO); Kniestockhöhe: nicht geregelt (Art. 20)',
  umgebungsHinweise: ['Baulinien treten an die Stelle des Grenzabstands.'],
  elemente: {
    geschosse: [
      { name: 'OG', guid: 'G2', art: 'Vollgeschoss', zaehlt: true, grund: 'Definition 6.2', hoeheUeberNullM: 3, bodenUeberTerrainM: 3.1, flaecheM2: 80 },
      { name: 'UG', guid: 'G0', art: 'Untergeschoss', zaehlt: false, grund: 'Definition 6.2', hoeheUeberNullM: -3, bodenUeberTerrainM: 0.4, flaecheM2: 70 },
    ],
    raeume: [
      { name: 'Wohnen', guid: 'R1', geschossGuid: 'G2', hoeheM: 2.5, ok: true },
      { name: 'Keller', guid: 'R2', geschossGuid: 'G0', hoeheM: 2.1, ok: false },
    ],
  },
} as unknown as BaurechtCheckResult;

describe('Klartext der Baurecht-Prüfung', () => {
  const abschnitte = baueKlartext(ergebnis);
  const titel = abschnitte.map((a) => a.titel);
  const messwerte = abschnitte.find((a) => a.titel === 'Messwerte gegen Grenzwerte')!.tabelle!;
  const zeile = (name: string) => messwerte.zeilen.find((z) => z[0].startsWith(name))!;

  it('has the sections a reader compares with the plans, in order', () => {
    assert.deepEqual(titel.slice(0, 5), ['Parzelle, Zone und Gelände', 'Messwerte gegen Grenzwerte', 'Geschosse im Modell', 'Räume (lichte Höhe)', 'Grenzabstand je Seite']);
    assert.ok(titel.includes('Nicht geprüft, und warum'));
    assert.ok(titel.includes('Hinweise und Annahmen'));
  });

  it('gives each value with its limit, verdict, measuring method and the source of the limit', () => {
    const vg = zeile('Vollgeschosse');
    assert.equal(vg[1], '3');
    assert.equal(vg[2], 'höchstens 2');
    assert.equal(vg[3], URTEIL_TEXT.verletzt);
    assert.match(vg[5], /Baurechtsbot.*Art\. 20 BZO/);
    assert.match(zeile('Ausnützungsziffer')[4], /150\.0 m² ÷ Grundstücksfläche 700\.0 m²/);
  });

  it('a minimum is told as «mindestens», a maximum as «höchstens»', () => {
    assert.equal(zeile('Gebäudeabstand')[2], 'mindestens 6.00 m');
    assert.equal(zeile('Fassadenhöhe traufseitig')[2], 'höchstens 8.10 m');
  });

  it('names the level the limit comes from: the canton where the bot names it, the municipality otherwise', () => {
    assert.match(zeile('Gebäudeabstand')[5], /^Kanton \(§ 271 PBG\)/);
    assert.match(zeile('Vollgeschosse')[5], /^Gemeinde \(BZO\) · Baurechtsbot/);
  });

  it('shows the ratios as percent too, as the BZO writes them', () => {
    assert.equal(zeile('Ausnützungsziffer')[1], '0.20 (20 %)');
    assert.equal(zeile('Ausnützungsziffer')[2], 'höchstens 0.30 (30 %)');
    assert.equal(zeile('Grünflächenziffer')[1], '0.87 (87 %)');
  });

  it('lists the special rules of the zone', () => {
    const s = abschnitte.find((a) => a.titel === 'Sondersachen der Zone');
    assert.deepEqual(s?.tabelle?.zeilen.map((z) => z[0]), ['Attikazuschlag', 'Mehrlängenzuschlag']);
    assert.ok(!baueKlartext({ ...ergebnis, sondersachen: undefined } as BaurechtCheckResult).some((a) => a.titel === 'Sondersachen der Zone'));
  });

  it('a value without limit says so instead of a verdict', () => {
    const h = zeile('Gesamthöhe');
    assert.equal(h[2], '–');
    assert.equal(h[3], URTEIL_TEXT.offen);
    assert.equal(zeile('Grünflächenziffer')[3], URTEIL_TEXT.offen);
  });

  it('lists the storeys with their GlobalId, and the rooms below the limit first', () => {
    const geschosse = abschnitte.find((a) => a.titel === 'Geschosse im Modell')!.tabelle!;
    assert.deepEqual(geschosse.zeilen.map((z) => z[1]), ['G2', 'G0']);
    const raeume = abschnitte.find((a) => a.titel === 'Räume (lichte Höhe)')!.tabelle!;
    assert.equal(raeume.zeilen[0][0], '«Keller»');
    assert.equal(raeume.zeilen[0][2], '«UG»');
    assert.equal(raeume.zeilen[0][4], URTEIL_TEXT.verletzt);
  });

  it('shows each side of the Grenzabstand and the Baulinien', () => {
    const seiten = abschnitte.find((a) => a.titel === 'Grenzabstand je Seite')!.tabelle!;
    assert.deepEqual(seiten.zeilen.map((z) => [z[0], z[4]]), [['Parzelle 101', URTEIL_TEXT.ok], ['Parzelle 102', URTEIL_TEXT.ok], ['Parzelle 103', URTEIL_TEXT.verletzt]]);
    const linien = abschnitte.find((a) => a.titel.startsWith('Baulinien'))!.tabelle!;
    assert.equal(linien.zeilen[0][3], '0.40 m');
  });

  it('names what was not checked and the bot\'s reasons', () => {
    const nicht = abschnitte.find((a) => a.titel === 'Nicht geprüft, und warum')!;
    assert.deepEqual(nicht.punkte, ['Kniestockhöhe: Kein Grenzwert genannt.']);
    const grund = abschnitte.find((a) => a.titel.startsWith('Was der Baurechtsbot'))!;
    assert.equal(grund.punkte?.length, 2);
  });

  it('the text version is Markdown with tables and keeps a pipe in a value from breaking the row', () => {
    const text = klartextAlsText(
      [{ titel: 'T', tabelle: { kopf: ['A', 'B'], zeilen: [['x|y', 'z']] } }],
      { adresse: 'Adresse 1', zone: 'W2' },
    );
    assert.match(text, /^# Baurecht-Prüfung: Adresse 1 · W2/);
    assert.match(text, /\| A \| B \|\n\|---\|---\|\n\| x\/y \| z \|/);
    const ganz = klartextAlsText(abschnitte, { adresse: ergebnis.adresse });
    assert.match(ganz, /## Messwerte gegen Grenzwerte/);
    assert.match(ganz, /«Keller»/);
  });

  it('a result without elements still gives the measured values', () => {
    const knapp = baueKlartext({ ...ergebnis, elemente: undefined } as BaurechtCheckResult);
    assert.ok(!knapp.some((a) => a.titel === 'Geschosse im Modell'));
    assert.ok(knapp.some((a) => a.titel === 'Messwerte gegen Grenzwerte'));
  });
});
