"""Builds services/sandbox/public/api-reference.json from docs/02-architettura/openapi.yaml (ADR-057).

The sandbox image does not contain docs/ and the repository has no runtime dependencies, so the portal reads a
compact JSON generated here. Run it after every change to the contract; a test checks that the two stay aligned.
    python3 tools/devportal/genera-api-reference.py
"""
import json, pathlib, re, yaml

root = pathlib.Path(__file__).resolve().parents[2]
spec = yaml.safe_load((root / 'docs/02-architettura/openapi.yaml').read_text(encoding='utf-8'))
METHODS = ['get', 'post', 'put', 'patch', 'delete']


def ref_name(obj):
    if not isinstance(obj, dict):
        return None
    if '$ref' in obj:
        return obj['$ref'].split('/')[-1]
    if obj.get('type') == 'array' and isinstance(obj.get('items'), dict):
        n = ref_name(obj['items'])
        return f'{n}[]' if n else 'array'
    return obj.get('type')


# The reference is read by people outside FinGroove: no internal decision numbers, no client names (ADR-008).
CLIENTS = re.compile(r'\b(mypass|valleepay|gulliver|castelfranco|immergas|michelin|jakala|jnext)\b', re.I)


def clean(text):
    text = re.sub(r'\s*\([^)]*ADR-\d+[^)]*\)', '', text or '')
    text = re.sub(r',?\s*ADR-\d+', '', text)
    return CLIENTS.sub('a circuit', text).strip()


params_lib = spec.get('components', {}).get('parameters', {})
ops = []
for path, item in spec.get('paths', {}).items():
    shared = item.get('parameters', [])
    for m in METHODS:
        op = item.get(m)
        if not op:
            continue
        params = []
        for p in shared + op.get('parameters', []):
            if '$ref' in p:
                p = params_lib.get(p['$ref'].split('/')[-1], {})
            if p.get('name'):
                params.append({'name': p['name'], 'in': p.get('in', ''), 'required': bool(p.get('required'))})
        body = None
        rb = op.get('requestBody', {}).get('content', {})
        if rb:
            body = ref_name(next(iter(rb.values())).get('schema', {}))
        sec = op.get('security', spec.get('security', []))
        ops.append({
            'method': m.upper(), 'path': path, 'tag': (op.get('tags') or ['Altro'])[0],
            'summary': clean(op.get('summary') or op.get('operationId') or ''),
            'description': clean(op.get('description'))[:600],
            'params': params, 'body': body,
            'responses': sorted(str(k) for k in op.get('responses', {}).keys()),
            'auth': sorted({k for s in sec for k in s.keys()}) if sec else [],
        })
info = spec.get('info', {})
out = {'title': clean(info.get('title', '')), 'version': info.get('version', ''), 'paths': len(spec.get('paths', {})), 'operations': ops}
dest = root / 'services/sandbox/public/api-reference.json'
dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'{len(ops)} operazioni su {out["paths"]} percorsi -> {dest.relative_to(root)}')
