# diag/deep.py -- per-episode breakdown: warden episodes, ghost chase/strike episodes, thief Buster snaps, round-boundary resets
import sys, os, json, math, statistics as st, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import *

def episodes(S):
    eps, cur = [], None
    for k, r in enumerate(S):
        if r and cur is None:
            cur = [k, k]
        elif r and cur:
            cur[1] = k
        elif not r and cur:
            eps.append(tuple(cur)); cur = None
    if cur:
        eps.append(tuple(cur))
    return eps

def run(tag, seeds):
    rounds, allser, ev, med = analyse(tag, seeds)
    out = dict(warden=[], ghost=[], thief_snap=[], boundary=[])
    for ri, rf in enumerate(rounds):
        seed = seeds[ri]
        SS = allser[ri]
        H = SS['H']
        for (k0, k1) in episodes(H):
            r0 = H[k0]; a0 = r0['a']; t0 = rf[k0]['T']
            stages = []
            for k in range(k0, k1 + 1):
                s = H[k]['a']['stage']
                if not stages or stages[-1][0] != s:
                    stages.append([s, k - k0, 1])
                else:
                    stages[-1][2] += 1
            last = H[k1]['a']
            dd = math.hypot(a0['W'][0] - t0['W'][0], a0['W'][1] - t0['W'][1])
            real = any(s[0] == 'caught' for s in stages)
            lunge = [H[k] for k in range(k0, k1 + 1) if H[k]['a']['stage'] == 'lunge' and 'd_W' in H[k]]
            thief_move = math.hypot(rf[k0]['T']['W'][0] - rf[min(k1, k0 + 38)]['T']['W'][0], rf[k0]['T']['W'][1] - rf[min(k1, k0 + 38)]['T']['W'][1])
            box0 = r0['box']
            cw = None
            out['warden'].append(dict(seed=seed, k0=k0, k1=k1, frames=k1 - k0 + 1, script=a0['sc'], real=real, stages=stages,
                                      spawn_W=a0['W'], thief_W=t0['W'], dist_cells=round(dd, 2), spawn_box=[round(v, 1) for v in box0] if box0 else None,
                                      ga0=(a0.get('dw') or {}).get('ga'), spawn_flag=a0['spawn'], thief_moved_during_approach=round(thief_move, 2),
                                      lunge_cells=round(sum(x['d_W'] for x in lunge), 2), lunge_frames=len(lunge),
                                      lunge_per_frame=[round(x['d_W'], 3) for x in lunge], last_stage=last['stage'], last_ga=(last.get('dw') or {}).get('ga')))
        for gi in range(4):
            S = SS['G%d' % gi]
            k = 0
            while k < len(S):
                r = S[k]
                if r and r['prev'] and r['a']['ch'] and not r['prev']['a']['ch']:
                    kc = k
                    ks = None
                    kk = k
                    while kk < len(S) and S[kk] and S[kk]['a']['ch'] and not S[kk]['a']['stk']:
                        kk += 1
                    ks = kk
                    ke = ks
                    while ke < len(S) and S[ke] and S[ke]['a']['stk']:
                        ke += 1
                    if ks < len(S) and S[ks] and ke < len(S) and S[ke]:
                        run_cells = sum(S[j]['d_W'] for j in range(kc, ks) if 'd_W' in S[j])
                        th = rf[ks]['T']
                        out['ghost'].append(dict(seed=seed, g=gi, chase_k=kc, run_frames=ks - kc, run_cells=round(run_cells, 2),
                                                 step0=round(S[kc - 1].get('d_W', 0), 3) if S[kc - 1] else None, step1=round(S[kc]['d_W'], 3),
                                                 start_px=round(S[kc]['px_box'], 1) if 'px_box' in S[kc] else None,
                                                 strike_k=ks, strike_jump=round(S[ks]['d_box'], 3), strike_jump_px=round(S[ks]['px_box'], 1),
                                                 strike_lift_pre=S[ks - 1]['a']['lift'], strike_lift=S[ks]['a']['lift'],
                                                 hold_frames=ke - ks, end_k=ke, end_jump=round(S[ke]['d_box'], 3), end_jump_px=round(S[ke]['px_box'], 1),
                                                 end_back_cells=round(S[ke]['d_W'], 3), thief_walking=th['mv']))
                    k = max(ke, k + 1)
                else:
                    k += 1
        # Buster snap of the thief
        T = SS['T']
        for k, r in enumerate(T):
            if r and r['prev'] and rf[k]['H'] is not None and rf[k - 1]['H'] is None:
                out['thief_snap'].append(dict(seed=seed, k=k, d_cells=round(r['d_W'], 3), prog_before=r['prev']['a']['pg'], px=round(r.get('px_box', 0), 1),
                                              settled=rf[k]['ph'] == 'settled', box_cells=round(r.get('d_box', 0), 3)))
        # boundary to the next round
        if ri + 1 < len(rounds):
            a, b = rounds[ri][-1], rounds[ri + 1][0]
            d = {}
            d['seed_from'] = seed
            d['T'] = round(math.hypot(a['T']['W'][0] - b['T']['W'][0], a['T']['W'][1] - b['T']['W'][1]), 2)
            d['G'] = [round(math.hypot(a['G'][i]['W'][0] - b['G'][i]['W'][0], a['G'][i]['W'][1] - b['G'][i]['W'][1]), 2) for i in range(4)]
            d['phases'] = (a['ph'], b['ph'])
            out['boundary'].append(d)
    json.dump(out, open(os.path.join(HERE, 'data', tag + '.deep.json'), 'w'), indent=1)
    return out

if __name__ == '__main__':
    tag = sys.argv[1]
    seeds = [int(x) for x in sys.argv[2].split(',')]
    o = run(tag, seeds)
    print('WARDEN EPISODES', len(o['warden']))
    for w in o['warden']:
        print(' seed', w['seed'], 'k0', w['k0'], 'frames', w['frames'], 'script', w['script'], 'real' if w['real'] else 'fake', 'stages', [(s[0], s[2]) for s in w['stages']], 'dist', w['dist_cells'], 'ga0', w['ga0'], 'thiefmove', w['thief_moved_during_approach'], 'lunge', w['lunge_cells'], w['lunge_frames'])
    print('GHOST CHASES', len(o['ghost']))
    for g in o['ghost']:
        print(' ', g)
    print('THIEF SNAPS', o['thief_snap'])
    print('BOUNDARY', o['boundary'])
