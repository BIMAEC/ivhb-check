# Referenz-Engine pySHACL: validiert jede Fixture gegen (b) die SPARQL-Shapes und (a-kern) die festen Kern-Shapes (ontologie/ivhb-pruefregeln.ttl).
# Aufruf: <lokal>/werkzeuge\topologic-venv\Scripts\python.exe tools\shacl-sparql\run_pyshacl.py  ->  schreibt ergebnisse-pyshacl.json (nur Rohdaten).
import json, time, pathlib, sys
from rdflib import Graph, Namespace, URIRef
from rdflib.namespace import SH
import pyshacl

here = pathlib.Path(__file__).resolve().parent
root = here.parent.parent
import os
SET = os.environ.get('SET', '')
spec = json.loads((here / ('erwartet-echt.json' if SET == 'echt' else 'erwartet.json')).read_text(encoding='utf-8'))
shapes = {
    'sparql': Graph().parse(here / 'shapes' / 'pilot-sparql-pyshacl.ttl', format='turtle'),
    **({} if SET == 'echt' else {'kern': Graph().parse(root / 'ontologie' / 'ivhb-pruefregeln.ttl', format='turtle')}),
}
out = {'engine': 'pyshacl', 'version': pyshacl.__version__, 'faelle': {}}
for f in spec['faelle']:
    data = Graph().parse(here / ('fixtures-echt' if SET == 'echt' else 'fixtures') / (f.get('fixture', f['id']) + '.ttl'), format='turtle')
    out['faelle'][f['id']] = {}
    for modus, sg in shapes.items():
        t0 = time.perf_counter()
        try:
            conforms, rg, _ = pyshacl.validate(data, shacl_graph=sg, inference='none', advanced=True, allow_warnings=True, abort_on_first=False)
            res = []
            for r in rg.subjects(SH.resultSeverity, None):
                res.append({
                    'focus': str(rg.value(r, SH.focusNode)),
                    'shape': str(rg.value(r, SH.sourceShape)),
                    'severity': str(rg.value(r, SH.resultSeverity)).split('#')[-1],
                    'path': str(rg.value(r, SH.resultPath) or ''),
                    'message': str(rg.value(r, SH.resultMessage) or ''),
                })
            out['faelle'][f['id']][modus] = {'results': res, 'ms': round((time.perf_counter() - t0) * 1000, 2)}
        except Exception as e:
            out['faelle'][f['id']][modus] = {'fehler': f'{type(e).__name__}: {e}'}
(here / ('ergebnisse-pyshacl-echt.json' if SET == 'echt' else 'ergebnisse-pyshacl.json')).write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf-8')
print('pyshacl', pyshacl.__version__, 'Fälle', len(out['faelle']))
