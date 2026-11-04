/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Pure text generation for the Baurechtsbot prompts — no React, no network.
 * Lives outside `BaurechtPromptDialog.tsx` so the exact prompt text a user
 * would paste into a bot can also be produced by tests and evaluation
 * harnesses (e.g. checking how consistently a bot's answer parses through
 * `shaclSerialize.ts` and validates in `baurechtCompliance.ts`).
 *
 * `buildTriplesPrompt` asks for exactly the SHACL shape pattern
 * `lib/rdf/baurechtCompliance.ts` builds (`ivhb:VollgeschosszahlShape`
 * etc.), so a conforming answer parses straight into the check dialog's
 * Soll-Graph field via `parseShapesAutoDetect`.
 */

import { LIMIT_TERMS, termBullet } from './ivhbTerms';
import { KANTONSNORMEN } from './ivhbRegistry';

/**
 * The cantonal substitute values the prompt names («Kniestockhöhe 1.5 m (§ 275 Abs. 2)», …): the `ivhb:promptText` of every
 * cantonal norm (ontology), each text once. No number or article is written in this file.
 */
export const ERSATZWERTE = [...new Set(KANTONSNORMEN.filter((n) => n.kanton === 'ZH').flatMap((n) => ('promptText' in n && n.promptText ? [n.promptText] : [])))].join('; ');

/**
 * A prompt bullet for a quantity without the ontology's hint «nur nennen, wenn die BZO selbst …»: with the order municipality,
 * canton, Bund that hint would contradict the rule. When a quantity is named is said once, in `RANGFOLGE`.
 */
const bullet = (term: Parameters<typeof termBullet>[0]): string => termBullet(term).replace(` ${term.omitHint}`, '');

/** One short bullet for the limits that only few BZO name: the Kniestockhöhe, the numbers of Dach-, Attika- and
 *  Untergeschosse, the Gebäudelänge/-breite and the Überbauungsziffer (labels and definition from the ontology). Short on purpose: the Atlas chat takes
 *  at most 10 000 characters per message. */
function geschossBullet(): string {
  const k = LIMIT_TERMS.kniestockHoehe;
  const zahlen = [LIMIT_TERMS.dachgeschossZahl, LIMIT_TERMS.attikageschossZahl, LIMIT_TERMS.untergeschossZahl].map((t) => t.label).join('; ');
  return `- Nach der Rangfolge unten; sonst weglassen, nie schätzen, nie aus anderen Grössen ableiten oder halbieren: ${k.label} (in ${k.unit}; ${k.definition}); ${zahlen} (Dach- und Attikageschosse als ganze Zahl; die anrechenbare Untergeschosszahl als Dezimalzahl, «1/2» = 0.5); ${LIMIT_TERMS.gebaeudeLaenge.label} und ${LIMIT_TERMS.gebaeudeBreite.label} (in m); ${LIMIT_TERMS.ueberbauungsziffer.label} (${LIMIT_TERMS.ueberbauungsziffer.definition}).`;
}

// Same underlying questions as `buildBaurechtPrompt`'s bullets below, plus
// Grenzabstand (the classic JSON prompt/format has no field for it — this
// one needs it because the requested shape pattern includes Hauptwohnseite/
// AndereGebaeudeseite). Kept separate from that prompt's own bullet list
// rather than shared, so editing one doesn't silently change the other.
const B_ZONE = `- Zone gemäss Zonenplan (genaue Bezeichnung der Gemeinde). Liegt die Parzelle in mehreren Bauzonen, wähle GENAU EINE Zone, die mit dem grössten Flächenanteil, und nimm ALLE Werte nur aus ihr (nie mischen). Feld zone: zuerst diese Zone, danach die übrigen mit Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»`;
/** The second request repeats the zone rule in few words: the parcel information above already names the zone. */
const B_ZONE_KURZ = `- Zone gemäss Zonenplan (Feld zone: zuerst die Zone mit dem grössten Flächenanteil, danach die übrigen mit Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»); nimm ALLE Werte nur aus der ersten Zone (nie mischen)`;
const B_UNTERGESCHOSS =`- Ob Untergeschosse zur Vollgeschosszahl zählen. Standardwert ist false (§ 275 PBG: Untergeschosse sind keine Vollgeschosse); true nur, wenn die BZO sie ausdrücklich zu den Vollgeschossen zählt (Artikel im Feld rechtsgrundlage)`;
const B_FLAECHE = `- Fläche der Parzelle gemäss amtlicher Vermessung/Kataster (in m²)`;
const B_AUSNUETZUNG = `- Art der Ausnützungsbeschränkung, die für diese Parzelle (Zone) gilt: entweder die Ausnützungsziffer (Verhältnis der anrechenbaren Geschossfläche zur Grundstücksfläche, Dezimalzahl) ODER die Baumassenziffer (in m³/m², Verhältnis des Bauvolumens über dem massgebenden Terrain zur anrechenbaren Grundstücksfläche, § 258 PBG). Welche gilt, steht in der Grundmasse-Tabelle der Zone (die Baumassenziffer kann auch in Wohnzonen gelten, die Ausnützungsziffer in Gewerbezonen); nenne nur die geltende.`;
const B_GRENZABSTAND = `- Grosser und kleiner Grenzabstand (in BZO-Dokumenten meist «Grundabstand»; in m)`;
const B_RECHTSGRUNDLAGE = `- Die relevante Rechtsgrundlage (kurz: Artikel der BZO bzw. Paragraph des PBG)`;

