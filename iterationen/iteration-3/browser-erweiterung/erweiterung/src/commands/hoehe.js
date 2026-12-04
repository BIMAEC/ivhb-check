// EXT.1 Punkt 3: Liefert bim.* die Formen, die der Kern für die Gesamthöhe braucht (höchster Punkt der Dachkonstruktion, Terrain)?
// Gelesen wird, was die Sandbox anbietet: Geschosse, Dächer und Dachplatten mit Attributen und Mengen.
async function run(ctx) {
  const q = ctx.bim.query;
  const kurz = (e) => ({ typ: e.type || e.ifcType, name: e.name || e.Name, globalId: e.globalId || e.GlobalId, felder: Object.keys(e).sort() });
  const geschosse = await q.storeys();
  const daecher = await q.byType('IfcRoof');
  const platten = (await q.byType('IfcSlab')).filter((s) => JSON.stringify(s).indexOf('ROOF') >= 0);
  const mengen = [];
  for (const e of daecher.concat(platten).slice(0, 6)) {
    const m = await q.quantities(e);
    const a = await q.attributes(e);
    mengen.push({ ...kurz(e), attribute: a.map((x) => x.name + '=' + x.value), mengen: m.map((s) => s.name + ': ' + (s.quantities || []).map((x) => x.name + '=' + x.value).join(', ')) });
  }
  const ergebnis = {
    geschosse: geschosse.map((g) => ({ ...kurz(g), elevation: g.elevation !== undefined ? g.elevation : g.Elevation })),
    erstes_geschoss_roh: geschosse[0],
    daecher: daecher.length,
    dachplatten: platten.length,
    mengen,
    geometrie_api: Object.keys(ctx.bim).filter((n) => /geom|mesh|bbox|bound/i.test(n)),
  };
  console.log('EXT.1 hoehe', JSON.stringify(ergebnis).slice(0, 4000));
  return ergebnis;
}
