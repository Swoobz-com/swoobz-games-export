# r2: markdown tables from the before/after r2m json (per-round flips, per-strike monotone)
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
b = json.load(open(os.path.join(D, 'M-before-desktop-def.r2m.json'))); a = json.load(open(os.path.join(D, 'M-after-desktop-def.r2m.json')))
seeds = [2, 8, 20, 23, 34, 40, 39, 11]
print('| round (seed) | flips before | of which overlapping | flips after | of which overlapping |'); print('|---|---|---|---|---|')
for r, s in enumerate(seeds):
    print(f"| {r} ({s}) | {b['layer_flips_per_round'][r]} | {b['layer_flips_while_overlap_per_round'][r]} | {a['layer_flips_per_round'][r]} | {a['layer_flips_while_overlap_per_round'][r]} |")
print(f"| total | {b['layer_flips_total']} | {b['layer_flips_while_overlap_n']} | {a['layer_flips_total']} | {a['layer_flips_while_overlap_n']} |")
print()
print('| # | round | ghost | contact frame | monotone before | dead stop before | monotone after | dead stop after | travel after (cells/frame) |'); print('|---|---|---|---|---|---|---|---|---|')
bk = {(x['round'], x['ghost'], x['contact_frame']): x for x in b['strike_detail']}
for n, x in enumerate(a['strike_detail']):
    y = bk.get((x['round'], x['ghost'], x['contact_frame']), {})
    yn = lambda v: 'yes' if v else ('no' if v is not None else '-')
    print(f"| {n+1} | {x['round']} | {x['ghost']} | {x['contact_frame']} | {yn(y.get('monotone'))} | {yn(y.get('dead_stop'))} | {yn(x['monotone'])} | {yn(x['dead_stop'])} | {' '.join(str(v) for v in x['travel'])} |")