/** The same rule in few words, for the single prompt that is pasted by hand (it has to stay under the limit of the chat). */
const RANGFOLGE_KURZ = `- Rangfolge, bei jeder Grösse einzeln: 1. BZO der Gemeinde, 2. dann ausdrücklich PBG/ABV prüfen, ob dort ein Mass steht, auch wenn die BZO schweigt (nicht bei Ausnützungs- und Baumassenziffer: nur BZO), 3. Bundesrecht; immer mit Fundstelle, sonst weglassen. Kanton/Bund auch in «ebene» («Grösse: Kanton (§ …)»). Ersatzwerte: ${ERSATZWERTE}; KEINER für Fassaden- und Gesamthöhe (25 m = Hochhausgrenze, § 279) und keine Zuschläge (§ 280). Bei altem Recht (bis 29.2.2028) die für die Gemeinde geltende Fassung nennen. Kein Fallback bei «anderer Begriff».`;

/**
 * The order the sources are consulted in, for every quantity: the municipality first, the canton where the municipality
 * prescribes nothing, the Bund where neither does. A value of the canton or the Bund needs its article and is announced in
 * `ivhb:ebene`, so the app can show where each limit comes from.
 */
const RANGFOLGE = `- Rangfolge, bei jeder Grösse einzeln: 1. BZO der Gemeinde. 2. Dann immer ausdrücklich das kantonale Recht (PBG, ABV) prüfen, ob dort ein Mass festgelegt ist, auch wenn die BZO schweigt; Ausnahme Ausnützungs- und Baumassenziffer: rein kommunal, nur BZO. 3. Dann das Bundesrecht. Immer mit Fundstelle (Artikel oder Paragraph, nie «Geodaten», «GIS» oder «Zonenparameter»), sonst weglassen. Kanton/Bund-Werte stehen als Shape UND als «Grösse: Kanton (§ …)» bzw. «Grösse: Bund (Art. …)» in «ebene». Ersatzwerte, wenn die BZO nichts sagt: ${ERSATZWERTE}. KEIN Ersatzwert: Fassadenhöhe und Gesamthöhe (die 25 m aus § 279 Abs. 1 PBG sind die Hochhausgrenze; die Höhe bestimmt die Gemeinde, § 279 Abs. 2); Zuschläge (giebelseitig, Attika; § 280 PBG); Zahl der Dach-, Attika- und Untergeschosse (§ 276 Abs. 2 gilt nur für Vollgeschosse). Altes Recht (Übergang bis 29.2.2028): die für die Gemeinde geltende Fassung mit Ebene und §. KEIN Fallback bei «anderer Begriff», bei Brandschutz- und anderen Fachabständen, bei Werten für andere Grössen (z. B. Kleinbauten statt Gebäudeabstand). «nicht geregelt» und «nicht gefunden» erst, wenn BZO, Kanton und Bund nichts vorschreiben.`;

const TRIPLES_INFO_BULLETS = [
  B_ZONE,
  bullet(LIMIT_TERMS.vollgeschossZahl),
  B_UNTERGESCHOSS,
  B_FLAECHE,
  B_AUSNUETZUNG,
  bullet(LIMIT_TERMS.gesamtHoehe),
  bullet(LIMIT_TERMS.fassadenHoehe),
  geschossBullet(),
  B_GRENZABSTAND,
  B_RECHTSGRUNDLAGE,
].join('\n');

/**
 * The prompt in two requests (the Atlas API takes at most about 10 000 characters per message): the first asks the
 * core limits of every check, the second the rest (Geschossart limits, Länge/Breite, Ziffern, Gebäudeabstand, Grünfläche).
 * `'alle'` is the single prompt for a chat the user pastes into by hand.
 */
export type PromptTeil = 'alle' | 1 | 2;

/** The quantities each request asks, for the rule that a reason in `ohneGrenzwert` is only written for one of them. */
const GROESSEN_TEIL: Record<PromptTeil, string> = {
  alle: 'Vollgeschosszahl, Höhen, Kniestockhöhe, Gebäudelänge, Gebäudebreite, Zahl der Dach-, Attika- oder Untergeschosse, Ziffern, Grenzabstand',
  1: 'Vollgeschosszahl, Gesamthöhe, Fassadenhöhe, Ausnützungs- bzw. Baumassenziffer, grosser und kleiner Grenzabstand',
  2: 'Kniestockhöhe, Gebäudelänge, Gebäudebreite, Zahl der Dach-, Attika- oder Untergeschosse, Überbauungsziffer, Gebäudeabstand, Grünflächenziffer, Grenzabstand für Kleinbauten, Fassadenhöhe giebelseitig',
};

