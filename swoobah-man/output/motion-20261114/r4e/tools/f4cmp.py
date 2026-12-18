# r4d F4 comparison. Per run and per frame:
#  (1) the lantern factor by the old formula, old CA vs new CA (exact float equality),
#  (2) inside the new CA: old formula == 1 - lanternDim() (exact),
#  (3) the DRAWN lantern alphas, normalised per lantern by that run's frame 0 (each page load has its own breath
#      phase, constant within a run because the paint clock is frozen; so drawn/frame0 = k(f)/k(0)), old vs new.
#  Must-fail controls: fake vs real in the new CA (must differ from reveal+1 on, never before) and
#  old realA vs new fakeA through the same comparator.
import json, os, sys
D = os.path.join(os.path.dirname(__file__), '..', 'data')
a1, a2 = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ('old', 'new')
def norm(R):
    b = [float(x) for x in R[0]['lan'].split(',')]
    return [[float(x) / y for x, y in zip(r['lan'].split(','), b)] if r['lan'] else [] for r in R]
def cmpn(A, B):
    na, nb = norm(A), norm(B); worst = 0.0; first = -1
    for f, (x, y) in enumerate(zip(na, nb)):
        if len(x) != len(y): d = 9.0
        else: d = max([abs(p - q) for p, q in zip(x, y)] or [0.0])
        worst = max(worst, d)
        if d > 1e-12 and first < 0: first = f
    return worst, first
for vp in ('desktop', 'phone'):
    po, pn = os.path.join(D, f'f4_{a1}_{vp}.json'), os.path.join(D, f'f4_{a2}_{vp}.json')
    print(f'== {a1} vs {a2}  {vp}')
    if not (os.path.exists(po) and os.path.exists(pn)): print('  NOT RUN'); continue
    o, n = json.load(open(po)), json.load(open(pn))
    print('  errs', o['errs'], n['errs'], 'restart', n['summ']['restart'])
    for k in o['out']:
        A, B = o['out'][k], n['out'][k]
        kEq = sum(1 for a, b in zip(A, B) if a['kOld'] == b['kOld'])
        inNew = sum(1 for b in B if b['kNew'] == b['kOld']) if B[0]['kNew'] is not None else 'n/a'
        draws = sum(len(b['lan'].split(',')) for b in B if b['lan']); dimmed = sum(1 for b in B if b['kOld'] < 1)
        w, f = cmpn(A, B)
        print(f'  {k:12s} frames {len(A)}/{len(B)}  factor equal {kEq}/{len(A)}  in {a2}: oldFormula==1-lanternDim {inNew}/{len(B)}  drawn-alpha (normalised) max |diff| {w:.3g}, first frame > 1e-12: {f}  ({draws} draws, {dimmed} dimmed frames, min k {min(b["kOld"] for b in B)})')
    for sc in ('A', 'B'):
        F, R = n['out']['fake' + sc], n['out']['real' + sc]
        rev = next((i for i in range(len(F)) if F[i]['st'] != R[i]['st']), -1)
        w, fl = cmpn(F, R); fk = next((i for i in range(len(F)) if F[i]['kOld'] != R[i]['kOld']), -1)
        print(f'  CONTROL {a2} fake vs real script {sc}: reveal frame {rev}; first factor diff {fk}; first drawn-alpha diff {fl} (max {w:.3g})')
    w, fl = cmpn(o['out']['realA'], n['out']['fakeA'])
    print(f'  CONTROL comparator {a1} realA vs {a2} fakeA: first drawn-alpha diff {fl} (max {w:.3g})')
    rr = n['out']['realRestart']; row = next(r for r in rr if r['ph'] == 'afterCommitBeforeUpdate'); prev = rr[rr.index(row) - 1]
    print(f'  restart in {a2}: frame before PLAY st={prev["st"]} impD={prev["impD"]} k={prev["kOld"]}; paint after commit, before update: st="{row["st"]}" impD={row["impD"]} kOld={row["kOld"]} kNew={row["kNew"]}')
