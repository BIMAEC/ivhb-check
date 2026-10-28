/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchUeberlagerungen, ueberlagerungArtVon, ueberlagerungenDerParzelle, ueberlagerungenHinweis } from './ueberlagerungen';
import type { Pt } from './grenzabstand-geometry';

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const flaeche = (ring: Pt[], eigenschaften: Record<string, unknown>) => ({ geometry: { type: 'Polygon', coordinates: [ring] }, properties: eigenschaften });
const linie = (punkte: Pt[], eigenschaften: Record<string, unknown>) => ({ geometry: { type: 'LineString', coordinates: punkte }, properties: eigenschaften });
const PARZELLE = rect(0, 0, 20, 30);

describe('Überlagerungen der Nutzungsplanung', () => {
  it('recognises the kinds from the names', () => {
    assert.equal(ueberlagerungArtVon('Kommunaler Gestaltungsplan'), 'gestaltungsplan');
    assert.equal(ueberlagerungArtVon('Quartierplan Perimeter'), 'quartierplan');
    assert.equal(ueberlagerungArtVon('Arealüberbauung zulässig'), 'arealueberbauung');
    assert.equal(ueberlagerungArtVon('Rot bezeichnetes Gebäude Kernzonenplan'), 'kernzonenplan');
    assert.equal(ueberlagerungArtVon('Baubegrenzungslinien'), 'baubegrenzungslinie');
    assert.equal(ueberlagerungArtVon('innere Mantellinie'), 'baubegrenzungslinie');
    assert.equal(ueberlagerungArtVon('Dachform'), undefined);
    assert.equal(ueberlagerungArtVon('Aussichtsschutz'), undefined);
  });

  it('finds the plan areas that cover the parcel and the lines near it, not the ones elsewhere', () => {
    const funde = ueberlagerungenDerParzelle(
      PARZELLE,
      [
        flaeche(rect(-5, -5, 40, 40), { typ_gde_bezeichnung: 'Kommunaler Gestaltungsplan', typ_gemeindename: 'Elgg' }),
        flaeche(rect(100, 100, 120, 120), { typ_gde_bezeichnung: 'Gestaltungsplan weit weg' }),
        flaeche(rect(-5, -5, 40, 40), { typ_gde_bezeichnung: 'Dachform' }),
      ],
      [
        linie([[-3, 10], [-3, 20]], { typ_gde_bezeichnung: 'Baubegrenzungslinie' }),
        linie([[200, 10], [200, 20]], { typ_gde_bezeichnung: 'Baubegrenzungslinie fern' }),
        linie([[0, 5], [20, 5]], { typ_gde_bezeichnung: 'Firstrichtung' }),
      ],
    );
    assert.deepEqual(funde.map((f) => `${f.form}:${f.art}`).sort(), ['flaeche:gestaltungsplan', 'linie:baubegrenzungslinie']);
    assert.equal(funde.find((f) => f.form === 'flaeche')?.gemeinde, 'Elgg');
  });

  it('a plan that lies wholly in the parcel counts too, and a repeated name is listed once', () => {
    const funde = ueberlagerungenDerParzelle(
      PARZELLE,
      [flaeche(rect(5, 5, 10, 10), { typ_gde_bezeichnung: 'Quartierplan' }), flaeche(rect(5, 5, 10, 10), { typ_gde_bezeichnung: 'Quartierplan' })],
      [],
    );
    assert.equal(funde.length, 1);
  });

  it('the note says what is not checked, and is absent without findings', () => {
    assert.equal(ueberlagerungenHinweis([]), undefined);
    const text = ueberlagerungenHinweis([
      { art: 'gestaltungsplan', bezeichnung: 'Gestaltungsplan Sonnenhof', form: 'flaeche' },
      { art: 'baubegrenzungslinie', bezeichnung: 'Baubegrenzungslinie', form: 'linie' },
    ]);
    assert.match(text ?? '', /liegt in «Gestaltungsplan Sonnenhof»/);
    assert.match(text ?? '', /Baubegrenzungslinie/);
    assert.match(text ?? '', /Baubereich/);
  });

  it('asks all three layers and never fails the check when the service does', async () => {
    const layers: string[] = [];
    const ok = (async (u: string) => {
      layers.push(decodeURIComponent(u).match(/TYPENAMES=([^&]+)/)?.[1] ?? '');
      return { ok: true, json: async () => ({ features: [] }) };
    }) as unknown as typeof fetch;
    assert.deepEqual(await fetchUeberlagerungen(PARZELLE, { fetchImpl: ok }), []);
    assert.equal(layers.length, 3);
    const kaputt = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    assert.deepEqual(await fetchUeberlagerungen(PARZELLE, { fetchImpl: kaputt }), []);
  });
});
