/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * TS.I Schritt 3a: der Kontext der Parzelle (Geodienste und Flags aus `Kontext`) als RDF, so wie
 * messwerte_sparql.schreibe_modell (Tag python-referenz) ihn vor den Rezepten in den Faktengraphen schreibt:
 * Parzelle, AV-Gebäude, Verkehrsbaulinien, Wald- und Gewässerabstandslinien, Waldgrenzen, Strassengebiet, Bodenflächen,
 * je `urn:<art>:<i>` mit `geo:hasGeometry <urn:<art>:<i>:geometrie>` und `geo:asWKT`, dazu Label, Bodenart, Quelle und die
 * Flags ohneWald-/ohneGewaesserabstandslinie an der Parzelle. Ohne fs und Netz.
 */

export interface Term { termType: string; value: string }
export interface Quad { subject: Term; predicate: Term; object: Term }
export interface DataFactory {
  namedNode(v: string): Term;
  literal(v: string, langOrDt?: string | Term): Term;
  quad(s: Term, p: Term, o: Term): Quad;
}

/** Ein Eintrag eines Geodienstes wie `Geodienst` in src/index.ts */
export interface KontextEintrag { wkt: string; merkmale?: { label?: string; bodenArt?: string; quelle?: string; strassenname?: string } }
export interface KontextEingabe {
  geodienste?: Partial<Record<'parzelle' | 'avGebaeude' | 'verkehrsbaulinien' | 'waldabstandslinien' | 'waldgrenzen'
    | 'gewaesserabstandslinien' | 'strassengebiet' | 'bodenflaechen', KontextEintrag[]>>;
  ohneWaldabstandslinie?: boolean;
  ohneGewaesserabstandslinie?: boolean;
}

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const GEO = 'http://www.opengis.net/ont/geosparql#', IVHBA = 'http://example.org/ivhb-ableitung#';
const XSD_BOOLEAN = 'http://www.w3.org/2001/XMLSchema#boolean';

/** Art im Kontext -> [Stamm der IRI, Klasse in ivhba:] in der Reihenfolge von schreibe_modell */
const ARTEN: Array<[keyof NonNullable<KontextEingabe['geodienste']>, string, string]> = [
  ['avGebaeude', 'avgebaeude', 'AVGebaeude'],
  ['verkehrsbaulinien', 'verkehrsbaulinie', 'Verkehrsbaulinie'],
  ['waldabstandslinien', 'waldabstandslinie', 'Waldabstandslinie'],
  ['waldgrenzen', 'waldgrenze', 'Waldgrenze'],
  ['gewaesserabstandslinien', 'gewaesserabstandslinie', 'Gewaesserabstandslinie'],
  ['strassengebiet', 'strassengebiet', 'Strassengebiet'],
  ['bodenflaechen', 'bodenflaeche', 'Bodenflaeche'],
];

/** Kontext als Quads (Reihenfolge wie schreibe_modell; der Graph ist eine Menge). */
export function kontextAlsRdf(df: DataFactory, k: KontextEingabe): Quad[] {
  const N = (v: string) => df.namedNode(v);
  const aus: Quad[] = [];
  const add = (s: string, p: string, o: Term) => aus.push(df.quad(N(s), N(p), o));
  const geometrie = (s: string, klasse: string, wkt: string) => {
    add(s, RDF_TYPE, N(IVHBA + klasse));
    add(s, GEO + 'hasGeometry', N(s + ':geometrie'));
    add(s + ':geometrie', GEO + 'asWKT', df.literal(wkt, N(GEO + 'wktLiteral')));
  };
  const g = k.geodienste ?? {};
  // parzelle_aus_lauf: eine Parzelle oder keine; leerer Text wie «keine»
  const parzelle = g.parzelle?.[0]?.wkt;
  if (parzelle) geometrie('urn:parzelle:eigene', 'AVParzelle', parzelle);
  for (const [art, stamm, klasse] of ARTEN) {
    (g[art] ?? []).forEach((e, i) => {
      const s = `urn:${stamm}:${i}`;
      geometrie(s, klasse, e.wkt);
      const m = e.merkmale ?? {};
      if (art === 'avGebaeude' && m.label) add(s, RDFS_LABEL, df.literal(m.label));
      if (art === 'strassengebiet' && m.strassenname) add(s, RDFS_LABEL, df.literal(m.strassenname));
      if (art === 'bodenflaechen') {
        add(s, IVHBA + 'bodenArt', df.literal(m.bodenArt ?? ''));
        add(s, IVHBA + 'quelle', df.literal(m.quelle ?? ''));
      }
    });
  }
  // WA.1 / AL.1: Ebene da, keine Linie in Kraft; nur mit Parzelle (wie schreibe_modell)
  const wahr = () => df.literal('true', N(XSD_BOOLEAN));
  if (parzelle && k.ohneWaldabstandslinie) add('urn:parzelle:eigene', IVHBA + 'ohneWaldabstandslinie', wahr());
  if (parzelle && k.ohneGewaesserabstandslinie) add('urn:parzelle:eigene', IVHBA + 'ohneGewaesserabstandslinie', wahr());
  return aus;
}
