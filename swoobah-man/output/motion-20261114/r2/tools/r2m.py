# motion r2 metrics on verify-r1 captures. usage: python -I r2m.py <after-tag> [<before-tag>]
# 1 layer flips while boxes overlap (verify-r1 zflips)  2 ghost shadow vs logical point per phase (verify-r1 shchase)
# 3 strike travel speed profile: contact frame .. drawn arrival on the thief (or strike end)
import sys, json, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import *
import metrics as MX

def shadow_phase(rounds):
    out = {}
    for ph in ('patrol', 'chase', 'strike', 'return'):
        out[ph] = {'frames': 0, 'max': 0.0, 'over_0.014': 0, 'over_0.25': 0, 'longest_over_0.014': 0}
    runs = {}
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            cur = 0; curph = None
            for k, f in enumerate(rd):
                a = A[k]['G'][i]
                if not a or not a.get('sh') or not f.get('lpG'): cur = 0; continue
                sq = (f.get('gsq') or [None] * 4)[i] or f['sq']
                off = math.hypot(a['sh']['b'][0] - f['lpG'][i][0], a['sh']['b'][1] - f['lpG'][i][1]) / sq
                ph = phase_of(f, i); o = out[ph]
                o['frames'] += 1; o['max'] = max(o['max'], off)
                if off > 0.25: o['over_0.25'] += 1
                if off > 0.014:
                    o['over_0.014'] += 1
                    cur = cur + 1 if curph == ph else 1
                    o['longest_over_0.014'] = max(o['longest_over_0.014'], cur)
                else: cur = 0
                curph = ph
    for o in out.values(): o['max'] = round(o['max'], 4)
    return out