const BULLETS_TEIL: Record<PromptTeil, string> = {
  alle: TRIPLES_INFO_BULLETS,
  1: [
    B_ZONE,
    bullet(LIMIT_TERMS.vollgeschossZahl),
    B_UNTERGESCHOSS,
    B_FLAECHE,
    B_AUSNUETZUNG,
    bullet(LIMIT_TERMS.gesamtHoehe),
    bullet(LIMIT_TERMS.fassadenHoehe),
    B_GRENZABSTAND,
    B_RECHTSGRUNDLAGE,
  ].join('\n'),
  2: [
    B_ZONE_KURZ,
    geschossBullet(),
    bullet(LIMIT_TERMS.gebaeudeAbstand),
    bullet(LIMIT_TERMS.gruenflaechenziffer),
    bullet(LIMIT_TERMS.kleinbautenGrenzabstand),
    bullet(LIMIT_TERMS.giebelFassadenHoehe),
    B_RECHTSGRUNDLAGE,
  ].join('\n'),
};

/** Parcel identifiers known to the viewer (cadastre / georeference). Handed to
 *  the bot so an address its own address service cannot resolve can still be
 *  pinned down. */
export interface PromptParcelInfo {
  /** Parzellennummer, e.g. "3052" (without canton). */
  nummer?: string;
  /** EGRID, e.g. "CH367760408580". */
  egrid?: string;
  /** Swiss LV95 coordinates (EPSG:2056) of the building/parcel. */
  lv95?: { e: number; n: number };
  /** Political municipality, e.g. "Maur" — the Ort of an address may be an Ortsteil/Postort Atlas does not know (Ebmatingen, Glattbrugg). */
  gemeinde?: string;
  /** Zones of the land-use plan the parcel lies in (largest share first). */
  zonen?: Array<{ code: string; bezeichnung: string; anteilProzent: number }>;
}

/** Slivers below this share (a boundary running along the parcel edge) are not worth naming. */
const MIN_ZONE_SHARE_PERCENT = 1;

function zonenSatz(alle: PromptParcelInfo['zonen']): string {
  const zonen = alle?.filter((z) => z.anteilProzent >= MIN_ZONE_SHARE_PERCENT);
  if (!zonen || zonen.length === 0) return '';
  const liste = zonen
    .map((z) => {
      const name = z.bezeichnung || z.code;
      const code = z.code && z.bezeichnung && !z.bezeichnung.includes(z.code) ? ` (${z.code})` : '';
      return `${name}${code} ${Math.round(z.anteilProzent)} %`;
    })
    .join(', ');
  const mehrere = zonen.length > 1 ? ' Die Parzelle liegt in mehreren Zonen: massgebend ist die Zone mit dem grössten Flächenanteil.' : '';
  return `\nZone laut kantonaler Nutzungsplanung (GIS-ZH): ${liste}.${mehrere} Verwende die Werte dieser Zone aus der BZO.`;
}

/**
 * How the parcel is named when there is no address (vacant lot, new building, address unknown): number,
 * municipality and EGRID. The number alone is ambiguous across municipalities; the EGRID and the
 * coordinates in the parcel line make it unique. Empty without any parcel information.
 */
export function parzellenBezeichnung(parcel: PromptParcelInfo | undefined): string {
  if (!parcel) return '';
  const teile: string[] = [];
  if (parcel.nummer) teile.push(`Parzelle Nr. ${parcel.nummer}`);
  if (parcel.gemeinde) teile.push(`Gemeinde ${parcel.gemeinde}`);
  if (parcel.egrid) teile.push(`EGRID ${parcel.egrid}`);
  if (teile.length === 0 && parcel.lv95) teile.push(`Parzelle bei LV95 E ${parcel.lv95.e.toFixed(0)} / N ${parcel.lv95.n.toFixed(0)}`);
  return teile.join(', ');
}

function parcelLine(parcel: PromptParcelInfo | undefined, adresse: string, keineAdresse = false): string {
  if (!parcel) return '';
  const parts: string[] = [];
  if (parcel.nummer) parts.push(`Parzelle Nr. ${parcel.nummer}`);
  if (parcel.egrid) parts.push(`EGRID ${parcel.egrid}`);
  if (parcel.lv95) parts.push(`Koordinaten LV95 (EPSG:2056) E ${parcel.lv95.e.toFixed(1)} / N ${parcel.lv95.n.toFixed(1)}`);
  if (parts.length === 0 && !parcel.gemeinde && !(parcel.zonen && parcel.zonen.length > 0)) return '';
  const amtlich = parts.length > 0
    ? `
Amtliche Vermessung: ${parts.join(', ')}. ${keineAdresse ? 'Es gibt keine Adresse: bestimme die Parzelle allein anhand dieser Angaben (EGRID und Koordinaten sind eindeutig, die Parzellennummer gilt nur innerhalb der Gemeinde).' : 'Nutze sie zusätzlich zur Adresse, um die Parzelle eindeutig zu bestimmen.'}`
    : '';
  const gemeinde = !keineAdresse && parcel.gemeinde && !adresse.includes(parcel.gemeinde)
    ? `
Politische Gemeinde: ${parcel.gemeinde}. Der Ort in der Adresse ist ein Ortsteil bzw. Postort; suche die Adresse im Zweifel auch mit «${parcel.gemeinde}» als Ort.`
    : '';
  return `${amtlich}${gemeinde}${zonenSatz(parcel.zonen)}
`;
}

/** The shapes of the example the bot imitates: [shape, target class, path, comparison, placeholder]. One line each:
 *  the Atlas chat takes at most 10 000 characters per message (checked by a test), so the example is compact
 *  and carries no `sh:message` (the check never reads it). */
