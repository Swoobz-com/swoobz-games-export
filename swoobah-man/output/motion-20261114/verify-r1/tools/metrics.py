# verify-r1 metrics on drawn positions. usage: python -I metrics.py <tag> [<tag>...]  -> prints + writes verify-r1/data/<tag>.metrics.json
import sys, json, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

def pct(a, p):
    if not a: return None
    a = sorted(a); k = (len(a) - 1) * p; lo = int(math.floor(k)); hi = min(lo + 1, len(a) - 1)
    return a[lo] + (a[hi] - a[lo]) * (k - lo)

def ghost_phase_stats(rounds):
    """per phase: drawn BOX step and drawn SHADOW step in cells, jerk (single-frame change of step)"""
    st = {p: {'box': [], 'sh': [], 'jerk': [], 'n': 0} for p in ('patrol', 'chase', 'strike', 'return')}
    prof = []   # strike profiles
    ret = []    # return episodes
    turn = []   # patrol frames at turn (logical dir change +-2)
    for rd in rounds:
        A = [actors(f) for f in rd]
        for i in range(4):
            prevstep = None; prevph = None; episode = None
            for k in range(1, len(rd)):
                a0, a1 = A[k - 1]['G'][i], A[k]['G'][i]
                if not a0 or not a1: prevstep = None; continue
                f0, f1 = rd[k - 1], rd[k]
                if f1['clk'] <= f0['clk']: prevstep = None; continue
                sq = (f1.get('gsq') or [None]*4)[i] or f1['sq']
                p1 = phase_of(f1, i)
                b = step_cells(world(a0['b'], f0), world(a1['b'], f1), sq)
                s = None
                if a0.get('sh') and a1.get('sh'): s = step_cells(world(a0['sh']['b'], f0), world(a1['sh']['b'], f1), sq)
                d = st[p1]; d['box'].append(b); d['n'] += 1
                if s is not None: d['sh'].append(s)
                if prevstep is not None and prevph == p1: d['jerk'].append(abs(b - prevstep))
                prevstep = b; prevph = p1
                # near-turn patrol frames
                if p1 == 'patrol':
                    dirs = [rd[j]['G'][i]['dir'] for j in range(max(0, k - 3), min(len(rd), k + 4))]
                    if len(set(dirs)) > 1: turn.append(b)
    return st, turn

def strike_profiles(rounds):
    """each strike: box step for frames contact-4 .. contact+14 (contact = first frame with tik.sk set)."""
    out = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k in range(1, len(rd)):
            tk = rd[k]['tik']; tk0 = rd[k - 1]['tik']
            if tk and tk['sk'] is not None and not (tk0 and tk0['g'] == tk['g'] and tk0['sk'] is not None):
                i = tk['g']; seq = []
                for j in range(k - 4, k + 15):
                    if j < 1 or j >= len(rd): seq.append(None); continue
                    a0, a1 = A[j - 1]['G'][i], A[j]['G'][i]
                    if not a0 or not a1: seq.append(None); continue
                    sq = (rd[j].get('gsq') or [None]*4)[i] or rd[j]['sq']
                    seq.append(round(step_cells(world(a0['b'], rd[j - 1]), world(a1['b'], rd[j]), sq), 3))
                out.append({'round': r, 'ghost': i, 'contact_frame': k, 'seq_from_-4': seq, 'thief_moving': rd[k]['T']['held'] == 0})
    return out

def return_stats(rounds):
    """per return episode: step max, max single-frame change of step, step at the frame the blend ends, length (frames)"""
    eps = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            cur = None
            for k in range(1, len(rd)):
                a0, a1 = A[k - 1]['G'][i], A[k]['G'][i]
                ph = phase_of(rd[k], i)
                if not a0 or not a1: continue
                sq = (rd[k].get('gsq') or [None]*4)[i] or rd[k]['sq']
                b = step_cells(world(a0['b'], rd[k - 1]), world(a1['b'], rd[k]), sq)
                if ph == 'return':
                    if cur is None: cur = {'round': r, 'ghost': i, 'start': k, 'steps': []}
                    cur['steps'].append(b)
                else:
                    if cur is not None:
                        cur['after'] = [b]
                        eps.append(cur); cur = None
            if cur is not None: eps.append(cur)
    out = []
    for e in eps:
        s = e['steps']
        out.append({'round': e['round'], 'ghost': e['ghost'], 'frames': len(s), 'max': round(max(s), 3), 'maxjerk': round(max([abs(s[j] - s[j - 1]) for j in range(1, len(s))] or [0]), 3), 'first': round(s[0], 3), 'after': round(e.get('after', [0])[0], 3)})
    return out

