# r4c T1/T4 analysis of a probe_b json: rises after cashout/caught, step vs drawn walk phase
# python an_t1.py <probe_b json>
import json, sys, math
d = json.load(open(sys.argv[1]))
STEP_MS, CYC = 62, 8.0
for run in [k for k in d['runs']]:
    rise, ht, log = d['rise_' + run], d['ht_' + run], d['log_' + run]
    cues = [e for e in log if e[1] == 'cue']
    print('==', run, 'frames', d['runs'][run]['frames'])
    for end in ('cashout', 'caught'):
        f0 = [f for f, k in rise if k == end]
        if not f0: continue
        f0 = f0[0]
        after_r = [(f, k) for f, k in rise if f > f0]
        after_c = [(e[0], e[2]) for e in cues if e[0] > f0]
        nxt = [f for f, k in rise if k == 'commit' and f > f0]
        print(f'  {end} at frame {f0}; next commit {nxt[:1] or "none in run"}; rises after: {len(after_r)} {after_r[:12]}; cues played after: {len(after_c)} {after_c[:12]}')
    # step vs walk phase: in approach/approach2 the sheet + bob are f(h.t/62/8); contact (bob minimum) at integer phase
    byf = {f: (st, t) for f, st, t, fk in ht}
    steps = [f for f, k in rise if k == 'step']
    rows = []
    for f in steps:
        st, t = byf.get(f, ('?', None))
        ph = t / STEP_MS / CYC if t is not None else None
        rows.append((f, st, round(t, 3) if t is not None else None, round(ph - math.floor(ph), 4) if ph is not None else None))
    walk = [r for r in rows if r[1] in ('approach', 'approach2')]
    wd = [r for r in rows if r[1] == 'withdraw']
    # contact frames = first frame of a walk stage + every frame where floor(phase) increments
    contacts = []; prev = None
    for f, st, t, fk in ht:
        if st in ('approach', 'approach2', 'withdraw'):
            c = math.floor(t / STEP_MS / CYC)
            if prev is None or prev[0] != st or c > prev[1]: contacts.append((f, st))
            prev = (st, c)
        else: prev = None
    cs = set(f for f, _ in contacts); ss = set(steps)
    print(f'  steps {len(steps)} (walk {len(walk)}, withdraw {len(wd)}); contact frames {len(contacts)}; step-not-contact {sorted(ss - cs)[:10]}; contact-without-step {sorted(cs - ss)[:10]}')
    print('  max phase fraction at a walk step:', max([r[3] for r in walk] or [0]), ' (one frame = %.4f of a cycle)' % (16.667 / STEP_MS / CYC))
    stepcues = [e[0] for e in cues if e[2] == 'playStep']
    print('  playStep frames == step rise frames:', stepcues == steps)