const EXAMPLE_SHAPES: ReadonlyArray<readonly [string, string, string, 'maxInclusive' | 'minInclusive', string]> = [
  ['VollgeschosszahlShape', 'Gebaeude', 'vollgeschossZahl', 'maxInclusive', 'Zahl Vollgeschosse'],
  ['GesamtHoeheShape', 'Gebaeude', 'gesamtHoehe', 'maxInclusive', 'Zahl Gebäudehöhe in m'],
  ['FassadenHoeheShape', 'Gebaeude', 'fassadenHoehe', 'maxInclusive', 'Zahl Fassadenhöhe traufseitig in m'],
  ['KniestockHoeheShape', 'Dachgeschoss', 'kniestockHoehe', 'maxInclusive', 'Zahl Kniestockhöhe in m'],
  ['GebaeudeLaengeShape', 'Gebaeude', 'gebaeudeLaenge', 'maxInclusive', 'Zahl Gebäudelänge in m'],
  ['GebaeudeBreiteShape', 'Gebaeude', 'gebaeudeBreite', 'maxInclusive', 'Zahl Gebäudebreite in m'],
  ['DachgeschosszahlShape', 'Gebaeude', 'dachgeschossZahl', 'maxInclusive', 'Zahl Dachgeschosse'],
  ['AttikageschosszahlShape', 'Gebaeude', 'attikageschossZahl', 'maxInclusive', 'Zahl Attikageschosse'],
  ['UntergeschosszahlShape', 'Gebaeude', 'untergeschossZahl', 'maxInclusive', 'Zahl anrechenbare Untergeschosse'],
  ['AusnuetzungszifferShape', 'Grundstueck', 'Ausnuetzungsziffer', 'maxInclusive', 'Zahl Ausnützungsziffer'],
  ['BaumassenzifferShape', 'Grundstueck', 'baumassenziffer', 'maxInclusive', 'Zahl Baumassenziffer in m³/m²'],
  ['UeberbauungszifferShape', 'Grundstueck', 'ueberbauungsziffer', 'maxInclusive', 'Zahl Überbauungsziffer'],
  ['HauptwohnseiteShape', 'Hauptwohnseite', 'grenzAbstand', 'minInclusive', 'Zahl grosser Grenzabstand in m'],
  ['AndereGebaeudeseiteShape', 'AndereGebaeudeseite', 'grenzAbstand', 'minInclusive', 'Zahl kleiner Grenzabstand in m'],
  ['GebaeudeabstandShape', 'Gebaeude', 'gebaeudeAbstand', 'minInclusive', 'Zahl Gebäudeabstand in m'],
  ['GruenflaechenzifferShape', 'Grundstueck', 'gruenflaechenziffer', 'minInclusive', 'Zahl Grünflächenziffer'],
  ['KleinbauteGrenzabstandShape', 'Gebaeude', 'kleinbautenGrenzabstand', 'minInclusive', 'Zahl Grenzabstand Kleinbauten in m'],
  ['GiebelFassadenHoeheShape', 'Gebaeude', 'giebelFassadenHoehe', 'maxInclusive', 'Zahl Fassadenhöhe giebelseitig in m'],
];

/** Shapes asked in the second request only: the single prompt leaves them out (it would exceed the message limit). */
const NUR_TEIL_2: readonly string[] = ['GebaeudeabstandShape', 'GruenflaechenzifferShape', 'KleinbauteGrenzabstandShape', 'GiebelFassadenHoeheShape'];
/** Shapes of the first request, the core limits. */
const TEIL_1: readonly string[] = [
  'VollgeschosszahlShape',
  'GesamtHoeheShape',
  'FassadenHoeheShape',
  'AusnuetzungszifferShape',
  'BaumassenzifferShape',
  'HauptwohnseiteShape',
  'AndereGebaeudeseiteShape',
];

/** The shapes shown in full in the example; the others follow as rows of values in the same structure. */
const EXAMPLE_FULL: Record<PromptTeil, readonly string[]> = {
  alle: ['VollgeschosszahlShape', 'HauptwohnseiteShape'],
  1: ['VollgeschosszahlShape', 'HauptwohnseiteShape'],
  2: ['GebaeudeLaengeShape', 'GebaeudeabstandShape'],
};

function shapesFuer(teil: PromptTeil): typeof EXAMPLE_SHAPES {
  if (teil === 1) return EXAMPLE_SHAPES.filter(([id]) => TEIL_1.includes(id));
  if (teil === 2) return EXAMPLE_SHAPES.filter(([id]) => !TEIL_1.includes(id));
  return EXAMPLE_SHAPES.filter(([id]) => !NUR_TEIL_2.includes(id));
}

/** The remaining shapes: the structure of the full ones above, the values per row. */
function weitereShapes(teil: PromptTeil): string {
  const rows = shapesFuer(teil)
    .filter(([id]) => !EXAMPLE_FULL[teil].includes(id))
    .map(([id, cls, path, cmp, what]) => `${id} | ivhb:${cls} | ivhb:${path} | ${cmp} | <${what}>`)
    .join('\n');
  return `Weitere Shapes im GLEICHEN Aufbau, je als eigenes Objekt (Shape | Klasse | Pfad | Vergleich | Zahl):\n${rows}`;
}

