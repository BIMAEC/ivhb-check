/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Reference tests of the building measurement: synthetic buildings whose true values are known
 * exactly (a flat-roofed house of 10 × 8 × 9 m on flat and on sloped ground, a Dachgeschoss with a
 * known Kniestock, ...). They show that heights, volume and storey kinds come out as the
 * definition in the IVHB gives them — not only that the single parts work (their own tests do).
 *
 * Model space: x east, z south, y up; the ±0.00 level of the model lies at 400 m a.s.l.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { MeshData } from '@ifc-lite/geometry';
import {
  HOEHENBEZUG_TOLERANZ_M,
  bestimmeBezugsebene,
  klassiereGeschosse,
  messeUntergeschossAusragung,
  bauartUnterTerrain,
  messeGeometrie,
  meshHeightRange,
  type EinzelpunktHoehe,
  type TerrainFns,
} from './gebaeudeMessung.js';
import type { ProjectFn, TerrainFn } from './hoehe-ueber-terrain.js';
import { SWISSTOPO_SOURCE_LABEL } from './swisstopo-height.js';

/** A closed box (12 triangles) as a mesh. */
function box(ifcType: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, expressId = 1): MeshData {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
    [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
  ];
  const f = [
    [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
    [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
    [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0],
  ];
  return { expressId, ifcType, positions: new Float32Array(v.flat()), indices: new Uint32Array(f.flat()) } as unknown as MeshData;
}

/**
 * A house with a flat roof: four walls of 0.3 m, a roof slab of 0.3 m in the top. Footprint `lang` × `tief`
 * from (x, z), the upper edge of the roof at `hoehe`. The walls end at the roof edge (`wandBis` = `hoehe`,
 * as the Fassadenhöhe assumes) or lower, under the slab.
 */
function flachdachhaus(x: number, z: number, lang: number, tief: number, hoehe: number, firstId = 1, wandBis = hoehe): MeshData[] {
  const t = 0.3;
  return [
    box('IfcWall', x, 0, z, x + lang, wandBis, z + t, firstId),
    box('IfcWall', x, 0, z + tief - t, x + lang, wandBis, z + tief, firstId + 1),
    box('IfcWall', x, 0, z + t, x + t, wandBis, z + tief - t, firstId + 2),
    box('IfcWall', x + lang - t, 0, z + t, x + lang, wandBis, z + tief - t, firstId + 3),
    box('IfcSlab', x, hoehe - t, z, x + lang, hoehe, z + tief, firstId + 4),
  ];
}

const project: ProjectFn = async ({ x, y, z }) => ({ e: 2_600_000 + x, n: 1_200_000 - z, h: 400 + y });
/** Terrain at `hoehe` m a.s.l. at x = 0, rising by `steigung` per metre towards +x (east). */
const gelaende = (hoehe: number, steigung = 0): TerrainFn => async (pts) => pts.map((p) => hoehe + steigung * (p.e - 2_600_000));
const fns = (terrain: TerrainFn): TerrainFns => ({ project, terrain });

const KEIN_FALLBACK = async (): Promise<EinzelpunktHoehe> => assert.fail('the single-point fallback must not be used');
const nahe = (ist: number | undefined, soll: number, toleranz: number, was: string) =>
  assert.ok(ist !== undefined && Math.abs(ist - soll) <= toleranz, `${was}: ${ist} statt ${soll} (±${toleranz})`);

async function messe(meshes: MeshData[], terrain: TerrainFn | null, extra: Partial<Parameters<typeof messeGeometrie>[0]> = {}) {
  return messeGeometrie({
    footprintMeshes: meshes,
    groundRenderY: 0,
    fns: terrain ? fns(terrain) : null,
    bboxHeight: meshHeightRange(meshes),
    einzelpunkt: KEIN_FALLBACK,
    ...extra,
  });
}

describe('house with a flat roof, 10 × 8 × 9 m, on flat ground (terrain = model zero level)', () => {
  const haus = flachdachhaus(0, 0, 10, 8, 9);

  it('Gesamt- and Fassadenhöhe are 9.00 m, measured against the terrain, not as a fallback', async () => {
    const r = await messe(haus, gelaende(400));
    nahe(r.gebaeudehoeheIst, 9, 0.01, 'Gesamthöhe');
    nahe(r.fassadenhoeheIst, 9, 0.01, 'Fassadenhöhe');
    assert.equal(r.gebaeudehoeheApproximate, false);
    assert.equal(r.terrainInfo?.quelle, SWISSTOPO_SOURCE_LABEL);
    assert.ok((r.terrainInfo?.punkte ?? 0) > 0);
    nahe(r.terrainInfo?.modellNullUeberTerrainM, 0, 0.01, 'Modell-Nullpunkt über Terrain');
  });

  it('Länge/Breite are 10 × 8 m and the Hüllvolumen is 720 m³ (within the raster accuracy)', async () => {
    const r = await messe(haus, gelaende(400));
    nahe(r.gebaeudeLaengeBreite?.laenge, 10, 0.05, 'Länge');
    nahe(r.gebaeudeLaengeBreite?.breite, 8, 0.05, 'Breite');
    nahe(r.bauvolumen?.volume, 720, 720 * 0.05, 'Hüllvolumen');
    nahe(r.bauvolumen?.footprintArea, 80, 80 * 0.05, 'überbaute Fläche');
  });

  it('a model zero level 1 m below the terrain: the building is 1 m lower, and the offset is reported', async () => {
    const r = await messe(haus, gelaende(401));
    nahe(r.gebaeudehoeheIst, 8, 0.01, 'Gesamthöhe');
    nahe(r.terrainInfo?.modellNullUeberTerrainM, -1, 0.01, 'Modell-Nullpunkt über Terrain');
    // 1 m of the walls is below the terrain: the part over it is 8 m high.
    nahe(r.bauvolumen?.volume, 640, 640 * 0.05, 'Hüllvolumen über dem Terrain');
  });

  it('a manually entered terrain height replaces the terrain model (and says so)', async () => {
    const r = await messe(haus, gelaende(395), { manualTerrainHeight: 395 });
    nahe(r.gebaeudehoeheIst, 14, 0.01, 'Gesamthöhe');
    assert.equal(r.terrainInfo?.quelle, 'manuell eingegebene Geländehöhe');
    assert.equal(r.terrainInfo?.rasterweiteM, undefined);
  });
});

describe('the same house on a slope rising 10 % towards the east', () => {
  const haus = flachdachhaus(0, 0, 10, 8, 9);

  it('the Gesamthöhe is found on the DOWNHILL side: 9.00 m, not 8.50 m (middle) or 8.00 m (uphill edge)', async () => {
    const r = await messe(haus, gelaende(400, 0.1));
    nahe(r.gebaeudehoeheIst, 9, 0.05, 'Gesamthöhe');
    nahe(r.fassadenhoeheIst, 9, 0.05, 'Fassadenhöhe');
    // The terrain under the building spans 400 … 401 m a.s.l.
    nahe(r.terrainInfo?.hoeheMin, 400, 0.2, 'Geländemin');
    nahe(r.terrainInfo?.hoeheMax, 401, 0.2, 'Geländemax');
  });

  it('the Hüllvolumen counts only what is above the sloping terrain: 8 · ∫(9 − 0.1·x) dx = 680 m³', async () => {
    const r = await messe(haus, gelaende(400, 0.1));
    nahe(r.bauvolumen?.volume, 680, 680 * 0.05, 'Hüllvolumen');
  });

  it('a slope the other way (rising towards the west) gives the same Gesamthöhe, found at the other edge', async () => {
    const r = await messe(haus, gelaende(401, -0.1));
    nahe(r.gebaeudehoeheIst, 9, 0.05, 'Gesamthöhe');
  });
});

describe('when the terrain cannot be used', () => {
  const haus = flachdachhaus(0, 0, 10, 8, 9);

  it('a height datum of the model tens of metres off the terrain: only the bounding-box height is left, marked approximate', async () => {
    const r = await messe(haus, gelaende(400 + HOEHENBEZUG_TOLERANZ_M + 5));
    assert.equal(r.terrainAware.ok, false);
    assert.equal(r.terrainAware.ok ? '' : r.terrainAware.reason, 'hoehenbezug');
    nahe(r.gebaeudehoeheIst, 9, 0.01, 'Gesamthöhe (Bounding Box)');
    assert.equal(r.gebaeudehoeheApproximate, true);
    assert.equal(r.terrainInfo, undefined);
  });

  it('no georeference: the single-point fallback gets the highest point and decides', async () => {
    let gesehen: { x: number; y: number; z: number } | null = null;
    const r = await messe(haus, null, {
      einzelpunkt: async (hp) => {
        gesehen = hp;
        return { ist: 8.7, approximate: false, terrain: { quelle: 'Einzelpunkt', punkte: 1, hoeheMin: 400.3, hoeheMax: 400.3 } };
      },
    });
    assert.equal(r.terrainAware.ok ? '' : r.terrainAware.reason, 'kein-bezug');
    assert.equal(r.gebaeudehoeheIst, 8.7);
    assert.equal(r.terrainInfo?.quelle, 'Einzelpunkt');
    assert.ok(gesehen !== null && Math.abs((gesehen as { y: number }).y - 9) < 1e-6, 'the fallback is called with the highest point of the roof');
  });

  it('a terrain model without data (outside Switzerland): the fallback applies', async () => {
    const r = await messe(haus, async (pts) => pts.map(() => null), {
      einzelpunkt: async () => ({ ist: 9, approximate: true }),
    });
    assert.equal(r.terrainAware.ok ? '' : r.terrainAware.reason, 'keine-daten');
    assert.equal(r.gebaeudehoeheApproximate, true);
  });
});

describe('Fassadenhöhe', () => {
  it('known limit: walls that end UNDER the roof slab give the wall top (8.70 m); the Gesamthöhe still has the roof (9.00 m)', async () => {
    const r = await messe(flachdachhaus(0, 0, 10, 8, 9, 1, 8.7), gelaende(400));
    nahe(r.gebaeudehoeheIst, 9, 0.01, 'Gesamthöhe');
    nahe(r.fassadenhoeheIst, 8.7, 0.01, 'Fassadenhöhe = Oberkante der Wand');
  });

  it('a parapet set back less than 1 m raises the flat-roof facade (§ 278 Abs. 2 PBG): 9.00 m + 1.10 m', async () => {
    const haus = [...flachdachhaus(0, 0, 10, 8, 9), box('IfcRailing', 0.1, 9, 0.1, 9.9, 10.1, 0.15, 90)];
    const r = await messe(haus, gelaende(400));
    nahe(r.facade.traufseitigTopY, 10.1, 0.01, 'Traufseite mit Brüstung');
    assert.equal(r.facade.parapetsApplied >= 1, true);
  });

  it('a gable roof: the Fassadenhöhe is the eaves wall (6.00 m), the Gesamthöhe the ridge (9.60 m)', async () => {
    // Eaves walls 6.0 m high along x; gable walls rise to the ridge 9.6 m at the middle (z = 4).
    const traufe = [box('IfcWall', 0, 0, 0, 12, 6, 0.3, 1), box('IfcWall', 0, 0, 7.7, 12, 6, 8, 2)];
    const profile: number[] = [];
    for (const x of [0, 0.3]) {
      for (let i = 0; i <= 16; i++) {
        const z = (8 * i) / 16;
        profile.push(x, 0, z, x, 6 + 3.6 * (1 - Math.abs(z - 4) / 4), z);
      }
    }
    const giebel = { expressId: 3, ifcType: 'IfcWall', positions: new Float32Array(profile), indices: new Uint32Array([0, 1, 2]) } as unknown as MeshData;
    const dach = box('IfcRoof', 0, 6, 0, 12, 9.6, 8, 4); // envelope of the roof volume: its top is the ridge
    const r = await messe([...traufe, giebel, dach], gelaende(400));
    nahe(r.gebaeudehoeheIst, 9.6, 0.05, 'Gesamthöhe (First)');
    nahe(r.fassadenhoeheIst, 6, 0.05, 'Fassadenhöhe (Traufe)');
  });
});

describe('several buildings: each one is measured with its own meshes', () => {
  it('a low shed next to the house does not change the house, and the other way round', async () => {
    const haus = flachdachhaus(0, 0, 10, 8, 9, 1);
    const schopf = flachdachhaus(30, 0, 4, 3, 3, 10);
    const rHaus = await messe(haus, gelaende(400));
    const rSchopf = await messe(schopf, gelaende(400));
    nahe(rHaus.gebaeudehoeheIst, 9, 0.01, 'Haus');
    nahe(rSchopf.gebaeudehoeheIst, 3, 0.01, 'Schopf');
    nahe(rSchopf.gebaeudeLaengeBreite?.laenge, 4, 0.05, 'Länge Schopf');
    nahe(rSchopf.bauvolumen?.volume, 36, 36 * 0.1, 'Volumen Schopf');
  });
});

describe('storey kinds and the Kniestockhöhe', () => {
  /** The Dachgeschoss at 6.00 m, eaves walls along x ending at `top`. */
  const dgWand = (top: number, id = 1) => ({ ifcType: 'IfcWall', expressId: id, positions: [0, 6, 0, 0, top, 0, 5, 6, 0, 5, top, 0, 10, 6, 0, 10, top, 0] });
  const geschosse = [
    { name: 'Erdgeschoss', elevation: 0 },
    { name: '1. Obergeschoss', elevation: 3 },
    { name: 'Dachgeschoss', elevation: 6 },
  ];
  const kennzahlen = (w: { aussen: unknown[]; alle: unknown[] }) => ({ aussen: w.aussen as never[], alle: w.alle as never[] });

  it('a Kniestock of 1.20 m (≤ 1.50 m) stays a Dachgeschoss and carries the measured value', () => {
    const r = klassiereGeschosse({
      storeys: geschosse,
      nullpunktUeberTerrain: 0,
      groundRenderY: 0,
      kniestockSoll: 1.5,
      waende: (s) => (s.name === 'Dachgeschoss' ? kennzahlen({ aussen: [], alle: [dgWand(7.2)] }) : undefined),
    });
    const dg = r.find((s) => s.name === 'Dachgeschoss');
    assert.equal(dg?.art, 'Dachgeschoss');
    nahe(dg?.kniestockHoehe, 1.2, 1e-6, 'Kniestockhöhe');
    assert.equal(dg?.umgestuftNachKniestock, false);
  });

  it('a Kniestock of 1.80 m (> 1.50 m): no Dachgeschoss, it counts as Vollgeschoss (IVHB 6.3), with the reason', () => {
    const r = klassiereGeschosse({
      storeys: geschosse,
      nullpunktUeberTerrain: 0,
      groundRenderY: 0,
      kniestockSoll: 1.5,
      waende: (s) => (s.name === 'Dachgeschoss' ? kennzahlen({ aussen: [], alle: [dgWand(7.8)] }) : undefined),
    });
    const dg = r.find((s) => s.name === 'Dachgeschoss');
    assert.equal(dg?.art, 'Vollgeschoss');
    assert.equal(dg?.umgestuftNachKniestock, true);
    assert.equal(dg?.kniestockHoehe, undefined, 'the rule targets Dachgeschosse only');
    assert.match(dg?.grund ?? '', /1\.80 m.*1\.50 m/);
  });

  it('the external walls decide where the model marks them: an inner knee wall of 2.5 m does not count', () => {
    const r = klassiereGeschosse({
      storeys: geschosse,
      nullpunktUeberTerrain: 0,
      groundRenderY: 0,
      kniestockSoll: 1.5,
      waende: (s) => (s.name === 'Dachgeschoss' ? kennzahlen({ aussen: [dgWand(7.2, 1)], alle: [dgWand(7.2, 1), dgWand(8.5, 2)] }) : undefined),
    });
    nahe(r.find((s) => s.name === 'Dachgeschoss')?.kniestockHoehe, 1.2, 1e-6, 'Kniestockhöhe');
  });

  it('without a permitted measure nothing is reclassified, the measured value is still reported', () => {
    const r = klassiereGeschosse({
      storeys: geschosse,
      nullpunktUeberTerrain: 0,
      groundRenderY: 0,
      kniestockSoll: undefined,
      waende: (s) => (s.name === 'Dachgeschoss' ? kennzahlen({ aussen: [], alle: [dgWand(8.5)] }) : undefined),
    });
    const dg = r.find((s) => s.name === 'Dachgeschoss');
    assert.equal(dg?.art, 'Dachgeschoss');
    nahe(dg?.kniestockHoehe, 2.5, 1e-6, 'Kniestockhöhe');
  });

  it('without walls (no geometry) there is no Kniestock value and no guess', () => {
    const r = klassiereGeschosse({ storeys: geschosse, nullpunktUeberTerrain: 0, groundRenderY: 0, kniestockSoll: 1.5, waende: () => undefined });
    assert.equal(r.find((s) => s.name === 'Dachgeschoss')?.kniestockHoehe, undefined);
  });

  it('the floor of the Dachgeschoss is measured from the ground reference of the model (render Y of ±0.00)', () => {
    // Model zero level at render Y = 100: floor at 106, eaves wall top at 107.2 -> still 1.20 m.
    const wand = { ifcType: 'IfcWall', expressId: 1, positions: [0, 106, 0, 0, 107.2, 0, 5, 106, 0, 5, 107.2, 0, 10, 106, 0, 10, 107.2, 0] };
    const r = klassiereGeschosse({
      storeys: geschosse,
      nullpunktUeberTerrain: 0,
      groundRenderY: 100,
      kniestockSoll: 1.5,
      waende: (s) => (s.name === 'Dachgeschoss' ? kennzahlen({ aussen: [], alle: [wand] }) : undefined),
    });
    nahe(r.find((s) => s.name === 'Dachgeschoss')?.kniestockHoehe, 1.2, 1e-6, 'Kniestockhöhe');
  });

  it('a storey far below the ground-floor level and named Untergeschoss is one; the terrain relation is used only when the zero level is plausible', () => {
    const mitKeller = [{ name: 'Untergeschoss', elevation: -3 }, ...geschosse];
    const plausibel = klassiereGeschosse({ storeys: mitKeller, nullpunktUeberTerrain: 0.2, groundRenderY: 0, kniestockSoll: 1.5, waende: () => undefined });
    assert.equal(plausibel[0].art, 'Untergeschoss');
    assert.notEqual(plausibel[0].bodenUeberTerrainM, undefined);
    const unplausibel = klassiereGeschosse({ storeys: mitKeller, nullpunktUeberTerrain: 40, groundRenderY: 0, kniestockSoll: 1.5, waende: () => undefined });
    assert.equal(unplausibel[0].bodenUeberTerrainM, undefined, 'a zero level 40 m above the terrain says nothing about the storeys');
    assert.equal(unplausibel[0].art, 'Untergeschoss', 'by name and position nevertheless');
  });
});

describe('Dach- and Attikageschoss from the geometry', () => {
  const haus = [
    { name: 'Erdgeschoss', elevation: 0 },
    { name: '1. Obergeschoss', elevation: 3 },
    { name: 'Geschoss 3', elevation: 6 },
  ];
  const dgWand = { ifcType: 'IfcWall', expressId: 1, positions: [0, 6, 0, 0, 7.2, 0, 5, 6, 0, 5, 7.2, 0, 10, 6, 0, 10, 7.2, 0] };
  const mitWand = (s: { name: string }) => (s.name === 'Geschoss 3' ? { aussen: [] as never[], alle: [dgWand as never] } : undefined);
  const basis = { storeys: haus, nullpunktUeberTerrain: 0, groundRenderY: 0, kniestockSoll: 1.5, waende: mitWand };

  it('without the geometry question the storey stays what its name and position make of it', () => {
    assert.equal(klassiereGeschosse(basis).find((s) => s.name === 'Geschoss 3')?.art, 'Vollgeschoss');
  });

  it('the topmost storey becomes a Dachgeschoss, with the Kniestock measured and the reason kept', () => {
    const fragen: unknown[] = [];
    const r = klassiereGeschosse({
      ...basis,
      dachform: (frage) => {
        fragen.push(frage);
        return { art: 'Dachgeschoss', grund: 'Geometrie: Schrägdach darüber' };
      },
    });
    const oben = r.find((s) => s.name === 'Geschoss 3');
    assert.equal(oben?.art, 'Dachgeschoss');
    nahe(oben?.kniestockHoehe, 1.2, 1e-6, 'Kniestockhöhe');
    assert.match(oben?.grund ?? '', /Schrägdach/);
    assert.equal(fragen.length, 1, 'asked for the topmost storey only');
    assert.equal((fragen[0] as { darunter: { name: string } }).darunter.name, '1. Obergeschoss');
    assert.equal(r.find((s) => s.name === '1. Obergeschoss')?.art, 'Vollgeschoss');
  });

  it('the Kniestock rule still applies to a Dachgeschoss found by geometry', () => {
    const r = klassiereGeschosse({
      ...basis,
      kniestockSoll: 1.0,
      dachform: () => ({ art: 'Dachgeschoss', grund: 'Geometrie: Schrägdach darüber' }),
    });
    const oben = r.find((s) => s.name === 'Geschoss 3');
    assert.equal(oben?.art, 'Vollgeschoss');
    assert.equal(oben?.umgestuftNachKniestock, true);
  });

  it('an Attikageschoss found by geometry carries no Kniestock', () => {
    const r = klassiereGeschosse({ ...basis, dachform: () => ({ art: 'Attikageschoss', grund: 'Geometrie: zurückversetzt' }) });
    const oben = r.find((s) => s.name === 'Geschoss 3');
    assert.equal(oben?.art, 'Attikageschoss');
    assert.equal(oben?.kniestockHoehe, undefined);
  });

  it('where the geometry decides nothing the storey stays a Vollgeschoss and carries the finding as the reason', () => {
    const r = klassiereGeschosse({ ...basis, dachform: () => ({ grund: 'Geometrie: Flachdach darüber, Grundriss 98 % des Geschosses darunter: kein Attikageschoss' }) });
    const oben = r.find((s) => s.name === 'Geschoss 3');
    assert.equal(oben?.art, 'Vollgeschoss');
    assert.match(oben?.grund ?? '', /Terrain|Name|Lage/);
    assert.match(oben?.grund ?? '', /98 %/);
    assert.equal(r.find((s) => s.name === '1. Obergeschoss')?.grund.includes('Geometrie'), false, 'only the top storey is looked at');
  });

  it('wings at the same top level are each asked, against the storey below', () => {
    const fluegel = [
      { name: 'Erdgeschoss', elevation: 0 },
      { name: 'Geschoss 2 Nord', elevation: 3 },
      { name: 'Geschoss 2 Süd', elevation: 3.02 },
    ];
    const gefragt: string[] = [];
    const r = klassiereGeschosse({
      ...basis,
      storeys: fluegel,
      nullpunktUeberTerrain: undefined, // a floor at the terrain would count as a Untergeschoss
      dachform: ({ geschoss, darunter }) => {
        gefragt.push(`${geschoss.name}>${darunter.name}`);
        return { art: 'Attikageschoss', grund: 'Geometrie' };
      },
    });
    assert.deepEqual(gefragt.sort(), ['Geschoss 2 Nord>Erdgeschoss', 'Geschoss 2 Süd>Erdgeschoss']);
    assert.equal(r.filter((s) => s.art === 'Attikageschoss').length, 2);
  });

  it('a storey called Attika by its name but standing flush on all sides is none by the definition (IVHB 6.4)', () => {
    const r = klassiereGeschosse({
      ...basis,
      storeys: [haus[0], haus[1], { name: 'Attika', elevation: 6 }],
      nullpunktUeberTerrain: undefined,
      dachform: () => ({ grund: 'Geometrie: Flachdach darüber, ganze Fassade 0.00 m zurückversetzt, nötig 1.00 m: kein Attikageschoss (6.4)', attikaWiderlegt: true }),
    });
    assert.equal(r[2].art, 'Vollgeschoss');
    assert.match(r[2].grund, /Name «Attika», aber Geometrie/);
  });

  it('a storey called Attika that stands back keeps its kind, with the finding of the geometry', () => {
    const r = klassiereGeschosse({
      ...basis,
      storeys: [haus[0], haus[1], { name: 'Attika', elevation: 6 }],
      nullpunktUeberTerrain: undefined,
      dachform: () => ({ art: 'Attikageschoss', grund: 'Definition 6.4: Flachdach darüber, ganze Fassade 2.00 m zurückversetzt' }),
    });
    assert.equal(r[2].art, 'Attikageschoss');
    assert.match(r[2].grund, /Definition 6\.4/);
  });

  describe('a name is checked against the definition, not taken on its word', () => {
    const mitName = (name: string) => [haus[0], haus[1], { name, elevation: 6 }];
    // The eaves wall of the top storey (1.20 m above its floor), whatever the storey is called.
    const waendeOben = (s: { elevation: number }) => (s.elevation === 6 ? { aussen: [] as never[], alle: [dgWand as never] } : undefined);

    it('«Estrich» stays a Dachgeschoss where the geometry confirms it; both reasons are kept', () => {
      const r = klassiereGeschosse({
        ...basis,
        kniestockSoll: 1.5,
        storeys: mitName('Estrich'),
        waende: waendeOben,
        dachform: () => ({ art: 'Dachgeschoss', grund: 'Definition 6.3: Kniestockhöhe 1.20 m ≤ zulässig 1.50 m' }),
      });
      assert.equal(r[2].art, 'Dachgeschoss');
      assert.match(r[2].grund, /Name «Estrich»/);
      assert.match(r[2].grund, /Definition 6\.3: Kniestockhöhe 1\.20 m/);
      nahe(r[2].kniestockHoehe, 1.2, 1e-6, 'Kniestockhöhe');
    });

    it('where the geometry cannot confirm it the name stands, with the finding as an addition', () => {
      const r = klassiereGeschosse({
        ...basis,
        storeys: mitName('Dachgeschoss'),
        dachform: () => ({ grund: 'Geometrie: Schrägdach darüber, Traufwände nicht messbar: nicht als Dachgeschoss erkannt' }),
      });
      assert.equal(r[2].art, 'Dachgeschoss');
      assert.match(r[2].grund, /Name «Dachgeschoss».*nicht messbar/);
    });

    it('a «Dachgeschoss» that is an Attikageschoss by the definition (flat roof, set back) becomes one', () => {
      const r = klassiereGeschosse({
        ...basis,
        storeys: mitName('Dachgeschoss'),
        dachform: () => ({ art: 'Attikageschoss', grund: 'Definition § 275 Abs. 4 PBG: Flachdach darüber, Traufseiten 2.00 m zurückversetzt' }),
      });
      assert.equal(r[2].art, 'Attikageschoss');
      assert.match(r[2].grund, /Name «Dachgeschoss», aber Definition § 275 Abs\. 4/);
      assert.equal(r[2].kniestockHoehe, undefined);
    });

    it('a «Dachgeschoss» over the permitted Kniestock is none, as before', () => {
      const r = klassiereGeschosse({
        ...basis,
        kniestockSoll: 1.0,
        storeys: mitName('Dachgeschoss'),
        waende: waendeOben,
        dachform: () => ({ grund: 'Geometrie: Kniestockhöhe 1.20 m über dem zulässigen Mass 1.00 m: kein Dachgeschoss (6.3)' }),
      });
      assert.equal(r[2].art, 'Vollgeschoss');
      assert.equal(r[2].umgestuftNachKniestock, true);
    });
  });

  it('a building of one storey above ground has nothing below to compare with: not asked', () => {
    let gefragt = false;
    klassiereGeschosse({
      ...basis,
      storeys: [{ name: 'Untergeschoss', elevation: -3 }, { name: 'Erdgeschoss', elevation: 0 }],
      dachform: () => {
        gefragt = true;
        return undefined;
      },
    });
    assert.equal(gefragt, false);
  });
});

describe('Untergeschoss by its definition (IVHB 6.2, § 275 Abs. 3 PBG)', () => {
  const haus = [
    { name: 'Untergeschoss', elevation: -3 },
    { name: 'Erdgeschoss', elevation: 0 },
    { name: 'Obergeschoss', elevation: 3 },
  ];
  const mit = (mass: Record<string, { mittel: number; maximum: number }>) =>
    klassiereGeschosse({ storeys: haus, nullpunktUeberTerrain: 0, groundRenderY: 0, kniestockSoll: undefined, waende: () => undefined, untergeschoss: (s) => mass[s.name] });

  it('a storey whose facade reaches 1.2 m (max 1.8 m) over the Fassadenlinie is a Untergeschoss, with the reason', () => {
    const r = mit({ Untergeschoss: { mittel: 0.4, maximum: 1.0 }, Erdgeschoss: { mittel: 2.9, maximum: 3.0 } });
    assert.equal(r[0].art, 'Untergeschoss');
    assert.match(r[0].grund, /Definition 6\.2.*0\.40 m.*1\.00 m/);
    assert.equal(r[1].art, 'Vollgeschoss', 'a mean of 2.9 m is over 2.5 m');
    assert.match(r[1].grund, /kein Untergeschoss/);
  });

  it('the mean of 2.5 m counts, a point above 3 m does not', () => {
    assert.equal(mit({ Erdgeschoss: { mittel: 2.5, maximum: 3.0 } })[1].art, 'Untergeschoss');
    assert.equal(mit({ Erdgeschoss: { mittel: 2.0, maximum: 3.2 } })[1].art, 'Vollgeschoss');
  });

  it('the definition overrides the name: a storey called Untergeschoss that reaches 3.5 m out of the ground is none', () => {
    const r = mit({ Untergeschoss: { mittel: 3.5, maximum: 3.9 } });
    assert.equal(r[0].art, 'Vollgeschoss');
  });

  it('without a measurement name and terrain relation decide, as before', () => {
    const r = mit({});
    assert.deepEqual(r.map((s) => s.art), ['Untergeschoss', 'Untergeschoss', 'Vollgeschoss']);
  });

  it('measured on terrain: flat terrain 2.0 m under the floor above gives 2.0 m everywhere', async () => {
    const umriss: [number, number][] = [[0, 0], [10, 0], [10, 8], [0, 8]];
    const fns = { project: async (p: { x: number; y: number; z: number }) => ({ e: p.x, n: p.z, h: p.y }), terrain: async (pts: ReadonlyArray<{ e: number; n: number }>) => pts.map(() => 100) };
    const r = await messeUntergeschossAusragung({ umriss, obereMessebeneY: 102, fns });
    nahe(r?.mittel, 2, 1e-9, 'mittel');
    nahe(r?.maximum, 2, 1e-9, 'maximum');
  });

  it('on a slope the facade shows more on the downhill side; where the terrain lies above the plane it shows nothing', async () => {
    const umriss: [number, number][] = [[0, 0], [12, 0], [12, 6], [0, 6]];
    // Terrain 99 m at e = 0 falling to 105 m at e = 12 (above the plane of 102 m for e > 6).
    const fns = { project: async (p: { x: number; y: number; z: number }) => ({ e: p.x, n: p.z, h: p.y }), terrain: async (pts: ReadonlyArray<{ e: number; n: number }>) => pts.map((p) => 99 + p.e * 0.5) };
    const r = await messeUntergeschossAusragung({ umriss, obereMessebeneY: 102, fns });
    nahe(r?.maximum, 3, 1e-9, 'maximum at the low side');
    assert.ok(r!.mittel > 0 && r!.mittel < 3, 'the high side counts as 0 m, not negative');
  });

  it('a storey reaching at most 0.5 m out of the ground is an Unterniveaubaute, one wholly below it unterirdisch (§§ 2c, 2b ABV)', () => {
    const r = mit({ Untergeschoss: { mittel: 0.2, maximum: 0.4 } });
    assert.equal(r[0].art, 'Untergeschoss');
    assert.match(r[0].grund, /Unterniveaubaute \(§ 2c ABV\)/);
    const unterirdisch = mit({ Untergeschoss: { mittel: 0, maximum: 0 } });
    assert.match(unterirdisch[0].grund, /unterirdisch \(§ 2b ABV\)/);
    assert.doesNotMatch(mit({ Untergeschoss: { mittel: 1.2, maximum: 1.8 } })[0].grund, /Unterniveaubaute|unterirdisch/);
  });

  it('a building by its highest point over the terrain: unterirdisch, Unterniveaubaute or an ordinary building', () => {
    assert.equal(bauartUnterTerrain(-0.3)?.art, 'Unterirdische Baute');
    assert.equal(bauartUnterTerrain(0.04)?.art, 'Unterirdische Baute');
    assert.equal(bauartUnterTerrain(0.3)?.art, 'Unterniveaubaute');
    assert.equal(bauartUnterTerrain(0.5)?.art, 'Unterniveaubaute');
    assert.equal(bauartUnterTerrain(0.6), undefined);
    assert.equal(bauartUnterTerrain(8.2), undefined);
    assert.equal(bauartUnterTerrain(Number.NaN), undefined);
  });

  it('no terrain, no measurement', async () => {
    const fns = { project: async () => null, terrain: async () => [] };
    assert.equal(await messeUntergeschossAusragung({ umriss: [[0, 0], [1, 0], [1, 1]], obereMessebeneY: 1, fns }), null);
  });
});

describe('Bezugsebene ±0.00', () => {
  /** A wall as a mesh with an express id, from y0 to y1. */
  const wand = (id: number, y0: number, y1: number, origin?: number[]): MeshData =>
    ({ ...box('IfcWall', 0, y0, 0, 5, y1, 0.3, id), ...(origin ? { origin } : {}) }) as unknown as MeshData;

  it('a model built at local heights keeps the IFC origin as ±0.00', () => {
    const r = bestimmeBezugsebene({
      nullpunktRenderY: 0,
      storeys: [{ elevation: 0, elementIds: [1] }, { elevation: 3, elementIds: [2] }],
      meshes: [wand(1, 0, 3), wand(2, 3, 6)],
    });
    assert.deepEqual({ y: r.renderY, aus: r.aus }, { y: 0, aus: 'nullpunkt' });
  });

  it('absolute heights in the placements (storey elevation 0, walls at 466.2 m): ±0.00 is the floor of the lowest storey', () => {
    const r = bestimmeBezugsebene({
      nullpunktRenderY: 0,
      storeys: [{ elevation: 0, elementIds: [1] }, { elevation: 3, elementIds: [2] }],
      meshes: [wand(1, 466.2, 469.2), wand(2, 469.2, 472.2)],
    });
    assert.equal(r.aus, 'geschoss');
    nahe(r.renderY, 466.2, 1e-3, '±0.00');
    nahe(r.abweichungM, 466.2, 1e-3, 'Abweichung');
  });

  it('a basement is the lowest storey: its walls start at its own elevation, so nothing changes at local heights, and at absolute heights the reference is still the ±0.00 floor', () => {
    const lokal = bestimmeBezugsebene({
      nullpunktRenderY: 0,
      storeys: [{ elevation: -2.8, elementIds: [1] }, { elevation: 0, elementIds: [2] }],
      meshes: [wand(1, -2.8, 0), wand(2, 0, 3)],
    });
    assert.equal(lokal.aus, 'nullpunkt');
    const absolut = bestimmeBezugsebene({
      nullpunktRenderY: 0,
      storeys: [{ elevation: -2.8, elementIds: [1] }, { elevation: 0, elementIds: [2] }],
      meshes: [wand(1, 463.4, 466.2), wand(2, 466.2, 469.2)],
    });
    nahe(absolut.renderY, 466.2, 1e-3, '±0.00');
  });

  it('a mesh origin offset is applied, and without walls or storeys the origin stays', () => {
    const mitOrigin = bestimmeBezugsebene({
      nullpunktRenderY: 0,
      storeys: [{ elevation: 0, elementIds: [1] }],
      meshes: [wand(1, 0, 3, [0, 466.2, 0])],
    });
    nahe(mitOrigin.renderY, 466.2, 1e-3, '±0.00 mit Mesh-Ursprung');
    assert.equal(bestimmeBezugsebene({ nullpunktRenderY: 7, storeys: [{ elevation: 0, elementIds: [1] }], meshes: [] }).renderY, 7);
    assert.equal(bestimmeBezugsebene({ nullpunktRenderY: 7, storeys: [], meshes: [wand(1, 0, 3)] }).renderY, 7);
  });

  it('with the reference from the storey the terrain check passes: the height is measured against the terrain at 466 m', async () => {
    // House 10 x 8 x 9 m standing on the terrain at 466.2 m; the model has absolute heights, IFC origin at 0 m a.s.l.
    const haus = flachdachhaus(0, 0, 10, 8, 9, 1).map((m) => ({ ...m, positions: m.positions.map((v, i) => (i % 3 === 1 ? v + 466.2 : v)) })) as unknown as MeshData[];
    const absProject: ProjectFn = async ({ x, y, z }) => ({ e: 2_600_000 + x, n: 1_200_000 - z, h: y });
    const bezug = bestimmeBezugsebene({ nullpunktRenderY: 0, storeys: [{ elevation: 0, elementIds: [1, 2, 3, 4] }], meshes: haus });
    const r = await messeGeometrie({
      footprintMeshes: haus,
      groundRenderY: bezug.renderY,
      fns: { project: absProject, terrain: gelaende(466.2) },
      bboxHeight: meshHeightRange(haus),
      einzelpunkt: KEIN_FALLBACK,
    });
    assert.equal(r.terrainAware.ok, true);
    nahe(r.gebaeudehoeheIst, 9, 0.05, 'Gesamthöhe');
    // With the IFC origin as ±0.00 it fails, as before: the origin lies 466 m below the terrain.
    const alt = await messeGeometrie({
      footprintMeshes: haus,
      groundRenderY: 0,
      fns: { project: absProject, terrain: gelaende(466.2) },
      bboxHeight: meshHeightRange(haus),
      einzelpunkt: async () => ({ ist: undefined, approximate: true }),
    });
    assert.equal(alt.terrainAware.ok, false);
    assert.equal(alt.terrainAware.ok ? '' : alt.terrainAware.reason, 'hoehenbezug');
  });
});
