/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { baueIvhbGliederung, schlechtestes, urteilVon } from './ivhbGliederung';
import { skizzeAlsSvg } from './ivhbSkizzen';
import type { BaurechtCheckResult } from '../../hooks/baurechtCheckGraphStore';

const ergebnis = {
  adresse: 'Im Boden 3',
  geschosszahl: { zulaessigeVollgeschosse: 2, untergeschossAngerechnet: false, actualCount: 3, conforming: false, excessCount: 1 },
  ausnuetzung: { flaeche: 150, grundstuecksflaeche: 700, ist: 0.21, soll: 0.3, conforming: true },
  fassadenhoehe: { ist: 8.01, soll: 8.1, conforming: true, approximate: false, parapetsApplied: 0, attikaZuschlagMoeglich: false },
  gebaeudeLaengeBreite: { laenge: 14, breite: 9, laengeSoll: 12, laengeConforming: false },
  raumhoehen: { thresholdMeters: 2.4, nonConformingCount: 1, totalCount: 2, unresolvedCount: 0 },
  elemente: {
    geschosse: [{ name: 'EG', guid: 'G1', art: 'Vollgeschoss', zaehlt: true, grund: '', hoeheUeberNullM: 0 }],
    raeume: [
      { name: 'Bad', guid: 'R1', hoeheM: 2.2, ok: false },
      { name: 'Wohnen', guid: 'R2', hoeheM: 2.6, ok: true },
    ],
  },
} as unknown as BaurechtCheckResult;

describe('baueIvhbGliederung', () => {
  const kapitel = baueIvhbGliederung(ergebnis);

  it('ordnet nach IVHB-Kapiteln und zeigt nur die gewählten Themen', () => {
    assert.deepEqual(kapitel.map((c) => c.nr), ['4', '5', '6', '8']);
    assert.deepEqual(kapitel.flatMap((c) => c.punkte.map((p) => p.nr)), ['4.1', '4.2', '5.2', '5.4', '6.1', '8.2']);
  });

  it('übernimmt das schlechteste Urteil je Kapitel', () => {
    assert.equal(kapitel.find((c) => c.nr === '4')?.urteil, 'verletzt');
    assert.equal(kapitel.find((c) => c.nr === '5')?.urteil, 'verletzt');
    assert.equal(kapitel.find((c) => c.nr === '8')?.urteil, 'ok');
  });

  it('gibt Punkten IVHB-Nummer, Kontrolle und 3D-Ziele', () => {
    const lichte = kapitel.find((c) => c.nr === '5')?.punkte.find((p) => p.nr === '5.4');
    assert.equal(lichte?.kontrolle?.art, 'raumhoehen');
    assert.deepEqual(lichte?.ziele?.map((z) => [z.guid, z.urteil]), [['R1', 'verletzt'], ['R2', 'ok']]);
    const voll = kapitel.find((c) => c.nr === '6')?.punkte[0];
    assert.equal(voll?.nr, '6.1');
    assert.equal(voll?.ziele?.[0].typ, 'IfcBuildingStorey');
  });

  it('zeichnet jede selbst gemachte Kontrolle als SVG', () => {
    for (const p of kapitel.flatMap((c) => c.punkte)) {
      if (p.kontrolle && !['hoehenschema', 'lageplan'].includes(p.kontrolle.art)) {
        assert.match(skizzeAlsSvg(p.kontrolle), /^<svg /, `${p.nr} ${p.titel}`);
      }
    }
  });
});

describe('Themenauswahl', () => {
  it('zeigt bei Baumassenziffer nur 8.3, bei Ausnützungsziffer nur 8.2', () => {
    const mit = (dichteArt: 'AZ' | 'BMZ') =>
      ({
        ...ergebnis,
        dichteArt,
        baumassenziffer: { volumen: 900, grundstuecksflaeche: 700, ist: 1.3, soll: 1.5, conforming: true },
      }) as unknown as BaurechtCheckResult;
    const nrn = (r: BaurechtCheckResult) => baueIvhbGliederung(r).find((c) => c.nr === '8')?.punkte.map((p) => p.nr);
    assert.deepEqual(nrn(mit('BMZ')), ['8.3']);
    assert.deepEqual(nrn(mit('AZ')), ['8.2']);
  });

  it('lässt ohne Auswahl alles stehen', () => {
    assert.ok(baueIvhbGliederung(ergebnis, false).some((c) => c.nr === '1'));
  });
});

describe('Urteil', () => {
  it('urteilVon und schlechtestes', () => {
    assert.equal(urteilVon(undefined), 'offen');
    assert.equal(urteilVon(true, true), 'knapp');
    assert.equal(urteilVon(false), 'verletzt');
    assert.equal(schlechtestes(['ok', 'knapp', 'offen']), 'knapp');
    assert.equal(schlechtestes([]), 'offen');
  });
});

describe('Messlinien der Höhen', () => {
  it('gibt Fassadenhöhe und lichter Höhe eine Messlinie mit dem gemessenen Wert', () => {
    const fuenf = baueIvhbGliederung(ergebnis).find((c) => c.nr === '5')?.punkte ?? [];
    const fh = fuenf.find((p) => p.nr === '5.2');
    assert.equal(fh?.masslinie, 'fassadenhoehe');
    assert.equal(fh?.masslinieWert, 8.01);
    const lh = fuenf.find((p) => p.nr === '5.4');
    assert.deepEqual([lh?.masslinie, lh?.masslinieWert, lh?.masslinieRaum], ['lichteHoehe', 2.2, 'R1']);
  });
});