export function buildTriplesPrompt(
  adresse: string,
  format: 'turtle' | 'jsonld',
  parcel?: PromptParcelInfo,
  teil: PromptTeil = 'alle',
): string {
  const syntaxLabel = format === 'turtle' ? 'Turtle (.ttl)' : 'JSON-LD';
  // Without an address the parcel is the subject of the question (see `parzellenBezeichnung`).
  const keineAdresse = adresse.trim() === '' && parzellenBezeichnung(parcel) !== '';
  const ziel = keineAdresse ? parzellenBezeichnung(parcel) : adresse;
  const vollBeispiele = shapesFuer(teil).filter(([id]) => EXAMPLE_FULL[teil].includes(id));
  // The second request carries no plot area and no Untergeschoss flag (the first one has them).
  const mitFlaeche = teil !== 2;
  const example =
    format === 'turtle'
      ? `@prefix sh: <http://www.w3.org/ns/shacl#>.
@prefix ivhb: <http://example.org/ivhb#>.
@prefix xsd: <http://www.w3.org/2001/XMLSchema#>.

${vollBeispiele.map(([id, cls, path, cmp, what]) => `ivhb:${id} a sh:NodeShape; sh:targetClass ivhb:${cls}; sh:property [ sh:path ivhb:${path}; sh:${cmp} <${what}> ].`).join('\n')}

${weitereShapes(teil)}

ivhb:Eingabedaten a ivhb:Eingabedaten;
    ivhb:adresse "${ziel}";
    ivhb:ohneGrenzwert "<je weggelassene Grösse ein Kurzgrund, mit ; getrennt>";
    ivhb:ebene "<je Wert aus Kanton/Bund: Grösse: Kanton (§ …); mit ; getrennt>";${teil === 2 ? `
    ivhb:sondersachen "<je Sonderregel: Thema: Regel (Ebene, Artikel), mit ; getrennt>";` : ''}${mitFlaeche ? `
    ivhb:grundstuecksflaeche <Zahl Grundstücksfläche in m²>;
    ivhb:untergeschossAngerechnet <true/false>;` : ''}
    ivhb:zone "<Zonenbezeichnung>";
    ivhb:rechtsgrundlage "<Artikel BZO / § PBG>".`
      : `{"@context":{"sh":"http://www.w3.org/ns/shacl#","ivhb":"http://example.org/ivhb#","xsd":"http://www.w3.org/2001/XMLSchema#"},"@graph":[
${vollBeispiele.map(([id, cls, path, cmp, what]) => `{"@id":"ivhb:${id}","@type":"sh:NodeShape","sh:targetClass":"ivhb:${cls}","sh:property":{"sh:path":"ivhb:${path}","sh:${cmp}":<${what}>}},`).join('\n')}
${weitereShapes(teil)}
{"@id":"ivhb:Eingabedaten","@type":"ivhb:Eingabedaten",
"ivhb:adresse":"${ziel}",
"ivhb:ohneGrenzwert":"<je weggelassene Grösse ein Kurzgrund, mit ; getrennt>",
"ivhb:ebene":"<je Wert aus Kanton/Bund: Grösse: Kanton (§ …); mit ; getrennt>",${teil === 2 ? `
"ivhb:sondersachen":"<je Sonderregel: Thema: Regel (Ebene, Artikel), mit ; getrennt>",` : ''}${mitFlaeche ? `
"ivhb:grundstuecksflaeche":<Zahl Grundstücksfläche in m²>,
"ivhb:untergeschossAngerechnet":<true/false>,` : ''}
"ivhb:zone":"<Zonenbezeichnung>",
"ivhb:rechtsgrundlage":"<Artikel BZO / § PBG>"
}
]}`;
  const mitAusnuetzung = teil !== 2;

  return `Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende ${keineAdresse ? 'Parzelle (es gibt keine Adresse)' : 'Adresse'}:

${ziel}
${parcelLine(parcel, adresse, keineAdresse)}
Bitte ermittle folgende Informationen:
${BULLETS_TEIL[teil]}

Gib die Antwort AUSSCHLIESSLICH als gültiges ${syntaxLabel} zurück, ohne Erklärtext ausserhalb davon. Bilde dabei GENAU dieses Muster nach (Namespace ivhb: http://example.org/ivhb#, sh: http://www.w3.org/ns/shacl#) — ersetze nur die spitzen Klammern <...> durch die recherchierten Werte, Struktur und Feldnamen unverändert lassen. Wichtig:
- Ziffern als Dezimalzahl (0.5 für «50 %»), nicht als Prozentwert.
${teil === 'alle' ? RANGFOLGE_KURZ : RANGFOLGE}
- Für jede Grösse (${GROESSEN_TEIL[teil]}), für die du keinen Wert in genau dieser Form nennst, LASS das Shape-Objekt komplett WEG (Erfinde nichts: keine Zahl, keine 0, keine Richtwerte) UND schreibe in «ohneGrenzwert» genau einen Eintrag «Grösse: Grund», mit ; getrennt. Der Grund hat immer eine dieser Formen: «nicht geregelt (Art. …)» wenn der einschlägige Artikel die Grösse nicht begrenzt (Artikel nennen, auch wenn er sie nur nicht erwähnt); «anderer Begriff: <BZO-Begriff> <Wert> (Art. …)» wenn die BZO ein anderes Mass nennt, das du nicht sicher mit der Grösse gleichsetzt (z. B. Gebäudehöhe, Firsthöhe, Attikazuschlag); «nicht gefunden» NUR, wenn du gar keinen einschlägigen Artikel findest. Suche in der Grundmasse-Tabelle der Zone und den Artikeln zu Geschossen, Dach, Attika und Höhen.${teil === 'alle' ? '' : ' Zu keiner anderen Grösse schreibst du etwas in «ohneGrenzwert» (die übrigen Grössen fragt eine andere Abfrage).'}
${teil === 'alle'
  ? '- Fassadenhöhe und Ziffern sind das Grundmass ohne Zuschläge und Boni (z. B. für Attikageschosse oder Arealüberbauungen).'
  : `- Fassadenhöhe und Ziffern sind das Grundmass der Regelbauweise ohne Zuschläge und Boni (z. B. für Attikageschosse oder Arealüberbauungen); Sonderbauvorschriften, Ortsteile mit eigenem Mass und Gestaltungspläne (z. B. höhere Ausnützung ab einer Mindestfläche) ändern das Grundmass nicht${teil === 2 ? ' und gehören in «sondersachen»' : ''}.`}
${teil === 2 ? `- «sondersachen»: gehe die Themen der Reihe nach durch und prüfe jedes einzeln (auch Hanglage und Wintergärten). Je Sonderregel ein Eintrag «Thema: Regel mit Zahlen und Bedingung (Ebene, Artikel)», mit ; getrennt, ohne ; im Eintrag; auch Regeln von Kanton und Bund, die in dieser Zone gelten, mit ihrer Ebene. Themen: Attikazuschlag, Giebelseite und Dachform, Mehrlängenzuschlag, Arealüberbauung (Bonus), Gestaltungsplan, Sonderbauvorschriften und Gebiete mit eigenem Mass (z. B. «ab 1000 m² Grundfläche»), Hanglage, Kleinbauten und Anbauten, Wintergärten, technische Dachaufbauten, Baulinien, Wald- und Gewässerabstand. An die Grenze bauen: als Eintrag, nie als Shape mit 0. Höchstzahl für Dach- und Attikageschosse ZUSAMMEN: als Eintrag «Dach- und Attikageschosse gemeinsam: höchstens 1 (Art. …)», die zwei Shapes weglassen. Nur Regeln, die es gibt.
` : ''}${mitAusnuetzung ? `- Für die Ausnützungsbeschränkung nimm GENAU EINES der beiden Shapes \`AusnuetzungszifferShape\` oder \`BaumassenzifferShape\` (in m³/m², z. B. 3.0); das andere lässt du komplett weg, auch wenn du dafür einen Wert kennst.
` : ''}- Das letzte Objekt (\`ivhb:Eingabedaten\`) ist KEINE Shape, sondern trägt Zusatzwerte (${mitFlaeche ? 'Grundstücksfläche, Untergeschosse, ' : ''}Adresse, Zone, Rechtsgrundlage, Gründe für weggelassene Grenzwerte, Ebene${teil === 2 ? ', Sondersachen' : ''}) — Struktur beibehalten.
- Zahlen ohne Einheit und Anführungszeichen (11.4, nicht "11.4 m"), Dezimalpunkt.

${example}

${keineAdresse ? '' : 'Findest du die Adresse nicht, versuche Schreibvarianten. '}Nur wenn die Parzelle wirklich nicht auffindbar ist: alle Shapes weg, ${mitFlaeche ? 'grundstuecksflaeche null, ' : ''}zone "Adresse nicht gefunden".

Kontrolle vor der Ausgabe: ${[
    ...(mitAusnuetzung ? ['höchstens eines der beiden Shapes Ausnützungs-/Baumassenziffer'] : []),
    'kein Shape mit dem Wert 0 oder null',
    // the app reads a missing value as «nothing prescribed»: the canton has to be looked at before a quantity is left out
    ...(teil === 'alle' ? [] : ['für jede weggelassene Grösse hast du BZO, Kanton und Bund geprüft (ausser Ausnützungs-/Baumassenziffer)']),
    'gültige Syntax: jede Klammer genau einmal geschlossen, die Antwort endet mit genau einer Klammer «}» für Eingabedaten und dann «]}»',
  ]
    .map((s, i) => `(${i + 1}) ${s}`)
    .join(', ')}.

Gib ausser dem ${syntaxLabel === 'Turtle (.ttl)' ? 'Turtle-Code' : 'JSON-LD'} keinen weiteren Text aus (keine Erklärung, kein Kommentar).`;
}

