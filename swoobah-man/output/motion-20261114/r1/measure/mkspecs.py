# diag/mkspecs.py -- picks the three worst events from the synthetic 16.667 data and writes strip-spec.json
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import *
tag = 'synth-desktop-16.667'
seeds = [2, 8, 20, 23, 34, 40, 39, 11]
rounds, allser, ev, med = analyse(tag, seeds)
deep = json.load(open(os.path.join(HERE, 'data', tag + '.deep.json')))
specs = []
CW, CH = 1568, 746
def clampbox(cx, cy, w, h):
    x = max(0, min(CW - w, cx - w / 2)); y = max(0, min(CH - h, cy - h / 2))
    return [int(x), int(y), int(w), int(h)]
# A: the biggest tunnel wrap
wr = sorted([e for e in ev if e['cls'] == 'tunnel wrap'], key=lambda e: -e['px'])[0]
ri, k = wr['round'], wr['frame']
rf = rounds[ri]
hb = [allser[ri]['H'][k - 1]['box'], allser[ri]['H'][k]['box']]
th = rf[k]['T']['dw']['box']
xs = [hb[0][0], hb[1][0], th[0]]; ys = [hb[0][1], hb[1][1], th[1]]
x0, x1 = max(0, min(xs) - 80), min(CW, max(xs) + 80); y0, y1 = max(0, min(ys) - 90), min(CH, max(ys) + 90)
specs.append(dict(name='A-warden-tunnel-wrap', seed=wr['seed'], k0=k - 3, k1=k + 2, crop=[int(x0), int(y0), int(x1 - x0), int(y1 - y0)], sc=0.5,
                  title='A  WARDEN TUNNEL WRAP  seed %s  frame %d  %.0f px in ONE frame (%.1f cells)  16.667 ms steps' % (wr['seed'], k, wr['px'], wr['cells']), labels={str(k): 'WRAP %.0f px' % wr['px']}))
# B: the ghost strike with the biggest snap-back
gs = sorted(deep['ghost'], key=lambda g: -g['end_jump_px'])[0]
ri = seeds.index(gs['seed']); rf = rounds[ri]
gi = gs['g']
gb = [allser[ri]['G%d' % gi][k]['box'] for k in (gs['strike_k'] - 1, gs['strike_k'], gs['end_k'] - 1, gs['end_k'])]
tb = [rf[k]['T']['dw']['box'] for k in (gs['strike_k'] - 1, gs['end_k'])]
cx = (min(p[0] for p in gb + tb) + max(p[0] for p in gb + tb)) / 2; cy = (min(p[1] for p in gb + tb) + max(p[1] for p in gb + tb)) / 2
specs.append(dict(name='B-ghost-strike-and-snapback', seed=gs['seed'], k0=gs['strike_k'] - 2, k1=gs['strike_k'] + 1, crop=clampbox(cx, cy, 300, 230), sc=1.0,
                  title='B  GHOST STRIKE START (left) seed %s ghost %d  frame %d  pop %.1f px' % (gs['seed'], gi, gs['strike_k'], gs['strike_jump_px']),
                  labels={str(gs['strike_k']): 'POP on thief %.1f px' % gs['strike_jump_px']}))
specs.append(dict(name='B2-ghost-snapback', seed=gs['seed'], k0=gs['end_k'] - 2, k1=gs['end_k'] + 1, crop=clampbox(cx, cy, 300, 230), sc=1.0,
                  title='B  GHOST STRIKE END  seed %s ghost %d  frame %d  SNAP-BACK %.1f px (%.2f cells) in ONE frame' % (gs['seed'], gi, gs['end_k'], gs['end_jump_px'], gs['end_jump']),
                  labels={str(gs['end_k']): 'SNAP-BACK %.1f px' % gs['end_jump_px']}))
# C: warden pop-in (first drawn frame) -- pick an episode that spawns well away from the thief and is on screen
w = [x for x in deep['warden'] if x['spawn_box'] and 0 < x['spawn_box'][0] < CW and 0 < x['spawn_box'][1] < CH and x['dist_cells'] > 8][0]
ri = seeds.index(w['seed']); rf = rounds[ri]
sb = w['spawn_box']; tb = rf[w['k0']]['T']['dw']['box']
specs.append(dict(name='C-warden-popin', seed=w['seed'], k0=w['k0'] - 2, k1=w['k0'] + 3, crop=clampbox(sb[0], sb[1], 300, 230), sc=1.0,
                  title='C  WARDEN POP-IN  seed %s  first drawn frame %d  full alpha, %.1f cells from the thief' % (w['seed'], w['k0'], w['dist_cells']),
                  labels={str(w['k0']): 'APPEARS, alpha=%s' % w['ga0']}))
json.dump(specs, open(os.path.join(HERE, 'data', 'strip-spec.json'), 'w'), indent=1)
for s in specs:
    print(s['name'], s['seed'], s['k0'], s['k1'], s['crop'], s['title'])
