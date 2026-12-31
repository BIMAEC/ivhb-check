// Wie tools/zielbild/spielfall.mjs, aber die Ontologie aus einem Ordner (argv[2]), z. B. dem Vorschlag aus umschreiben.py. Analyse 23.11.
// Test der Regeln R0–R3 am Spielfall (tools/zielbild/spielfall.ttl). Erwartete Werte von Hand gerechnet (siehe Kommentare).
// Aufruf (aus pruefung): node tools/zielbild/spielfall.mjs   → Exit-Code 0, wenn alles stimmt
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ladeOntologie, pruefe, parse, N3, IVHB } from '../../zielbild/regeln.mjs';

const EX = 'http://example.org/spiel#';
const { namedNode: nn } = N3.DataFactory;
// [Fokus, Prüfgrösse, Grenze, verletzt]
const erwartet = [
  ['H', 'vollgeschossZahl', 3, false],
  ['H', 'fassadenHoehe', 11.8, false],   // 7.5 + Brüstung 1.0 (Zone, nur mit Attikageschoss) + Attika 3.3 (Kanton)
  ['S1', 'grenzAbstand', 5.5, false],     // klein 5 + Mehrlänge 0.25 × (22 − 16) = 1.5 − Herabsetzung 1 × (3 − 2)
  ['S2', 'grenzAbstand', 8.0, true],      // 5 + min(4, 0.25 × 24) − 1; Ist 7.0
  ['S3', 'grenzAbstand', 7.0, false],     // gross 8 − 1 (Länge 12 < 16, keine Mehrlänge)
  // S4 ohne Grenzabstand: kein Prüfknoten (Seite = Messknoten, ivhb:nurGemessen; Schritt 6)
  ['R1', 'lichteHoehe', 2.4, true],       // Kanton § 304 PBG; Ist 2.3
  ['KS1', 'grenzAbstand', 5.0, true],     // Kleinbaute (R0d Flachdach), Zone Z ohne Kleinbautenwert → ordentlicher kleiner Grundabstand 5 (ohne Mehrlänge und Herabsetzung, N1); Ist 3.0
  ['H2', 'vollgeschossZahl', 4, false],
  ['H2', 'fassadenHoehe', 7.5, true],     // Attika entfällt in Z2 (Zone vor Kanton); Ist 9.0
  ['H2', 'gebaeudeLaenge', 20, true],     // Gleichstand mit 25 (R3); Ist 22
  ['H2', 'gebaeudeLaenge', 25, false],
  ['T1', 'grenzAbstand', 3.5, true],      // 5 − 1 × (4 − 1) = 2 < 3.5 → Untergrenze 3.5; Ist 2.5
  ['T2', 'grenzAbstand', 5.0, false],     // 8 − 3
  ['T3', 'grenzAbstand', 5.0, false],
  ['R2', 'lichteHoehe', 2.2, false],      // Zone Z2 vor Kanton
  ['KS2', 'grenzAbstand', 2.5, false],    // Kleinbaute (R0d Schrägdach), Kleinbautenwert der Zone Z2 vor dem kleinen Grundabstand (gleicher Rang, vorrangVor)
  ['U1', 'grenzAbstand', 3.5, true],      // Zone Z3 nennt keinen Grenzabstand → Kanton § 270 Abs. 1 PBG 3.5; Ist 3.0
  ['KS5', 'grenzAbstand', 5.0, true],     // Zone Z5 ersetzt die Einstufung des Kantons (R0d, Zone vor Kanton): 40 m² > 30 → keine Kleinbaute; Ist 3.0
  ['KS6', 'grenzAbstand', 2.5, false],    // nach Zone Z5 Kleinbaute (20 m² ≤ 30) → Kleinbautenabstand 2.5

  ['V1', 'grenzAbstand', 7.0, false],     // R0e: V1 Hauptwohnseite (175° ≈ Süd) → grosser Grundabstand Z4; Ist 9.0
  ['V2', 'grenzAbstand', 4.0, false],     // übrige Seite → kleiner; Ist 6.0
  ['V3', 'grenzAbstand', 4.0, true],      // Ist 3.0
  ['V1', 'fassadenHoehe', 7.5, false],    // Seite trägt Fassadenhöhe → Seite geprüft, nicht H4
  ['V2', 'fassadenHoehe', 12.0, false],   // Giebelseite: 7.5 + 0.5 × 9.0 (§ 280 Abs. 1 PBG, höchstens 7); Ist 9.9
  ['V3', 'fassadenHoehe', 7.5, false],
  ['V4', 'fassadenHoehe', 12.0, false],   // V4 ohne Grenzabstand: nur Fassadenhöhe
  ['W1', 'grenzAbstand', 4.0, false],     // H5: Süd und West gleich gut → die günstigere W2 (9 > 8) ist Hauptwohnseite; W1 kleiner Grundabstand
  ['W2', 'grenzAbstand', 7.0, false],
  // R0e4 ohne Hauptwohnseite in den Daten: die günstigste Seite (alte TS-Politik, Entscheid Projektteam 19.11.2026)
  ['KS1b', 'grenzAbstand', 8.0, false],   // K: KS1b (9) Hauptwohnseite → grosser Grundabstand der Zone Z (Kleinbaute ohne eigenen Wert); KS1 bleibt klein 5
  ['KS5b', 'grenzAbstand', 3.5, false],   // K5: KS5b Hauptwohnseite; Zone Z5 ohne grossen Grundabstand → Kanton § 270 Abs. 1 PBG
  ['Y1', 'grenzAbstand', 4.0, false],     // H6 «längere Seite»: nur Y1, Y2; günstigere Y2 Hauptwohnseite (nicht die kurze Y3 mit 12)
  ['Y2', 'grenzAbstand', 7.0, false],
  ['Y3', 'grenzAbstand', 4.0, false],
  ['X1', 'grenzAbstand', 4.0, false],     // H7 «Fenster der Hauptwohnräume»: keine Hauptwohnseite, nur der kleine Grundabstand
  ['X2', 'grenzAbstand', 4.0, true],      // Ist 3.0
  ['Q1', 'grenzAbstand', 4.0, false],     // H8 «Fenster der Hauptwohnräume»: Q3 hat die grösste Fensterfläche der Hauptwohnräume (Küche zählt) → gross 7
  ['Q2', 'grenzAbstand', 4.0, false],
  ['Q3', 'grenzAbstand', 7.0, true],      // Ist 5.0
  ['Q4', 'grenzAbstand', 4.0, false],     // Badezimmer zählt nicht
  ['M1', 'grenzAbstand', 10.0, false],   // Z8: 4 + 0.5 × (40 − 20) = 14 → grenzeNichtUeber 10 (Nr. 54); Ist 12 (gegen 14 wäre es verletzt)
  ['M2', 'grenzAbstand', 7.0, true],      // 4 + 0.5 × (26 − 20) = 7, unter 10; Ist 6.5
  ['M3', 'grenzAbstand', 7.0, false],     // Hauptwohnseite: gross 7, Mehrlänge klein gilt nicht, also auch keine Obergrenze
  // 009.1b, 009.2
  ['H13', 'fassadenHoehe', 8.1, false],   // Hangneigung 0.20 > 0.15: 8.1 vor 7.5
  ['H14', 'fassadenHoehe', 7.5, true],    // Hangneigung 0.10; Ist 8.0
  ['H15', 'fassadenHoehe', 7.5, false],   // genau 0.15 ist nicht «mehr als 15 %»; Ist 7.4
  // 009.3b (Fassung am Grenzwert): Z11 nach alter BZO Richterswil, Schwelle 15° (alte Teilung) = 0.2679
  ['H16', 'fassadenHoehe', 7.5, true],    // Hangneigung 0.20 unter 0.2679 (in Z10 wäre es 8.1); Ist 8.0
  ['H17', 'fassadenHoehe', 8.1, false],   // Hangneigung 0.30
  // 009.4 (Baugrundstück als vereinigte Fläche)
  ['H18', 'fassadenHoehe', 7.5, true],    // P12a allein 0.20, vereinigt B12 0.12; Ist 8.0
  ['H19', 'fassadenHoehe', 8.1, false],   // P12c allein 0.10, vereinigt B13 0.18
  ['H20', 'fassadenHoehe', 7.5, false],   // ohne Baugrundstück keine Hangneigung (R3); Ist 7.4
  // 009.5 (talseitig über die Falllinie 180°, R0t)
  ['TS1', 'fassadenHoehe', 8.1, false],   // 10° von der Falllinie
  ['TS2', 'fassadenHoehe', 7.5, true],    // 80°: nicht talseitig; Ist 8.0
  ['TS3', 'fassadenHoehe', 8.1, false],   // genau 45° (Voreinstellung) zählt; Ist 7.9
  ['TS4', 'fassadenHoehe', 7.5, true],    // Zone Z13 Grenzwinkel 30°: 45° nicht talseitig; Ist 7.9
  ['TS5', 'fassadenHoehe', 8.1, false],   // 20°
  // Fälle aus dem Review
  ['TS6', 'fassadenHoehe', 8.1, false],   // (2) Falllinie des Baugrundstücks B17 (90°), nicht die der steilen P17a (180°)
  ['TS7', 'fassadenHoehe', 7.5, true],    // (2) 90° zur Falllinie von B17; Ist 8.0
  ['H27', 'fassadenHoehe', 7.5, true],    // (3) zwei Baugrundstücke: keines gilt (R3, Datenfehler); Ist 8.0
];
const erwartetR3 = ['H2: Gebäudelänge: zwei Grenzwerte mit gleichem Rang (Datenfehler)', 'H2: Hauptwohnseite nicht eindeutig, die Behörde entscheidet',
  'H7: Hauptwohnseite: aus dem Modell nicht bestimmbar (Merkmal der BZO), grosser Grundabstand nicht prüfbar, geprüft wird der kleine',
  'H20: Gebäude auf mehreren Grundstücken ohne Baugrundstück: Hangneigung (Anteil, 0.15 = 15 %) nicht bestimmbar, Bedingung nicht erfüllt',
  'H25: Baugrundstück über Zonen mit verschiedener Bezugsfläche der Hangneigung: nicht messbar (offene Frage an Projektteam)', // (1)
  'H27: Gebäude auf mehreren Baugrundstücken (Datenfehler): Masse des Grundstücks nicht bestimmbar'];                 // (3) // 009.4