/**
 * The size lines of the plain-language check, in the order of the answer: [label in the answer, what exactly is asked].
 * The definitions of the quantities the app measures come from the ontology, so both kinds of prompt ask the same thing.
 */
function klartextGroessen(): ReadonlyArray<readonly [string, string]> {
  const t = LIMIT_TERMS;
  return [
    ['Zone', 'genaue Bezeichnung der Zone laut Zonenplan der Gemeinde'],
    ['Vollgeschosse', `${t.vollgeschossZahl.label}`],
    ['Untergeschosse zählen zu den Vollgeschossen', 'ja oder nein; ja nur, wenn die BZO sie ausdrücklich dazuzählt'],
    ['Gesamthöhe', `${t.gesamtHoehe.label} (${t.gesamtHoehe.definition})`],
    ['Fassadenhöhe traufseitig', `${t.fassadenHoehe.label} (${t.fassadenHoehe.definition})`],
    ['Fassadenhöhe giebelseitig', 'eigenes Höchstmass der BZO für die Giebelseite, falls sie eines nennt'],
    ['Ausnützungsziffer', 'Höchstwert als Dezimalzahl (Verhältnis der anrechenbaren Geschossfläche zur Grundstücksfläche)'],
    ['Baumassenziffer', 'Höchstwert in m³/m² (§ 258 PBG)'],
    ['Überbauungsziffer', `${t.ueberbauungsziffer.label} (${t.ueberbauungsziffer.definition})`],
    ['Grünflächenziffer', `${t.gruenflaechenziffer.label} (${t.gruenflaechenziffer.definition})`],
    ['Gebäudeabstand', `${t.gebaeudeAbstand.label} (${t.gebaeudeAbstand.definition})`],
    ['Grosser Grenzabstand', 'in BZO-Dokumenten meist «Grundabstand» bzw. Abstand der Hauptwohnseite, in m'],
    ['Kleiner Grenzabstand', 'Abstand der übrigen Gebäudeseiten, in m'],
    ['Grenzabstand Kleinbauten und Anbauten', `${t.kleinbautenGrenzabstand.definition}`],
    ['Gebäudelänge', `${t.gebaeudeLaenge.label} in m`],
    ['Gebäudebreite', `${t.gebaeudeBreite.label} in m`],
    ['Kniestockhöhe', `${t.kniestockHoehe.label} in m`],
    ['Dachgeschosse', `${t.dachgeschossZahl.label}`],
    ['Attikageschosse', `${t.attikageschossZahl.label}`],
    ['Anrechenbare Untergeschosse', `${t.untergeschossZahl.label} (Dezimalzahl, «1/2» = 0.5)`],
  ];
}

