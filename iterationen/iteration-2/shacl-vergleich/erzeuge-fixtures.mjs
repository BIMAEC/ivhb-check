// Erzeugt fixtures/<id>.ttl aus erwartet.json (nur die Eingabedaten; das erwartete Urteil steht in erwartet.json und wird nicht ins TTL geschrieben).
// Zusätzlich je Fall die «geltenden» Werte für den Weg (a), den der Code rechnet: ivhb:geltendeFassadenhoeheMax (mit Zuschlag) und
// ivhb:geltendeBaumassenzifferMax, damit die heutigen Kern-SHACL-Shapes (sh:lessThanOrEquals) auf denselben Graphen laufen.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const spec = JSON.parse(fs.readFileSync(dir + 'erwartet.json', 'utf8'));
fs.mkdirSync(dir + 'fixtures', { recursive: true });
const P = '@prefix ivhb: <http://example.org/ivhb#> .\n@prefix pilot: <http://example.org/pilot#> .\n@prefix m: <http://example.org/model#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n\n';
for (const f of spec.faelle) {
  let t = P;
  if (f.regel === 'fassadenhoehe') {
    const mitZone = f.zonenwert !== false;
    t += `m:Zone a ivhb:Zone ${mitZone ? '; ivhb:zonenFassadenhoeheTraufseitigMax 7.5 ; pilot:bruestungZuschlag 1.0' : ''} .\n`;
    t += `m:Parzelle a ivhb:Grundstueck ; ivhb:liegtInZone m:Zone .\n`;
    t += `m:Haus a ivhb:Gebaeude ; ivhb:stehtAuf m:Parzelle`;
    if (f.ist !== null) t += ` ; ivhb:fassadenHoehe ${f.ist}`;
    if (f.bruestung !== null) t += ` ; pilot:bruestungInFassadenflucht ${f.bruestung}`;
    if (mitZone) t += ` ; ivhb:geltendeFassadenhoeheMax ${7.5 + (f.bruestung === true ? 1.0 : 0)}`;
    t += ' .\n';
  } else {
    t += `m:Zone a ivhb:Zone ; ivhb:zonenBaumassenzifferMax 1.5 .\n`;
    t += `m:Parzelle a ivhb:Grundstueck ; ivhb:liegtInZone m:Zone`;
    const fl = 'flaeche' in f ? f.flaeche : 600;
    if (fl !== null) t += ` ; ivhb:katasterFlaeche ${fl}`;
    const sum = f.volumen.reduce((a, b) => a + b, 0);
    if (f.volumen.length && fl) t += ` ; ivhb:baumassenziffer ${sum / fl} ; ivhb:geltendeBaumassenzifferMax 1.5`;
    t += ' .\n';
    if (!f.volumen.length) t += `m:Haus1 a ivhb:Gebaeude ; ivhb:stehtAuf m:Parzelle .
`; // Gebäude ohne Volumen
    f.volumen.forEach((v, i) => { t += `m:Haus${i + 1} a ivhb:Gebaeude ; ivhb:stehtAuf m:Parzelle ; ivhb:bauvolumenUeberTerrain ${v} .\n`; });
  }
  fs.writeFileSync(`${dir}fixtures/${f.id}.ttl`, t);
}
console.log(spec.faelle.length + ' Fixtures geschrieben');