// Geschriebene Fakten [Subjekt, Eigenschaft, Objekt oder null = keines]
const erwartetFakten = [
  ['P10', 'hangBezugsflaeche', 'BF_Grundstueck'],       // 009.3 (R0h): Messparameter der Zone Z10
  ['P11', 'hangBezugsflaeche', 'BF_BebaubarerBereich'], // Zone Z11
  ['B12', 'hangBezugsflaeche', 'BF_Grundstueck'],       // 009.4: Baugrundstück über seine Grundstücke (Z10)
  ['H23', 'nichtPruefbar', null],                       // 009.4: Zone ohne Hang-Regel, kein R3-Grund
  ['P8', 'hangBezugsflaeche', null],
  ['B16s', 'hangBezugsflaeche', 'BF_Grundstueck'],      // (1) zwei Zonen, gleiche Bezugsfläche
  ['B16d', 'hangBezugsflaeche', null],                  // (1) zwei Zonen, verschiedene Bezugsfläche: keine (R3)
  ['TS6', 'talseitig', 'true'],                         // (2)
  ['TS7', 'talseitig', null],                           // (2)
  ['H27', 'messGrundstueck', null],                     // (3)                    // Zone Z8 ohne Messparameter: keine Bezugsfläche, der Messdienst misst nicht
  ['TS1', 'talseitig', 'true'],                         // 009.5 (R0t)
  ['TS2', 'talseitig', null],
  ['TS4', 'talseitig', null],
  ['TS5', 'talseitig', 'true'],                         // Zone Z13, Grenzwinkel 30°
];
const erwartetHws = ['H2']; // zwei Hauptwohnseiten in den Daten; H7 (nicht bestimmbar) wird nicht gemeldet

