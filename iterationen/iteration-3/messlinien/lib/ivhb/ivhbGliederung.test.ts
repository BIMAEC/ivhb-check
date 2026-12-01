/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { azAusPruefpaket, baueIvhbGliederung, NICHT_IM_PAKET, paketWerteAus, schlechtestes, urteilVon } from './ivhbGliederung';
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
    assert.equal(lh?.masslinieRaeume?.[0]?.guid, 'R1');
    assert.deepEqual(lh?.masslinieRaeume?.map((x) => x.guid), ['R1', 'R2']);
  });
});

describe('8.2 aus dem Prüfpaket (TS.V10: der Kern führt)', () => {
  const urteile = [
    { mass: 'baumassenziffer', ist: 1.1, grenze: 1.5, verletzt: false },
    { mass: 'Ausnuetzungsziffer', ist: 0.3101, grenze: 0.3, verletzt: true, fokus: 'urn:za:x:parzelle' },
  ];
  it('liest die Ausnützungsziffer aus den Urteilen', () => {
    assert.deepEqual(azAusPruefpaket(urteile), { ist: 0.3101, grenze: 0.3, verletzt: true });
    assert.equal(azAusPruefpaket([urteile[0]]), undefined);
    assert.equal(azAusPruefpaket(undefined), undefined);
  });
  const darstellung = {
    grundstueckM2: 699.95,
    geschosse: [
      { guid: 'G1', name: 'EG', art: 'Vollgeschoss', flaecheM2: 73.643, angerechnetM2: 73.643 },
      { guid: 'G2', name: 'OG', art: 'Vollgeschoss', flaecheM2: 120, angerechnetM2: 20 },
      { guid: 'G3', name: 'DG', art: 'Dachgeschoss', flaecheM2: 5 }, // ohne angerechneten Teil: zählt nicht in die Summe
    ],
    raeume: [],
    seiten: [],
  };
  it('liest Flächen und Grundstücksfläche aus dem Regelgraphen dazu', () => {
    assert.deepEqual(azAusPruefpaket(urteile, darstellung), { ist: 0.3101, grenze: 0.3, verletzt: true, flaecheM2: 93.643, gekuerztM2: 100, grundstueckM2: 699.95 });
  });
  it('zeigt Wert, Urteil und Flächen des Prüfpakets, nicht die der Anzeige', () => {
    const punkte = baueIvhbGliederung(ergebnis, false, paketWerteAus(urteile, darstellung)).flatMap((c) => c.punkte);
    const p = punkte.find((x) => x.nr === '8.2');
    assert.equal(p?.ist, '0,31');
    assert.equal(p?.soll, '0,30');
    assert.equal(p?.urteil, 'verletzt');
    assert.match(p?.text ?? '', /93,6 m² geteilt durch die Grundstücksfläche 699,95 m²\. 100,0 m² zählen nicht .*Werte aus dem Prüfpaket/);
    assert.doesNotMatch(p?.text ?? '', /150/);
    assert.equal(p?.kontrolle?.art === 'ziffer' ? p.kontrolle.erklaerung : undefined, '93,6 m² ÷ 699,95 m²');
    assert.equal(p?.kontrolle?.art === 'ziffer' ? p.kontrolle.ist : undefined, 0.3101);
    assert.equal(punkte.find((x) => x.nr === '8.1')?.ist, '699,95 m²');
  });
  it('mit Urteil, aber ohne Flächen im Prüfpaket: «nicht im Prüfpaket», keine eigene Fläche', () => {
    const p = baueIvhbGliederung(ergebnis, true, paketWerteAus(urteile)).flatMap((c) => c.punkte).find((x) => x.nr === '8.2');
    assert.match(p?.text ?? '', /nicht im Prüfpaket/);
    assert.doesNotMatch(p?.text ?? '', /150/);
    assert.equal(p?.kontrolle?.art === 'ziffer' ? p.kontrolle.erklaerung : undefined, 'nicht im Prüfpaket');
  });
  it('ohne Prüfpaket bleibt 8.2 wie die Prüfung, als Anzeige der Viewer-Prüfung markiert', () => {
    const p = baueIvhbGliederung(ergebnis).flatMap((c) => c.punkte).find((x) => x.nr === '8.2');
    assert.equal(p?.ist, '0,21');
    assert.equal(p?.urteil, 'ok');
    assert.match(p?.text ?? '', /Anzeige der Viewer-Prüfung, nicht aus dem Prüfpaket\.$/);
  });
});

