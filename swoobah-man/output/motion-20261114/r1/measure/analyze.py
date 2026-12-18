# diag/analyze.py -- reads data/TAG.ndjson and builds the discontinuity list + smoothness numbers.
#   python analyze.py TAG [seed,seed,...]
# Displacement of an actor between two delivered frames = PAINTED ink centroid (cen) and draw-rect centre (box)
# minus the previous painted position minus the camera shift of that point (cam, from page-lib).
# Cells = px / sq, sq = the cell size in px at the actor square on that frame.
import json, sys, math, statistics as st, collections, os
HERE = os.path.dirname(os.path.abspath(__file__))
STEP = 1000.0 / 60.0
ACTORS = ['T', 'G0', 'G1', 'G2', 'G3', 'H']
SYNTH = False   # synthetic runs: ts is wall time, not a frame clock -> every frame is one step

def load(tag):
    fr = [json.loads(l) for l in open(os.path.join(HERE, 'data', tag + '.ndjson'))]
    by = collections.OrderedDict()
    for f in fr:
        by.setdefault(f['rid'], []).append(f)
    return list(by.values())

def get(f, n):
    if n == 'T':
        return f['T']
    if n == 'H':
        return f['H']
    return f['G'][int(n[1])]

def pt(a, key):
    d = a.get('dw') if a else None
    return d[key] if d and d.get(key) else None

def series(rf, n):
    out, prev = [], None
    for k, f in enumerate(rf):
        a = get(f, n)
        if a is None:
            out.append(None)
            prev = None
            continue
        rec = {'k': k, 'f': f, 'a': a, 'cen': pt(a, 'cen'), 'box': pt(a, 'box'), 'feet': pt(a, 'feet'), 'prev': prev}
        if prev is not None:
            slots = 1 if SYNTH else max(1, round((f['ts'] - prev['f']['ts']) / STEP))
            rec['slots'] = slots
            cam = a.get('cam') or [0, 0]
            sq = a.get('sq') or 1.0
            rec['sq'] = sq
            A, A0 = a['A'], prev['a']['A']
            W, W0 = a['W'], prev['a']['W']
            dApx = math.hypot(A[0] - A0[0] - cam[0], A[1] - A0[1] - cam[1])
            dW = math.hypot(W[0] - W0[0], W[1] - W0[1])
            # local px-per-cell along the actual motion (the projection is anisotropic: a vertical cell is not a horizontal cell)
            kloc = (dApx / dW) if (dW > 0.02 and dW < 3.0) else (prev.get('kloc') or sq * 1.1)
            rec['kloc'] = kloc
            rec['d_W'] = dW
            rec['cam_px'] = math.hypot(cam[0], cam[1])
            rec['d_Apx'] = dApx
            for key in ('cen', 'box'):
                p, q = rec[key], prev[key]
                if p and q:
                    dx, dy = p[0] - q[0] - cam[0], p[1] - q[1] - cam[1]
                    rec['px_' + key] = math.hypot(dx, dy)
                    rec['raw_' + key] = math.hypot(p[0] - q[0], p[1] - q[1])
                    rec['rawv_' + key] = (p[0] - q[0], p[1] - q[1])
                    rec['d_' + key] = math.hypot(dx, dy) / kloc
                    rec['v_' + key] = (dx / kloc, dy / kloc)
            rec['d_A'] = dW
        out.append(rec)
        prev = rec
    return out

def quant(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(len(v) * p))] if v else None

def classify(n, r, anchor):
    """anchor=True: the logic anchor itself moved above 1.5x median; False: only the PAINT (pose/clip/lift/lean) did."""
    a, pa = r['a'], r['prev']['a']
    f, pf = r['f'], r['prev']['f']
    flags = []
    if n == 'H':
        if a['wr'] or pa['wr'] or r['d_W'] > 20:
            return 'tunnel wrap', flags
        if a['stage'] != pa['stage']:
            flags.append('stage %s>%s' % (pa['stage'], a['stage']))
        if a['face'] != pa['face']:
            flags.append('face %s>%s' % (pa['face'], a['face']))
        if a['clip'] != pa['clip']:
            flags.append('clip %s>%s' % (pa['clip'], a['clip']))
        s = a['stage']
        if not anchor:
            if a['face'] != pa['face']:
                return 'turn', flags
            return 'clip switch', flags
        base = {'approach': 'approach', 'approach2': 'approach', 'search': 'approach', 'lunge': 'strike/lunge',
                'caught': 'catch', 'withdraw': 'withdraw'}.get(s, s)
        return base, flags
    if n == 'T':
        if f['H'] is not None and pf['H'] is None:
            return 'state reset (Buster snaps thief)', flags
        if a['dir'] != pa['dir']:
            flags.append('dir %s>%s' % (pa['dir'], a['dir']))
        if a['st'] != pa['st']:
            flags.append('stalled %s>%s' % (pa['st'], a['st']))
        if a['held'] != pa['held']:
            flags.append('held %s>%s' % (pa['held'], a['held']))
        if r['d_W'] > 20:
            return 'tunnel wrap', flags
        if anchor:
            return 'other (anchor)', flags
        return ('turn' if a['dir'] != pa['dir'] else 'other (paint)'), flags
    if r['d_W'] > 20:
        return 'tunnel wrap', flags
    if a['stk'] and not pa['stk']:
        return 'strike/lunge', ['strike start (drawn on the thief)']
    if pa['stk'] and not a['stk']:
        return 'state reset (strike end)', ['strike end: back to own cell']
    if a['stk']:
        return 'strike/lunge', ['strike hold (rides the thief)']
    if a['ch'] and not pa['ch']:
        return 'speed change', ['chase start']
    if a['ch']:
        return 'approach', ['chase run']
    if pa['ch'] and not a['ch']:
        return 'speed change', ['chase end']
    if abs(a['lean'] - pa['lean']) > 0.05 or abs(a['sxs'] - pa['sxs']) > 0.1:
        return 'turn', ['lean/stretch snap %.3f>%.3f' % (pa['lean'], a['lean'])]
    if a['face'] != pa['face']:
        return 'turn', ['face %s>%s' % (pa['face'], a['face'])]
    if a['clip'] != pa['clip']:
        return 'clip switch', ['clip %s>%s' % (pa['clip'], a['clip'])]
    return ('other (anchor)' if anchor else 'other (paint)'), flags

