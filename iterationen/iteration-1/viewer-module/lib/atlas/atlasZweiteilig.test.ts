/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAtlasZweiteilig, repariereJson, verbindeAntworten, type FetchEinzeln } from './atlasZweiteilig';
import { AtlasIvhbError } from './ivhbApi';
import { SHACL_NAMESPACES, shapesFromJsonLd } from '../rdf/shaclSerialize';
import { buildKlartextPruefPrompt, buildTriplesPrompt } from '../rdf/baurechtPrompts';

const KONTEXT = { sh: 'http://www.w3.org/ns/shacl#', ivhb: 'http://example.org/ivhb#' };
const shape = (id: string, wert: number) => ({
  '@id': `ivhb:${id}`,
  '@type': 'sh:NodeShape',
  'sh:property': { 'sh:path': 'ivhb:x', 'sh:maxInclusive': wert },
});
const dok = (...knoten: object[]) => JSON.stringify({ '@context': KONTEXT, '@graph': knoten });
const eingabe = (felder: Record<string, unknown>) => ({ '@id': 'ivhb:Eingabedaten', '@type': 'ivhb:Eingabedaten', ...felder });

describe('Antworten verbinden', () => {
  it('joins the shapes of both answers, and keeps the first one where both have the same', () => {
    const r = verbindeAntworten([dok(shape('A', 1), shape('B', 2)), dok(shape('B', 99), shape('C', 3))]);
    assert.ok(r);
    const graph = JSON.parse(r)['@graph'] as Array<Record<string, unknown>>;
    assert.deepEqual(graph.map((k) => k['@id']), ['ivhb:A', 'ivhb:B', 'ivhb:C']);
    assert.equal((graph[1]['sh:property'] as Record<string, unknown>)['sh:maxInclusive'], 2);
    assert.deepEqual(JSON.parse(r)['@context'], SHACL_NAMESPACES);
  });

  it('joins the Eingabedaten field by field: first value, reasons and legal bases added', () => {
    const r = verbindeAntworten([
      dok(eingabe({ 'ivhb:zone': 'WG3', 'ivhb:grundstuecksflaeche': 800, 'ivhb:ohneGrenzwert': 'Kniestock: nicht geregelt (Art. 5)', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
      dok(eingabe({ 'ivhb:zone': 'WG3 (anders)', 'ivhb:ohneGrenzwert': 'Gebäudeabstand: nicht gefunden', 'ivhb:rechtsgrundlage': 'Art. 9 BZO', 'ivhb:extra': 'x' })),
    ]);
    assert.ok(r);
    const e = (JSON.parse(r)['@graph'] as Array<Record<string, unknown>>).find((k) => k['@id'] === 'ivhb:Eingabedaten')!;
    assert.equal(e['ivhb:zone'], 'WG3');
    assert.equal(e['ivhb:grundstuecksflaeche'], 800);
    assert.equal(e['ivhb:ohneGrenzwert'], 'Kniestock: nicht geregelt (Art. 5); Gebäudeabstand: nicht gefunden');
    assert.equal(e['ivhb:rechtsgrundlage'], 'Art. 5 BZO; Art. 9 BZO');
    assert.equal(e['ivhb:extra'], 'x');
  });

  it('adds up the level notes and the special rules of both answers', () => {
    const r = verbindeAntworten([
      dok(eingabe({ 'ivhb:ebene': 'Kniestockhöhe: Kanton (§ 275 Abs. 2 PBG)' })),
      dok(eingabe({ 'ivhb:ebene': 'Gebäudeabstand: Kanton (§ 271 PBG)', 'ivhb:sondersachen': 'Attikazuschlag: +3.3 m (Art. 13)' })),
    ]);
    const e = (JSON.parse(r!)['@graph'] as Array<Record<string, unknown>>)[0];
    assert.equal(e['ivhb:ebene'], 'Kniestockhöhe: Kanton (§ 275 Abs. 2 PBG); Gebäudeabstand: Kanton (§ 271 PBG)');
    assert.equal(e['ivhb:sondersachen'], 'Attikazuschlag: +3.3 m (Art. 13)');
  });

  it('does not repeat a reason that stands already, and fills an empty field from the other answer', () => {
    const r = verbindeAntworten([
      dok(eingabe({ 'ivhb:ohneGrenzwert': '', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
      dok(eingabe({ 'ivhb:ohneGrenzwert': 'ÜZ: nicht geregelt', 'ivhb:rechtsgrundlage': 'Art. 5 BZO' })),
    ]);
    const e = (JSON.parse(r!)['@graph'] as Array<Record<string, unknown>>)[0];
    assert.equal(e['ivhb:ohneGrenzwert'], 'ÜZ: nicht geregelt');
    assert.equal(e['ivhb:rechtsgrundlage'], 'Art. 5 BZO');
  });

  it('treats a node with or without the ivhb: prefix as the same', () => {
    const r = verbindeAntworten([dok({ '@id': 'Eingabedaten', 'ivhb:zone': 'K1' }), dok(eingabe({ 'ivhb:zone': 'W2' }))]);
    assert.equal((JSON.parse(r!)['@graph'] as unknown[]).length, 1);
  });

  it('gives up where an answer is no JSON-LD graph', () => {
    assert.equal(verbindeAntworten([dok(shape('A', 1)), 'kein json']), undefined);
    assert.equal(verbindeAntworten([dok(shape('A', 1)), '{"foo":1}']), undefined);
  });
});

describe('Kontext der Antwort', () => {
  const mitKontext = (kontext: unknown, ...knoten: object[]) => JSON.stringify({ ...(kontext === undefined ? {} : { '@context': kontext }), '@graph': knoten });
  const falsch = { ...KONTEXT, xsd: 'http://www.w3.org/XMLSchema#', ex: 'http://example.org/x#' };

  it('outputs the app context, whatever the answers carry (wrong xsd, unknown prefix, none)', () => {
    const r = verbindeAntworten([mitKontext(falsch, shape('A', 1)), mitKontext(undefined, shape('B', 2))]);
    assert.deepEqual(JSON.parse(r!)['@context'], SHACL_NAMESPACES);
    const nur = verbindeAntworten([mitKontext(undefined, shape('A', 1))]);
    assert.deepEqual(JSON.parse(nur!)['@context'], SHACL_NAMESPACES);
  });

  it('reads the same triples with a wrong xsd or an unknown prefix in the answer as without a context', () => {
    const knoten = { ...shape('A', 1), 'sh:targetClass': 'ivhb:Gebaeude', 'ivhb:ex': 'ex:Q' };
    const a = [...shapesFromJsonLd(mitKontext(falsch, knoten))].filter((q) => q.object.termType !== 'BlankNode' && q.subject.termType !== 'BlankNode').map((q) => q.object.value).sort();
    const b = [...shapesFromJsonLd(mitKontext(undefined, knoten))].filter((q) => q.object.termType !== 'BlankNode' && q.subject.termType !== 'BlankNode').map((q) => q.object.value).sort();
    assert.deepEqual(a, b);
    assert.ok(a.includes('http://example.org/ivhb#Gebaeude'));
  });

  it('says a differing or unknown prefix in the hinweise, and says nothing for a missing or matching context', async () => {
    const ant = (j: string) => ({ address: '', modus: 'prompt' as const, jsonLd: j, durationMs: 5 });
    const lauf = (j1: string, j2: string) => fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, async (_a, o) => ant(o?.prompt === 'eins' ? j1 : j2));
    const r = await lauf(mitKontext(KONTEXT, shape('A', 1)), mitKontext(falsch, shape('B', 2)));
    assert.equal(r.hinweise.length, 2);
    assert.match(r.hinweise[0], /Teil 2: Präfix «xsd»/);
    assert.match(r.hinweise[1], /Teil 2: Unbekanntes Präfix «ex»/);
    const still = await lauf(mitKontext(undefined, shape('A', 1)), mitKontext(KONTEXT, shape('B', 2)));
    assert.deepEqual(still.hinweise, []);
  });
});

describe('JSON reparieren', () => {
  const ok = '{"@context":{"a":"b"},"@graph":[{"@id":"ivhb:Eingabedaten","ivhb:zone":"K2B (100 %)"}]}';

  it('leaves a valid answer as it is', () => {
    assert.equal(repariereJson(ok), ok);
  });

  it('drops a closing bracket too many at the end (the slip of a real answer)', () => {
    const kaputt = '{"@context":{"a":"b"},"@graph":[{"@id":"ivhb:Eingabedaten","ivhb:zone":"K2B (100 %)"}}]}';
    assert.equal(repariereJson(kaputt), ok);
  });

  it('drops text after the closed document', () => {
    assert.equal(repariereJson(`${ok}}`), ok);
    assert.equal(repariereJson(`${ok}]}`), ok);
  });

  it('puts in a closing bracket that is missing at the end', () => {
    const kaputt = '{"@context":{"a":"b"},"@graph":[{"@id":"ivhb:Eingabedaten","ivhb:zone":"K2B (100 %)"}';
    assert.equal(repariereJson(kaputt), ok);
  });

  it('does not take brackets inside a string for structure', () => {
    const mit = '{"@graph":[{"@id":"x","ivhb:ohneGrenzwert":"Kniestock: nicht geregelt (Art. 4 {Abs. 12}; ]"}]}';
    assert.equal(repariereJson(mit), mit);
    assert.equal(repariereJson(`${mit}}`), mit);
  });

  it('gives up on what is not a slip of closing brackets', () => {
    assert.equal(repariereJson('Entschuldigung, das weiss ich nicht.'), undefined);
    assert.equal(repariereJson('{"a": "nicht beendet'), undefined);
    assert.equal(repariereJson('{"a": nope}'), undefined);
  });
});

describe('Abruf in zwei Teilen', () => {
  const antwort0 = (jsonLd: string) => ({ address: '', modus: 'prompt' as const, jsonLd, durationMs: 5 });

  it('repairs a bracket slip in the second answer instead of losing the part, and says so', async () => {
    const heil2 = dok(shape('B', 2));
    const kaputt2 = heil2.slice(0, -2) + '}]}'; // one closing brace too many before «]}»
    const einzeln: FetchEinzeln = async (_a, o) => antwort0(o?.prompt === 'eins' ? dok(shape('A', 1)) : kaputt2);
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln);
    assert.equal(r.vollstaendig, true);
    assert.deepEqual(r.warnungen, []);
    assert.equal(r.hinweise.length, 1);
    assert.match(r.hinweise[0], /Teil 2/);
    assert.equal((JSON.parse(r.jsonLd)['@graph'] as unknown[]).length, 2);
  });

  const antwort = (jsonLd: string) => ({ address: '', modus: 'prompt' as const, jsonLd, durationMs: 5, promptVersion: 'v1', requestId: 'r1' });

  it('asks every prompt, joins the answers and reports nothing missing', async () => {
    const gesehen: string[] = [];
    const einzeln: FetchEinzeln = async (_a, o) => {
      gesehen.push(o?.prompt ?? '');
      return antwort(o?.prompt === 'eins' ? dok(shape('A', 1)) : dok(shape('B', 2)));
    };
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], { egrid: 'CH123456789012' }, einzeln);
    assert.deepEqual(gesehen.sort(), ['eins', 'zwei']);
    assert.equal(r.vollstaendig, true);
    assert.deepEqual(r.warnungen, []);
    assert.equal((JSON.parse(r.jsonLd)['@graph'] as unknown[]).length, 2);
  });

  it('a failing second request costs only its limits, with a note', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'zwei') throw new AtlasIvhbError('timeout', 'Zeitlimit');
      return antwort(dok(shape('A', 1)));
    };
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln);
    assert.equal(r.vollstaendig, false);
    assert.equal(r.warnungen.length, 1);
    assert.match(r.warnungen[0], /Teil 2/);
    assert.equal((JSON.parse(r.jsonLd)['@graph'] as unknown[]).length, 1);
  });

  it('a failing first request fails the query', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'eins') throw new AtlasIvhbError('unauthorized', 'Key falsch');
      return antwort(dok(shape('B', 2)));
    };
    await assert.rejects(fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln), /Key falsch/);
  });

  it('a second answer that is no JSON-LD leaves the first as it is, with a note', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => antwort(o?.prompt === 'eins' ? dok(shape('A', 1)) : 'Entschuldigung, das weiss ich nicht.');
    const r = await fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln);
    assert.equal(r.vollstaendig, false);
    assert.match(r.warnungen[0], /nicht mit der ersten verbinden/);
    assert.equal(r.jsonLd, dok(shape('A', 1)));
  });

  it('a cancelled second request cancels the query', async () => {
    const einzeln: FetchEinzeln = async (_a, o) => {
      if (o?.prompt === 'zwei') throw new AtlasIvhbError('cancelled', 'abgebrochen');
      return antwort(dok(shape('A', 1)));
    };
    await assert.rejects(fetchAtlasZweiteilig('', ['eins', 'zwei'], {}, einzeln), /abgebrochen/);
  });
});

