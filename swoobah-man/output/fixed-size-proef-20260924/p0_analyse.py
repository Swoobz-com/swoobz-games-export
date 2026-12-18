"""P0 decomposition, offline (CPU-light). Inputs:
  p0-geometry-raw.json  (this folder; B.cellSize over all 476 walkable squares per viewport, read off the served product)
  ../perf-s45-20260913/round19/verify/primary/out-a4/A4-r19-main-p{1,3,4}/vero-*.json  (EXISTING, read-only:
      `clipsLast` = whole-arm per-paint census keyed g<i>/<figure>/<clip>/<skin>/<drawn rect width>/<hit|miss>)
Output: p0-decomposition.json + stdout table."""
import json, collections, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
R = json.load(open(os.path.join(HERE, 'p0-geometry-raw.json')))
A4 = os.path.join(HERE, '..', 'perf-s45-20260913', 'round19', 'verify', 'primary', 'out-a4')
ARMS = ['A4-r19-main-p1', 'A4-r19-main-p3', 'A4-r19-main-p4']
CB = 60; MAXW = 120 * 0.5  # cellBoard[0] (all 40 sheets) and cell[0] * S41_DISP_MAX_RATIO
out = {'viewports': {}, 'census': {}}
print('== (a)+(b) geometry: key width cw = round(60 * cellPx * baseW/w / 27.5) over the 476 walkable squares ==')
for r in R:
    v = r['view']; m = v['baseW'] / v['w']; tile = r['tile']
    cws = [max(1, round(CB * s[2] * m / tile)) for s in r['squares']]
    hist = collections.Counter(cws)
    cach = sorted(w for w in hist if w <= MAXW)
    # breath counterfactual: the key WITHOUT the baseW/w division, over the full +-0.5 % swing
    nobreath = set()
    flips = 0
    for s in r['squares']:
        k = s[2] * m / tile
        lo, hi = round(CB * k * 0.995), round(CB * k * 1.005)
        nobreath.update(range(lo, hi + 1))
        flips += (hi != lo)
    br = r['breath']
    keyed = [b[3] for b in br]
    row = {'canvas': r['canvas'], 'dpr': r['dpr'], 'camOn': r['cam']['on'], 'zoom': r['cam']['zoom'], 'm': m,
           'cellPxMin': min(s[2] for s in r['squares']), 'cellPxMax': max(s[2] for s in r['squares']),
           'cwMin': min(cws), 'cwMax': max(cws), 'distinctWidths': len(hist), 'cacheableWidths': len(cach),
           'hist': dict(sorted(hist.items())),
           'breathSamples': len(br), 'breathDriftRange': [min(b[1] for b in br), max(b[1] for b in br)],
           'breathKeyedSpread': max(keyed) - min(keyed),
           'noDivisionWidths': len(nobreath), 'noDivisionFlipSquares': flips}
    out['viewports'][r['vp']['tag']] = row
    print(f"{r['vp']['tag']:>20}  canvas {r['canvas'][0]}x{r['canvas'][1]}  cellPx {row['cellPxMin']:.2f}-{row['cellPxMax']:.2f}  "
          f"cw {row['cwMin']}-{row['cwMax']}  distinct {row['distinctWidths']:>2}  cacheable {row['cacheableWidths']:>2}  "
          f"| breath: keyed spread {row['breathKeyedSpread']:.2e} over {len(br)} frames; without the division {flips} squares flip, widths {len(nobreath)}")
print()
print('== census: widths each figure / sheet was actually DRAWN at (existing A4 arms, 1600x900@1, 4x, 150 s) ==')
for arm in ARMS:
    d = json.load(open(os.path.join(A4, arm, f'vero-{arm}.json')))
    cl = d['clipsLast']
    fig_w = collections.defaultdict(collections.Counter)
    sheet_w = collections.defaultdict(set)
    for k, n in cl.items():
        g, fig, clip, skin, w, hm = k.split('/')
        fig_w[fig][int(w)] += n
        sheet_w[(fig, clip, skin)].add(int(w))
    out['census'][arm] = {'paints': d['row']['paintsPerSec'] * d['row']['secs'],
                          'allTimeDistinct': d['row']['workingSet']['allTimeDistinct'],
                          'allTimeMb': d['row']['workingSet']['allTimeMb'],
                          'figWidths': {f: dict(sorted(c.items())) for f, c in fig_w.items()},
                          'sheetWidths': {'/'.join(k): sorted(v) for k, v in sheet_w.items()}}
    print(arm, 'allTimeDistinct', d['row']['workingSet']['allTimeDistinct'], 'MiB', d['row']['workingSet']['allTimeMb'])
    for f, c in sorted(fig_w.items()):
        print(f'   {f:>6}: {len(c)} widths {min(c)}-{max(c)}  paint-weighted hist {dict(sorted(c.items()))}')
    per = collections.defaultdict(list)
    for (f, clip, skin), ws in sheet_w.items():
        per[f].append((clip + '/' + skin, len(ws)))
    for f in sorted(per):
        print(f'   {f:>6} per sheet: ' + ', '.join(f'{a}:{b}' for a, b in sorted(per[f])))
json.dump(out, open(os.path.join(HERE, 'p0-decomposition.json'), 'w'), indent=1)
print('\nwritten p0-decomposition.json')
