/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.K: Brücke Messgraph -> Prüfeingang -> Prüfpaket, 1:1 nach tools/zielbild/za-messwerte.mjs (python-referenz f2675e1, ZA.2 ff.).
 * `pruefEingang` wählt aus dem Messgraphen (Messwerte-Datei von messwerte_sparql.py, später der TS-Messgraph) die Tripel für die
 * Regeln R0–R3 aus und hängt Parzelle, Zone und Nenner der Ziffern an; `lesePaket` liest aus dem Graphen nach den Regeln die
 * Urteile, R3-Gründe, Zustände und Hinweise. Keine neue Bedeutung: Reihenfolge, Masse und Filter wie in za-messwerte.mjs.
 * Je Block steht die Zeile in za-messwerte.mjs (Stand python-referenz).
 */

export interface Term { termType: string; value: string; datatype?: Term; language?: string }
export interface Quad { subject: Term; predicate: Term; object: Term; graph?: Term }
export interface Fabrik { namedNode(v: string): Term; literal(v: string, dt?: string | Term): Term; quad(s: Term, p: Term, o: Term): Quad }
/** Ausschnitt aus N3.Store, den die Brücke braucht. */
export interface MusterStore {
  getQuads(s: Term | null, p: Term | null, o: Term | null, g: Term | null): Quad[];
  getObjects(s: Term | null, p: Term | null, g: Term | null): Term[];
  getSubjects(p: Term | null, o: Term | null, g: Term | null): Term[];
  has(q: Quad): boolean;
}

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', BOT = 'https://w3id.org/bot#', IVHB = 'http://example.org/ivhb#';
const IVHBA = 'http://example.org/ivhb-ableitung#', LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const XSD = 'http://www.w3.org/2001/XMLSchema#', RDFNS = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';

/** Werte aus dem Kontext, die za-messwerte.mjs aus dem Viewer-Lauf oder der Messwerte-Datei nimmt. */
export interface ParzellenWerte {
  /** ivhb:katasterFlaeche aus dem Viewer-Lauf (Nenner der Ziffern, ZM.1) */
  katasterFlaeche?: string;
  /** Grünfläche aus dem Viewer-Lauf; die Messwerte (urn:parzelle:eigene ivhb:anrechenbareGruenflaeche) gehen vor */
  gruenflaeche?: string;
  /** WA.1 / AL.1: Ebene da, keine Linie in Kraft; ohne Angabe gilt, was im Messgraphen steht */
  ohneWaldabstandslinie?: boolean;
  ohneGewaesserabstandslinie?: boolean;
}

