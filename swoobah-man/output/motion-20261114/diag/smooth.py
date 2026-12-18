# diag/smooth.py -- ordinary-run smoothness numbers (thief + ghosts), frame-time stats, walk-cycle stride.
#   python smooth.py TAG [seeds]  ->  data/TAG.smooth.json + printed digest
import sys, json, os, math, statistics as st, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import *

def stats(v):
    if not v:
        return None
    m = st.mean(v)
    sd = st.pstdev(v)
    return dict(n=len(v), mean=round(m, 4), sd=round(sd, 4), cv=round(sd / m, 4) if m else None, p5=round(quant(v, .05), 4),
                p50=round(st.median(v), 4), p95=round(quant(v, .95), 4), mx=round(max(v), 4), mn=round(min(v), 4))

def ordinary(n, r):
    a, pa = r['a'], r['prev']['a']
    f = r['f']
    if r['slots'] != 1 or 'd_box' not in r:
        return False
    if n == 'T':
        return f['ph'] == 'game' and f['H'] is None and r['prev']['f']['H'] is None and a['mv'] == 1 and pa['mv'] == 1 and a['dir'] == pa['dir'] and not a['st']
    if n == 'H':
        return (a['stage'] in ('approach', 'approach2', 'withdraw') and a['stage'] == pa['stage'] and a['face'] == pa['face'] and a['clip'] == pa['clip']
                and not a['wr'] and not pa['wr'] and r['d_W'] < 5)
    return (not a['ch'] and not a['stk'] and not pa['ch'] and not pa['stk'] and abs(a['lean']) < 0.01 and abs(pa['lean']) < 0.01
            and abs(a['sxs'] - pa['sxs']) < 0.03 and a['face'] == pa['face'] and a['clip'] == pa['clip'] == '' and f['ph'] == 'game')

def sheetkey(n, a):
    if n == 'T':
        return a['fr']
    d = a.get('dw')
    return (d['nm'], tuple(d['s'])) if d else None

def run(tag, seeds=None):
    rounds, allser, ev, med = analyse(tag, seeds)
    out = dict(tag=tag, rounds=len(rounds), frames=sum(len(r) for r in rounds))
    # frame timing
    dts = [rf[i]['ts'] - rf[i - 1]['ts'] for rf in rounds for i in range(1, len(rf))]
    sl = collections.Counter(round(d / STEP) for d in dts)
    out['frame_slots'] = {str(k): v for k, v in sorted(sl.items())} if not tag.startswith('synth') else 'n/a (virtual clock, fixed step)'
    cb = [f['cb'] for rf in rounds for f in rf]
    out['callback_ms'] = dict(p50=round(st.median(cb), 2), p95=round(quant(cb, .95), 2), p99=round(quant(cb, .99), 2), mx=round(max(cb), 2))
    clk = [rf[i]['clk'] - rf[i - 1]['clk'] for rf in rounds for i in range(1, len(rf)) if (tag.startswith('synth') or round((rf[i]['ts'] - rf[i - 1]['ts']) / STEP) == 1)]
    out['logic_dt_ms'] = dict(p50=round(st.median(clk), 3), mn=round(min(clk), 3), mx=round(max(clk), 3))
    res = {}
    for n in ['T', 'G0', 'G1', 'G2', 'G3', 'H']:
        anch, paint, ink, zero_a, zero_p, tot, strides, hold = [], [], [], 0, 0, 0, [], []
        raw, camv = [], []
        for ri, SS in enumerate(allser):
            S = SS[n]
            last_key, last_cells, last_run = None, 0.0, 0
            for k, r in enumerate(S):
                if not r or r['prev'] is None or not ordinary(n, r):
                    last_key = None
                    continue
                tot += 1
                anch.append(r['d_W'])
                paint.append(r['d_box'])
                if 'raw_box' in r:
                    raw.append(r['raw_box'])
                camv.append(r['cam_px'])
                if r.get('d_cen') is not None:
                    ink.append(r['d_cen'])
                if r['d_W'] < 0.3 * (0.12 if n == 'T' else (0.269 if n == 'H' else 0.06)):
                    zero_a += 1
                if r['d_box'] < 0.3 * (0.12 if n == 'T' else (0.269 if n == 'H' else 0.06)):
                    zero_p += 1
                key = sheetkey(n, r['a'])
                if last_key is None:
                    last_key, last_cells, last_run = key, 0.0, 0
                    continue
                last_cells += r['d_W']
                last_run += 1
                if key != last_key:
                    strides.append(last_cells)
                    hold.append(last_run)
                    last_key, last_cells, last_run = key, 0.0, 0
        res[n] = dict(frames=tot, anchor=stats(anch), painted_box=stats(paint), painted_ink=stats(ink),
                      raw_screen_px=stats(raw), camera_px_per_frame=stats(camv),
                      pct_painted_stall=round(100.0 * zero_p / tot, 3) if tot else None,
                      pct_anchor_stall=round(100.0 * zero_a / tot, 3) if tot else None,
                      stride_cells=stats(strides), stride_frames=dict(collections.Counter(hold).most_common(6)))
    out['actors'] = res
    json.dump(out, open(os.path.join(HERE, 'data', tag + '.smooth.json'), 'w'), indent=1)
    return out

if __name__ == '__main__':
    tag = sys.argv[1]
    seeds = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else None
    o = run(tag, seeds)
    print(json.dumps(o, indent=1))
