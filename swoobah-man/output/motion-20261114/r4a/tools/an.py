# verify-r1 analysis library: reads vrun ndjson, builds per-actor drawn series, phases and steps in cells.
import json, math, sys, os
SP = os.environ.get('VDATA', 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/v4data')
COL = ['cyan', 'violet', 'pink', 'white']
SENT = -1e8

def load(tag):
    rounds, cur, prev = [], None, 1e9
    for line in open(os.path.join(SP, tag + '.ndjson'), encoding='utf8'):
        f = json.loads(line)
        if f['i'] < prev or cur is None:
            cur = []; rounds.append(cur)
        prev = f['i']; cur.append(f)
    return rounds

def actors(f):
    """-> dict: T {b,sh,rot,wh,ga}, G[i] {b,sh,...}, H [copies {b,sh,ga,wh}]"""
    T = None; Tsh = None; G = [None] * 4; pend = None; H = []; hsh = None
    for e in f['ev']:
        fn = e['fn']
        if fn == 'drawPlayer':
            if e['k'] == 'img':
                if T is None: T = e
            elif 'rgba(0, 0, 0, 0.42' in e['fs'] and Tsh is None: Tsh = e
        elif fn in ('drawGhosts', 'drawGhostS41'):
            if e['k'] == 'ell': pend = e
            else:
                for i, c in enumerate(COL):
                    if c in e['nm'] and G[i] is None:
                        G[i] = dict(e); G[i]['sh'] = pend; break
                pend = None
        elif fn == 'drawHunter':
            if e['k'] == 'ell': hsh = e
            else:
                c = dict(e); c['sh'] = hsh; H.append(c); hsh = None
    return {'T': T, 'Tsh': Tsh, 'G': G, 'H': H}

def phase_of(f, i):
    """ghost i phase this frame: strike / chase / return / patrol"""
    tk = f['tik']
    if tk and tk['g'] == i:
        return 'strike' if tk['sk'] is not None else 'chase'
    sk = f['G'][i]['sk']
    if sk is not None and sk > SENT:
        dt = f['clk'] - (sk + 180.0)
        if 0 <= dt < 1400: return 'return'
    return 'patrol'

def world(b, f):
    return (b[0] - f['view'][0], b[1] - f['view'][1])

def step_cells(p, q, sq):
    return math.hypot(q[0] - p[0], q[1] - p[1]) / sq