/** The special rules the plain-language check asks for next to the quantities. */
const KLARTEXT_SONDERSACHEN: readonly string[] = [
  'Attikageschoss: Sonderregeln und Zuschläge (z. B. Zuschlag zur Fassadenhöhe, Rückversetzung)',
  'Dachform: vorgeschriebene Dachneigung, Dachaufbauten, Dachterrassen',
  'Mehrlängenzuschlag oder Längenzuschlag beim Grenzabstand',
  'Arealüberbauung: Bonus oder abweichende Masse',
  'Gestaltungsplan oder Sondernutzungsplan im Gebiet',
  'Sonderbauvorschriften und Gebiete oder Ortsteile mit eigenem Mass (z. B. höhere Ausnützung ab einer Mindestfläche): Bedingung und Mass',
  'Hanglage: Zuschläge oder Sonderregeln am Hang',
  'Kleinbauten, Anbauten und Nebengebäude: Masse und Ausnahmen',
  'Wintergärten und unbeheizte Verglasungen: Anrechnung',
  'Technisch bedingte Dachaufbauten: Ausnahmen bei der Höhe',
  'Baulinien, Waldabstand oder Gewässerabstand: Besonderheiten',
  'Nutzungsbeschränkungen der Zone (z. B. Wohnanteil, nicht störendes Gewerbe)',
  'Ausnahmen, Befreiungen und Sonderregeln für diese Zone (Kernzone, Ortsbild, Schutzobjekte)',
];

/**
 * A plain-language question about the same quantities the two graph prompts ask, with the article and its wording for each:
 * not an answer the app reads, but a check of the other two. Its answer is compared with the graphs, and the wording of
 * the article lets a reader look the value up in the BZO. The answer is one line per quantity, separated by `|`.
 */