describe('Kapitel 4 bis 8 aus dem Prüfpaket (TS.V10b, Richterswil M0)', () => {
  const urteile = [
    { mass: 'gebaeudeLaenge', fokus: 'HAUS', ist: 10, grenze: 30, verletzt: false },
    { mass: 'fassadenHoehe', fokus: '1:seite:1', ist: 6.421, grenze: 7.5, verletzt: false },
    { mass: 'fassadenHoehe', fokus: '1:seite:2', ist: 10.111, grenze: 12, verletzt: false },
    { mass: 'fassadenHoehe', fokus: '1:seite:3', ist: 8.627, grenze: 7.5, verletzt: true },
    { mass: 'fassadenHoehe', fokus: '1:seite:4', ist: 9.615, grenze: 12, verletzt: false },
    { mass: 'lichteHoehe', fokus: 'R1', ist: 2.65, grenze: 2.4, verletzt: false },
    { mass: 'lichteHoehe', fokus: 'R2', ist: 2.7, grenze: 2.4, verletzt: false },
    { mass: 'lichteHoeheHalbeFlaeche', fokus: 'R3', ist: 2.769, grenze: 2.4, verletzt: false },
    { mass: 'vollgeschossZahl', fokus: 'HAUS', ist: 2, grenze: 2, verletzt: false },
    { mass: 'grenzAbstand', fokus: '1:seite:1', ist: 5.752, grenze: 4, verletzt: false },
    { mass: 'grenzAbstand', fokus: '1:seite:3', ist: 9.752, grenze: 8, verletzt: false },
    { mass: 'Ausnuetzungsziffer', fokus: 'urn:za:x:parzelle', ist: 0.256185, grenze: 0.3, verletzt: false },
  ];
  const darstellung = {
    grundstueckM2: 569.9,
    geschosse: [
      { guid: 'G1', name: 'EG', art: 'Vollgeschoss', flaecheM2: 73.643, angerechnetM2: 73.643 },
      { guid: 'G0', name: 'UG', art: 'Untergeschoss', flaecheM2: 0, angerechnetM2: 0 },
    ],
    raeume: [{ guid: 'R3', name: 'Estrich' }],
    seiten: [
      { fokus: '1:seite:1', giebelseite: false },
      { fokus: '1:seite:2', giebelseite: true },
      { fokus: '1:seite:3', giebelseite: false, hauptwohnseite: true },
      { fokus: '1:seite:4', giebelseite: true },
    ],
  };
  const punkte = baueIvhbGliederung(ergebnis, true, paketWerteAus(urteile, darstellung)).flatMap((c) => c.punkte);
  const punkt = (nr: string, titel?: string) => punkte.find((p) => p.nr === nr && (titel === undefined || p.titel === titel));

  it('Länge aus dem Prüfpaket, die Breite «nicht im Prüfpaket»', () => {
    const l = punkt('4.1');
    assert.deepEqual([l?.ist, l?.soll, l?.urteil, l?.masslinieWert], ['10,00 m', '30,00 m', 'ok', 10]);
    const b = punkt('4.2');
    assert.deepEqual([b?.ist, b?.urteil, b?.masslinie], [NICHT_IM_PAKET, 'offen', undefined]);
  });
  it('Fassadenhöhe trauf- und giebelseitig nach ivhb:giebelseite des Kerns, Seite 3 mit 8,63 m', () => {
    const trauf = punkt('5.2', 'Fassadenhöhe');
    assert.deepEqual([trauf?.ist, trauf?.soll, trauf?.urteil, trauf?.masslinie, trauf?.masslinieWert], ['8,63 m', '7,50 m', 'verletzt', 'fassadenhoehe', 8.627]);
    assert.match(trauf?.text ?? '', /Seite 1: 6,42 m \(Grenze 7,50 m\); Seite 3: 8,63 m \(Grenze 7,50 m\), verletzt/);
    const giebel = punkt('5.2', 'Fassadenhöhe giebelseitig');
    assert.deepEqual([giebel?.ist, giebel?.soll, giebel?.urteil, giebel?.masslinie], ['10,11 m', '12,00 m', 'ok', 'giebelhoehe']);
  });
  it('lichte Höhe: alle Räume des Prüfpakets, auch über der halben Fläche', () => {
    const lh = punkt('5.4');
    assert.equal(lh?.ist, '3 von 3 Räumen ≥ Mindestmass');
    assert.deepEqual(lh?.ziele?.map((z) => z.label), ['Bad', 'Wohnen', 'Estrich (über der halben Fläche)']);
    assert.deepEqual([lh?.masslinieRaum, lh?.masslinieWert], ['R1', 2.65]);
  });
  it('Vollgeschosse: Zahl und Geschossarten aus dem Prüfpaket', () => {
    const vg = punkt('6.1');
    assert.deepEqual([vg?.ist, vg?.soll, vg?.urteil], ['2', '2', 'ok']);
    assert.deepEqual(vg?.vgGeschosse?.map((g) => [g.guid, g.zaehlt, g.grund]), [['G1', true, 'Vollgeschoss (Prüfpaket)'], ['G0', false, 'Untergeschoss (Prüfpaket)']]);
  });
  it('kein Wert der Viewer-Prüfung in den Kapiteln 4 bis 8', () => {
    for (const p of punkte) {
      assert.doesNotMatch(`${p.ist ?? ''} | ${p.soll ?? ''}`, /14,00|8,01|8,10|0,21|12,00 m \|/, `${p.nr} ${p.titel}`);
      assert.doesNotMatch(p.text ?? '', /Anzeige der Viewer-Prüfung/);
    }
    assert.equal(punkt('8.2')?.ist, '0,26');
  });
  it('ohne Urteil im Prüfpaket: «nicht im Prüfpaket», wo die Prüfung das Thema zeigt', () => {
    const p = baueIvhbGliederung(ergebnis, true, paketWerteAus([], undefined)).flatMap((c) => c.punkte);
    assert.deepEqual(p.map((x) => [x.nr, x.ist, x.urteil]), [
      ['4.1', NICHT_IM_PAKET, 'offen'],
      ['4.2', NICHT_IM_PAKET, 'offen'],
      ['5.2', NICHT_IM_PAKET, 'offen'],
      ['5.4', NICHT_IM_PAKET, 'offen'],
      ['6.1', NICHT_IM_PAKET, 'offen'],
      ['8.2', NICHT_IM_PAKET, 'offen'],
    ]);
  });
});

