# r3a checks on top of r2m: flips in the first 6 chase frames, striker alpha at contact and arrival,
# shadow off its cell in patrol+chase (re-chases included). usage: python -I r3m.py <tag> [...]
import sys, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import r2m
from r2m import *
def chase_age(rd, k, i):
    n = 0
    while k - n >= 0:
        t = rd[k - n]['tik']
        if not (t and t['g'] == i and t['sk'] is None): break
        n += 1
    return n   # frames this ghost has been chasing, incl. frame k (0 = not chasing)
def strike_alpha(rounds):
    out = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k in range(1, len(rd)):
            tk = rd[k]['tik']; tk0 = rd[k - 1]['tik']
            if not (tk and tk['sk'] is not None and not (tk0 and tk0['g'] == tk['g'] and tk0['sk'] is not None)): continue
            i = tk['g']; a = [A[j]['G'][i]['ga'] if A[j]['G'][i] else None for j in range(k, min(len(rd), k + 8))]
            # landing-bounded speed: steps from the last chase frame to the frame before the ghost first moves
            # rigidly with the thief's logical point (riding him); mono with the same 0.02 tolerance
            sq = lambda j: (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
            def gstep(j): return (world(A[j]['G'][i]['b'], rd[j])[0] - world(A[j - 1]['G'][i]['b'], rd[j - 1])[0], world(A[j]['G'][i]['b'], rd[j])[1] - world(A[j - 1]['G'][i]['b'], rd[j - 1])[1])
            def tstep(j): return (world(rd[j]['lpT'], rd[j])[0] - world(rd[j - 1]['lpT'], rd[j - 1])[0], world(rd[j]['lpT'], rd[j])[1] - world(rd[j - 1]['lpT'], rd[j - 1])[1])
            ride = None; steps = []
            for j in range(k - 1, min(len(rd), k + 11)):
                if not (A[j]['G'][i] and A[j - 1]['G'][i] and rd[j].get('lpT') and rd[j - 1].get('lpT')): break
                g = gstep(j); t = tstep(j); s = math.hypot(*g) / sq(j)
                if j > k and math.hypot(g[0] - t[0], g[1] - t[1]) / sq(j) < 0.02: ride = j; break
                steps.append(round(s, 3))
            mono_land = all(b <= a + 0.02 for a, b in zip(steps, steps[1:]))
            idx = order(rd[k]); under = (i in idx and 'T' in idx and idx[i][0] < idx['T'][0] and ov(box(idx[i][1]), box(idx['T'][1])) > 0)
            out.append({'round': r, 'k': k, 'ghost': i, 'ga_contact': a[0], 'ga_min_contact_to_+7': min([x for x in a if x is not None] or [None]) if a else None, 'ga_prev': A[k - 1]['G'][i]['ga'] if A[k - 1]['G'][i] else None,
                        'land_steps': steps, 'ride_from': ride, 'mono_to_landing': mono_land, 'under_thief_at_contact': under})
    return out
def main(tag):
    R = r2m.main(tag)
    rounds = load(tag)
    fl = R.get('_flips')
    # recompute flips with chase age
    early = []; allfl = []
    for r, rd in enumerate(rounds):
        prev = [None] * 4
        for k, f in enumerate(rd):
            idx = order(f)
            if 'T' not in idx: prev = [None] * 4; continue
            for i in range(4):
                if i not in idx: prev[i] = None; continue
                over = idx[i][0] > idx['T'][0]; o = ov(box(idx[i][1]), box(idx['T'][1]))
                if prev[i] is not None and prev[i][0] != over:
                    ca = chase_age(rd, k, i)
                    x = {'round': r, 'k': k, 'ghost': i, 'now_over': over, 'ov_now': round(o, 3), 'ov_prev': round(prev[i][1], 3), 'phase': phase_of(f, i), 'chase_frame': ca}
                    allfl.append(x)
                    if 1 <= ca <= 6: early.append(x)
                prev[i] = (over, o)
    SA = strike_alpha(rounds)
    sh = R['shadow_off']
    out = {'tag': tag, 'rounds': R['rounds'], 'frames': R['frames'],
           'zflips_total': R['zflips_total'], 'zflips_overlapping': len(R['zflips_overlapping']), 'zflips_overlapping_list': R['zflips_overlapping'][:10],
           'zflips_first6_chase_frames': len(early), 'zflips_first6_list': early[:10],
           'striker_under_thief_overlapping_frames': R['striker_under_thief_overlapping_frames'], 'ghost_thief_overlap_frames': R['ghost_thief_overlap_frames'],
           'shadow_patrol': sh.get('patrol'), 'shadow_chase': sh.get('chase'), 'shadow_strike': sh.get('strike'), 'shadow_return': sh.get('return'),
           'shadow_hits': R['shadow_off_hits_patrol_chase'][:12], 'shadow_hits_n': len(R['shadow_off_hits_patrol_chase']),
           'strike_summary': R['strike_summary'], 'strikes_not_mono': [s for s in R['strikes'] if not s['mono_0.02']][:6],
           'strike_alpha_n': len(SA), 'strike_alpha_contact_lt1': [s for s in SA if s['ga_contact'] is not None and s['ga_contact'] < 0.999],
           'mono_to_landing': sum(1 for s in SA if s['mono_to_landing']), 'not_mono_to_landing': [s for s in SA if not s['mono_to_landing']][:6],
           'no_ride_found': sum(1 for s in SA if s['ride_from'] is None), 'under_thief_at_contact': sum(1 for s in SA if s['under_thief_at_contact']),
           'strike_alpha_window_lt1': sum(1 for s in SA if s['ga_min_contact_to_+7'] is not None and s['ga_min_contact_to_+7'] < 0.999),
           'landing_summary': R['landing_summary'], 'returns': R['returns'],
           'see_frames_below_1': R['see']['frames_below_1'], 'see_min_ga': R['see']['min_ga'], 'see_cats': R['see']['cat_frames']}
    json.dump(out, open(os.path.join(r2m.OUT, tag + '.r3.json'), 'w'), default=list, indent=1)
    return out
if __name__ == '__main__':
    os.makedirs(r2m.OUT, exist_ok=True)
    for t in sys.argv[1:]:
        o = main(t)
        print(json.dumps({k: v for k, v in o.items() if k not in ('shadow_hits', 'zflips_overlapping_list', 'zflips_first6_list', 'strikes_not_mono', 'strike_alpha_contact_lt1', 'returns', 'not_mono_to_landing')}, default=list))