export function buildKlartextPruefPrompt(adresse: string, parcel?: PromptParcelInfo): string {
  const keineAdresse = adresse.trim() === '' && parzellenBezeichnung(parcel) !== '';
  const ziel = keineAdresse ? parzellenBezeichnung(parcel) : adresse;
  const groessen = klartextGroessen()
    .map(([name, was], i) => `${i + 1}. ${name}: ${was}`)
    .join('\n');
  const sonder = KLARTEXT_SONDERSACHEN.map((s, i) => `${String.fromCharCode(65 + i)}. ${s}`).join('\n');
  return `Ich prüfe Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung (BZO) für folgende ${keineAdresse ? 'Parzelle (es gibt keine Adresse)' : 'Adresse'}:

${ziel}
${parcelLine(parcel, adresse, keineAdresse)}
Beantworte in Klartext, ohne JSON, ohne Codeblock, ohne Einleitung und ohne Schlusssatz.

RANGFOLGE für jede Grösse und jede Sonderregel, einzeln: 1. die BZO der Gemeinde; 2. dann immer ausdrücklich das kantonale Recht (PBG, ABV) prüfen, ob dort ein Mass festgelegt ist, auch wenn die BZO schweigt; Ausnahme Ausnützungs- und Baumassenziffer: rein kommunal, nur BZO, kein kantonaler Ersatzwert; 3. das Bundesrecht. Nenne die Ebene, auf der du den Wert gefunden hast, und immer die Fundstelle (ein Artikel oder Paragraph, nie «Geodaten», «GIS-Daten» oder «Zonenparameter»); ohne Fundstelle gilt «nicht gefunden». Nichts schätzen, nichts aus anderen Grössen ableiten oder halbieren. Kantonale Ersatzwerte, wenn die BZO nichts sagt: ${ERSATZWERTE}. KEIN Ersatzwert: Fassadenhöhe und Gesamthöhe (die 25 m aus § 279 Abs. 1 PBG sind die Hochhausgrenze; die Höhe bestimmt die Gemeinde, § 279 Abs. 2); Zuschläge wie giebelseitig oder Attika (§ 280 PBG) sind nie das Grundmass; Zahl der Dach-, Attika- und Untergeschosse (§ 276 Abs. 2). Gilt für die Gemeinde noch das alte Recht (Übergang bis 29.2.2028), nenne die für sie geltende Fassung mit Ebene und §; nicht raten. KEIN Fallback, wenn die BZO ein anderes Mass für die Grösse nennt («anderer Begriff»), bei Brandschutz- und anderen Fachabständen, bei Werten, die zu einer anderen Grösse gehören (z. B. Kleinbauten statt Gebäudeabstand).

TEIL 1, Grössen. Schreibe genau eine Zeile je Grösse, in dieser Reihenfolge und mit diesem Aufbau:
<Nr>. <Grösse> | <Wert mit Einheit> | <Ebene: Gemeinde, Kanton oder Bund> | <Artikel und Absatz> | <Wortlaut der Stelle, höchstens 20 Wörter>
Statt eines Werts schreibst du «nicht geregelt» (auf keiner Ebene begrenzt ein Artikel die Grösse; Ebene dann «–»), «anderer Begriff: <Begriff> <Wert>» (die Stelle nennt ein anderes Mass, das du nicht sicher gleichsetzt) oder «nicht gefunden» (nur, wenn du auf keiner Ebene einen einschlägigen Artikel findest). Der Wert ist das Grundmass der Regelbauweise ohne Zuschläge und Boni; Sonderbauvorschriften, Ortsteile mit eigenem Mass und Gestaltungspläne gehören in Teil 2. Eine Höchstzahl für Dach- und Attikageschosse zusammen schreibst du bei beiden als «anderer Begriff: gemeinsam <Zahl>». Ziffern als Dezimalzahl (0.5 für «50 %»).
Die Grössen:
${groessen}

TEIL 2, Sondersachen. Schreibe je Thema eine Zeile:
<Buchstabe>. <Thema> | <Regel mit Zahlen oder «keine»> | <Ebene: Gemeinde, Kanton oder Bund> | <Artikel und Absatz>
Die Themen:
${sonder}

Die Zone ist die der Zonenplan-Angabe oben; mische keine Werte aus anderen Zonen. Findest du die Adresse nicht, versuche Schreibvarianten. Gib ausser den Zeilen nichts aus.`;
}

export function buildBaurechtPrompt(adresse: string, parcel?: PromptParcelInfo): string {
  // Same parcel information as the Turtle/JSON-LD prompts: EGRID and coordinates pin the parcel down, the
  // zone of the land-use plan names the zone; without an address the parcel is the subject.
  const keineAdresse = adresse.trim() === '' && parzellenBezeichnung(parcel) !== '';
  const ziel = keineAdresse ? parzellenBezeichnung(parcel) : adresse;
  return `Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende ${keineAdresse ? 'Parzelle (es gibt keine Adresse)' : 'Adresse'}:

${ziel}
${parcelLine(parcel, adresse, keineAdresse)}
Bitte liefere folgende Informationen:
- Zone gemäss Zonenplan
- Zulässige Anzahl Vollgeschosse
- Ob ein Attikageschoss/Dachgeschoss zusätzlich zulässig ist
- Ob Untergeschosse in die Geschosszahl eingerechnet werden
- Grundstücksfläche der Parzelle (in m²)
- Art der Ausnützungsbeschränkung der Zone: entweder Ausnützungsziffer oder Baumassenziffer (in m³/m²) — nur die tatsächlich geltende angeben, die andere null
- Maximale Gebäudehöhe (in m, falls in der Zone definiert, sonst null)
- Die relevante Rechtsgrundlage (Paragraph/Artikel der BZO bzw. kantonalen Bau- und Planungsgesetz)

Gib die Antwort AUSSCHLIESSLICH als JSON-LD im folgenden Format zurück, ohne Erklärtext ausserhalb des JSON:

{
  "@context": {
    "bot": "https://w3id.org/bot#",
    "baurecht": "http://example.org/baurecht#",
    "xsd": "http://www.w3.org/2001/XMLSchema#"
  },
  "@id": "baurecht:<Kurzbezeichnung>",
  "@type": "bot:Building",
  "baurecht:adresse": "${ziel}",
  "baurecht:zone": "<Zonenbezeichnung>",
  "baurecht:zulaessigeVollgeschosse": <Zahl>,
  "baurecht:attikageschossZulaessig": <true/false>,
  "baurecht:untergeschossAngerechnet": <true/false>,
  "baurecht:grundstuecksflaeche": <Zahl in m2>,
  "baurecht:zulaessigeAusnuetzungsziffer": <Zahl oder null>,
  "baurecht:zulaessigeBaumassenziffer": <Zahl in m3/m2 oder null>,
  "baurecht:maximaleGebaeudehoehe": <Zahl in m oder null>,
  "baurecht:rechtsgrundlage": "<Paragraph/Artikel>"
}`;
}
