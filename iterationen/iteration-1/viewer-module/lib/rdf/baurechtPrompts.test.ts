/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTriplesPrompt } from './baurechtPrompts.js';
import { parseShapesAutoDetect, extractShapeThreshold, extractAuxiliaryInputData } from './shaclSerialize.js';

const ADRESSE = 'Im Boden 3, 8353 Elgg';

/** Fills every `<Zahl …>` placeholder like a bot answer would, with fixed numbers per kind. */
function fillPlaceholders(example: string): string {
  return example
    .replace(/<Zahl Vollgeschosse>/g, '3')
    .replace(/<Zahl Gebäudehöhe in m>/g, '15.5')
    .replace(/<Zahl Fassadenhöhe traufseitig in m>/g, '8.1')
    .replace(/<Zahl Ausnützungsziffer>/g, '0.4')
    .replace(/<Zahl Baumassenziffer in m³\/m²>/g, '2.3')
    .replace(/<Zahl grosser Grenzabstand in m>/g, '8')
    .replace(/<Zahl kleiner Grenzabstand in m>/g, '5')
    .replace(/<Zahl Grundstücksfläche in m²>/g, '466')
    .replace(/<true\/false>/g, 'false')
    .replace(/<Zonenbezeichnung>/g, 'W2/1.3')
    .replace(/<Artikel BZO \/ § PBG>/g, 'Art. 12 BZO');
}

/** The example block of the prompt: from the first `{` (JSON-LD) or `@prefix` (Turtle). */
function exampleOf(prompt: string, format: 'jsonld' | 'turtle'): string {
  const start = format === 'jsonld' ? prompt.indexOf('\n{\n') + 1 : prompt.indexOf('@prefix sh:');
  const end = prompt.lastIndexOf('\n\nFindest du die Adresse nicht');
  return prompt.slice(start, end);
}

for (const format of ['jsonld', 'turtle'] as const) {
  test(`the ${format} prompt asks for the Fassadenhöhe and its example parses with all six thresholds`, () => {
    const prompt = buildTriplesPrompt(ADRESSE, format);
    assert.match(prompt, /Fassadenhöhe/);
    assert.match(prompt, /§ 278 PBG/);
    assert.ok(prompt.includes('FassadenHoeheShape'));
    assert.ok(!prompt.includes('Giebel'));

    const ds = parseShapesAutoDetect(fillPlaceholders(exampleOf(prompt, format)));
    assert.equal(extractShapeThreshold(ds, 'VollgeschosszahlShape'), 3);
    assert.equal(extractShapeThreshold(ds, 'GesamtHoeheShape'), 15.5);
    assert.equal(extractShapeThreshold(ds, 'FassadenHoeheShape'), 8.1);
    assert.equal(extractShapeThreshold(ds, 'AusnuetzungszifferShape'), 0.4);
    assert.equal(extractShapeThreshold(ds, 'BaumassenzifferShape'), 2.3);
    assert.equal(extractShapeThreshold(ds, 'HauptwohnseiteShape'), 8);
    assert.equal(extractShapeThreshold(ds, 'AndereGebaeudeseiteShape'), 5);
    const aux = extractAuxiliaryInputData(ds);
    assert.equal(aux.grundstuecksflaeche, 466);
    assert.equal(aux.adresse, ADRESSE);
    assert.equal(aux.zone, 'W2/1.3');
    assert.equal(aux.rechtsgrundlage, 'Art. 12 BZO');
  });
}

test('the prompt no longer suggests using the Fassadenhöhe INSTEAD of the Gesamthöhe', () => {
  const prompt = buildTriplesPrompt(ADRESSE, 'jsonld');
  assert.ok(!prompt.includes('Fassadenhöhe statt Gesamthöhe'));
  assert.ok(!prompt.includes('Fassaden- oder Firsthöhe statt'));
});

test('the prompt asks for exactly one of Ausnützungsziffer / Baumassenziffer, whichever applies to the parcel', () => {
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt(ADRESSE, format);
    assert.match(prompt, /Art der Ausnützungsbeschränkung/);
    assert.match(prompt, /GENAU EINES der beiden Shapes/);
    assert.match(prompt, /entweder die Ausnützungsziffer .* ODER die Baumassenziffer/);
  }
});

test('the prompt no longer invents defaults or contradicts itself', () => {
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt(ADRESSE, format);
    assert.ok(!/6\.00 \/ 3\.00/.test(prompt), 'no invented Grenzabstand default');
    assert.ok(!/Kommentar ausserhalb/.test(prompt), 'no request for text outside the answer');
    assert.match(prompt, /Erfinde nichts/);
    assert.match(prompt, /§ 275 PBG/);
  }
});

