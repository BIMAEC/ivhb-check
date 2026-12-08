/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// Erzeugt eine IDS 1.0 aus der Ontologie. Eingabe sind die Tripel von
// ontologie/erkennung.ttl (ivhba:IdsSpezifikation als Sicht auf eine ivhba:Erkennung; jede Anforderung zeigt auf eine
// ivhba:Abbildung, aus der Facette, Attribut, Merkmal, Pset, Beziehung und System kommen), merkmale.ttl (Pset- und Merkmalsnamen) und
// Ivhb-zh.ttl und recht-zh.ttl (Werte der Messparameter, ivhba:werteAus; MP_Nutzung_* in ivhb-zh.ttl).
// Dieselben Abbildungen führt fakten.ts aus (src/fakten/erkennung.ts). Klasse+PredefinedType kommen aus der lokalen bSDD-Kopie
// (ifc43.ts). Reine Funktion: gleiche Tripel und Angaben = gleiche Datei (alles sortiert). Kein Einfluss auf Urteile.
// Eigene Psets: verlangt wird Ivhb_<Thema>; der alte Name (dct:replaces) ist im Übergang ebenfalls erlaubt (Aufzählung).
import { IFC43, IFC43_OBER } from '../fakten/ifc43.ts';
export { IFC43_SHA256 } from '../fakten/ifc43.ts';

/** Ein Tripel als RDF/JS-ähnliche Terme (n3, oxigraph) */
export interface IdsTerm { termType: string; value: string }
export interface IdsQuad { subject: IdsTerm; predicate: IdsTerm; object: IdsTerm }
export interface IdsInfo { title: string; version: string; date: string; description?: string; purpose?: string; milestone?: string;
  /** IDS ifcVersion, Vorgabe «IFC4 IFC4X3_ADD2» (Konzept Frage 4 offen) */ ifcVersion?: string }

const IV = 'https://w3id.org/ivhb/ableitung#', RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const IVHB = 'https://w3id.org/ivhb#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', DCT = 'http://purl.org/dc/terms/';
const IFCP = 'https://w3id.org/ivhb/ifcp/', BSDDP = 'https://identifier.buildingsmart.org/uri/buildingsmart/ifc/4.3/prop/';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** ifc43-Code -> IDS-Entität und PredefinedType (z. B. IfcSlabROOF -> IFCSLAB, ROOF), aus der bSDD-Kopie */
export function idsEntitaet(code: string): { name: string; predefinedType?: string } {
  const ober = IFC43_OBER[code];
  if (ober && code.startsWith(ober) && /^[A-Z][A-Z0-9_]*$/.test(code.slice(ober.length))) return { name: ober.toUpperCase(), predefinedType: code.slice(ober.length) };
  if (!(code in IFC43_OBER)) throw new Error(`IDS: ${code} fehlt in der lokalen bSDD-Kopie`);
  return { name: code.toUpperCase() };
}

/** Wert als XSD-Muster ohne Rücksicht auf Gross-/Kleinschreibung (XSD kennt keinen Schalter): «WOHNEN» -> «[Ww][Oo]…» */
const ohneSchreibweise = (w: string) => [...w].map((c) => (c.toLowerCase() !== c.toUpperCase() ? `[${c.toUpperCase()}${c.toLowerCase()}]`
  : c.replace(/[.\\?*+{}()|[\]^$-]/g, '\\$&'))).join('');

