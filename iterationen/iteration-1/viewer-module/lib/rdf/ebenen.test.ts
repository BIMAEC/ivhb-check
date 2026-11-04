/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ebeneText, parseEbenen, parseSondersachen, trenneEintraege } from './ebenen';
import { parseOhneGrenzwert } from './ohneGrenzwert';

describe('Ebene eines Grenzwerts', () => {
  it('reads level and article per quantity', () => {
    const e = parseEbenen('Kniestockhöhe: Kanton (§ 275 Abs. 2 PBG); Grosser Grenzabstand: Kanton (§ 270 PBG); Gebäudeabstand: Bund (Art. 3 RPG)');
    assert.deepEqual(e.kniestockHoehe, { ebene: 'Kanton', fundstelle: '§ 275 Abs. 2 PBG' });
    assert.deepEqual(e.grenzAbstandHauptwohnseite, { ebene: 'Kanton', fundstelle: '§ 270 PBG' });
    assert.equal(e.grenzAbstandAndereSeite, undefined, 'only the large Grenzabstand was named');
    assert.equal(e.gebaeudeAbstand?.ebene, 'Bund');
  });

  it('keeps an article list with a semicolon together', () => {
    assert.deepEqual(trenneEintraege('A: Kanton (§ 1; § 2); B: Bund (Art. 3)'), ['A: Kanton (§ 1; § 2)', 'B: Bund (Art. 3)']);
    assert.equal(parseEbenen('Kniestockhöhe: Kanton (§ 275 Abs. 2 PBG; § 2a ABV)').kniestockHoehe?.fundstelle, '§ 275 Abs. 2 PBG; § 2a ABV');
  });

  it('a level without brackets or in other case still counts, a nonsense level does not', () => {
    assert.equal(parseEbenen('Gesamthöhe: kanton § 281 PBG').gesamtHoehe?.fundstelle, '§ 281 PBG');
    assert.deepEqual(parseEbenen('Gesamthöhe: Gerüchteküche'), {});
    assert.deepEqual(parseEbenen('Unbekannte Grösse: Kanton (§ 1)'), {});
    assert.deepEqual(parseEbenen(undefined), {});
  });

  it('the Grenzabstand of Kleinbauten is no Grenzabstand of the main building', () => {
    assert.deepEqual(parseEbenen('Grenzabstand Kleinbauten und Anbauten: Kanton (§ 269 PBG)'), {});
    assert.deepEqual(parseOhneGrenzwert('Grenzabstand für Kleinbauten und Anbauten: nicht geregelt (Art. 33)'), {});
  });

  it('the reasons now know Gebäudeabstand, Grünflächenziffer and Länge/Breite', () => {
    const g = parseOhneGrenzwert('Gebäudeabstand: nicht geregelt (Art. 5); Grünflächenziffer: nicht gefunden; Gebäudelänge: nicht geregelt (Art. 6); Gebäudebreite: nicht geregelt (Art. 6)');
    assert.equal(g.gebaeudeAbstand?.art, 'nicht-geregelt');
    assert.equal(g.gruenflaechenziffer?.art, 'nicht-gefunden');
    assert.equal(g.gebaeudeLaenge?.art, 'nicht-geregelt');
    assert.equal(g.gebaeudeBreite?.art, 'nicht-geregelt');
  });

  it('shows level and article for display', () => {
    assert.equal(ebeneText({ ebene: 'Kanton', fundstelle: '§ 275 Abs. 2 PBG' }), 'Kanton (§ 275 Abs. 2 PBG)');
    assert.equal(ebeneText({ ebene: 'Bund', fundstelle: '' }), 'Bund');
  });
});

describe('Sondersachen', () => {
  it('reads topic and rule', () => {
    const s = parseSondersachen(
      'Attikazuschlag: Fassadenhöhe +3.3 m auf fassadenbündigen Seiten (Art. 13 Abs. 3); Mehrlängenzuschlag: über 12 m +1/3 der Mehrlänge, höchstens 12 m (Art. 36 Abs. 1)',
    );
    assert.deepEqual(s.map((x) => x.thema), ['Attikazuschlag', 'Mehrlängenzuschlag']);
    assert.match(s[1].regel, /1\/3 der Mehrlänge/);
  });

  it('leaves out «keine» and entries without a rule', () => {
    assert.deepEqual(parseSondersachen('Hanglage: keine; Wintergärten: –; ohne Doppelpunkt; Dachform:'), []);
    assert.deepEqual(parseSondersachen(undefined), []);
  });
});
