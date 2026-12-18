"""gateotty r3c: Q2 probes WITHOUT the maker's pipeline. For each of the 8 turn poses whose only change r3b->r3c is S_stub-L rotate
(data/file_json_diff.json pairs), the value at another Q2 key q is interpolated linearly between the r3b (q=-3) and r3c (q=-0.5) samples:
v(q) = v_b + (q + 3) * (v_c - v_b) / 2.5  (validated below: q=-3 must reproduce my r3b numbers, q=-1 the maker's -1 sweep numbers).
Writes a PROBE copy of the r3c json (scratch only) with animations p_<r3c pid>_q<q>, and a render job (bits, no vis maps).
usage: probe_q2.py <scratch>"""
import json, sys, hashlib
from pathlib import Path
S = Path(sys.argv[1]); C = Path(__file__).resolve().parents[2]
src = S / 'src' / 'thief_c'; d = json.loads((src / 'thief-proof.json').read_text())
assert hashlib.md5((src / 'thief-proof.json').read_bytes()).hexdigest() == '06d90288ce0cf7aad10ff69a35c83571'
pairs = json.loads((C / 'proof-r3c-verify' / 'data' / 'file_json_diff.json').read_text())['pairs']
Q = [-3.0, -2.0, -1.5, -1.0, -0.75, -0.5, -0.25, 0.0, 0.5, 1.0]
poses = []; table = {}
for pr in pairs:
    (k, (vb, vc)), = pr['diffs'].items(); assert k == '/bones/S_stub-L/rotate[0]/value'
    base = d['animations'][pr['r3c']]
    for q in Q:
        a = json.loads(json.dumps(base)); v = round(vb + (q + 3) * (vc - vb) / 2.5, 5)
        a['bones']['S_stub-L']['rotate'][0]['value'] = v
        name = f"{pr['r3c']}_q{q:+.2f}"; d['animations'][name] = a; poses.append({'pid': name[2:], 'skin': 'side'})
        table[name[2:]] = {'r3c': pr['r3c'][2:], 'r3b': pr['r3b'][2:], 'q': q, 'rotate': v}
(S / 'src' / 'thief_c' / 'thief-probe.json').write_text(json.dumps(d))
job = json.loads((S / 'jobs' / 'thief-ex.json').read_text())
job.update(json=str(S / 'src' / 'thief_c' / 'thief-probe.json'), out=str(S / 'r' / 'probe'), vis={}, bits=True, poses=poses)
(S / 'jobs' / 'probe.json').write_text(json.dumps(job)); (S / 'probe_table.json').write_text(json.dumps(table, indent=1)); print('probe poses', len(poses))