/** IDS 1.0 als XML-Text */
export function erzeugeIds(quads: IdsQuad[], info: IdsInfo): { xml: string; anzahl: { spezifikationen: number; anforderungen: number } } {
  const je = new Map<string, Map<string, IdsTerm[]>>();
  for (const q of quads) {
    const s = q.subject.value; let m = je.get(s); if (!m) je.set(s, (m = new Map()));
    const l = m.get(q.predicate.value) ?? []; l.push(q.object); m.set(q.predicate.value, l);
  }
  const alle = (s: string, p: string) => je.get(s)?.get(p) ?? [];
  const eins = (s: string, p: string) => alle(s, p)[0]?.value;
  const werte = (s: string, p: string) => alle(s, p).map((o) => o.value).sort();
  const wahr = (s: string) => eins(s, IV + 'pflicht') === 'true';
  const reihe = (s: string) => Number(eins(s, IV + 'reihe') ?? 0);

  const wertXml = (vs: string[], muster?: string, tag = 'value') => {
    if (muster !== undefined) return `<ids:${tag}><xs:restriction base="xs:string"><xs:pattern value="${esc(muster)}"/></xs:restriction></ids:${tag}>`;
    if (!vs.length) return '';
    if (vs.length === 1) return `<ids:${tag}><ids:simpleValue>${esc(vs[0])}</ids:simpleValue></ids:${tag}>`;
    return `<ids:${tag}><xs:restriction base="xs:string">${vs.map((v) => `<xs:enumeration value="${esc(v)}"/>`).join('')}</xs:restriction></ids:${tag}>`;
  };
  const code = (k: string) => { if (!k.startsWith(IFC43)) throw new Error(`IDS: Klasse ${k} ist nicht ifc43:`); return k.slice(IFC43.length); };
  const unter = (k: string, o: string) => { for (let x: string | null = k; x; x = IFC43_OBER[x] ?? null) if (x === o) return true; return false; };
  // Klassen einer Regel (s) bzw. des Ganzen einer partOf-Abbildung; enger: die gemeinsame ivhba:nurFuer der Abbildungen (nur), je Paar
  // die speziellere Klasse (Aussenwand IfcWall ∪ IfcCurtainWall, nurFuer IfcWall -> IfcWall)
  const klassenVon = (s: string, nur: string[]) => {
    const ks = werte(s, IV + 'klasse').map(code);
    if (!nur.length) return ks;
    return [...new Set(ks.flatMap((k) => nur.flatMap((n) => (unter(n, k) ? [n] : unter(k, n) ? [k] : []))))].sort();
  };
  // Anwendbarkeit (Regel s, eingeschränkt) oder partOf (Abbildung s): Klassen (ifc43:) und/oder ivhba:entitaet, dazu ivhba:predefinedType
  const entitaetXml = (s: string, nur: string[] = []) => {
    const klassen = klassenVon(s, nur).map(idsEntitaet);
    if (nur.length && !klassen.length) throw new Error(`IDS: ${s} und ivhba:nurFuer ${nur} haben keine gemeinsame Klasse`);
    const namen = [...new Set([...klassen.map((k) => k.name), ...werte(s, IV + 'entitaet')])].sort();
    const pts = [...new Set([...klassen.map((k) => k.predefinedType).filter((x): x is string => !!x), ...werte(s, IV + 'predefinedType')])].sort();
    if (!namen.length) throw new Error(`IDS: ${s} ohne Klasse`);
    if (klassen.some((k) => k.predefinedType) && klassen.length > 1) throw new Error(`IDS: ${s} mischt Klassen mit PredefinedType`);
    return `<ids:entity>${wertXml(namen, undefined, 'name')}${wertXml(pts, undefined, 'predefinedType')}</ids:entity>`;
  };
  const card = (s: string) => `cardinality="${wahr(s) ? 'required' : 'optional'}"`;
  // Bedingung einer Abbildung: Klassifikation mit Wert in der Anwendbarkeit, z. B. nur Räume mit SIA 416 = HNF
  const bedingungXml = (s: string) => werte(s, IV + 'bedingung').map((b) => {
    const k = eins(b, IV + 'abbildung') ?? '';
    if (eins(k, IV + 'facette') !== 'classification' || !werte(b, IV + 'wert').length) throw new Error(`IDS: Bedingung an ${s} ist keine Klassifikation mit Wert`);
    return `<ids:classification>${wertXml(werte(b, IV + 'wert'))}${wertXml(werte(k, IV + 'system'), undefined, 'system')}</ids:classification>`;
  }).join('');
  let anforderungen = 0;
  // Anforderung a zeigt auf eine Abbildung b: an a nur die Pflicht (Spezifikation als dünne Gruppierung);
  // Facette, Attribut, Merkmal, Pset, Datentyp, Beziehung und erlaubte Werte stehen an der Abbildung b.
  const anforderung = (a: string): string => {
    anforderungen++;
    const b = eins(a, IV + 'abbildung');
    if (!b || !je.has(b)) throw new Error(`IDS: Anforderung ohne Abbildung (${a})`);
    const ab = (p: string) => eins(b, p), abs = (p: string) => werte(b, p);
    // ivhba:werteAus: Werte stehen an Messparametern (ivhb:parameter); Muster statt Aufzählung, Gross-/Kleinschreibung egal wie in R0wg
    const ausParametern = abs(IV + 'werteAus').map((p) => {
      const w = eins(p, IVHB + 'parameter');
      if (w === undefined) throw new Error(`IDS: ${p} ohne ivhb:parameter (ivhb-zh.ttl geladen?)`);
      return ohneSchreibweise(w);
    });
    const werteXml = () => wertXml(abs(IV + 'wert'), ausParametern.length ? ausParametern.sort().join('|') : ab(IV + 'muster'));
    const f = eins(b, IV + 'facette');
    if (f === 'attribute') return `<ids:attribute ${card(a)}>${wertXml([eins(b, IV + 'name') as string], undefined, 'name')}${werteXml()}</ids:attribute>`;
    if (f === 'material') return `<ids:material ${card(a)}/>`;
    if (f === 'classification') return `<ids:classification ${card(a)}>${werteXml()}${wertXml(abs(IV + 'system'), undefined, 'system')}</ids:classification>`;
    if (f === 'partOf') {
      // Mehrere ivhba:beziehung sind Alternativen (Teil oder enthalten, über die Öffnung). IDS 1.0 kennt kein
      // «oder» zweier Beziehungen; ohne relation gelten alle Beziehungen, rekursiv und gemischt (User Manual partOf). Darum: genau eine
      // Beziehung -> relation, mehrere oder keine -> ohne relation.
      const rels = abs(IV + 'beziehung');
      return `<ids:partOf${rels.length === 1 ? ` relation="${esc(rels[0])}"` : ''} ${card(a)}>${entitaetXml(b)}</ids:partOf>`;
    }
    if (f === 'property') {
      const m = eins(b, IV + 'merkmal') as string;
      let psets: string[], name: string, uri = '';
      if (m.startsWith(BSDDP)) {
        name = decodeURIComponent(m.slice(BSDDP.length)); psets = abs(IV + 'propertySet'); uri = ` uri="${esc(m)}"`;
        if (!psets.length) throw new Error(`IDS: ${m} ohne ivhba:propertySet`);
      } else if (m.startsWith(IFCP)) {
        const ps = eins(m, IFCP + 'pset'), n = eins(m, IFCP + 'ifcName');
        const roh = decodeURIComponent(m.slice(IFCP.length)), i = roh.indexOf('.');
        psets = [ps ?? roh.slice(0, i)]; name = n ?? roh.slice(i + 1);
        // Übergang: der alte Pset-Name (dct:replaces) ist ebenfalls erlaubt
        for (const alt of werte(m, DCT + 'replaces')) { const r = decodeURIComponent(alt.slice(IFCP.length)); psets.push(r.slice(0, r.indexOf('.'))); }
        psets = [...new Set(psets)].sort();
      } else throw new Error(`IDS: Merkmal ${m} weder bsddp: noch ifcp:`);
      // ivhba:schreibweise: weitere Schreibweise des Namens (z. B. IFC4X3), in der IDS als Aufzählung
      const dt = ab(IV + 'datentyp');
      return `<ids:property${dt ? ` dataType="${esc(dt)}"` : ''}${uri} ${card(a)}>${wertXml(psets, undefined, 'propertySet')}${wertXml([...new Set([name, ...abs(IV + 'schreibweise')])].sort(), undefined, 'baseName')}${werteXml()}</ids:property>`;
    }
    throw new Error(`IDS: Facette ${f} unbekannt (${b})`);
  };
  const bedarfe = [...je.keys()].filter((s) => alle(s, RDF_TYPE).some((o) => o.value === IV + 'IdsSpezifikation'))
    .sort((x, y) => reihe(x) - reihe(y) || x.localeCompare(y));
  const iv = info.ifcVersion ?? 'IFC4 IFC4X3_ADD2';
  const specs = bedarfe.map((s) => {
    const id = eins(s, DCT + 'identifier') ?? s, label = eins(s, RDFS + 'label') ?? '';
    const anf = alle(s, IV + 'anforderung').map((o) => o.value).sort((x, y) => reihe(x) - reihe(y) || x.localeCompare(y));
    const attr = (k: string, v?: string) => (v ? ` ${k}="${esc(v)}"` : '');
    const regel = eins(s, IV + 'regel');
    if (!regel || !alle(regel, RDF_TYPE).some((o) => o.value === IV + 'Erkennung')) throw new Error(`IDS: ${id} ohne Erkennungsregel (ivhba:regel)`);
    const nur = [...new Set(anf.flatMap((a) => werte(eins(a, IV + 'abbildung') ?? '', IV + 'nurFuer').map(code)))];
    return `    <ids:specification name="${esc(`${id} ${label}${wahr(s) ? '' : ' (optional)'}`)}" ifcVersion="${iv}" identifier="${esc(id)}"`
      + `${attr('description', eins(s, RDFS + 'comment'))}${attr('instructions', eins(s, IV + 'anleitung'))}>\n`
      + `      <ids:applicability minOccurs="${wahr(s) ? 1 : 0}" maxOccurs="unbounded">${entitaetXml(regel, nur)}${anf.map((a) => bedingungXml(eins(a, IV + 'abbildung') ?? '')).join('')}</ids:applicability>\n`
      + `      <ids:requirements>\n${anf.map((a) => '        ' + anforderung(a)).join('\n')}\n      </ids:requirements>\n    </ids:specification>`;
  });
  const opt = (k: string, v?: string) => (v ? `    <ids:${k}>${esc(v)}</ids:${k}>\n` : '');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://standards.buildingsmart.org/IDS http://standards.buildingsmart.org/IDS/1.0/ids.xsd">
  <ids:info>
    <ids:title>${esc(info.title)}</ids:title>
${opt('version', info.version)}${opt('description', info.description)}${opt('date', info.date)}${opt('purpose', info.purpose)}${opt('milestone', info.milestone)}  </ids:info>
  <ids:specifications>
${specs.join('\n')}
  </ids:specifications>
</ids:ids>
`;
  return { xml, anzahl: { spezifikationen: specs.length, anforderungen } };
}
