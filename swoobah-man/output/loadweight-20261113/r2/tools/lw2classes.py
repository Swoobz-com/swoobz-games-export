# lw2classes.py - summarise cap/grid.json per ALLOC class: MiB and worst p99 delta (file / 1/2 / 1/4 scale) per setting.
import json, sys, importlib.util
spec = importlib.util.spec_from_file_location('enc', sys.argv[2]); enc = importlib.util.module_from_spec(spec); spec.loader.exec_module(enc)
rows = json.load(open(sys.argv[1]))
cls = {}
for r in rows:
    c, _ = enc.classify(r['path']); cls.setdefault(c, []).append(r)
for c, rs in cls.items():
    sets = sorted(set.intersection(*[set(r['set']) for r in rs]), key=lambda s: (s[0], int(s[1:]) if s[1:].isdigit() else 999))
    print('== %s n=%d png %.3f MiB' % (c, len(rs), sum(r['png'] for r in rs) / 1048576))
    for s in sets:
        b = sum(r['set'][s]['bytes'] for r in rs) / 1048576
        a = sum(r['set'][s]['chunks'].get('ALPH', 0) for r in rs) / 1048576
        w = lambda k, f: max(r['set'][s][k][f] for r in rs)
        print('   %-5s %7.3f MiB (alpha %.3f)  p99 d1 %5.1f d2 %5.1f d4 %5.1f | max d4 %5.1f | mean d2 %.2f' % (
            s, b, a, w('d1', 'p99'), w('d2', 'p99'), w('d4', 'p99'), w('d4', 'max'), max(r['set'][s]['d2']['mean'] for r in rs)))
