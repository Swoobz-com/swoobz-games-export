# lwmetrics.py - per tier: file bytes per URL set, decoded bytes, worst visual deltas, five worst assets.
# usage: python lwmetrics.py <png-list.json> <encode-metrics.json> <out json>
import json, sys
lst = {e['path'].lstrip('/'): e for e in json.load(open(sys.argv[1]))}
rows = {r['path']: r for r in json.load(open(sys.argv[2]))}
TIERS = ['webp90', 'webp80', 'webp70', 'sd90', 'sd80']
sets = {'default': [p for p, e in lst.items() if 'desktop-default' in e['cases']],
        'env': [p for p, e in lst.items() if 'desktop-env' in e['cases']]}
MiB = 1048576
out = {'sets': {k: len(v) for k, v in sets.items()}, 'bytes': {}, 'decoded': {}, 'worst': {}, 'top5': {}}
for s, paths in sets.items():
    out['bytes'][s] = {'png': round(sum(rows[p]['png'] for p in paths) / MiB, 2)}
    for t in TIERS:
        out['bytes'][s][t] = round(sum(rows[p]['tiers'][t]['bytes'] for p in paths) / MiB, 2)
    full = sum(rows[p]['w'] * rows[p]['h'] * 4 for p in paths)
    sd = sum(rows[p]['tiers']['sd90']['size'][0] * rows[p]['tiers']['sd90']['size'][1] * 4 for p in paths)
    out['decoded'][s] = {'full_res_MiB': round(full / MiB, 1), 'sd_file_MiB': round(sd / MiB, 1)}
for t in TIERS:
    agg = {'rgb_max': 0, 'rgb_p99_worst': 0, 'alpha_edge_max': 0, 'rgb_edge_max': 0}
    rank = []
    for p, r in rows.items():
        m = r['tiers'][t]
        agg['rgb_max'] = max(agg['rgb_max'], m['rgb_visible']['max'])
        agg['rgb_p99_worst'] = max(agg['rgb_p99_worst'], m['rgb_visible']['p99'])
        if m['rgb_edge']:
            agg['rgb_edge_max'] = max(agg['rgb_edge_max'], m['rgb_edge']['max'])
            agg['alpha_edge_max'] = max(agg['alpha_edge_max'], m['alpha_edge']['max'])
        rank.append((m['rgb_visible']['p99'], m['rgb_visible']['mean'], p, m))
    # mean over all files, weighted by pixel count
    npx = sum(r['w'] * r['h'] for r in rows.values())
    agg['rgb_mean_weighted'] = round(sum(r['tiers'][t]['rgb_visible']['mean'] * r['w'] * r['h'] for r in rows.values()) / npx, 2)
    out['worst'][t] = agg
    rank.sort(key=lambda x: (-x[0], -x[1]))
    out['top5'][t] = [{'path': p, 'rgb_p99': a, 'rgb_mean': b, 'rgb_max': m['rgb_visible']['max'],
                       'alpha_edge_max': m['alpha_edge']['max'] if m['alpha_edge'] else None} for a, b, p, m in rank[:5]]
json.dump(out, open(sys.argv[3], 'w'), indent=1)
print('files per set', out['sets'])
print('bytes MiB', json.dumps(out['bytes']))
print('decoded', json.dumps(out['decoded']))
for t in TIERS:
    print(t, json.dumps(out['worst'][t]))
    for x in out['top5'][t]:
        print('    ', x['path'], 'p99', x['rgb_p99'], 'mean', x['rgb_mean'], 'max', x['rgb_max'], 'alphaEdgeMax', x['alpha_edge_max'])