test('the prompt makes the Untergeschoss flag default to false, resolves mixed zones by area share and asks for a final check', () => {
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt(ADRESSE, format);
    assert.match(prompt, /Standardwert ist false/);
    assert.match(prompt, /grössten Flächenanteil/);
    assert.match(prompt, /Kontrolle vor der Ausgabe/);
    assert.match(prompt, /Adresse nicht gefunden/);
    assert.ok(prompt.indexOf('Kontrolle vor der Ausgabe') < prompt.lastIndexOf('Gib ausser dem'));
  }
});

test('parcel identifiers are added to the prompt only when given, and never break the example', () => {
  const without = buildTriplesPrompt(ADRESSE, 'jsonld');
  assert.ok(!without.includes('Amtliche Vermessung'));
  const withParcel = buildTriplesPrompt(ADRESSE, 'jsonld', { nummer: '3052', egrid: 'CH367760408580', lv95: { e: 2694550.3, n: 1240111.5 } });
  assert.ok(
    withParcel.includes('Parzelle Nr. 3052, EGRID CH367760408580, Koordinaten LV95 (EPSG:2056) E 2694550.3 / N 1240111.5'),
  );
  assert.match(withParcel, /GENAU EINE Zone/);
  const ds = parseShapesAutoDetect(fillPlaceholders(exampleOf(withParcel, 'jsonld')));
  assert.equal(extractShapeThreshold(ds, 'VollgeschosszahlShape'), 3);
});

test('the political municipality is named when the address only carries an Ortsteil/Postort', () => {
  const ortsteil = buildTriplesPrompt('Bergholzweg 30, 8123 Ebmatingen', 'jsonld', { gemeinde: 'Maur' });
  assert.match(ortsteil, /Politische Gemeinde: Maur/);
  assert.match(ortsteil, /«Maur» als Ort/);
  const same = buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', { gemeinde: 'Elgg' });
  assert.ok(!same.includes('Politische Gemeinde'), 'no hint when the address already names the municipality');
  const ds = parseShapesAutoDetect(fillPlaceholders(exampleOf(ortsteil, 'jsonld')));
  assert.equal(extractShapeThreshold(ds, 'VollgeschosszahlShape'), 3);
});

test('the zones of the land-use plan are named in the prompt, with the rule for a split parcel', () => {
  const eins = buildTriplesPrompt(ADRESSE, 'jsonld', { zonen: [{ code: 'W40', bezeichnung: 'Wohnzone W 40', anteilProzent: 100 }] });
  assert.match(eins, /Zone laut kantonaler Nutzungsplanung \(GIS-ZH\): Wohnzone W 40 \(W40\) 100 %\./);
  assert.ok(!eins.includes('mehreren Zonen'));
  const zwei = buildTriplesPrompt(ADRESSE, 'jsonld', {
    zonen: [
      { code: 'WG3', bezeichnung: 'Wohnzone mit Gewerbeanteil WG3', anteilProzent: 52 },
      { code: 'K1', bezeichnung: 'Kernzone K1', anteilProzent: 48 },
    ],
  });
  assert.match(zwei, /WG3 52 %, Kernzone K1 48 %/);
  assert.match(zwei, /mehreren Zonen: massgebend ist die Zone mit dem grössten Flächenanteil/);
  const ds = parseShapesAutoDetect(fillPlaceholders(exampleOf(zwei, 'jsonld')));
  assert.equal(extractShapeThreshold(ds, 'VollgeschosszahlShape'), 3, 'the example stays parseable');
  assert.ok(!buildTriplesPrompt(ADRESSE, 'jsonld').includes('Nutzungsplanung'));
});

test('a zone sliver below 1 % is not named and does not turn the parcel into a split parcel', () => {
  const p = buildTriplesPrompt(ADRESSE, 'jsonld', {
    zonen: [
      { code: 'WG3', bezeichnung: 'Wohnzone G3', anteilProzent: 99.7 },
      { code: 'Lk', bezeichnung: 'Kantonale Landwirtschaftszone', anteilProzent: 0.3 },
    ],
  });
  assert.ok(p.includes('Wohnzone G3 (WG3) 100 %'));
  assert.ok(!p.includes('Landwirtschaftszone'));
  assert.ok(!p.includes('mehreren Zonen:'));
});
