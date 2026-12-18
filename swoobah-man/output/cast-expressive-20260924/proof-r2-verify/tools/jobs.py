"""gateotty: build the render job lists from MY runs (cf/runs.json). Shipped pids render from a byte COPY of the shipped json;
counterfactual-only pids render from the extended json (shipped animations proven byte-equal inside it)."""
import json, sys, shutil, hashlib
from pathlib import Path
W = Path(sys.argv[1]); SHIP = Path(__file__).resolve().parents[2] / 'proof-r2'
RUNS = json.loads((W / 'cf' / 'runs.json').read_text()); REST = json.loads((W / 'cf' / 'rest.json').read_text())
SK = {'F': 'front', 'S': 'side', 'B': 'back'}
for rig in ('thief', 'cyan'):
    src = SHIP / 'rigs' / rig / f'{rig}-proof.json'; cp = W / f'{rig}-copy.json'; shutil.copyfile(src, cp)
    assert hashlib.md5(cp.read_bytes()).hexdigest() == hashlib.md5(src.read_bytes()).hexdigest()
    ship = set(k[2:] for k in json.loads(src.read_text())['animations'])
    want = {}
    for name, fr in RUNS.items():
        if not fr or (fr[0].get('mouth', None) is None and rig == 'cyan' and 'cyan' not in name and not name.startswith(('I-12', 'I-13', 'I-14'))): pass
        is_cyan = name.startswith(('cyan', 'I-12', 'I-13', 'I-14'))
        if is_cyan != (rig == 'cyan'): continue
        for r in fr: want[r['pid']] = SK[r['view']]
    for v, pid in REST[rig].items(): want[pid] = SK[v]
    body = set()
    if rig == 'thief':
        for name, fr in RUNS.items():
            if name.endswith('|act') and f"{name[:-4]}|la_off" in RUNS and not name.startswith(('cyan', 'I-12', 'I-13', 'I-14')):
                for a, b in zip(fr, RUNS[f"{name[:-4]}|la_off"]):
                    if a['pid'] != b['pid']: body |= {a['pid'], b['pid']}
    for part, jsonp in (('ship', cp), ('ext', W / 'proof' / 'rigs' / rig / f'{rig}-ext.json')):
        pids = [p for p in want if (p in ship) == (part == 'ship')]
        poses = [{'pid': p, 'skin': want[p]} for p in pids] + [{'pid': p, 'skin': want[p], 'hide': True} for p in pids if p in body]
        rest = {v: pid for v, pid in REST[rig].items()}
        if part == 'ext':   # the rest pids are shipped; re-render them here too so the exposure reference exists in this process
            poses += [{'pid': pid, 'skin': SK[v]} for v, pid in rest.items() if pid not in pids]
            jsonp_ = jsonp
        job = {'rig': rig, 'json': str(jsonp), 'images': str(SHIP / 'rigs' / rig / 'images'), 'rest': rest, 'poses': poses}
        (W / f'job-{rig}-{part}.json').write_text(json.dumps(job))
        print(rig, part, len(poses), 'renders (', sum(1 for q in poses if q.get('hide')), 'body-only )')
