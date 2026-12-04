// EXT.1 Punkt 4: Erreicht eine Erweiterung mit network.fetch:api3.geo.admin.ch den Dienst? Eine Abfrage (Höhe swissALTI3D an einem
// Punkt in Bassersdorf, LV95), nur wenn die Sandbox einen Weg anbietet.
async function run(ctx) {
  const url = 'https://api3.geo.admin.ch/rest/services/height?easting=2689500&northing=1256500&sr=2056';
  const wege = {
    fetch_global: typeof fetch,
    ctx_fetch: typeof (ctx && ctx.fetch),
    ctx_network: typeof (ctx && ctx.network),
    bim_network: typeof (ctx && ctx.bim && ctx.bim.network),
  };
  const ergebnis = { wege, url };
  const f = typeof fetch === 'function' ? fetch : ctx && typeof ctx.fetch === 'function' ? ctx.fetch
    : ctx && ctx.bim && ctx.bim.network && typeof ctx.bim.network.fetch === 'function' ? ctx.bim.network.fetch : null;
  if (!f) {
    ergebnis.abfrage = 'kein Weg ins Netz in der Sandbox';
  } else {
    try {
      const r = await f(url);
      ergebnis.status = r.status;
      ergebnis.text = typeof r.text === 'function' ? (await r.text()).slice(0, 200) : String(r).slice(0, 200);
    } catch (e) {
      ergebnis.fehler = String(e && e.message ? e.message : e);
    }
  }
  console.log('EXT.1 netz', JSON.stringify(ergebnis));
  return ergebnis;
}