def warden_episodes(rounds):
    out = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        cur = None
        for k, f in enumerate(rd):
            H = f['H']
            if H and A[k]['H']:
                c = A[k]['H'][0]
                if cur is None: cur = {'round': r, 'k0': k, 'frames': []}
                cur['frames'].append({'k': k, 'clk': f['clk'], 'stage': H['stage'], 't': H['t'], 'ga': c['ga'], 'wh': c['wh'], 'ncopy': len(A[k]['H']), 'shga': (c['sh'] or {}).get('ga'), 'shr': (c['sh'] or {}).get('r'),
                                      'scr': H['scr'], 'as': H['as'], 'ams': H['ams'], 'ws': H['ws']})
            else:
                if cur is not None: out.append(cur); cur = None
        if cur is not None: out.append(cur)
    res = []
    for e in out:
        fr = e['frames']; ga = [x['ga'] for x in fr]
        ap = [x for x in fr if x['stage'] == 'approach']; wd = [x for x in fr if x['stage'] == 'withdraw']
        full = fr[-1]['wh'][0] if fr else 0
        rin = [x for x in ap if x['ga'] < 1]
        rout = [x for x in wd if x['ga'] < 1]
        first = fr[0]
        stages = []
        for x in fr:
            if not stages or stages[-1][0] != x['stage']: stages.append([x['stage'], x['ga'], round(x['clk'], 1), x['k']])
        res.append({'round': e['round'], 'k0': e['k0'], 'nfr': len(fr), 'first_ga': first['ga'], 'script': first['scr'], 'approachMs': first['ams'], 'approachSteps': first['as'],
                    'rampin_frames': len(rin), 'rampin_ga': [x['ga'] for x in rin][:14], 'rampin_scale': [round(x['wh'][0], 1) for x in rin][:14],
                    'withdraw_steps': first['ws'], 'rampout_frames': len(rout), 'rampout_ga': [x['ga'] for x in rout][:14], 'last_ga': fr[-1]['ga'], 'last_stage': fr[-1]['stage'],
                    'stages': stages, 'max_copies': max(x['ncopy'] for x in fr),
                    'shadow_ga_equals_body_ga': all((x['shga'] == x['ga']) for x in fr if x['shga'] is not None)})
    return res

def tunnel_stats(rounds):
    res = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k, f in enumerate(rd):
            H = f['H']
            if not (H and H['wr'] and f.get('mo')): continue
            sq = (f.get('hsq') or f['sq'])
            cps = A[k]['H']
            d = []
            for c in cps:
                dm = min(math.hypot(c['b'][0] - m[0], c['b'][1] - m[1]) for m in f['mo']) / sq
                ds = None
                if c.get('sh'): ds = min(math.hypot(c['sh']['b'][0] - m[0], c['sh']['b'][1] - m[1]) for m in f['mo']) / sq
                d.append([round(dm, 3), None if ds is None else round(ds, 3), c['ga']])
            res.append({'round': r, 'k': k, 'ncopy': len(cps), 'dist_cells': d, 'mouth_gap_cells': round(math.hypot(f['mo'][0][0] - f['mo'][1][0], f['mo'][0][1] - f['mo'][1][1]) / sq, 1)})
    return res