const onto = await ladeOntologie(['ivhb.ttl','sia416.ttl','regeln.ttl','ivhb-zh.ttl','recht-zh.ttl'].map((f) => process.argv[2] + '/' + f));
const { store, bericht, zeiten } = await pruefe(onto, parse(fs.readFileSync(fileURLToPath(new URL('../../zielbild/spielfall.ttl', import.meta.url)), 'utf8')));
const o = (s, p) => store.getObjects(s, nn(IVHB + p), null);
const kurz = (t) => t.value.replace(EX, '').replace(IVHB, '');
const verletzt = new Set(), r3 = [], hws = [];
for (const r of bericht.results) {
  const pfad = r.path?.[0]?.predicates?.[0]?.value ?? '';
  const f = r.focusNode?.term ?? r.focusNode;
  if (pfad === IVHB + 'ist' || pfad === IVHB + 'mindestens') verletzt.add(f.value);
  else if (pfad === IVHB + 'nichtPruefbar') for (const g of o(f, 'nichtPruefbar')) r3.push(`${kurz(f)}: ${g.value}`);
  else if (pfad === IVHB + 'hatSeite') hws.push(kurz(f));
}
const ist = store.getSubjects(nn('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), nn(IVHB + 'Pruefung'), null)
  .filter((m) => o(m, 'fokus')[0].value.startsWith(EX))
  .map((m) => [kurz(o(m, 'fokus')[0]), kurz(o(m, 'fuerMass')[0]), Number(o(m, 'grenze')[0].value), verletzt.has(m.value), o(m, 'ist').length > 0]);
let fehler = 0;
for (const e of erwartet) {
  const t = ist.find((x) => x[0] === e[0] && x[1] === e[1] && Math.abs(x[2] - e[2]) < 1e-9);
  const ok = t && t[3] === e[3];
  if (!ok) fehler++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'} ${e[0]} ${e[1]} Grenze ${e[2]} ${e[3] ? 'verletzt' : 'eingehalten'}${t ? '' : ' (kein Prüfknoten)'}${t && t[3] !== e[3] ? ' (Urteil anders)' : ''}`);
}
const unerwartet = ist.filter((x) => x[4] && !erwartet.some((e) => e[0] === x[0] && e[1] === x[1] && Math.abs(x[2] - e[2]) < 1e-9));
for (const u of unerwartet) { fehler++; console.log(`FEHLER unerwarteter Prüfknoten ${u.join(' ')}`); }
for (const e of erwartetR3) { const ok = r3.includes(e); if (!ok) fehler++; console.log(`${ok ? 'ok    ' : 'FEHLER'} R3 ${e}`); }
for (const x of r3.filter((x) => !erwartetR3.includes(x))) console.log(`info   R3 weitere Meldung: ${x}`);
for (const [s, p, w] of erwartetFakten) {
  const werte = o(nn(EX + s), p).map(kurz);
  const ok = w === null ? werte.length === 0 : werte.length === 1 && werte[0] === w;
  if (!ok) fehler++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'} ${s} ${p} ${w ?? '–'}${ok ? '' : ` (ist: ${werte.join(', ') || '–'})`}`);
}
const hwsOk = JSON.stringify(hws.sort()) === JSON.stringify(erwartetHws);
if (!hwsOk) fehler++;
console.log(`${hwsOk ? 'ok    ' : 'FEHLER'} genau eine Hauptwohnseite verletzt bei: ${hws.join(', ') || '–'}`);
console.log(`\n${erwartet.length + erwartetR3.length + erwartetFakten.length + 1 - fehler} von ${erwartet.length + erwartetR3.length + erwartetFakten.length + 1} Prüfungen stimmen; ${unerwartet.length} unerwartete Prüfknoten mit Istwert. Zeiten ms: ${Object.entries(zeiten).map(([k, v]) => `${k} ${v.ms.toFixed(0)}`).join(', ')}`);
process.exit(fehler ? 1 : 0);
