# verify-r2 delta metrics (my own, on the verify-r1 an.py/metrics.py readers). usage: python -I r2m.py <tag> [...]  -> data/<tag>.r2.json
import sys, json, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import *
from metrics import pct, return_stats
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data')
def box(e): return (e['b'][0] - e['wh'][0] / 2, e['b'][1] - e['wh'][1] / 2, e['b'][0] + e['wh'][0] / 2, e['b'][1] + e['wh'][1] / 2)
def ov(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0]); h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0: return 0.0
    return w * h / min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
def order(f):
    idx = {}
    for n, e in enumerate(f['ev']):
        if e['k'] != 'img': continue
        if e['fn'] == 'drawPlayer' and 'T' not in idx: idx['T'] = (n, e)
        elif e['fn'] in ('drawGhosts', 'drawGhostS41'):
            for i, c in enumerate(COL):
                if c in e['nm'] and i not in idx: idx[i] = (n, e); break
    return idx
def zorder(rounds):
    flips = []; uos = 0; nov = 0
    for r, rd in enumerate(rounds):
        prev = [None] * 4
        for k, f in enumerate(rd):
            idx = order(f)
            if 'T' not in idx: prev = [None] * 4; continue
            for i in range(4):
                if i not in idx: prev[i] = None; continue
                over = idx[i][0] > idx['T'][0]; o = ov(box(idx[i][1]), box(idx['T'][1]))
                if o > 0: nov += 1
                ph = phase_of(f, i)
                if (not over) and o > 0.02 and ph in ('strike', 'chase'): uos += 1
                if prev[i] is not None and prev[i][0] != over:
                    flips.append({'round': r, 'k': k, 'ghost': i, 'now_over': over, 'ov_now': round(o, 3), 'ov_prev': round(prev[i][1], 3), 'phase': ph})
                prev[i] = (over, o)
    return flips, uos, nov
def chase_shadow(rounds):
    g = {p: [] for p in ('patrol', 'chase', 'strike', 'return')}; hits = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            for k, f in enumerate(rd):
                a = A[k]['G'][i]
                if not a or not a.get('sh') or not f.get('lpG'): continue
                sq = (f.get('gsq') or [None] * 4)[i] or f['sq']
                off = math.hypot(a['sh']['b'][0] - f['lpG'][i][0], a['sh']['b'][1] - f['lpG'][i][1]) / sq
                ph = phase_of(f, i); g[ph].append(off)
                if ph in ('patrol', 'chase') and off > 0.014:
                    sk = f['G'][i]['sk']
                    hits.append({'round': r, 'k': k, 'ghost': i, 'phase': ph, 'off': round(off, 4), 'ms_since_prev_strike_end': round(f['clk'] - (sk + 180.0), 1) if sk is not None and sk > SENT else None})
    return g, hits
def landing(rounds):
    out = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            was = False
            for k in range(1, len(rd)):
                a0, a1 = A[k - 1]['G'][i], A[k]['G'][i]; f0, f1 = rd[k - 1], rd[k]
                if not a0 or not a1 or not a0.get('sh') or not a1.get('sh') or not f1.get('lpG') or not f0.get('lpG'): was = False; continue
                sq = (f1.get('gsq') or [None] * 4)[i] or f1['sq']
                off = math.hypot(a1['sh']['b'][0] - f1['lpG'][i][0], a1['sh']['b'][1] - f1['lpG'][i][1]) / sq
                ph = phase_of(f1, i)
                if off > 0.014 and ph in ('strike', 'return', 'chase'): was = True
                elif was and off <= 0.014:
                    sst = step_cells(world(a0['sh']['b'], f0), world(a1['sh']['b'], f1), sq)
                    lst = step_cells(world(f0['lpG'][i], f0), world(f1['lpG'][i], f1), sq)
                    bst = step_cells(world(a0['b'], f0), world(a1['b'], f1), sq)
                    out.append({'round': r, 'ghost': i, 'k': k, 'sh_step': round(sst, 4), 'logic_step': round(lst, 4), 'sh_excess': round(sst - lst, 4), 'body_step': round(bst, 4)}); was = False
    return out
