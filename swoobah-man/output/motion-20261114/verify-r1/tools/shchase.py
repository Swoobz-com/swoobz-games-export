# shadow-vs-logical-cell offsets per phase episode (chase/strike/return), per actor. usage: python -I shchase.py <tag>
import sys, json, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import *
tag = sys.argv[1]; rounds = load(tag)
eps = {'chase': [], 'strike': [], 'return': []}; allpatrol = []
for r, rd in enumerate(rounds):
    A = [actors(f) for f in rd]
    for i in range(4):
        cur = None
        for k, f in enumerate(rd):
            a = A[k]['G'][i]
            if not a or not a.get('sh') or not f.get('lpG'): cur = None; continue
            sq = (f.get('gsq') or [None]*4)[i] or f['sq']
            off = math.hypot(a['sh']['b'][0] - f['lpG'][i][0], a['sh']['b'][1] - f['lpG'][i][1]) / sq
            ph = phase_of(f, i)
            if ph == 'patrol': allpatrol.append(off)
            if ph in eps:
                if cur is None or cur[0] != ph: cur = [ph, r, i, k, []]; eps[ph].append(cur)
                cur[4].append(off)
            else: cur = None
out = {}
for ph, L in eps.items():
    if not L: continue
    mx = [max(e[4]) for e in L]; over = [sum(1 for v in e[4] if v > 0.014) for e in L]; n = [len(e[4]) for e in L]
    overq = [sum(1 for v in e[4] if v > 0.25) for e in L]
    out[ph] = {'episodes': len(L), 'max_cells': round(max(mx), 3), 'p50_episode_max': round(sorted(mx)[len(mx)//2], 3), 'frames_total': sum(n), 'frames_over_0.014': sum(over), 'frames_over_0.25': sum(overq),
               'longest_over_0.014_frames': max(over), 'longest_over_0.25_frames': max(overq), 'ms_at_60Hz_longest_over_0.014': round(max(over) * 16.667), 'episodes_with_any_over_0.014': sum(1 for o in over if o), 'ep_len_frames_max': max(n)}
out['patrol_max_cells'] = round(max(allpatrol), 5) if allpatrol else None
print(tag, json.dumps(out, indent=1))
