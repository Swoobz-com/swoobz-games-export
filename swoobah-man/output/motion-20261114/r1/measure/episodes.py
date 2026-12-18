# r1/measure/episodes.py -- per-frame drawn steps through every ghost tik episode and every warden episode.
#   python episodes.py TAG [--dump]
# step = painted box centre displacement between consecutive frames, camera shift removed (page-lib 'cam'),
# in cells (/ sq at the actor). Ghost phases: patrol | chase | strike | return (<= 380 ms after strike end).
import json, sys, os, math, collections, statistics as st
HERE = os.path.dirname(os.path.abspath(__file__))
TAG = sys.argv[1]; DUMP = '--dump' in sys.argv
RET_MS = float(os.environ.get('RET_MS', 380)); STRIKE_MS = 180
fr = [json.loads(l) for l in open(os.path.join(HERE, 'data', TAG + '.ndjson'))]
rounds = collections.OrderedDict()
for f in fr: rounds.setdefault(f['rid'], []).append(f)
def box(a): return a['dw']['box'] if a and a.get('dw') and a['dw'].get('box') else None
def step(prev, cur):
    b0, b1 = box(prev), box(cur)
    if not b0 or not b1: return None
    cam = cur.get('cam') or [0, 0]
    dx = b1[0] - b0[0] - cam[0]; dy = b1[1] - b0[1] - cam[1]
    return math.hypot(dx, dy) / (cur.get('sq') or 1)
out = {'tag': TAG, 'ghost': collections.defaultdict(list), 'ghost_max_by_phase': {}, 'warden': {}, 'episodes': []}
strikeEnd = {}
gsteps = collections.defaultdict(list)
for rid, F in rounds.items():
    lastStrike = [None] * 4; tikAt = None
    for k in range(1, len(F)):
        p, f = F[k - 1], F[k]
        tk = f.get('tik')
        for i in range(4):
            if i >= len(f['G']) or i >= len(p['G']): continue
            s = step(p['G'][i], f['G'][i])
            if s is None: continue
            g = f['G'][i]
            if tk and tk['g'] == i:
                ph = 'chase' if tk['sk'] is None else 'strike'
                if tk['sk'] is not None: lastStrike[i] = tk['sk']
            elif lastStrike[i] is not None and 0 <= f['clk'] - (lastStrike[i] + STRIKE_MS) < RET_MS + 17:
                ph = 'return'
            else:
                ph = 'patrol'
            gsteps[ph].append(s)
            if ph != 'patrol':
                out['episodes'].append([rid, k, i, ph, round(f['clk'], 1), round(s, 3)])
summ = {}
for ph, v in gsteps.items():
    v2 = sorted(v)
    summ[ph] = dict(n=len(v), med=round(st.median(v), 4), p95=round(v2[int(0.95 * (len(v2) - 1))], 4), max=round(max(v), 4),
                    over_025=sum(1 for x in v if x > 0.25), over_009=sum(1 for x in v if x > 0.09))
out['ghost_summary'] = summ
# warden: per episode alpha ramps, tunnel frames, steps
W = []
for rid, F in rounds.items():
    ep = None
    for k in range(len(F)):
        h = F[k].get('H')
        if h and ep is None:
            ep = {'rid': rid, 'start': k, 'ga': [], 'steps': [], 'wr': 0, 'wrapsteps': [], 'stages': []}
        if not h and ep is not None:
            ep['end'] = k; W.append(ep); ep = None; continue
        if not h: continue
        ga = h['dw']['ga'] if h.get('dw') else None
        ep['ga'].append(ga); ep['stages'].append(h['stage'])
        if h.get('wr'): ep['wr'] += 1
        if k > ep['start']:
            s = step(F[k - 1].get('H'), h)
            if s is not None:
                near_wrap = h.get('wr') or (F[k - 1].get('H') or {}).get('wr')
                (ep['wrapsteps'] if near_wrap else ep['steps']).append(round(s, 3))
    if ep is not None: ep['end'] = len(F); W.append(ep)
wr = []
for ep in W:
    ga = [g for g in ep['ga'] if g is not None]
    ramp_in = 0
    for g in ga:
        if g < 0.999: ramp_in += 1
        else: break
    ramp_out = 0
    for g in reversed(ga):
        if g < 0.999: ramp_out += 1
        else: break
    wr.append(dict(rid=ep['rid'], frames=len(ep['ga']), ga_first=ga[0] if ga else None, ga_last=ga[-1] if ga else None,
                   ramp_in=ramp_in, ramp_out=ramp_out, last_stage=ep['stages'][-1] if ep['stages'] else None,
                   step_max=max(ep['steps']) if ep['steps'] else None, wrap_frames=ep['wr'], wrap_step_max=max(ep['wrapsteps']) if ep['wrapsteps'] else None))
out['warden_episodes'] = wr
hs = [s for ep in W for s in ep['steps']]
out['warden_summary'] = dict(episodes=len(W), step_med=round(st.median(hs), 4) if hs else None, step_max=max(hs) if hs else None,
    over_15x=sum(1 for s in hs if s > 1.5 * 0.269),
    ramp_in_min=min((w['ramp_in'] for w in wr), default=None), ramp_out_min_withdraw=min((w['ramp_out'] for w in wr if w['last_stage'] == 'withdraw'), default=None),
    ga_first_max=max((w['ga_first'] for w in wr if w['ga_first'] is not None), default=None))
json.dump(out, open(os.path.join(HERE, 'data', TAG + '.episodes.json'), 'w'), indent=1)
print(json.dumps({'ghost': summ, 'warden': out['warden_summary']}, indent=1))
if DUMP:
    for e in out['episodes'][:400]: print(e)