def strikes(rounds):
    """per strike: drawn box step from contact-3 to the drawn arrival (centre within 0.12 cell of the thief's, or contact+130 ms)"""
    res = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k in range(4, len(rd)):
            tk = rd[k]['tik']; tk0 = rd[k - 1]['tik']
            if not (tk and tk['sk'] is not None and not (tk0 and tk0['g'] == tk['g'] and tk0['sk'] is not None)): continue
            i = tk['g']; t0 = rd[k]['clk']; seq = []; dist = []; arr = None
            for j in range(k - 3, min(len(rd), k + 14)):
                a0, a1 = A[j - 1]['G'][i], A[j]['G'][i]; T = A[j]['T']
                if not a0 or not a1: seq.append(None); dist.append(None); continue
                sq = (rd[j].get('gsq') or [None] * 4)[i] or rd[j]['sq']
                seq.append(step_cells(world(a0['b'], rd[j - 1]), world(a1['b'], rd[j]), sq))
                d = math.hypot(a1['b'][0] - T['b'][0], a1['b'][1] - T['b'][1]) / sq if T else None
                dist.append(d)
                if arr is None and j >= k and ((d is not None and d <= 0.12) or rd[j]['clk'] - t0 >= 130): arr = j - (k - 3)
            if arr is None: arr = len(seq) - 1
            s = seq[3:arr + 1]            # contact frame .. drawn arrival (the pounce itself)
            pr = [(s[q], s[q + 1]) for q in range(len(s) - 1) if s[q] is not None and s[q + 1] is not None]
            mono = all(b <= a + 0.02 for a, b in pr); mono_s = all(b <= a + 0.005 for a, b in pr)
            maxup = max([b - a for a, b in pr] or [0])
            full = [(seq[q], seq[q + 1]) for q in range(2, min(len(seq) - 1, arr + 2)) if seq[q] is not None and seq[q + 1] is not None]
            maxdrop = max([a - b for a, b in full] or [0])          # biggest one-frame drop, last chase frame .. arrival+1
            pre_up = (seq[3] - seq[2]) if seq[2] is not None and seq[3] is not None else 0   # chase -> contact frame
            dead = any((seq[q] is not None and seq[q] < 0.04 and dist[q] is not None and dist[q] > 0.25) for q in range(3, arr))
            res.append({'round': r, 'ghost': i, 'k': k, 'arr_frames': arr - 3, 'seq': [None if v is None else round(v, 3) for v in seq[:arr + 3]], 'mono_0.02': mono, 'mono_0.005': mono_s, 'max_up': round(maxup, 4), 'max_drop': round(maxdrop, 3), 'pre_up': round(pre_up, 3), 'dead_stop': dead, 'thief_moving': rd[k]['T']['held'] == 0})
    return res
def seethrough(rounds):
    eps = []; allga = []; cat = {'own_chase': 0, 'own_struck': 0, 'other_chase': 0, 'other_struck': 0, 'no_tik': 0}; dense = []; below = 0; total = 0
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            cur = None
            for k, f in enumerate(rd):
                a = A[k]['G'][i]
                if not a: continue
                total += 1
                if a['ga'] < 0.999:
                    below += 1; allga.append(a['ga']); tk = f['tik']
                    if tk and tk['g'] == i: c = 'own_struck' if tk['sk'] is not None else 'own_chase'
                    elif tk: c = 'other_struck' if tk['sk'] is not None else 'other_chase'
                    else: c = 'no_tik'
                    cat[c] += 1
                    sk = f['G'][i]['sk']; since = f['clk'] - sk if sk is not None and sk > SENT else None
                    oth = [box(A[k]['G'][q]) for q in range(4) if q != i and A[k]['G'][q]] + [box(h) for h in A[k]['H']]
                    d_any = any(ov(box(a), o) > 0.05 for o in oth)
                    if d_any: dense.append({'round': r, 'k': k, 'ghost': i})
                    if cur is None: cur = {'round': r, 'ghost': i, 'k0': k, 'n': 0, 'minga': 1.0, 'cats': set(), 'since0': since, 'dense': 0}
                    cur['n'] += 1; cur['minga'] = min(cur['minga'], a['ga']); cur['cats'].add(c); cur['k1'] = k; cur['since1'] = since
                    if d_any: cur['dense'] += 1
                elif cur is not None: eps.append(cur); cur = None
            if cur is not None: eps.append(cur)
    for e in eps: e['cats'] = sorted(e['cats'])
    return {'frames_below_1': below, 'ghost_frames': total, 'min_ga': min(allga) if allga else None, 'cat_frames': cat, 'episodes': eps, 'dense_frames': dense}