def thief_stats(rounds):
    box, exc, rot_all, rot_turn, turnbox, shoff, lpstep = [], [], [], [], [], [], []
    for rd in rounds:
        A = [actors(f) for f in rd]
        for k in range(1, len(rd)):
            a0, a1 = A[k - 1]['T'], A[k]['T']
            f0, f1 = rd[k - 1], rd[k]
            if not a0 or not a1 or f1['clk'] <= f0['clk']: continue
            if f1['T']['held'] or f0['T']['held']: continue
            sq = f1['sq']
            b = step_cells(world(a0['b'], f0), world(a1['b'], f1), sq)
            lp = step_cells(world(f0['lpT'], f0), world(f1['lpT'], f1), sq) if f0.get('lpT') else None
            box.append(b)
            if lp is not None: exc.append(abs(b - lp)); lpstep.append(lp)
            dr = abs(a1['rot'] - a0['rot']) * 180 / math.pi
            rot_all.append(dr)
            dirs = [rd[j]['T']['dir'] for j in range(max(0, k - 3), min(len(rd), k + 4))]
            if len(set(dirs)) > 1:
                turnbox.append(b); rot_turn.append(dr)
            if A[k]['Tsh'] and f1.get('lpT'):
                shoff.append(math.hypot(A[k]['Tsh']['b'][0] - f1['lpT'][0], A[k]['Tsh']['b'][1] - f1['lpT'][1]) / sq)
    return {'box': box, 'exc': exc, 'rot_all': rot_all, 'rot_turn': rot_turn, 'turnbox': turnbox, 'shoff': shoff, 'lpstep': lpstep}

def shadow_offsets(rounds):
    g = {p: [] for p in ('patrol', 'chase', 'strike', 'return')}; h = []; ep = []
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for i in range(4):
            cur = None
            for k, f in enumerate(rd):
                a = A[k]['G'][i]
                if not a or not a.get('sh') or not f.get('lpG'): continue
                sq = (f.get('gsq') or [None]*4)[i] or f['sq']
                off = math.hypot(a['sh']['b'][0] - f['lpG'][i][0], a['sh']['b'][1] - f['lpG'][i][1]) / sq
                ph = phase_of(f, i)
                g[ph].append(off)
                if ph in ('strike', 'return'):
                    if cur is None: cur = {'round': r, 'ghost': i, 'k0': k, 'offs': []}
                    cur['offs'].append(off)
                elif cur is not None:
                    ep.append(cur); cur = None
            if cur is not None: ep.append(cur)
        for k, f in enumerate(rd):
            if f['H'] and f.get('lpH') and len(A[k]['H']) == 1 and A[k]['H'][0].get('sh') and not f['H']['wr']:
                c = A[k]['H'][0]
                h.append(math.hypot(c['sh']['b'][0] - f['lpH'][0], c['sh']['b'][1] - f['lpH'][1]) / (f.get('hsq') or f['sq']))
    eps = []
    for e in ep:
        o = e['offs']; over = [j for j, v in enumerate(o) if v > 0.014]
        eps.append({'round': e['round'], 'ghost': e['ghost'], 'frames': len(o), 'max': round(max(o), 3), 'over_0.014_frames': len(over), 'last_over_idx': (over[-1] if over else -1)})
    return g, h, eps

def camera_stats(rounds):
    zero = tot = held = 0; steps = []; dsteps = []; zero_free = tot_free = 0
    for rd in rounds:
        prevstep = None
        for k in range(1, len(rd)):
            f0, f1 = rd[k - 1], rd[k]
            if f1['T']['held'] or f0['T']['held'] or f1['clk'] <= f0['clk']: prevstep = None; continue
            if not f1.get('lpT') or f1['ph'] not in ('game', 'runup'): continue
            th = math.hypot(world(f1['lpT'], f1)[0] - world(f0['lpT'], f0)[0], world(f1['lpT'], f1)[1] - world(f0['lpT'], f0)[1])
            if th < 0.3: prevstep = None; continue
            m = math.hypot(f1['view'][0] - f0['view'][0], f1['view'][1] - f0['view'][1])
            clamped = bool(f1.get('wc') and (f1['wc'][0] or f1['wc'][1]))
            tot += 1
            if m < 0.05:
                zero += 1
                if clamped: held += 1
            if not clamped:
                tot_free += 1
                if m < 0.05: zero_free += 1
            steps.append(m)
            if prevstep is not None: dsteps.append(abs(m - prevstep))
            prevstep = m
    return {'moving_frames': tot, 'zero_px': zero, 'zero_pct': round(100 * zero / max(1, tot), 2), 'zero_while_clamped_flag': held, 'free_frames': tot_free, 'zero_free_pct': round(100 * zero_free / max(1, tot_free), 2),
            'step_p50': pct(steps, .5), 'step_p95': pct(steps, .95), 'step_max': max(steps) if steps else None, 'dstep_p95': pct(dsteps, .95), 'dstep_max': max(dsteps) if dsteps else None}

