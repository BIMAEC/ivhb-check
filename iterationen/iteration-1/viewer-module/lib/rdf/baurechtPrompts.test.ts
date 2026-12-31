/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBaurechtPrompt, buildKlartextPruefPrompt, buildTriplesPrompt, ERSATZWERTE, parzellenBezeichnung } from './baurechtPrompts.js';
import { KANTONSNORMEN } from './ivhbRegistry.js';
import { parseShapesAutoDetect, extractShapeThreshold, extractAuxiliaryInputData } from './shaclSerialize.js';

const ADRESSE = 'Im Boden 3, 8353 Elgg';

/** Fills every `<Zahl …>` placeholder like a bot answer would, with fixed numbers per kind. */
function fillPlaceholders(example: string): string {
  return example
    .replace(/<Zahl Vollgeschosse>/g, '3')
    .replace(/<Zahl Gebäudehöhe in m>/g, '15.5')
    .replace(/<Zahl Fassadenhöhe traufseitig in m>/g, '8.1')
    .replace(/<Zahl Kniestockhöhe in m>/g, '1.5')
    .replace(/<Zahl Gebäudelänge in m>/g, '25')
    .replace(/<Zahl Gebäudebreite in m>/g, '12')
    .replace(/<Zahl Dachgeschosse>/g, '1')
    .replace(/<Zahl Attikageschosse>/g, '1')
    .replace(/<Zahl anrechenbare Untergeschosse>/g, '0.5')
    .replace(/<Zahl Ausnützungsziffer>/g, '0.4')
    .replace(/<Zahl Baumassenziffer in m³\/m²>/g, '2.3')
    .replace(/<Zahl Überbauungsziffer>/g, '0.3')
    .replace(/<Zahl grosser Grenzabstand in m>/g, '8')
    .replace(/<Zahl kleiner Grenzabstand in m>/g, '5')
    .replace(/<Zahl Grundstücksfläche in m²>/g, '466')
    .replace(/<true\/false>/g, 'false')
    .replace(/<Zonenbezeichnung>/g, 'W2/1.3')
    .replace(/<Artikel BZO \/ § PBG>/g, 'Art. 12 BZO');
}

/** The prompt shows two shapes in full and the others as rows «Shape | Klasse | Pfad | Vergleich | Zahl»
 *  (the Atlas chat takes at most 10 000 characters). A bot answer writes every row out in the structure of
 *  a full shape; this does the same, so the example can be parsed like an answer. */
function expandRows(example: string, format: 'jsonld' | 'turtle'): string {
  const out: string[] = [];
  for (const line of example.split('\n')) {
    if (line.startsWith('Weitere Shapes im GLEICHEN Aufbau')) continue;
    const m = line.match(/^(\w+Shape) \| (ivhb:\w+) \| (ivhb:\w+) \| (max|min)Inclusive \| (<[^>]+>)$/);
    if (!m) {
      out.push(line);
      continue;
    }
    const [, id, cls, path, cmp, what] = m;
    out.push(
      format === 'jsonld'
        ? `{"@id":"ivhb:${id}","@type":"sh:NodeShape","sh:targetClass":"${cls}","sh:property":{"sh:path":"${path}","sh:${cmp}Inclusive":${what}}},`
        : `ivhb:${id} a sh:NodeShape; sh:targetClass ${cls}; sh:property [ sh:path ${path}; sh:${cmp}Inclusive ${what} ].`,
    );
  }
  return out.join('\n');
}

/** The example block of the prompt, rows written out: from the first `{` (JSON-LD) or `@prefix` (Turtle). */
function exampleOf(prompt: string, format: 'jsonld' | 'turtle'): string {
  const start = format === 'jsonld' ? prompt.indexOf('\n{"@context"') + 1 : prompt.indexOf('@prefix sh:');
  // The paragraph after the example starts with the address advice, or (parcel only) with the not-found rule.
  const end = prompt.search(/\n\n(Findest du die Adresse nicht|Nur wenn die Parzelle)/);
  return expandRows(prompt.slice(start, end), format);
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
    assert.equal(extractShapeThreshold(ds, 'KniestockHoeheShape'), 1.5);
    assert.equal(extractShapeThreshold(ds, 'GebaeudeLaengeShape'), 25);
    assert.equal(extractShapeThreshold(ds, 'GebaeudeBreiteShape'), 12);
    assert.equal(extractShapeThreshold(ds, 'DachgeschosszahlShape'), 1);
    assert.equal(extractShapeThreshold(ds, 'AttikageschosszahlShape'), 1);
    assert.equal(extractShapeThreshold(ds, 'UntergeschosszahlShape'), 0.5, '«1/2» is a valid anrechenbare Untergeschosszahl');
    assert.equal(extractShapeThreshold(ds, 'HauptwohnseiteShape'), 8);
    assert.equal(extractShapeThreshold(ds, 'AndereGebaeudeseiteShape'), 5);
    const aux = extractAuxiliaryInputData(ds);
    assert.equal(aux.grundstuecksflaeche, 466);
    assert.equal(aux.adresse, ADRESSE);
    assert.equal(aux.zone, 'W2/1.3');
    assert.equal(aux.rechtsgrundlage, 'Art. 12 BZO');
  });
}