def summ(a, nd=3):
    if not a: return None
    return {'n': len(a), 'max': round(max(a), nd), 'p95': round(pct(a, .95), nd), 'p50': round(pct(a, .5), nd), 'gt0.014': sum(1 for v in a if v > 0.014), 'gt0.25': sum(1 for v in a if v > 0.25)}
def main(tag):
    rounds = load(tag); R = {'tag': tag, 'rounds': len(rounds), 'frames': sum(len(r) for r in rounds)}
    fl, uos, nov = zorder(rounds)
    R['zflips_total'] = len(fl); R['zflips_overlapping'] = [x for x in fl if x['ov_now'] > 0 or x['ov_prev'] > 0]; R['zflips_apart'] = len(fl) - len(R['zflips_overlapping'])
    R['striker_under_thief_overlapping_frames'] = uos; R['ghost_thief_overlap_frames'] = nov
    g, hits = chase_shadow(rounds); R['shadow_off'] = {p: summ(v, 4) for p, v in g.items()}; R['shadow_off_hits_patrol_chase'] = hits
    R['landing'] = landing(rounds); L = R['landing']
    R['landing_summary'] = {'n': len(L), 'sh_excess_max': max([x['sh_excess'] for x in L] or [0]), 'sh_excess_p95': pct([x['sh_excess'] for x in L], .95), 'sh_step_max': max([x['sh_step'] for x in L] or [0]), 'body_step_max': max([x['body_step'] for x in L] or [0])}
    S = strikes(rounds); R['strikes'] = S
    R['strike_summary'] = {'n': len(S), 'mono_0.02': sum(1 for s in S if s['mono_0.02']), 'mono_0.005': sum(1 for s in S if s['mono_0.005']), 'dead_stop': sum(1 for s in S if s['dead_stop']), 'max_up_worst': max([s['max_up'] for s in S] or [0]), 'max_drop_worst': max([s['max_drop'] for s in S] or [0]), 'drop_gt0.3': sum(1 for s in S if s['max_drop'] > 0.3), 'drop_gt0.4': sum(1 for s in S if s['max_drop'] > 0.4), 'pre_up_worst': max([s['pre_up'] for s in S] or [0])}
    R['returns'] = return_stats(rounds); R['see'] = seethrough(rounds)
    json.dump(R, open(os.path.join(OUT, tag + '.r2.json'), 'w'), default=list)
    return R
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for t in sys.argv[1:]:
        R = main(t); print('==', t, R['rounds'], 'rounds', R['frames'], 'frames')
        print(' zflips total', R['zflips_total'], 'overlapping', len(R['zflips_overlapping']), 'apart', R['zflips_apart'], '| striker UNDER thief while overlapping >2%:', R['striker_under_thief_overlapping_frames'], 'of', R['ghost_thief_overlap_frames'], 'overlap frames')
        for p in ('patrol', 'chase', 'strike', 'return'): print(' shadow_off', p, json.dumps(R['shadow_off'][p]))
        print(' shadow>0.014 in patrol/chase:', json.dumps(R['shadow_off_hits_patrol_chase'])[:1200])
        print(' landing', json.dumps(R['landing_summary'])); print(' strikes', json.dumps(R['strike_summary']))
        print(' return max step', max([x['max'] for x in R['returns']] or [0]), 'max jerk', max([x['maxjerk'] for x in R['returns']] or [0]), 'n', len(R['returns']))
        s = R['see']; print(' see: frames<1', s['frames_below_1'], 'of', s['ghost_frames'], 'min ga', s['min_ga'], 'cats', json.dumps(s['cat_frames']), 'episodes', len(s['episodes']), 'dense', len(s['dense_frames']))
