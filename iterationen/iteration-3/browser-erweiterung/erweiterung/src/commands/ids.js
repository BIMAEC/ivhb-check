// EXT.1 Punkt 1: Was sieht ein IDS-Knopf in der Sandbox? Gibt es einen IDS-Zugang (bim.ids) oder einen Rückweg ins IDS-Fenster?
// Ohne import/export (Einstieg der Erweiterung), ctx kommt vom Host.
async function run(ctx) {
  const bim = ctx && ctx.bim ? ctx.bim : {};
  const namensraeume = Object.keys(bim).sort();
  const ergebnis = {
    namensraeume,
    bim_ids: typeof bim.ids,
    ctx_felder: Object.keys(ctx || {}).sort(),
  };
  // Ersatz zum Vergleich: was die IDS IVHB-14 (Wände) prüft, als Zählung über bim.query
  try {
    const waende = await bim.query.byType('IfcWall', 'IfcWallStandardCase');
    ergebnis.ifcwall = waende.length;
  } catch (e) {
    ergebnis.ifcwall_fehler = String(e && e.message ? e.message : e);
  }
  console.log('EXT.1 ids', JSON.stringify(ergebnis));
  return ergebnis;
}