def analyse(tag, seeds=None, thr=1.5):
    global SYNTH
    SYNTH = tag.startswith('synth')
    rounds = load(tag)
    CW, CH = (390, 547) if 'phone' in tag else (1568, 746)

    def onscreen(p):
        return bool(p) and 0 <= p[0] <= CW and 0 <= p[1] <= CH
    ev, med, medA = [], {}, {}
    allser = [{n: series(rf, n) for n in ACTORS} for rf in rounds]
    for n in ACTORS:
        vals = [r['d_box'] for S in allser for r in S[n] if r and 'd_box' in r and r['slots'] == 1 and r['d_box'] > 0.004]
        med[n] = st.median(vals) if vals else None
        va = [r['d_W'] for S in allser for r in S[n] if r and 'd_W' in r and r['slots'] == 1 and r['d_W'] > 0.004]
        medA[n] = st.median(va) if va else None
    for ri, rf in enumerate(rounds):
        S = allser[ri]
        seed = seeds[ri] if seeds and ri < len(seeds) else ri
        for n in ACTORS:
            for k, r in enumerate(S[n]):
                if r is None:
                    continue
                if r['prev'] is None:
                    if n == 'H':
                        ev.append(dict(seed=seed, round=ri, actor=n, cls='spawn/appear', frame=k, ts=rf[k]['ts'], clk=rf[k]['clk'],
                                       cells=None, px=None, vis=onscreen(r['box']), vis_any=onscreen(r['box']), ga=(r['a'].get('dw') or {}).get('ga'), stage=r['a']['stage'],
                                       note='first drawn frame; thief W=%s hunter W=%s' % (rf[k]['T']['W'], r['a']['W'])))
                    continue
                if 'd_box' not in r:
                    continue
                if r['slots'] != 1:
                    ev.append(dict(seed=seed, round=ri, actor=n, cls='CAPTURE ARTIFACT (dropped slot)', frame=k, ts=rf[k]['ts'], clk=rf[k]['clk'],
                                   cells=round(r['d_box'] / r['slots'], 3), px=None, note='slots=%d' % r['slots']))
                    continue
                m = med[n]
                anchor = bool(medA[n] and r['d_W'] > thr * medA[n])
                if m and (r['d_box'] > thr * m or anchor):
                    cls, flags = classify(n, r, anchor)
                    ev.append(dict(seed=seed, round=ri, actor=n, cls=cls, frame=k, ts=rf[k]['ts'], clk=rf[k]['clk'], ph=rf[k]['ph'],
                                   vis=bool(onscreen(r['box']) and onscreen(r['prev']['box'])), vis_any=bool(onscreen(r['box']) or onscreen(r['prev']['box'])), by='anchor' if anchor else 'paint', cells=round(r['d_box'], 3), ink_cells=round(r.get('d_cen', -1), 3), anchor_cells=round(r['d_A'], 3),
                                   px=round(r['d_box'] * r['sq'], 1), sq=round(r['sq'], 1), x_med=round(r['d_box'] / m, 2), flags=flags,
                                   stage=r['a'].get('stage'), at=[round(v, 1) for v in (r['cen'] or [0, 0])]))
        for k in range(1, len(rf)):
            if rf[k - 1]['H'] is not None and rf[k]['H'] is None:
                ev.append(dict(seed=seed, round=ri, actor='H', cls='vanish', frame=k, vis=onscreen((((rf[k - 1]['H'].get('dw') or {}).get('box')))), vis_any=onscreen((((rf[k - 1]['H'].get('dw') or {}).get('box')))), ts=rf[k]['ts'], clk=rf[k]['clk'], cells=None, px=None,
                               ga=((rf[k - 1]['H'].get('dw') or {}).get('ga')), stage=rf[k - 1]['H']['stage'], note='last stage %s' % rf[k - 1]['H']['stage']))
    return rounds, allser, ev, med

if __name__ == '__main__':
    tag = sys.argv[1]
    seeds = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else None
    rounds, allser, ev, med = analyse(tag, seeds)
    json.dump(dict(median=med, events=ev), open(os.path.join(HERE, 'data', tag + '.events.json'), 'w'))
    print('rounds', len(rounds), 'frames', [len(r) for r in rounds])
    print('median cells/frame', {k: (round(v, 4) if v else None) for k, v in med.items()})
    c = collections.Counter((e['actor'][0], e['cls']) for e in ev)
    for k, v in sorted(c.items()):
        print(k, v)