def strike_travel(rounds, tol=0.01, dead=0.05):
    """per strike: box steps from the contact frame (first frame with tik.sk) until the drawn box centre is within
    0.12 cell of the strike end-point (riding the thief) or the strike ends. monotone = no step rises by > tol;
    dead stop = a step < dead cell while the gap is still > 0.2 cell."""
    res = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k in range(1, len(rd)):
            tk = rd[k]['tik']; tk0 = rd[k - 1]['tik']
            if not (tk and tk['sk'] is not None and not (tk0 and tk0['g'] == tk['g'] and tk0['sk'] is not None)): continue
            i = tk['g']; steps = []; j = k
            pre = None
            a0, a1 = A[k - 1]['G'][i], A[k]['G'][i]
            sq = (rd[k].get('gsq') or [None] * 4)[i] or rd[k]['sq']
            if a0 and a1: pre = round(step_cells(world(a0['b'], rd[k - 1]), world(a1['b'], rd[k]), sq), 3)
            # the strike's frames: tik still this ghost with sk set
            fr = [k]
            while fr[-1] + 1 < len(rd) and rd[fr[-1] + 1]['tik'] and rd[fr[-1] + 1]['tik']['g'] == i and rd[fr[-1] + 1]['tik']['sk'] is not None: fr.append(fr[-1] + 1)
            gaps = []
            for j in fr:
                gj, tj = A[j]['G'][i], A[j]['T']
                sq = (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
                gaps.append(None if not (gj and tj) else None)
            for j in fr[1:]:
                b0, b1 = A[j - 1]['G'][i], A[j]['G'][i]
                sq = (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
                steps.append(None if not (b0 and b1) else round(step_cells(world(b0['b'], rd[j - 1]), world(b1['b'], rd[j]), sq), 3))
            # arrival: the box step settles onto the thief's own step (riding): first index where |step - thief step| < 0.02
            tsteps = []
            for j in fr[1:]:
                t0, t1 = A[j - 1]['T'], A[j]['T']
                sq = (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
                tsteps.append(None if not (t0 and t1) else round(step_cells(world(t0['b'], rd[j - 1]), world(t1['b'], rd[j]), sq), 3))
            seq = [pre] + steps
            # drawn arrival: the first strike frame whose box step equals the thief's logical step (riding him)
            ride = None
            for n, j in enumerate(fr[1:]):
                b0, b1 = A[j - 1]['G'][i], A[j]['G'][i]
                if not (b0 and b1 and rd[j].get('lpT') and rd[j - 1].get('lpT')): continue
                sq = (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
                g0 = world(b0['b'], rd[j - 1]); g1 = world(b1['b'], rd[j]); t0 = world(rd[j - 1]['lpT'], rd[j - 1]); t1 = world(rd[j]['lpT'], rd[j])
                if math.hypot((g1[0] - g0[0]) - (t1[0] - t0[0]), (g1[1] - g0[1]) - (t1[1] - t0[1])) / sq < 0.03: ride = n + 1; break
            travel = seq[:ride] if ride else seq[:]
            rises = [round(travel[n + 1] - travel[n], 3) for n in range(len(travel) - 1) if travel[n] is not None and travel[n + 1] is not None and travel[n + 1] - travel[n] > tol]
            deadst = [n for n in range(1, len(travel)) if travel[n] is not None and travel[n] < dead and n < len(travel) - 1 and any(v is not None and v > dead for v in travel[n + 1:])]
            res.append({'round': r, 'ghost': i, 'contact_frame': k, 'seq_pre_then_strike': seq, 'riding_from_idx': ride, 'travel': travel, 'thief_steps': tsteps,
                        'monotone': not rises, 'rises': rises, 'dead_stop': bool(deadst)})
    return res

def verifier_reaccel(rounds):
    """verify-r1 MINOR-1 metric: seq contact-4..contact+14, re-acceleration > 0.05 after contact+1, and the largest single-frame drop"""
    out = []
    for p in MX.strike_profiles(rounds):
        s = p['seq_from_-4']; c = 4
        ra = any(s[n] is not None and s[n + 1] is not None and s[n + 1] - s[n] > 0.05 for n in range(c + 1, len(s) - 1))
        drops = [s[n] - s[n + 1] for n in range(c, len(s) - 1) if s[n] is not None and s[n + 1] is not None]
        out.append({'k': p['contact_frame'], 'g': p['ghost'], 'reaccel_gt0.05': ra, 'max_drop': round(max(drops), 3) if drops else None, 'seq': s})
    return out

def main(tag):
    rounds = load(tag)
    R = {'tag': tag, 'frames': sum(len(r) for r in rounds)}
    zf = MX.zflips(rounds)
    R['layer_flips_total'] = len(zf)
    R['layer_flips_while_overlap'] = [z for z in zf if z['overlap_frac_with_thief'] > 0]
    R['layer_flips_while_overlap_n'] = len(R['layer_flips_while_overlap'])
    R['layer_flips_per_round'] = [sum(1 for z in zf if z['round'] == r) for r in range(len(rounds))]
    R['layer_flips_while_overlap_per_round'] = [sum(1 for z in R['layer_flips_while_overlap'] if z['round'] == r) for r in range(len(rounds))]
    R['shadow'] = shadow_phase(rounds)
    st = strike_travel(rounds)
    R['strikes'] = len(st); R['strikes_monotone'] = sum(1 for x in st if x['monotone']); R['strikes_dead_stop'] = sum(1 for x in st if x['dead_stop'])
    R['strike_detail'] = st
    va = verifier_reaccel(rounds)
    R['verifier_metric_reaccel_gt0.05'] = sum(1 for x in va if x['reaccel_gt0.05'])
    R['verifier_metric_max_drop'] = max((x['max_drop'] or 0) for x in va) if va else None
    R['verifier_metric_detail'] = va
    json.dump(R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', tag + '.r2m.json'), 'w'), indent=1)
    print(tag, 'frames', R['frames'], '| flips', R['layer_flips_total'], 'while-overlap', R['layer_flips_while_overlap_n'],
          '| strikes', R['strikes'], 'monotone', R['strikes_monotone'], 'dead', R['strikes_dead_stop'],
          '| per round', R['layer_flips_per_round'], 'overlap', R['layer_flips_while_overlap_per_round'],
          '| verifier-metric reaccel>0.05', R['verifier_metric_reaccel_gt0.05'], 'maxdrop', R['verifier_metric_max_drop'])
    for ph, o in R['shadow'].items(): print('  shadow', ph, json.dumps(o))
    return R

if __name__ == '__main__':
    for t in sys.argv[1:]: main(t)

def shadow_steps(rounds):
    """shadow motion: per phase, max |shadow step - logical step| (cells); and at the frame the shadow lands back
    (first frame after a strike/return episode whose offset is <= 0.014): the step excess there"""
    out = {ph: 0.0 for ph in ('patrol', 'chase', 'strike', 'return')}; land = []; mx_step = {ph: 0.0 for ph in out}
    for rd in rounds:
        A = [actors(f) for f in rd]
        for i in range(4):
            prevoff = None
            for k in range(1, len(rd)):
                a0, a1 = A[k - 1]['G'][i], A[k]['G'][i]
                f0, f1 = rd[k - 1], rd[k]
                if not (a0 and a1 and a0.get('sh') and a1.get('sh') and f0.get('lpG') and f1.get('lpG')) or f1['clk'] <= f0['clk']: prevoff = None; continue
                sq = (f1.get('gsq') or [None] * 4)[i] or f1['sq']
                s0, s1 = world(a0['sh']['b'], f0), world(a1['sh']['b'], f1); l0, l1 = world(f0['lpG'][i], f0), world(f1['lpG'][i], f1)
                ex = math.hypot((s1[0] - s0[0]) - (l1[0] - l0[0]), (s1[1] - s0[1]) - (l1[1] - l0[1])) / sq
                st = math.hypot(s1[0] - s0[0], s1[1] - s0[1]) / sq
                ph = phase_of(f1, i); out[ph] = max(out[ph], ex); mx_step[ph] = max(mx_step[ph], st)
                off = math.hypot(a1['sh']['b'][0] - f1['lpG'][i][0], a1['sh']['b'][1] - f1['lpG'][i][1]) / sq
                if prevoff is not None and prevoff > 0.014 and off <= 0.014: land.append(round(ex, 4))
                prevoff = off
    return {'excess_vs_logical_max': {k: round(v, 4) for k, v in out.items()}, 'shadow_step_max': {k: round(v, 4) for k, v in mx_step.items()},
            'landings': len(land), 'landing_step_excess_max': max(land) if land else None}

if __name__ == '__main__' and len(sys.argv) > 1:
    for t in sys.argv[1:]: print(t, 'shadow steps', json.dumps(shadow_steps(load(t))))