/** Prüfeingang wie za-messwerte.mjs Zeilen 36–147: Zone, Parzelle, Gebäude, Seiten, Geschosse, Räume, Fenster, AV-Gebäude. */
export function pruefEingang(df: Fabrik, st: MusterStore, zonen: Quad[], modell: string, w: ParzellenWerte, warnung: (t: string) => void = () => {}): Quad[] {
  const nn = (v: string) => df.namedNode(v), lit = df.literal.bind(df), quad = df.quad.bind(df);
  const DEC = nn(XSD + 'decimal');
  const zone = zonen.find((q) => q.predicate.value === RDF_TYPE && q.object.value === IVHB + 'Bauzone')?.subject;
  if (!zone) throw new Error('pruefEingang: keine ivhb:Bauzone in den Zonen');
  const o = (s: Term, p: string) => st.getObjects(s, nn(IVHB + p), null)[0]?.value;
  const P = nn(`urn:za:${modell}:parzelle`);
  const daten: Quad[] = [...zonen, quad(P, nn(RDF_TYPE), nn(IVHB + 'Grundstueck')), quad(P, nn(IVHB + 'massgebendeZone'), zone)];
  if (w.katasterFlaeche) daten.push(quad(P, nn(IVHB + 'anrechenbareGrundstuecksflaeche'), lit(w.katasterFlaeche, DEC)));
  const gruen = st.getObjects(nn('urn:parzelle:eigene'), nn(IVHB + 'anrechenbareGruenflaeche'), null)[0]?.value ?? w.gruenflaeche;
  if (gruen !== undefined) daten.push(quad(P, nn(IVHB + 'anrechenbareGruenflaeche'), lit(gruen, DEC)));
  const flag = (name: 'ohneWaldabstandslinie' | 'ohneGewaesserabstandslinie') => w[name]
    ?? st.getObjects(nn('urn:parzelle:eigene'), nn(IVHBA + name), null)[0]?.value === 'true';
  for (const f of ['ohneWaldabstandslinie', 'ohneGewaesserabstandslinie'] as const)
    if (flag(f)) daten.push(quad(P, nn(IVHBA + f), lit('true', nn(XSD + 'boolean'))));
  const gebaeude = new Set<string>();
  const gebaeudeDazu = (g: Term) => {
    if (gebaeude.has(g.value)) return;
    gebaeude.add(g.value);
    daten.push(quad(g, nn(RDF_TYPE), nn(BOT + 'Building')), quad(g, nn(IVHB + 'stehtAuf'), P));
    if (st.has(quad(g, nn(RDF_TYPE), nn(IVHB + 'Anbaute')))) daten.push(quad(g, nn(RDF_TYPE), nn(IVHB + 'Anbaute')));
    for (const q of st.getQuads(g, nn(IVHB + 'schraegdach'), null, null)) daten.push(q);
    for (const q of st.getQuads(g, nn(LABEL), null, null)) daten.push(q);
    for (const b of st.getSubjects(nn(BOT + 'hasElement'), g, null))
      if (st.getObjects(b, nn(BOT + 'hasElement'), null).length === 1 && !st.getQuads(g, nn(LABEL), null, null).length)
        for (const q of st.getQuads(b, nn(LABEL), null, null)) daten.push(quad(g, q.predicate, q.object));
    for (const q of st.getQuads(g, nn(IVHBA + 'huellvolumen'), null, null)) daten.push(q);
    for (const t of st.getSubjects(nn(IVHBA + 'teilVon'), g, null))
      for (const p of ['teilVon', 'umgrenzungsanteil', 'teilVolumen', 'teilFlaeche']) daten.push(...st.getQuads(t, nn(IVHBA + p), null, null));
    for (const p of ['gesamtHoehe', 'grundflaeche', 'gebaeudeLaenge', 'gebaeudeBreite', 'anrechenbareGebaeudeflaeche', 'dachNeigung', 'terrainUeberragen', 'abgrabungTiefe']) {
      const v = o(g, p);
      if (v !== undefined) daten.push(quad(g, nn(IVHB + p), lit(v, DEC)));
    }
  };
  for (const g of st.getSubjects(nn(IVHB + 'gebaeudeLaenge'), null, null)) gebaeudeDazu(g);
  for (const q of st.getQuads(null, nn(IVHB + 'anrechenbareGebaeudeflaeche'), null, null))
    if (!gebaeude.has(q.subject.value)) daten.push(quad(q.subject, nn(IVHB + 'stehtAuf'), P), quad(q.subject, q.predicate, lit(q.object.value, DEC)));
  for (const s of st.getSubjects(nn(RDF_TYPE), nn(IVHB + 'Gebaeudeseite'), null)) {
    const ziel = st.getObjects(s, nn(IVHB + 'gebaeudeAbstandZu'), null)[0];
    if (o(s, 'anliegend') === 'true') continue;
    const g = st.getObjects(s, nn(IVHB + 'seiteVon'), null)[0];
    if (!g) { warnung(`Warnung ${modell}: Gebäudeseite ${s.value} ohne ivhb:seiteVon, übersprungen`); continue; }
    gebaeudeDazu(g);
    daten.push(quad(s, nn(RDF_TYPE), nn(IVHB + 'Gebaeudeseite')), quad(s, nn(IVHB + 'seiteVon'), g), quad(g, nn(IVHB + 'hatSeite'), s));
    for (const p of ['vorsprung', 'vorsprungBreite']) {
      const v = st.getObjects(s, nn(IVHBA + p), null)[0]?.value;
      if (v !== undefined) daten.push(quad(s, nn(IVHBA + p), lit(v, DEC)));
    }
    for (const p of ['azimut', 'fassadenLaenge', 'grenzAbstand', 'grenzAbstandLotrecht', 'gebaeudeAbstand', 'baulinienAbstand', 'waldabstandslinienAbstand', 'gewaesserabstandslinienAbstand', 'waldAbstand', 'strassenAbstand', 'fassadenHoehe', 'dachaufbautenAnteil']) {
      const v = o(s, p);
      if (v !== undefined) daten.push(quad(s, nn(IVHB + p), lit(v, DEC)));
    }
    if (ziel) daten.push(quad(s, nn(IVHB + 'gebaeudeAbstandZu'), ziel));
    for (const p of ['giebelseite', 'attikaFassadenbuendig', 'grenzeAnStrasse']) for (const q of st.getQuads(s, nn(IVHB + p), null, null)) daten.push(q);
  }
  for (const q of st.getQuads(null, nn(BOT + 'hasStorey'), null, null)) {
    const el = st.getObjects(q.subject, nn(BOT + 'hasElement'), null);
    const g = gebaeude.has(q.subject.value) || el.length !== 1 || !gebaeude.has(el[0].value) ? q.subject : el[0];
    gebaeudeDazu(g);
    daten.push(quad(g, nn(BOT + 'hasStorey'), q.object), quad(q.object, nn(IVHB + 'geschossVon'), g));
    for (const x of st.getQuads(q.object, null, null, null)) if (x.object.termType !== 'BlankNode' && x.predicate.value !== BOT + 'hasSpace') daten.push(x);
    for (const r of st.getObjects(q.object, nn(BOT + 'hasSpace'), null)) {
      daten.push(quad(q.object, nn(BOT + 'hasSpace'), r), quad(r, nn(RDF_TYPE), nn(BOT + 'Space')));
      for (const p of [IVHBA + 'azAnrechenbar', IVHBA + 'raumflaeche', IVHB + 'raumName', IVHB + 'lichteHoehe', IVHB + 'lichteHoeheHalbeFlaeche', IVHBA + 'raumtypSia416', IVHBA + 'nutzungsangabe', IVHBA + 'hinweis'])
        daten.push(...st.getQuads(r, nn(p), null, null));
    }
  }
  const frei = new Set(daten.filter((q) => q.predicate.value === IVHB + 'seiteVon').map((q) => q.subject.value));
  for (const a of st.getSubjects(nn(RDFNS + 'predicate'), nn(IVHB + 'gebaeudeAbstandZu'), null))
    if (st.getObjects(a, nn(RDFNS + 'subject'), null).some((s) => frei.has(s.value))) daten.push(...st.getQuads(a, null, null, null));
  for (const f of st.getSubjects(nn(IVHB + 'anSeite'), null, null)) {
    const s = st.getObjects(f, nn(IVHB + 'anSeite'), null)[0];
    if (!frei.has(s.value)) continue;
    daten.push(quad(f, nn(IVHB + 'anSeite'), s));
    const a = o(f, 'fensterflaeche');
    if (a !== undefined) daten.push(quad(f, nn(IVHB + 'fensterflaeche'), lit(a, DEC)));
    for (const r of st.getSubjects(nn(BOT + 'adjacentElement'), f, null)) {
      daten.push(quad(r, nn(RDF_TYPE), nn(BOT + 'Space')), quad(r, nn(BOT + 'adjacentElement'), f));
      for (const q of [...st.getQuads(r, nn(LABEL), null, null), ...st.getQuads(r, nn(IVHB + 'raumName'), null, null)]) daten.push(q);
    }
  }
  for (const n of st.getSubjects(nn(RDF_TYPE), nn(IVHBA + 'AVGebaeude'), null)) daten.push(quad(n, nn(RDF_TYPE), nn(IVHBA + 'AVGebaeude')));
  for (const n of st.getSubjects(nn(RDF_TYPE), nn(IVHBA + 'Strassengebiet'), null)) daten.push(quad(n, nn(RDF_TYPE), nn(IVHBA + 'Strassengebiet')));
  return daten;
}