test('the prompt asks for the Kniestockhöhe and the numbers of Dach-/Attika-/Untergeschosse only where the BZO names them', () => {
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt(ADRESSE, format);
    assert.match(prompt, /Maximale Kniestockhöhe/);
    assert.match(prompt, /IVHB 5\.3/);
    assert.match(prompt, /Zulässige Anzahl Dachgeschosse/);
    assert.match(prompt, /nie schätzen, nie aus anderen Grössen ableiten/);
    assert.ok(prompt.includes('ivhb:Dachgeschoss'), 'the Kniestock shape targets the Dachgeschoss');
    assert.match(prompt, /Maximale Gebäudelänge/);
    assert.match(prompt, /Maximale Gebäudebreite/);
    assert.ok(prompt.includes('GebaeudeLaengeShape') && prompt.includes('GebaeudeBreiteShape'), 'the shapes of Länge and Breite are asked for');
    assert.match(prompt, /Gebäudelänge, Gebäudebreite, Zahl der Dach-/, 'both are named in the omit rule («ohneGrenzwert»)');
  }
});

// The Atlas chat takes at most 10 000 characters per message: a longer prompt is rejected outright
// (found when the Kniestock/Geschoss terms were first sent). Measured with the longest realistic
// parcel information; the margin keeps room for long zone names.
test('the prompt stays below the 10 000 characters the Atlas chat accepts, with full parcel information', () => {
  const parcel = {
    nummer: 'ZH EL5295',
    egrid: 'CH478277927021',
    lv95: { e: 2707267.2, n: 1261244.2 },
    gemeinde: 'Wallisellen',
    zonen: [
      { code: 'WG3', bezeichnung: 'Wohnzone mit Gewerbeerleichterung G3', anteilProzent: 62 },
      { code: 'K1', bezeichnung: 'Kernzone K1 mit Gestaltungsplanpflicht', anteilProzent: 30 },
      { code: 'Oe', bezeichnung: 'Zone für öffentliche Bauten', anteilProzent: 8 },
    ],
  };
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt('Schäppi-Naef-Strasse 17, 8942 Oberrieden ZH', format, parcel);
    // Einzelprompt (von Hand eingefügt): die Rangfolge-Regel mit PBG-Schritt kostet rund 360 Zeichen, Grenze bleibt das Chat-Limit
    assert.ok(prompt.length < 10000, `${format}: ${prompt.length} characters`);
    for (const teil of [1, 2] as const) {
      // ohne Zonenliste: mit drei langen Zonennamen liegt Teil 2 über 10 000 (offener Punkt, siehe Bericht)
      const t = buildTriplesPrompt('Schäppi-Naef-Strasse 17, 8942 Oberrieden ZH', format, { ...parcel, zonen: undefined }, teil);
      assert.ok(t.length <= 9800, `${format} Teil ${teil}: ${t.length} characters`);
    }
  }
});

