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

// Same underlying questions as `buildBaurechtPrompt`'s bullets below, plus
// Grenzabstand (the classic JSON prompt/format has no field for it — this
// one needs it because the requested shape pattern includes Hauptwohnseite/
// AndereGebaeudeseite). Kept separate from that prompt's own bullet list
// rather than shared, so editing one doesn't silently change the other.
const TRIPLES_INFO_BULLETS = `- Zone gemäss Zonenplan (genaue Zonenbezeichnung der Gemeinde). Liegt die Parzelle in mehreren Bauzonen (oder teilweise in einer überlagernden Zone), entscheide dich für GENAU EINE Zone, nämlich die mit dem grössten Flächenanteil an der Parzelle, und nimm ALLE Werte (Vollgeschosse, Höhen, Ausnützung bzw. Baumasse, Grenzabstände) ausschliesslich aus dieser einen Zone — mische nie Werte verschiedener Zonen. Nenne im Feld zone zuerst diese massgebende Zone, danach die übrigen mit ihrem Anteil in %, z. B. «WG3 (52 %); K1 (48 %)»
${termBullet(LIMIT_TERMS.vollgeschossZahl)}
- Ob Untergeschosse zur Vollgeschosszahl zählen. Standardwert ist false (nach § 275 PBG sind Untergeschosse keine Vollgeschosse). Setze true nur, wenn die BZO Untergeschosse ausdrücklich zu den Vollgeschossen zählt, und nenne dann den Artikel im Feld rechtsgrundlage
- Fläche der Parzelle gemäss amtlicher Vermessung/Kataster (in m²)
- Art der Ausnützungsbeschränkung, die für diese Parzelle (Zone) gilt: entweder die Ausnützungsziffer (Verhältnis der anrechenbaren Geschossfläche zur Grundstücksfläche, Dezimalzahl) ODER die Baumassenziffer (in m³/m², Verhältnis des Bauvolumens über dem massgebenden Terrain zur anrechenbaren Grundstücksfläche, § 258 PBG). Welche der beiden gilt, steht in der Grundmasse-Tabelle der Zone in der BZO der Gemeinde (je nach Gemeinde gilt die Baumassenziffer auch in Wohnzonen, die Ausnützungsziffer auch in Gewerbezonen); nenne nur die geltende mit ihrem Wert.
${termBullet(LIMIT_TERMS.gesamtHoehe)}
${termBullet(LIMIT_TERMS.fassadenHoehe)}
- Grosser und kleiner Grenzabstand (in BZO-Dokumenten meist «Grundabstand»; in m, wie ihn die BZO für diese Zone festlegt; verweist die BZO auf das kantonale Baugesetz, den dort genannten Wert verwenden; nicht ermittelbar: weglassen, keinen Standardwert einsetzen)
- Die relevante Rechtsgrundlage (kurz: Artikel der BZO bzw. Paragraph des PBG)`;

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

function parcelLine(parcel: PromptParcelInfo | undefined, adresse: string): string {
  if (!parcel) return '';
  const parts: string[] = [];
  if (parcel.nummer) parts.push(`Parzelle Nr. ${parcel.nummer}`);
  if (parcel.egrid) parts.push(`EGRID ${parcel.egrid}`);
  if (parcel.lv95) parts.push(`Koordinaten LV95 (EPSG:2056) E ${parcel.lv95.e.toFixed(1)} / N ${parcel.lv95.n.toFixed(1)}`);
  if (parts.length === 0 && !parcel.gemeinde && !(parcel.zonen && parcel.zonen.length > 0)) return '';
  const amtlich = parts.length > 0
    ? `
Amtliche Vermessung: ${parts.join(', ')}. Nutze diese Angaben (zusätzlich zur Adresse), um die Parzelle eindeutig zu bestimmen — auch wenn die Adresse allein nicht auffindbar ist.`
    : '';
  const gemeinde = parcel.gemeinde && !adresse.includes(parcel.gemeinde)
    ? `
Politische Gemeinde: ${parcel.gemeinde}. Der Ort in der Adresse ist ein Ortsteil bzw. Postort; suche die Adresse im Zweifel auch mit «${parcel.gemeinde}» als Ort.`
    : '';
  return `${amtlich}${gemeinde}${zonenSatz(parcel.zonen)}
`;
}