export interface Urteil { mass: string; fokus: string; ist: string; grenze: string | undefined; verletzt: boolean }
/** mass: nur bei R3 des Kerns (Geodienst lieferte keine Bodenbedeckung, K1b); die Regeln nennen das Mass im Grund */
export interface R3 { fokus: string; grund: string; mass?: string }
export interface Hinweis { fokus: string; text: string }
export interface Zustand { zustand: 'nichtGeregelt' | 'nichtAnwendbar'; fokus: string; mass: string; grund?: string }
export interface Ergebnisse { urteile: Urteil[]; r3: R3[]; hinweise: Hinweis[]; zustaende: Zustand[] }

/** Die Masse, die za-messwerte.mjs als Urteil liest (Reihenfolge wie dort). */
export const URTEILS_MASSE = ['lichteHoehe', 'lichteHoeheHalbeFlaeche', 'Ausnuetzungsziffer', 'baumassenziffer', 'gruenflaechenziffer', 'ueberbauungsziffer', 'gebaeudeLaenge', 'gebaeudeBreite', 'grenzAbstand', 'gebaeudeAbstandGebaeude', 'gebaeudeAbstandKleinbaute', 'baulinienAbstand', 'waldabstandslinienAbstand', 'gewaesserabstandslinienAbstand', 'waldAbstand', 'strassenAbstand', 'fassadenHoehe', 'dachNeigung', 'dachaufbautenAnteil',
  'vollgeschossZahl', 'untergeschossZahl', 'dachgeschossZahl', 'attikageschossZahl', 'dachUndAttikageschossZahl', 'wohnanteil', 'gewerbeanteil'];