def zflips(rounds):
    """ghost draw order vs the thief: frames where a ghost flips between OVER and UNDER the thief while their boxes overlap"""
    out = []
    def box(e): return (e['b'][0] - e['wh'][0] / 2, e['b'][1] - e['wh'][1] / 2, e['b'][0] + e['wh'][0] / 2, e['b'][1] + e['wh'][1] / 2)
    def ov(a, b):
        w = min(a[2], b[2]) - max(a[0], b[0]); h = min(a[3], b[3]) - max(a[1], b[1])
        if w <= 0 or h <= 0: return 0.0
        return w * h / min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
    for r, rd in enumerate(rounds):
        prev = [None] * 4
        for k, f in enumerate(rd):
            idx = {}
            for n, e in enumerate(f['ev']):
                if e['k'] != 'img': continue
                if e['fn'] == 'drawPlayer' and 'T' not in idx: idx['T'] = (n, e)
                elif e['fn'] in ('drawGhosts', 'drawGhostS41'):
                    for i, c in enumerate(COL):
                        if c in e['nm'] and i not in idx: idx[i] = (n, e)
            if 'T' not in idx: prev = [None] * 4; continue
            for i in range(4):
                if i not in idx: prev[i] = None; continue
                over = idx[i][0] > idx['T'][0]
                o = ov(box(idx[i][1]), box(idx['T'][1]))
                if prev[i] is not None and prev[i][0] != over:
                    out.append({'round': r, 'k': k, 'ghost': i, 'now_over': over, 'overlap_frac_with_thief': round(o, 3), 'phase': phase_of(f, i), 'ms_since_contact': round(f['clk'] - f['G'][i]['sk'], 1) if f['G'][i]['sk'] and f['G'][i]['sk'] > SENT else None})
                prev[i] = (over, o)
    return out

def summ(a, nd=3):
    if not a: return None
    return {'n': len(a), 'max': round(max(a), nd), 'p95': round(pct(a, .95), nd), 'p50': round(pct(a, .5), nd), 'gt0.25': sum(1 for v in a if v > 0.25)}

def main(tag):
    rounds = load(tag)
    R = {'tag': tag, 'rounds': len(rounds), 'frames': sum(len(r) for r in rounds)}
    st, turn = ghost_phase_stats(rounds)
    R['ghost_box'] = {p: summ(v['box']) for p, v in st.items()}
    R['ghost_shadow_step'] = {p: summ(v['sh']) for p, v in st.items()}
    R['ghost_jerk'] = {p: summ(v['jerk']) for p, v in st.items()}
    R['ghost_turn_frames'] = summ(turn)
    R['strike_profiles'] = strike_profiles(rounds)
    R['returns'] = return_stats(rounds)
    R['warden'] = warden_episodes(rounds)
    R['tunnel'] = tunnel_stats(rounds)
    ts = thief_stats(rounds)
    R['thief'] = {'box': summ(ts['box']), 'excess_vs_logic': summ(ts['exc']), 'turn_box': summ(ts['turnbox']), 'rot_deg_all': summ(ts['rot_all']), 'rot_deg_at_turn': summ(ts['rot_turn']),
                  'excess_gt0.06': sum(1 for v in ts['exc'] if v > 0.06), 'shadow_off': summ(ts['shoff'], 4)}
    g, h, eps = shadow_offsets(rounds)
    R['shadow_ghost'] = {p: summ(v, 4) for p, v in g.items()}
    R['shadow_hunter'] = summ(h, 4)
    R['shadow_strike_episodes'] = eps
    R['camera'] = camera_stats(rounds)
    R['zflips'] = zflips(rounds)
    json.dump(R, open(os.path.join(OUT, tag + '.metrics.json'), 'w'))
    return R

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for t in sys.argv[1:]:
        R = main(t)
        print('==', t, R['rounds'], 'rounds', R['frames'], 'frames')
        for k in ('ghost_box', 'ghost_jerk', 'ghost_shadow_step', 'ghost_turn_frames', 'thief', 'shadow_ghost', 'shadow_hunter', 'camera'):
            print(' ', k, json.dumps(R[k]))