describe('Prompts in zwei Teilen', () => {
  const parzelle = {
    nummer: '3052',
    egrid: 'CH367760408580',
    lv95: { e: 2700000.1, n: 1260000.2 },
    gemeinde: 'Elgg',
    zonen: [{ code: 'WG3', bezeichnung: 'Wohnzone mit Gewerbeerleichterung WG3', anteilProzent: 100 }],
  };
  const teile = ([1, 2] as const).map((t) => buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle, t));

  it('each part stays under the message limit of the chat', () => {
    for (const t of teile) assert.ok(t.length < 9800, `Prompt ${t.length} Zeichen`);
  });

  it('and so does each part with the longest realistic parcel information (three zones)', () => {
    const lang = {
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
    for (const t of [1, 2] as const) {
      const p = buildTriplesPrompt('Schäppi-Naef-Strasse 17, 8942 Oberrieden ZH', 'jsonld', lang, t);
      assert.ok(p.length < 9800, `Teil ${t}: ${p.length} Zeichen`);
    }
    assert.ok(buildKlartextPruefPrompt('Schäppi-Naef-Strasse 17, 8942 Oberrieden ZH', lang).length < 9800);
  });

  it('the fallback to canton and Bund has its limits: no other term, no cap, no fire protection, no other quantity', () => {
    for (const t of teile) {
      assert.match(t, /KEIN Fallback bei «anderer Begriff»|KEIN Fallback, wenn die BZO ein anderes Mass/);
      assert.match(t, /KEIN Ersatzwert: Fassadenhöhe und Gesamthöhe \(die 25 m aus § 279 Abs\. 1 PBG sind die Hochhausgrenze/);
      assert.match(t, /Brandschutz/);
      assert.match(t, /Kleinbauten statt Gebäudeabstand/);
    }
    const k = buildKlartextPruefPrompt('Im Boden 3, 8353 Elgg', parzelle);
    assert.match(k, /KEIN Fallback, wenn die BZO ein anderes Mass für die Grösse nennt/);
    assert.match(k, /Brandschutz/);
  });

  it('no prompt tells «only name it if the BZO itself …»: that would contradict the order municipality, canton, Bund', () => {
    const alle = buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle);
    for (const t of [...teile, alle]) {
      assert.doesNotMatch(t, /Nur nennen, wenn die BZO selbst/);
      assert.doesNotMatch(t, /sonst weglassen\.\s*(\n|$)/, 'the omit hint of a term is gone');
    }
    for (const t of teile) assert.match(t, /«nicht gefunden» erst, wenn BZO, Kanton und Bund nichts vorschreiben/);
  });

  it('a source is an article, never «Geodaten»; and the answer checks canton and Bund before it leaves a quantity out', () => {
    for (const t of teile) {
      assert.match(t, /Artikel oder Paragraph, nie «Geodaten», «GIS» oder «Zonenparameter»/);
      assert.match(t, /für jede weggelassene Grösse hast du BZO, Kanton und Bund geprüft/);
    }
    assert.match(buildKlartextPruefPrompt('Im Boden 3, 8353 Elgg', parzelle), /nie «Geodaten», «GIS-Daten» oder «Zonenparameter»/);
  });

  it('the second part asks the gable-side Fassadenhöhe of the BZO as its own quantity', () => {
    assert.match(teile[1], /Maximale Fassadenhöhe giebelseitig/);
    assert.match(teile[1], /GiebelFassadenHoeheShape \| ivhb:Gebaeude \| ivhb:giebelFassadenHoehe \| maxInclusive/);
    assert.doesNotMatch(teile[0], /giebelFassadenHoehe/);
  });

  it('the checks are numbered one after the other, with or without the density rule', () => {
    assert.match(teile[0], /Kontrolle vor der Ausgabe: \(1\) höchstens eines.*\(2\) kein Shape.*\(3\) für jede weggelassene.*\(4\) gültige Syntax/s);
    assert.match(teile[1], /Kontrolle vor der Ausgabe: \(1\) kein Shape.*\(2\) für jede weggelassene.*\(3\) gültige Syntax/s);
  });

  it('the base measure is the rule of the normal construction; special rules go to «sondersachen», combined limits too', () => {
    for (const t of teile) assert.match(t, /Grundmass der Regelbauweise/);
    assert.match(teile[1], /Sonderbauvorschriften und Gebiete mit eigenem Mass/);
    assert.match(teile[1], /nie als Shape mit 0/);
    assert.match(teile[1], /Dach- und Attikageschosse gemeinsam: höchstens 1/);
    assert.match(teile[1], /gehe die Themen der Reihe nach durch/);
    const k = buildKlartextPruefPrompt('Im Boden 3, 8353 Elgg', parzelle);
    assert.match(k, /Sonderbauvorschriften und Gebiete oder Ortsteile mit eigenem Mass/);
    assert.match(k, /anderer Begriff: gemeinsam <Zahl>/);
  });

  it('the first part asks the core limits and the second the rest, nothing twice', () => {
    const [eins, zwei] = teile;
    for (const s of ['VollgeschosszahlShape', 'GesamtHoeheShape', 'FassadenHoeheShape', 'AusnuetzungszifferShape', 'BaumassenzifferShape', 'HauptwohnseiteShape', 'AndereGebaeudeseiteShape']) {
      // whole names: «GiebelFassadenHoeheShape» (part 2) contains «FassadenHoeheShape» (part 1)
      const name = new RegExp(`(?<![A-Za-z])${s}`);
      assert.match(eins, name);
      assert.doesNotMatch(zwei, name, `${s} gehört nur in Teil 1`);
    }
    for (const s of ['KniestockHoeheShape', 'GebaeudeLaengeShape', 'GebaeudeBreiteShape', 'DachgeschosszahlShape', 'UeberbauungszifferShape', 'GebaeudeabstandShape', 'GruenflaechenzifferShape', 'KleinbauteGrenzabstandShape', 'GiebelFassadenHoeheShape']) {
      const name = new RegExp(`(?<![A-Za-z])${s}`);
      assert.match(zwei, name);
      assert.doesNotMatch(eins, name, `${s} gehört nur in Teil 2`);
    }
    assert.match(zwei, /Mindest-Gebäudeabstand/);
    assert.match(zwei, /Mindest-Grünflächenziffer/);
  });

  it('both parts name the parcel and pin the zone, so the answers fit together', () => {
    for (const t of teile) {
      assert.match(t, /CH367760408580/);
      assert.match(t, /Verwende die Werte dieser Zone/);
    }
  });

  it('the second part asks for no plot area and no Ausnützung, the first does', () => {
    assert.match(teile[0], /ivhb:grundstuecksflaeche/);
    assert.match(teile[0], /GENAU EINES/);
    assert.doesNotMatch(teile[1], /ivhb:grundstuecksflaeche/);
    assert.doesNotMatch(teile[1], /GENAU EINES/);
  });

  it('every prompt states the order municipality, canton, Bund with an article, and asks for the level', () => {
    for (const t of teile) {
      assert.match(t, /Rangfolge, bei jeder Grösse einzeln: 1\. BZO der Gemeinde\. 2\. Dann immer ausdrücklich das kantonale Recht.*Ausnützungs- und Baumassenziffer.*3\. Dann das Bundesrecht/s);
      assert.match(t, /[Ii]mmer mit Fundstelle/);
      assert.match(t, /"ivhb:ebene"/);
    }
    // the short single prompt for pasting by hand says the same in fewer words
    const alle = buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle);
    assert.match(alle, /Rangfolge, bei jeder Grösse einzeln: 1\. BZO der Gemeinde, 2\. dann ausdrücklich PBG\/ABV.*3\. Bundesrecht; immer mit Fundstelle/);
    assert.match(alle, /"ivhb:ebene"/);
    // the old rule that the canton is left to the app is gone
    for (const t of teile) assert.doesNotMatch(t, /die App kennt sie/);
  });

  it('only the second part asks for the special rules, with the topics that matter for the checks', () => {
    assert.doesNotMatch(teile[0], /sondersachen/);
    assert.match(teile[1], /"ivhb:sondersachen"/);
    for (const s of ['Attikazuschlag', 'Mehrlängenzuschlag', 'Arealüberbauung', 'Giebelseite', 'Kleinbauten und Anbauten', 'Wintergärten']) assert.match(teile[1], new RegExp(s));
  });

  it('the plain-language check names the level of each value and of each special rule', () => {
    const k = buildKlartextPruefPrompt('Im Boden 3, 8353 Elgg', parzelle);
    assert.match(k, /RANGFOLGE für jede Grösse und jede Sonderregel, einzeln: 1\. die BZO der Gemeinde; 2\. dann immer ausdrücklich das kantonale Recht/);
    assert.match(k, /<Ebene: Gemeinde, Kanton oder Bund>/g);
    assert.equal((k.match(/<Ebene: Gemeinde, Kanton oder Bund>/g) ?? []).length, 2, 'one for the quantities, one for the special rules');
  });

  it('the plain-language check asks the same quantities, fits the message limit and is no graph', () => {
    const k = buildKlartextPruefPrompt('Im Boden 3, 8353 Elgg', parzelle);
    assert.ok(k.length < 9800, `Prompt ${k.length} Zeichen`);
    for (const s of ['Vollgeschosse', 'Gesamthöhe', 'Fassadenhöhe traufseitig', 'Fassadenhöhe giebelseitig', 'Ausnützungsziffer', 'Baumassenziffer', 'Überbauungsziffer', 'Grünflächenziffer', 'Gebäudeabstand', 'Grosser Grenzabstand', 'Kleiner Grenzabstand', 'Grenzabstand Kleinbauten und Anbauten', 'Gebäudelänge', 'Gebäudebreite', 'Kniestockhöhe', 'Dachgeschosse', 'Attikageschosse', 'Anrechenbare Untergeschosse']) {
      assert.match(k, new RegExp(`\\d+\\. ${s}`), `${s} fehlt`);
    }
    assert.match(k, /CH367760408580/);
    assert.match(k, /Verwende die Werte dieser Zone/);
    assert.match(k, /ohne JSON/);
    assert.doesNotMatch(k, /sh:NodeShape|@graph|ivhb:/);
    assert.match(k, /Sondersachen/);
    assert.match(k, /Arealüberbauung/);
    assert.match(k, /Mehrlängenzuschlag/);
  });

  it('the single prompt for pasting by hand is unchanged by the new shapes', () => {
    const alle = buildTriplesPrompt('Im Boden 3, 8353 Elgg', 'jsonld', parzelle);
    assert.ok(alle.length < 9800, `Prompt ${alle.length} Zeichen`);
    assert.doesNotMatch(alle, /GebaeudeabstandShape/);
    assert.doesNotMatch(alle, /GruenflaechenzifferShape/);
    assert.doesNotMatch(alle, /KleinbauteGrenzabstandShape/);
    assert.match(alle, /UeberbauungszifferShape/);
  });
});