describe('Prüferpunkte TS.V10b: nur Werte des Prüfpakets, keine eigene Zuordnung', () => {
  const plan = {
    gebaeude: [[0, 0], [10, 0], [10, 10]] as Array<[number, number]>,
    eigene: [],
    nachbarn: [],
    linien: [{ neighborId: 'a', von: [0, 0] as [number, number], nach: [0, -5] as [number, number], laenge: 5.1, soll: 4, ok: true, haupt: false }],
    baulinien: [{ punkte: [[0, 0], [1, 1]] as Array<[number, number]>, verletzt: true, abstand: 1 }],
  };
  const mitPlan = { ...ergebnis, grenzabstand: { plan, andereSeiten: [] } } as unknown as BaurechtCheckResult;
  const urteile = [
    { mass: 'gebaeudeLaenge', fokus: 'HAUS', ist: 10, grenze: 30, verletzt: false },
    { mass: 'gebaeudeBreite', fokus: 'HAUS', ist: 8.444, grenze: 20, verletzt: false },
    { mass: 'gesamtHoehe', fokus: 'HAUS', ist: 9.876, grenze: 9, verletzt: true },
    { mass: 'fassadenHoehe', fokus: '1:seite:1', ist: 6.421, grenze: 7.5, verletzt: false },
    { mass: 'fassadenHoehe', fokus: '1:seite:2', ist: 10.111, grenze: 12, verletzt: false },
    { mass: 'fassadenHoehe', fokus: '1:seite:5', ist: 7.9, grenze: 7.5, verletzt: true },
    { mass: 'grenzAbstand', fokus: '1:seite:1', ist: 5.752, grenze: 4, verletzt: false },
  ];
  const darstellung = {
    geschosse: [],
    raeume: [],
    seiten: [{ fokus: '1:seite:1', giebelseite: false }, { fokus: '1:seite:2', giebelseite: true }, { fokus: '1:seite:5' }],
  };
  const punkte = baueIvhbGliederung(mitPlan, true, paketWerteAus(urteile, darstellung)).flatMap((c) => c.punkte);
  const punkt = (nr: string, titel?: string) => punkte.find((p) => p.nr === nr && (titel === undefined || p.titel === titel));

  it('4.2 Breite und 5.1 Gesamthöhe aus dem Prüfpaket, wenn es sie hat', () => {
    const b = punkt('4.2');
    assert.deepEqual([b?.ist, b?.soll, b?.urteil, b?.masslinie, b?.masslinieWert], ['8,44 m', '20,00 m', 'ok', 'breite', 8.444]);
    const h = punkt('5.1');
    assert.deepEqual([h?.ist, h?.soll, h?.urteil, h?.masslinie, h?.masslinieWert], ['9,88 m', '9,00 m', 'verletzt', 'gesamthoehe', 9.876]);
  });
  it('eine Seite ohne giebelseite zählt nicht als traufseitig, sondern sagt «nicht im Prüfpaket»', () => {
    assert.match(punkt('5.2', 'Fassadenhöhe')?.text ?? '', /^Seite 1: 6,42 m \(Grenze 7,50 m\)\. /);
    assert.match(punkt('5.2', 'Fassadenhöhe giebelseitig')?.text ?? '', /^Seite 2: 10,11 m/);
    const offen = punkte.find((p) => p.nr === '5.2' && p.titel.includes(NICHT_IM_PAKET));
    assert.deepEqual([offen?.ist, offen?.urteil, offen?.masslinie], ['7,90 m', 'verletzt', undefined]);
    assert.match(offen?.text ?? '', /Seite 5: 7,90 m .*Ob trauf- oder giebelseitig: nicht im Prüfpaket\./);
  });
  it('7.1: der Lageplan zeichnet keine Messlinie und keine Baulinie der Viewer-Prüfung, die Seiten sagen «nicht im Prüfpaket»', () => {
    const g = punkt('7.1');
    assert.equal(g?.kontrolle?.art, 'lageplan');
    const p = g?.kontrolle?.art === 'lageplan' ? g.kontrolle : undefined;
    assert.deepEqual([p?.plan.linien.length, p?.plan.baulinien, p?.plan.gebaeude.length], [0, undefined, 3]);
    assert.equal(p?.titel, 'Lageplan (Messlinien: nicht im Prüfpaket)');
    assert.equal(g?.masslinie, undefined);
    assert.match(g?.masslinieFehlt ?? '', /^Messlinie im 3D: nicht im Prüfpaket\./);
    assert.match(g?.text ?? '', /Seite 1: 5,75 m \(Grenze 4,00 m\)\. Messlinien im Plan: nicht im Prüfpaket\./);
  });
  it('7.1: liefert der Kern die Messlinie je Seite, zeichnen Plan und 3D genau diese, mit Wert, Grenze und Urteil des Kerns', () => {
    const mitLinie = {
      ...darstellung,
      seiten: [{ fokus: '1:seite:1', giebelseite: false, hauptwohnseite: true, grenzAbstandLinie: { von: [2700010, 1260020] as [number, number], nach: [2700010, 1260014.248] as [number, number] } }],
    };
    const g = baueIvhbGliederung(mitPlan, true, paketWerteAus(urteile, mitLinie)).flatMap((c) => c.punkte).find((x) => x.nr === '7.1');
    const p = g?.kontrolle?.art === 'lageplan' ? g.kontrolle : undefined;
    assert.deepEqual(p?.plan.linien, [
      { neighborId: '1:seite:1', von: [2700010, 1260020], nach: [2700010, 1260014.248], laenge: 5.752, soll: 4, ok: true, haupt: true },
    ]);
    assert.equal(p?.plan.baulinien, undefined);
    assert.equal(p?.titel, 'Lageplan mit Messlinien');
    assert.deepEqual([g?.masslinie, g?.masslinieFehlt], ['grenzabstand', undefined]);
    assert.doesNotMatch(g?.text ?? '', /Messlinien im Plan/);
  });
});
