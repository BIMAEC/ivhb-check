// EXT.1 Punkt 1: Handler eines idsValidators. Der Host registriert ihn im Slot idsRules.custom; ob ihn jemand aufruft, zeigt die Probe.
async function run(ctx) {
  console.log('EXT.1 idsValidator aufgerufen');
  return { aufgerufen: true };
}