/** Urteile, R3, Zustände und Hinweise aus dem Graphen nach den Regeln (za-messwerte.mjs Zeilen 153–176); verletzt = Fokus in SHACL. */
export function lesePaket(df: Fabrik, store: MusterStore, verletzteFokusse: Iterable<string>): Ergebnisse {
  const nn = (v: string) => df.namedNode(v), quad = df.quad.bind(df);
  const verletzt = new Set(verletzteFokusse);
  const kurz = (v: string) => v.replace(/^urn:(baukoerper|ifc):/, '');
  const urteile: Urteil[] = [], r3: R3[] = [], hinweise: Hinweis[] = [], zustaende: Zustand[] = [];
  for (const mass of URTEILS_MASSE) {
    for (const m of store.getSubjects(nn(IVHB + 'fuerMass'), nn(IVHB + mass), null)) {
      if (!store.has(quad(m, nn(RDF_TYPE), nn(IVHB + 'Pruefung')))) continue;
      const w = (p: string) => store.getObjects(m, nn(IVHB + p), null)[0]?.value;
      const ist = w('ist');
      if (ist === undefined) continue;
      urteile.push({ mass, fokus: kurz(w('fokus') ?? ''), ist, grenze: w('grenze'), verletzt: verletzt.has(m.value) });
    }
  }
  for (const q of store.getQuads(null, nn(IVHB + 'nichtPruefbar'), null, null)) r3.push({ fokus: kurz(q.subject.value), grund: q.object.value });
  const gruende = new Map<string, { r: number; t: string[] }>();
  for (const q of store.getQuads(null, nn(IVHB + 'grundText'), null, null)) {
    const f = store.getObjects(q.subject, nn(IVHB + 'grundFokus'), null)[0]?.value, p = store.getObjects(q.subject, nn(IVHB + 'grundMass'), null)[0]?.value;
    const r = Number(store.getObjects(q.subject, nn(IVHB + 'grundRang'), null)[0]?.value ?? 9), k = f + '|' + p, alt = gruende.get(k);
    if (!alt || r < alt.r) gruende.set(k, { r, t: [q.object.value] }); else if (r === alt.r && !alt.t.includes(q.object.value)) alt.t.push(q.object.value);
  }
  for (const z of ['nichtGeregelt', 'nichtAnwendbar'] as const)
    for (const q of store.getQuads(null, nn(IVHB + z), null, null))
      zustaende.push({ zustand: z, fokus: kurz(q.subject.value), mass: q.object.value.replace(IVHB, ''),
        grund: (gruende.get(q.subject.value + '|' + q.object.value)?.t ?? []).sort().join('; ') || undefined });
  for (const q of store.getQuads(null, nn(IVHBA + 'hinweis'), null, null).filter((x) => x.object.termType === 'Literal' && x.subject.value.startsWith('urn:')))
    hinweise.push({ fokus: kurz(q.subject.value), text: q.object.value });
  const sortiert = <T>(a: T[]) => a.sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y), 'de', { numeric: true }));
  return { urteile: sortiert(urteile), r3: sortiert(r3), hinweise: sortiert(hinweise), zustaende: sortiert(zustaende) };
}
