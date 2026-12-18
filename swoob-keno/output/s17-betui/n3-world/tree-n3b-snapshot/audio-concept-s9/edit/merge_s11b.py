"""Merge the per-mode S11b headroom runs (headroom_sim_s11b.py ... <out.json> <mode>) into headroom-ceil-s11b.json.
Usage: python merge_s11b.py <dir with hr-*.json>"""
import json, os, sys, glob
HERE = os.path.dirname(os.path.abspath(__file__))
parts = sorted(glob.glob(os.path.join(sys.argv[1], 'hr-*.json')))
res = {'parts': [], 'cases': {}}
for p in parts:
    d = json.load(open(p)); res['cases'].update(d['cases'])
    res['parts'].append({'file': os.path.basename(p), 'seed': d['seed'], 'trials': d['trials']})
    for k in ('jitter_ms', 'lag_max_ms', 'same_frame_p', 'out_ceil', 'budget_dBTP'): res[k] = d[k]
mx = {k: v for k, v in res['cases'].items() if k.endswith('_max')}
res['worst_all_max_choke_dBTP'] = max(v['true_peak_worst_dBTP'] for k, v in mx.items() if '_choke_' in k)
res['worst_all_max_old_dBTP'] = max(v['true_peak_worst_dBTP'] for k, v in mx.items() if '_old_' in k)
res['worst_default_choke_dBTP'] = max(v['true_peak_worst_dBTP'] for k, v in res['cases'].items() if k.endswith('_default'))
res['within_budget'] = res['worst_all_max_choke_dBTP'] <= res['budget_dBTP']
json.dump(res, open(os.path.join(HERE, 'headroom-ceil-s11b.json'), 'w'), indent=1)
for k in sorted(res['cases']):
    v = res['cases'][k]
    print(f"{k:32s} worst {v['true_peak_worst_dBTP']:6.2f}  p99 {v['p99']:6.2f}  median {v['median']:6.2f}  drops/round {v['drops_per_round_mean']:5.2f} (max {v['drops_max']})  shifted {v['shifted_mean']:5.2f}  choked {v['choked_mean']:5.2f}  {v.get('drops_by_cue_total', {})}")
print('worst all-max: choke', res['worst_all_max_choke_dBTP'], '| old rule', res['worst_all_max_old_dBTP'], '| default choke', res['worst_default_choke_dBTP'], '| budget', res['budget_dBTP'], '->', 'OK' if res['within_budget'] else 'OVER')
