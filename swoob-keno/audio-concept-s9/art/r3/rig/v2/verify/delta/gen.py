"""gateotty v2 DELTA - generate path-substituted copies of MY OWN round-2 instrument (verify/*.py|mjs) into verify/delta/src/.
Only path plumbing changes: HERE -> $OUT (per-tag output dir), RIG -> $RIG_DIR (v2 or v2/prev-v2fix), KENO absolute.
Logs src md5, gen md5 and the substitution count per file to verify/delta/gen_log.json. Never touches the rig."""
import hashlib, json, os, re
V = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # verify/
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src')
os.makedirs(SRC, exist_ok=True)
md5 = lambda b: hashlib.md5(b).hexdigest()
log = {}
SUBS = {
    'rast2.py': ('rast3.py', [
        ("HERE = os.path.dirname(os.path.abspath(__file__))", "HERE = os.environ['OUT']"),
        ("RIG = os.path.dirname(HERE)", "RIG = os.environ['RIG_DIR']"),
        ("KENO = os.path.abspath(os.path.join(RIG, '..', '..', '..', '..'))", "KENO = os.environ['KENO']"),
    ]),
    'lib2.mjs': ('lib3.mjs', [
        ("export const HERE = path.dirname(fileURLToPath(import.meta.url));", "export const HERE = process.env.OUT;"),
        ("export const RIG = path.dirname(HERE); // = art/r3/rig/v2", "export const RIG = process.env.RIG_DIR;"),
    ]),
    'dumpquads.mjs': ('dumpquads.mjs', [("from './lib2.mjs'", "from './lib3.mjs'")]),
    'runtime2.mjs': ('runtime2.mjs', [("from './lib2.mjs'", "from './lib3.mjs'"),
                                      ("import { S, HERE, loadData", "import { S, HERE, RIG, loadData"),
                                      ("path.join(HERE, '..', `cannon_${g}.json`)", "path.join(RIG, `cannon_${g}.json`)")]),
}
for f in ('p0rest.py', 'cannon_seq.py', 'floor2.py', 'shadow_top.py', 'impact2.py', 'cflat.py', 'colour_fringe.py',
          'colour_pool.py', 'muzzle_len.py', 'barrel_edge.py'):
    SUBS[f] = (f, [("from rast2 import", "from rast3 import")])
for f, (dst, subs) in SUBS.items():
    b = open(os.path.join(V, f), 'rb').read(); t = b.decode('utf8'); n = 0
    for a, c in subs:
        k = t.count(a)
        if k == 0: raise SystemExit(f'{f}: substitution not found: {a!r}')
        t = t.replace(a, c); n += k
    g = t.encode('utf8'); open(os.path.join(SRC, dst), 'wb').write(g)
    log[f] = {'dst': dst, 'src_md5': md5(b), 'gen_md5': md5(g), 'substitutions': n}
json.dump(log, open(os.path.join(os.path.dirname(SRC), 'gen_log.json'), 'w'), indent=1)
print(json.dumps(log, indent=1))