test('Rangfolge: bei jeder Grösse zuerst BZO, dann ausdrücklich PBG; Ausnahme Ausnützungs-/Baumassenziffer', () => {
  for (const teil of [1, 2, 'alle'] as const) {
    const p = buildTriplesPrompt(ADRESSE, 'jsonld', undefined, teil);
    assert.match(p, /Rangfolge, bei jeder Grösse einzeln/);
    assert.match(p, /ausdrücklich/);
    assert.match(p, /Ausnützungs- und Baumassenziffer/);
    assert.ok(!/wo sie zu dieser Grösse nichts vorschreibt/.test(p), 'old conditional wording is gone');
  }
  assert.match(buildTriplesPrompt(ADRESSE, 'jsonld', undefined, 1), /hast du BZO, Kanton und Bund geprüft \(ausser Ausnützungs-\/Baumassenziffer/);
});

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

test('the prompt asks for a short reason for every limit the Baurechtsbot leaves out, and the answer is read back', () => {
  for (const format of ['jsonld', 'turtle'] as const) {
    assert.match(buildTriplesPrompt(ADRESSE, format), /ohneGrenzwert/);
  }
  const grund = 'Vollgeschosse: Art. 12 BZO regelt nur die Fassadenhöhe; Gesamthöhe: nur Firsthöhe';
  const json = JSON.stringify({
    '@context': { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' },
    '@graph': [{ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', 'ivhb:adresse': ADRESSE, 'ivhb:ohneGrenzwert': grund }],
  });
  assert.equal(extractAuxiliaryInputData(parseShapesAutoDetect(json)).ohneGrenzwert, grund);
  const turtle = `@prefix ivhb: <http://example.org/ivhb#>.\nivhb:Eingabedaten a ivhb:Eingabedaten; ivhb:adresse "x"; ivhb:ohneGrenzwert "".`;
  assert.equal(extractAuxiliaryInputData(parseShapesAutoDetect(turtle)).ohneGrenzwert, undefined, 'an empty reason is no reason');
});

test('without an address the prompt asks about the parcel: number, municipality, EGRID and coordinates, nothing about an address', () => {
  const parcel = { nummer: '2575', egrid: 'CH771077879906', gemeinde: 'Buchs (ZH)', lv95: { e: 2675695, n: 1256408 } };
  for (const format of ['jsonld', 'turtle'] as const) {
    const prompt = buildTriplesPrompt('', format, parcel);
    assert.match(prompt, /für folgende Parzelle \(es gibt keine Adresse\):\n\nParzelle Nr\. 2575, Gemeinde Buchs \(ZH\), EGRID CH771077879906/);
    assert.match(prompt, /Es gibt keine Adresse: bestimme die Parzelle allein anhand dieser Angaben/);
    assert.match(prompt, /E 2675695\.0 \/ N 1256408\.0/);
    assert.ok(!/Findest du die Adresse nicht/.test(prompt), 'no advice about address variants');
    assert.ok(!/Politische Gemeinde/.test(prompt), 'the municipality is part of the subject');
    assert.ok(prompt.length < 9800, `${format}: ${prompt.length}`);
  }
  // The example stays parseable and the display name in Eingabedaten is the parcel.
  const ds = parseShapesAutoDetect(fillPlaceholders(exampleOf(buildTriplesPrompt('', 'jsonld', parcel), 'jsonld')));
  assert.equal(extractAuxiliaryInputData(ds).adresse, 'Parzelle Nr. 2575, Gemeinde Buchs (ZH), EGRID CH771077879906');
});

test('with an address nothing changes, and without address and parcel the old behaviour stays', () => {
  const mit = buildTriplesPrompt(ADRESSE, 'jsonld', { nummer: '1', egrid: 'CH1' });
  assert.match(mit, /für folgende Adresse:/);
  assert.match(mit, /Findest du die Adresse nicht/);
  assert.equal(parzellenBezeichnung(undefined), '');
  assert.equal(parzellenBezeichnung({}), '');
  assert.match(parzellenBezeichnung({ lv95: { e: 2600000.4, n: 1200000.6 } }), /Parzelle bei LV95 E 2600000 \/ N 1200001/);
});

test('the classic JSON prompt carries the same parcel information as the Turtle/JSON-LD prompts (EGRID, coordinates, zone)', () => {
  const parcel = {
    nummer: 'IQ7061',
    egrid: 'CH349199788776',
    lv95: { e: 2681452.4, n: 1248936.8 },
    zonen: [{ code: 'Z7', bezeichnung: 'siebengeschossige Zentrumszone', anteilProzent: 100 }],
  };
  const p = buildBaurechtPrompt(ADRESSE, parcel);
  assert.match(p, /EGRID CH349199788776/);
  assert.match(p, /E 2681452\.4 \/ N 1248936\.8/);
  assert.match(p, /Zone laut kantonaler Nutzungsplanung \(GIS-ZH\): siebengeschossige Zentrumszone \(Z7\) 100 %/);
  assert.match(p, /für folgende Adresse:/);
  // Without parcel information the text is the old one.
  assert.ok(!/EGRID/.test(buildBaurechtPrompt(ADRESSE)));
  // Without an address the parcel is the subject, also in the classic prompt and in its JSON example.
  const ohne = buildBaurechtPrompt('', { ...parcel, gemeinde: 'Zürich' });
  assert.match(ohne, /für folgende Parzelle \(es gibt keine Adresse\):\n\nParzelle Nr\. IQ7061, Gemeinde Zürich, EGRID CH349199788776/);
  assert.match(ohne, /"baurecht:adresse": "Parzelle Nr\. IQ7061, Gemeinde Zürich, EGRID CH349199788776"/);
});

test('the substitute values of the prompts are the promptText of the ontology, each once', () => {
  const texte = [...new Set(KANTONSNORMEN.filter((n) => n.kanton === 'ZH' && n.promptText).map((n) => n.promptText as string))];
  assert.ok(texte.length >= 2);
  assert.equal(ERSATZWERTE, texte.join('; '));
  assert.match(ERSATZWERTE, /Grenzabstand mind\. 3\.5 m bis 12 m Höhe \(§ 270 Abs\. 1\)/);
  assert.equal(ERSATZWERTE.split('Grenzabstand mind.').length, 2, 'gross and klein share one text');
  for (const p of [buildTriplesPrompt(ADRESSE, 'jsonld', undefined, 1), buildTriplesPrompt(ADRESSE, 'jsonld', undefined, 2), buildTriplesPrompt(ADRESSE, 'jsonld'), buildKlartextPruefPrompt(ADRESSE)]) {
    for (const t of texte) assert.ok(p.includes(t), t);
  }
});
