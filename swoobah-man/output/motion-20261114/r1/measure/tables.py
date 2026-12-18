# diag/tables.py -- aggregate flagged displacements into the discontinuity table.  python tables.py TAG seeds
import sys, os, json, statistics as st, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import *

def grp(e):
    return {'H': 'WARDEN', 'T': 'THIEF'}.get(e['actor'], 'GHOST')

def sub(e):
    f = e.get('flags') or []
    first = f[0].split(' ')[0] if f else ''
    c = e['cls']
    if grp(e) == 'GHOST':
        if f and f[0].startswith('strike start'): return 'strike start'
        if f and f[0].startswith('strike hold'): return 'strike hold'
        if f and f[0].startswith('strike end'): return 'strike end snap-back'
        if f and f[0].startswith('chase start'): return 'chase start (speed step)'
        if f and f[0].startswith('chase end'): return 'chase end (speed step)'
        if f and f[0].startswith('chase run'): return 'chase run'
        if f and f[0].startswith('lean/stretch'): return 'turn: lean+stretch snap'
        if f and f[0].startswith('face'): return 'turn: facing/ground step'
        if f and f[0].startswith('clip'): return 'clip switch'
    if grp(e) == 'WARDEN':
        if c in ('clip switch', 'turn'):
            st_ = [x for x in f if x.startswith('stage')]
            return c + (' (' + st_[0] + ')' if st_ else ' (in stage)')
        if c in ('approach', 'withdraw', 'strike/lunge', 'catch'):
            return c + ' (' + (e.get('stage') or '') + ')'
    return c

def table(tag, seeds):
    rounds, allser, ev, med = analyse(tag, seeds)
    nr = len(rounds)
    G = collections.defaultdict(list)
    for e in ev:
        G[(grp(e), e['cls'] if e['cls'] in ('spawn/appear', 'vanish', 'tunnel wrap') or e['cls'].startswith('CAPTURE') else sub(e))].append(e)
    rows = []
    for (g, c), es in sorted(G.items()):
        cells = [e['cells'] for e in es if e.get('cells') is not None]
        px = [e['px'] for e in es if e.get('px') is not None]
        per = collections.Counter(e['round'] for e in es)
        worst = max(es, key=lambda e: (e.get('cells') or 0))
        rows.append(dict(group=g, cls=c, n=len(es), per_round=round(len(es) / nr, 2), rounds_with=len(per), vis=sum(1 for e in es if e.get('vis')), vis_any=sum(1 for e in es if e.get('vis_any')),
                         cells_med=round(st.median(cells), 3) if cells else None, cells_max=round(max(cells), 3) if cells else None,
                         px_med=round(st.median(px), 1) if px else None, px_max=round(max(px), 1) if px else None,
                         ex='seed %s fr %d clk %.0f' % (worst['seed'], worst['frame'], worst['clk'])))
    return rounds, allser, ev, med, rows

if __name__ == '__main__':
    tag = sys.argv[1]
    seeds = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else None
    rounds, allser, ev, med, rows = table(tag, seeds)
    json.dump(rows, open(os.path.join(HERE, 'data', tag + '.table.json'), 'w'), indent=1)
    print('rounds', len(rounds), 'median', {k: round(v, 3) for k, v in med.items() if v})
    for r in rows:
        print('%-7s %-34s n=%-5d vis=%d/any=%d /round=%-6s cells med %-6s max %-7s px med %-6s max %-7s %s' % (r['group'], r['cls'], r['n'], r['vis'], r['vis_any'], r['per_round'], r['cells_med'], r['cells_max'], r['px_med'], r['px_max'], r['ex']))
