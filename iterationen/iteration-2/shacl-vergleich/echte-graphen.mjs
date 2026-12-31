// Echte Graphen: je Lauf (30 Exporte v2, A-G1) der Ist-Graph, dazu Zonenwerte aus dem Soll-Graph desselben Laufs und ein abgeleitetes Volumen.
// Eingaben, die der Ist-Graph noch nicht trägt (abgeleitet, nicht gemessen): ivhb:zonenFassadenhoeheTraufseitigMax und ivhb:zonenBaumassenzifferMax aus den
// sh:maxInclusive der Shapes FassadenHoeheShape und BaumassenzifferShape; ivhb:bauvolumenUeberTerrain = baumassenziffer (2 Stellen, wie im Graph) x katasterFlaeche, am ersten Gebäude des Graphen (bei M4 gibt es zwei, die Zuordnung ist willkürlich, die Summe stimmt).
// «Viewer heute» (Weg a) = Urteil der Zeilen «Fassadenhöhe …» und «Baumassenziffer» in A-G1 aus dem Export. Schreibt fixtures-echt/ und erwartet-echt.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const dir = path.resolve(here, '..', '..', 'experiments', 'runs', 'testmodelle-it2');
fs.mkdirSync(path.join(here, 'fixtures-echt'), { recursive: true });
const faelle = [];
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const l = j.laeufe['A-G1'];
  const id = f.replace(/^EFH_/, '').replace(/_\d{8}-\d{6}\.json$/, '');
  const soll = l.sollGraph ?? '';
  const grenze = (shape) => { const i = soll.indexOf(`ivhb:${shape}`); const m = i < 0 ? null : /sh:maxInclusive (\d+(?:\.\d+)?)/.exec(soll.slice(i, i + 400)); return m ? m[1] : null; };
  const fh = grenze('FassadenHoeheShape'), bz = grenze('BaumassenzifferShape');
  let t = l.istGraph;
  const zone = [];
  if (fh) zone.push(`ivhb:zonenFassadenhoeheTraufseitigMax ${fh}`);
  if (bz) zone.push(`ivhb:zonenBaumassenzifferMax ${bz}`);
  if (zone.length) t += `\n<http://example.org/model#Zone_1> ${zone.join(' ; ')} .\n`;
  const ziffer = /ivhb:baumassenziffer (\d+(?:\.\d+)?)/.exec(t)?.[1], flaeche = /ivhb:katasterFlaeche (\d+(?:\.\d+)?)/.exec(t)?.[1];
  if (ziffer && flaeche) {
    const haus = /<([^>]+)> a ivhb:Gebaeude;/.exec(t)?.[1] ?? 'http://example.org/model#GeprueftesGebaeude';
    t += `<${haus}> ivhb:bauvolumenUeberTerrain ${(+ziffer * +flaeche).toFixed(3)} .\n`;
  }
  t = '@prefix pilot: <http://example.org/pilot#>.\n' + t;
  fs.writeFileSync(path.join(here, 'fixtures-echt', id + '.ttl'), t);
  const zeilen = j.zeilen;
  const urteil = (re) => {
    const rs = zeilen.filter((r) => re.test(r.label)).map((r) => r.zellen['A-G1']);
    if (!rs.length || rs.every((z) => !z.vorhanden || !z.geprueft)) return 'nicht_pruefbar';
    return rs.some((z) => z.verletzt) ? 'verletzt' : 'erfuellt';
  };
  faelle.push({ id, regel: 'fassadenhoehe', beschreibung: `${id}: Fassadenhöhe, Zonenwert ${fh}`, erwartet: urteil(/^Fassadenhöhe/) });
  faelle.push({ id: id + '_B', regel: 'baumasse', beschreibung: `${id}: Baumassenziffer, Zonenwert ${bz}`, erwartet: urteil(/^Baumassenziffer/), fixture: id });
}
fs.writeFileSync(path.join(here, 'erwartet-echt.json'), JSON.stringify({ _hinweis: 'erwartet = Urteil des Viewers heute (Weg a) aus dem Export, A-G1; keine Handlösung.', faelle }, null, 1));
console.log(faelle.length + ' Fälle aus ' + faelle.length / 2 + ' Läufen');
