# r4a step metric: the largest DRAWN per-frame step of thief, ghosts and warden per phase, after vs before.
# Two spaces: SCREEN (raw canvas px / this frame's cell px; includes any punch zoom motion) and PLATE
# ((box - view origin) / view.scale, in plate cells; the punch's zoom is divided out).
# Phases: strike/return (per ghost, phase_of), celebrate (clk - celebrateAtMs in [0, 1250)), approach
# (hunter stage approach/approach2), withdraw. Thief rows are frames where ANY actor is in that phase.
# usage: python -I r4am.py <afterTag> <beforeTag> [...pairs]  (VDATA env = ndjson dir) -> ../data/steps_<afterTag>.json
import sys, json, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import load, actors, phase_of, SENT
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
PH = ('strike', 'return', 'celebrate', 'approach', 'withdraw')

def steps(tag):
    rounds = load(tag)
    R = {(a, p): {'screen': 0.0, 'plate': 0.0, 'n': 0, 'at': None} for a in ('thief', 'ghost', 'warden') for p in PH}
    for r, rd in enumerate(rounds):
        A = [actors(f) for f in rd]
        for k in range(1, len(rd)):
            f0, f1 = rd[k - 1], rd[k]
            if f1['clk'] <= f0['clk']: continue
            sq = f1['sq']; v0, v1 = f0['view'], f1['view']
            def st(b0, b1):
                scr = math.hypot(b1[0] - b0[0], b1[1] - b0[1]) / sq
                p0 = ((b0[0] - v0[0]) / v0[2], (b0[1] - v0[1]) / v0[2]); p1 = ((b1[0] - v1[0]) / v1[2], (b1[1] - v1[1]) / v1[2])
                return scr, math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * v1[2] / sq
            def put(a, p, b0, b1):
                s, q = st(b0, b1); d = R[(a, p)]; d['n'] += 1
                if s > d['screen']: d['screen'] = s; d['at'] = [r, k]
                if q > d['plate']: d['plate'] = q
            act = set()
            for i in range(4):
                g0, g1 = A[k - 1]['G'][i], A[k]['G'][i]
                p = phase_of(f1, i)
                if p in ('strike', 'return'):
                    act.add(p)
                    if g0 and g1: put('ghost', p, g0['b'], g1['b'])
            cel = f1.get('cel')
            if cel is not None and cel > SENT and 0 <= f1['clk'] - cel < 1250: act.add('celebrate')
            H1, H0 = f1.get('H'), f0.get('H')
            if H1 and H0:
                hp = {'approach': 'approach', 'approach2': 'approach', 'withdraw': 'withdraw'}.get(H1['stage'])
                if hp and H0['stage'] == H1['stage']:
                    act.add(hp)
                    if A[k]['H'] and A[k - 1]['H'] and not H1['wr'] and not H0['wr']: put('warden', hp, A[k - 1]['H'][0]['b'], A[k]['H'][0]['b'])
            T0, T1 = A[k - 1]['T'], A[k]['T']
            if T0 and T1:
                for p in act: put('thief', p, T0['b'], T1['b'])
    return R

def main(pairs):
    for i in range(0, len(pairs), 2):
        a, b = pairs[i], pairs[i + 1]
        RA, RB = steps(a), steps(b)
        rows = []
        print(f'== {a} vs {b}')
        print(f'{"actor":7s} {"phase":10s} {"n_after":>7s} {"n_before":>8s} {"screen_after":>12s} {"screen_before":>13s} {"plate_after":>11s} {"plate_before":>12s} verdict')
        for k in RA:
            x, y = RA[k], RB[k]
            ok = x['screen'] <= y['screen'] + 1e-3 and x['plate'] <= y['plate'] + 1e-3
            rows.append({'actor': k[0], 'phase': k[1], 'after': x, 'before': y, 'ok': ok})
            print(f'{k[0]:7s} {k[1]:10s} {x["n"]:7d} {y["n"]:8d} {x["screen"]:12.4f} {y["screen"]:13.4f} {x["plate"]:11.4f} {y["plate"]:12.4f} {"ok" if ok else "OVER"}  at {x["at"]}')
        json.dump(rows, open(os.path.join(OUT, f'steps_{a}.json'), 'w'), indent=1)

main(sys.argv[1:])
