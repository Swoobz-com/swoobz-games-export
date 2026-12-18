# r4a timing summary: per cell (p4env, d1env, d1def) and tag, after vs before over all runs:
# mean p50, mean p99, max worst, total frames > 50 ms, frames. usage: python -I timesum.py  -> ../data/timing_summary.json
import json, os, glob
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
TAGS = {'idle': ['idle'], 'run': ['run'], 'celebrate': ['celebrate'], 'approach': ['warden-approach', 'warden-approach2'], 'withdraw': ['warden-withdraw'], 'strike': ['ghost-strike'], 'ALL': ['ALL']}
out = {}
for cell in ('p4on', 'p4off', 'd1env', 'd1def'):
    for b in ('after', 'before'):
        fs = sorted(glob.glob(os.path.join(D, f'hitch_{b}_{cell}_*.json')))
        runs = [json.load(open(f)) for f in fs]
        for tg, keys in TAGS.items():
            p50 = []; p99 = []; worst = 0; o50 = 0; n = 0; errs = 0
            for r in runs:
                errs += len(r['errs'])
                rr = [r['rows'][k] for k in keys if k in r['rows']]
                if not rr: continue
                big = max(rr, key=lambda x: x['frames'])
                p50.append(big['p50']); p99.append(big['p99'])
                worst = max(worst, max(x['worst'] for x in rr)); o50 += sum(x['over50'] for x in rr); n += sum(x['frames'] for x in rr)
            out.setdefault(cell, {}).setdefault(tg, {})[b] = {'runs': len(runs), 'runs_with_tag': len(p50), 'p50': round(sum(p50) / len(p50), 2) if p50 else None,
                'p99': round(sum(p99) / len(p99), 2) if p99 else None, 'worst': worst, 'over50': o50, 'frames': n, 'errs': errs}
print(f'{"cell":6s} {"tag":10s} {"runs a/b":>9s} {"p50 a":>6s} {"p50 b":>6s} {"p99 a":>6s} {"p99 b":>6s} {"worst a":>8s} {"worst b":>8s} {">50 a":>6s} {">50 b":>6s} {"fr a":>6s} {"fr b":>6s}')
for cell, T in out.items():
    for tg, v in T.items():
        a, b = v['after'], v['before']
        print(f'{cell:6s} {tg:10s} {a["runs_with_tag"]:>4d}/{b["runs_with_tag"]:<4d} {str(a["p50"]):>6s} {str(b["p50"]):>6s} {str(a["p99"]):>6s} {str(b["p99"]):>6s} {a["worst"]:8.1f} {b["worst"]:8.1f} {a["over50"]:6d} {b["over50"]:6d} {a["frames"]:6d} {b["frames"]:6d}  errs {a["errs"]}/{b["errs"]}')
json.dump(out, open(os.path.join(D, 'timing_summary.json'), 'w'), indent=1)
