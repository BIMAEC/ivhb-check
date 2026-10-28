/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  abstandZwischenUmrissen,
  bodenArtVon,
  fetchBodenbedeckung,
  gruenanteilDerParzelle,
  nachbargebaeude,
  parseBodenbedeckung,
  type BodenFlaeche,
} from './av-bodenbedeckung';
import type { Pt } from './grenzabstand-geometry';

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const flaeche = (art: BodenFlaeche['art'], ring: Pt[], bezeichnung: string = art): BodenFlaeche => ({ art, bezeichnung, polygone: [[ring]] });

describe('Bodenart', () => {
  it('reads the types of the survey', () => {
    assert.equal(bodenArtVon('Gebäude', 'Gebäude Wohnen'), 'gebaeude');
    assert.equal(bodenArtVon('Gebäude', 'Nebengebäude'), 'gebaeude');
    assert.equal(bodenArtVon('Gebäude', 'unterirdisches Gebäude'), 'unterirdisch');
    assert.equal(bodenArtVon('befestigte Fläche', 'Hausumschwung befestigt'), 'befestigt');
    assert.equal(bodenArtVon('Gartenanlage', 'Hausumschwung humusiert'), 'gruen');
    assert.equal(bodenArtVon('Acker, Wiese, Weide', 'Acker, Wiese, Weide'), 'gruen');
    assert.equal(bodenArtVon('Strasse, Weg', 'Strasse, Weg'), 'strasse');
    assert.equal(bodenArtVon('Trottoir', 'Trottoir'), 'strasse');
    assert.equal(bodenArtVon('fliessendes Gewässer', 'fliessendes Gewässer'), 'andere');
  });

  it('parses polygons and multi-polygons and skips features without area', () => {
    const r = parseBodenbedeckung([
      { geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 0]]] }, properties: { art: 'Gebäude', artzh: 'Gebäude Wohnen' } },
      { geometry: { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]], [[[5, 5], [6, 5], [6, 6], [5, 5]]]] }, properties: { art: 'Gartenanlage', artzh: 'x' } },
      { geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} },
    ]);
    assert.equal(r.length, 2);
    assert.equal(r[0].art, 'gebaeude');
    assert.equal(r[1].polygone.length, 2);
  });
});

describe('Gebäudeabstand', () => {
  it('is the shortest distance between two outlines, 0 where they touch or overlap', () => {
    assert.ok(Math.abs(abstandZwischenUmrissen(rect(0, 0, 10, 10), rect(14, 0, 20, 10)) - 4) < 1e-9);
    assert.ok(Math.abs(abstandZwischenUmrissen(rect(0, 0, 10, 10), rect(13, 13, 20, 20)) - Math.hypot(3, 3)) < 1e-9);
    assert.equal(abstandZwischenUmrissen(rect(0, 0, 10, 10), rect(5, 5, 20, 20)), 0);
    assert.equal(abstandZwischenUmrissen(rect(0, 0, 10, 10), rect(2, 2, 4, 4)), 0, 'one inside the other');
  });

  it('lists the neighbouring buildings nearest first, without the building the model stands for and without cellars', () => {
    const eigener = rect(0, 0, 10, 10);
    const flaechen = [
      flaeche('gebaeude', rect(1, 1, 11, 11), 'dasselbe Gebäude (Bestand)'),
      flaeche('gebaeude', rect(18, 0, 28, 10), 'Nachbar Ost'),
      flaeche('gebaeude', rect(0, 16, 10, 24), 'Nachbar Nord'),
      flaeche('unterirdisch', rect(12, 0, 16, 10), 'Tiefgarage'),
      flaeche('gebaeude', rect(100, 100, 110, 110), 'weit weg'),
      flaeche('gruen', rect(10, 0, 18, 10), 'Garten'),
    ];
    const n = nachbargebaeude(flaechen, eigener);
    assert.deepEqual(n.map((x) => x.bezeichnung), ['Nachbar Nord', 'Nachbar Ost']);
    assert.ok(Math.abs(n[0].abstand - 6) < 1e-9);
    assert.ok(Math.abs(n[1].abstand - 8) < 1e-9);
  });

  it('with a model that does not overlap the existing building the existing one is a neighbour', () => {
    const n = nachbargebaeude([flaeche('gebaeude', rect(14, 0, 24, 10), 'Bestand')], rect(0, 0, 10, 10));
    assert.equal(n.length, 1);
    assert.ok(Math.abs(n[0].abstand - 4) < 1e-9);
  });
});

describe('Grünanteil', () => {
  const parzelle = rect(0, 0, 20, 20);

  it('is the green share of the parcel', () => {
    const g = gruenanteilDerParzelle(parzelle, [flaeche('gruen', rect(0, 0, 20, 10))]);
    assert.ok(g);
    assert.ok(Math.abs(g.anteil - 0.5) < 0.03, `anteil ${g.anteil}`);
    assert.ok(Math.abs(g.parzellenFlaecheM2 - 400) < 1e-9);
  });

  it('leaves out what the new building covers', () => {
    const g = gruenanteilDerParzelle(parzelle, [flaeche('gruen', rect(0, 0, 20, 20))], rect(0, 0, 10, 20));
    assert.ok(g);
    assert.ok(Math.abs(g.anteil - 0.5) < 0.03, `anteil ${g.anteil}`);
  });

  it('counts neither sealed areas nor buildings as green', () => {
    const g = gruenanteilDerParzelle(parzelle, [flaeche('befestigt', parzelle), flaeche('gebaeude', rect(0, 0, 5, 5))]);
    assert.ok(g);
    assert.equal(g.anteil, 0);
  });
});

describe('Abruf', () => {
  it('asks the layer around the points and parses the answer; an unreachable service is null', async () => {
    let url = '';
    const ok = (async (u: string) => {
      url = u;
      return { ok: true, json: async () => ({ features: [{ geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }, properties: { art: 'Gebäude', artzh: 'Gebäude Wohnen' } }] }) };
    }) as unknown as typeof fetch;
    const r = await fetchBodenbedeckung([[100, 200], [140, 260]], { fetchImpl: ok, noCache: true });
    assert.equal(r?.length, 1);
    assert.match(url, /bodenbedeckung_f/);
    assert.match(decodeURIComponent(url), /BBOX=70,170,170,290,/);
    const kaputt = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    assert.equal(await fetchBodenbedeckung([[0, 0], [1, 1]], { fetchImpl: kaputt, noCache: true }), null);
  });
});