export function buildTriplesPrompt(
  adresse: string,
  format: 'turtle' | 'jsonld',
  parcel?: PromptParcelInfo,
): string {
  const syntaxLabel = format === 'turtle' ? 'Turtle (.ttl)' : 'JSON-LD';
  const example =
    format === 'turtle'
      ? `@prefix sh: <http://www.w3.org/ns/shacl#>.
@prefix ivhb: <http://example.org/ivhb#>.
@prefix xsd: <http://www.w3.org/2001/XMLSchema#>.

ivhb:VollgeschosszahlShape a sh:NodeShape;
    sh:targetClass ivhb:Gebaeude;
    sh:property [
        sh:path ivhb:vollgeschossZahl;
        sh:maxInclusive <Zahl Vollgeschosse>;
        sh:message "Die Vollgeschosszahl darf <Zahl Vollgeschosse> nicht überschreiten."
    ].

ivhb:GesamtHoeheShape a sh:NodeShape;
    sh:targetClass ivhb:Gebaeude;
    sh:property [
        sh:path ivhb:gesamtHoehe;
        sh:maxInclusive <Zahl Gebäudehöhe in m>;
        sh:message "Die Gesamthöhe darf <Zahl Gebäudehöhe in m> m nicht überschreiten."
    ].

ivhb:FassadenHoeheShape a sh:NodeShape;
    sh:targetClass ivhb:Gebaeude;
    sh:property [
        sh:path ivhb:fassadenHoehe;
        sh:maxInclusive <Zahl Fassadenhöhe traufseitig in m>;
        sh:message "Die Fassadenhöhe darf <Zahl Fassadenhöhe traufseitig in m> m nicht überschreiten."
    ].

ivhb:AusnuetzungszifferShape a sh:NodeShape;
    sh:targetClass ivhb:Grundstueck;
    sh:property [
        sh:path ivhb:Ausnuetzungsziffer;
        sh:maxInclusive <Zahl Ausnützungsziffer>;
        sh:message "Die Ausnützungsziffer darf <Zahl Ausnützungsziffer> nicht überschreiten."
    ].

ivhb:BaumassenzifferShape a sh:NodeShape;
    sh:targetClass ivhb:Grundstueck;
    sh:property [
        sh:path ivhb:baumassenziffer;
        sh:maxInclusive <Zahl Baumassenziffer in m³/m²>;
        sh:message "Die Baumassenziffer darf <Zahl Baumassenziffer in m³/m²> m³/m² nicht überschreiten."
    ].

ivhb:HauptwohnseiteShape a sh:NodeShape;
    sh:targetClass ivhb:Hauptwohnseite;
    sh:property [
        sh:path ivhb:grenzAbstand;
        sh:minInclusive <Zahl grosser Grenzabstand in m>;
        sh:message "Der grosse Grenzabstand zur Hauptwohnseite muss mindestens <Zahl grosser Grenzabstand in m> m betragen."
    ].

ivhb:AndereGebaeudeseiteShape a sh:NodeShape;
    sh:targetClass ivhb:AndereGebaeudeseite;
    sh:property [
        sh:path ivhb:grenzAbstand;
        sh:minInclusive <Zahl kleiner Grenzabstand in m>;
        sh:message "Der kleine Grenzabstand muss mindestens <Zahl kleiner Grenzabstand in m> m betragen."
    ].

ivhb:Eingabedaten a ivhb:Eingabedaten;
    ivhb:adresse "${adresse}";
    ivhb:grundstuecksflaeche <Zahl Grundstücksfläche in m²>;
    ivhb:untergeschossAngerechnet <true/false>;
    ivhb:zone "<Zonenbezeichnung>";
    ivhb:rechtsgrundlage "<Artikel BZO / § PBG>".`
      : `{
  "@context": {
    "sh": "http://www.w3.org/ns/shacl#",
    "ivhb": "http://example.org/ivhb#",
    "xsd": "http://www.w3.org/2001/XMLSchema#"
  },
  "@graph": [
    {
      "@id": "ivhb:VollgeschosszahlShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Gebaeude",
      "sh:property": { "sh:path": "ivhb:vollgeschossZahl", "sh:maxInclusive": <Zahl Vollgeschosse>, "sh:message": "Die Vollgeschosszahl darf <Zahl Vollgeschosse> nicht überschreiten." }
    },
    {
      "@id": "ivhb:GesamtHoeheShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Gebaeude",
      "sh:property": { "sh:path": "ivhb:gesamtHoehe", "sh:maxInclusive": <Zahl Gebäudehöhe in m>, "sh:message": "Die Gesamthöhe darf <Zahl Gebäudehöhe in m> m nicht überschreiten." }
    },
    {
      "@id": "ivhb:FassadenHoeheShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Gebaeude",
      "sh:property": { "sh:path": "ivhb:fassadenHoehe", "sh:maxInclusive": <Zahl Fassadenhöhe traufseitig in m>, "sh:message": "Die Fassadenhöhe darf <Zahl Fassadenhöhe traufseitig in m> m nicht überschreiten." }
    },
    {
      "@id": "ivhb:AusnuetzungszifferShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Grundstueck",
      "sh:property": { "sh:path": "ivhb:Ausnuetzungsziffer", "sh:maxInclusive": <Zahl Ausnützungsziffer>, "sh:message": "Die Ausnützungsziffer darf <Zahl Ausnützungsziffer> nicht überschreiten." }
    },
    {
      "@id": "ivhb:BaumassenzifferShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Grundstueck",
      "sh:property": { "sh:path": "ivhb:baumassenziffer", "sh:maxInclusive": <Zahl Baumassenziffer in m³/m²>, "sh:message": "Die Baumassenziffer darf <Zahl Baumassenziffer in m³/m²> m³/m² nicht überschreiten." }
    },
    {
      "@id": "ivhb:HauptwohnseiteShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:Hauptwohnseite",
      "sh:property": { "sh:path": "ivhb:grenzAbstand", "sh:minInclusive": <Zahl grosser Grenzabstand in m>, "sh:message": "Der grosse Grenzabstand zur Hauptwohnseite muss mindestens <Zahl grosser Grenzabstand in m> m betragen." }
    },
    {
      "@id": "ivhb:AndereGebaeudeseiteShape",
      "@type": "sh:NodeShape",
      "sh:targetClass": "ivhb:AndereGebaeudeseite",
      "sh:property": { "sh:path": "ivhb:grenzAbstand", "sh:minInclusive": <Zahl kleiner Grenzabstand in m>, "sh:message": "Der kleine Grenzabstand muss mindestens <Zahl kleiner Grenzabstand in m> m betragen." }
    },
    {
      "@id": "ivhb:Eingabedaten",
      "@type": "ivhb:Eingabedaten",
      "ivhb:adresse": "${adresse}",
      "ivhb:grundstuecksflaeche": <Zahl Grundstücksfläche in m²>,
      "ivhb:untergeschossAngerechnet": <true/false>,
      "ivhb:zone": "<Zonenbezeichnung>",
      "ivhb:rechtsgrundlage": "<Artikel BZO / § PBG>"
    }
  ]
}`;

  return `Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende Adresse:

${adresse}
${parcelLine(parcel, adresse)}
Bitte ermittle folgende Informationen:
${TRIPLES_INFO_BULLETS}

Gib die Antwort AUSSCHLIESSLICH als gültiges ${syntaxLabel} zurück, ohne Erklärtext ausserhalb davon. Bilde dabei GENAU dieses Muster nach (Namespace ivhb: http://example.org/ivhb#, sh: http://www.w3.org/ns/shacl#) — ersetze nur die spitzen Klammern <...> durch die recherchierten Werte, Struktur und Feldnamen unverändert lassen. Wichtig:
- Ausnützungsziffer als Verhältniszahl/Dezimalzahl angeben (z.B. 0.5 für "50 %" bzw. eine Erhöhung auf "150 %"), NICHT als Prozentwert (also nicht 50 oder 150) — die App vergleicht sie gegen einen berechneten Dezimalwert.
- Ist eine der Grössen (Vollgeschosszahl, Gesamthöhe, Fassadenhöhe, Ausnützungsziffer bzw. Baumassenziffer, grosser/kleiner Grenzabstand) in dieser Zone NICHT in genau dieser Form limitiert (z. B. nur eine Firsthöhe statt einer Gesamthöhe, oder gar keine Beschränkung), LASS das entsprechende Shape-Objekt komplett aus dem @graph/der Datei WEG, statt eine Zahl zu erfinden oder 0 einzusetzen — ein fehlendes Shape wird korrekt als "nicht geprüft" behandelt, eine erfundene 0 würde das Gebäude fälschlich immer durchfallen lassen.
- Die Fassadenhöhe (\`FassadenHoeheShape\`) ist der Höchstwert der BZO ohne Zuschläge für Attikageschosse.
- Die Baumassenziffer (\`BaumassenzifferShape\`) als Verhältniszahl in m³/m² angeben (z. B. 3.0). Für die Ausnützungsbeschränkung nimm GENAU EINES der beiden Shapes auf: \`AusnuetzungszifferShape\`, wenn in der Zone der Parzelle die Ausnützungsziffer gilt, oder \`BaumassenzifferShape\`, wenn die Baumassenziffer gilt. Das andere Shape lässt du komplett weg — auch dann, wenn du für die andere Grösse einen Wert kennst.
- Das letzte Objekt (\`ivhb:Eingabedaten\`) ist KEINE SHACL-Shape, sondern trägt die Werte, die für die Prüfung zusätzlich zu den Schwellenwerten gebraucht werden (Grundstücksfläche für die Ausnützungsziffer-Berechnung, Anrechnung der Untergeschosse für die Geschosszahl, Adresse, Zone und Rechtsgrundlage für die Anzeige) — Struktur genau beibehalten, nur die Werte ersetzen.
- Zahlen ohne Einheit und ohne Anführungszeichen (z. B. 11.4, nicht "11.4 m"), Dezimaltrenner Punkt.
- Erfinde nichts: Findest du für eine Grösse keinen Wert in der BZO oder im PBG, lass das Shape weg. Setze keine Standard- oder Richtwerte ein.

${example}

Findest du die Adresse nicht, versuche gängige Schreibvarianten (ohne Zusatz wie «b. Zürich», ohne Postleitzahl, mit Ortsteil), bevor du aufgibst. Nur wenn die Parzelle wirklich nicht auffindbar ist: lass alle Shapes weg, setze grundstuecksflaeche auf null und zone auf "Adresse nicht gefunden".

Kontrolle vor der Ausgabe: (1) höchstens eines der beiden Shapes Ausnützungsziffer/Baumassenziffer, (2) kein Shape mit dem Wert 0 oder null, (3) untergeschossAngerechnet nur dann true, wenn du dafür einen Artikel nennst, (4) gültige Syntax.

Gib ausser dem ${syntaxLabel === 'Turtle (.ttl)' ? 'Turtle-Code' : 'JSON-LD'} keinen weiteren Text aus (keine Erklärung, kein Kommentar, keine Quellenliste).`;
}

export function buildBaurechtPrompt(adresse: string): string {
  return `Ich benötige Angaben zu den geltenden Bauvorschriften gemäss der Bau- und Zonenordnung für folgende Adresse:

${adresse}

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
  "baurecht:adresse": "${adresse}",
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
