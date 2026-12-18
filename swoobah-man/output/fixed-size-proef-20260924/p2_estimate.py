"""P2 (PAUSED FORM): the ordered per-request trace was NOT recorded (browser work paused for S45 r20), so the
LRU replay could not run. What CAN be computed offline, and is computed here:
  1. tier choice per figure from the MEASURED width census (existing A4 arms, 1600x900@1, 4x, 150 s),
     minimax |log(tier/w)| with nearest-in-log snapping, exhaustive over integer tiers;
  2. size error per width and the tier-boundary jump;
  3. an UPPER BOUND on distinct demand (keys, MiB) per variant: every sheet the census saw (+ blink front/side),
     ALL its frames, at every width/tier the figure used, body + rim (rim = idle/move, the WARM_CLIPS);
  4. the eviction consequence that follows from (3) for ANY request order: an LRU whose budget >= total distinct
     bytes never evicts (so evictions = capacity misses = 0 and resident = distinct bytes);
  5. bytes per extra clip-frame per figure under each variant.
Two figures: census MEASURED, bound DERIVED. Six figures: ESTIMATE = two-figure x 3 (four more figures assumed to
carry the same 20-sheet set and the same width spread; no six-figure cast exists)."""
import json, math, os, itertools, collections
HERE = os.path.dirname(os.path.abspath(__file__))
P0 = json.load(open(os.path.join(HERE, 'p0-decomposition.json')))
MAN = json.load(open(os.path.join(HERE, '..', '..', 'assets', 'cast-s41', 'manifest.json')))
MiB = 1048576
CAP2 = 23.751  # MiB, measured late cap at two figures = 24 MiB - 260640 B records (A4-r19-main-p3/p4 lateMaxMb)
RIM_CLIPS = {'idle', 'move'}  # js/castset-s41.js:46 WARM_CLIPS
ARMS = ['A4-r19-main-p1', 'A4-r19-main-p3', 'A4-r19-main-p4']

def height(fig, w):
    cb = MAN['figures'][fig]['clips']['idle']['front']['cell_board']
    return max(1, round(cb[1] * w / cb[0]))  # xlplay.js:2188-2190

def snap(w, tiers):
    return min(tiers, key=lambda t: (abs(math.log(t / w)), t))

def choose(widths, k):
    lo, hi = min(widths), max(widths)
    best = None
    for tiers in itertools.combinations(range(lo, hi + 1), k):
        worst = max(abs(math.log(snap(w, tiers) / w)) for w in widths)
        # tie-break: smaller total bytes (smaller tiers) - never trades error for bytes
        key = (round(worst, 12), sum(tiers))
        if best is None or key < best[0]:
            best = (key, tiers)
    return list(best[1])

res = {'arms': {}, 'method': __doc__}
for arm in ARMS:
    C = P0['census'][arm]
    A = {'figures': {}}
    for fig, hist in C['figWidths'].items():
        hist = {int(w): n for w, n in hist.items()}
        widths = sorted(hist)
        sheets = [s.split('/')[1:] for s in C['sheetWidths'] if s.startswith(fig + '/')]
        sheets_seen = {tuple(s) for s in sheets} | {('blink', 'front'), ('blink', 'side')}
        frames = {tuple(x): MAN['figures'][fig]['clips'][x[0]][x[1]]['frames'] for x in sheets_seen}
        body_f = sum(frames.values())
        rim_f = sum(f for (c, s), f in frames.items() if c in RIM_CLIPS)
        cells_per_w = body_f + rim_f
        F = {'widths': widths, 'paints': sum(hist.values()), 'sheetsSeen': sorted('/'.join(x) for x in sheets_seen),
             'bodyFramesPerWidth': body_f, 'rimFramesPerWidth': rim_f}
        for name, tiers in (('V0', widths), ('V3', choose(widths, 3)), ('V2', choose(widths, 2))):
            m = {w: snap(w, tiers) for w in widths}
            used = sorted(set(m.values()))
            errs = [(m[w] / w - 1) * 100 for w in widths]
            wsum = sum(hist.values())
            keys = cells_per_w * len(used)
            byts = sum(cells_per_w * t * height(fig, t) * 4 for t in used)
            jumps = [(a, b, b - a, round((b / a - 1) * 100, 2)) for a, b in zip(used, used[1:])]
            # the on-screen step when a figure crosses a boundary: exact width changes by 1 px, drawn width by b - a
            F[name] = {'tiers': used, 'map': m,
                       'worstErrPct': round(max(abs(e) for e in errs), 2),
                       'worstErrPx': max(abs(m[w] - w) for w in widths),
                       'meanAbsErrPctUnweighted': round(sum(abs(e) for e in errs) / len(errs), 2),
                       'meanAbsErrPctPaintWeighted': round(sum(abs((m[w] / w - 1) * 100) * hist[w] for w in widths) / wsum, 2),
                       'meanAbsErrPxPaintWeighted': round(sum(abs(m[w] - w) * hist[w] for w in widths) / wsum, 2),
                       'boundaryJumps': jumps,
                       'distinctKeysUpperBound': keys, 'distinctMiBUpperBound': round(byts / MiB, 3),
                       'bytesPerExtraFrameBody': sum(t * height(fig, t) * 4 for t in used),
                       'bytesPerExtraFrameBodyPlusRim': 2 * sum(t * height(fig, t) * 4 for t in used)}
        A['figures'][fig] = F
    tot = {}
    for name in ('V0', 'V3', 'V2'):
        k = sum(A['figures'][f][name]['distinctKeysUpperBound'] for f in A['figures'])
        mb = sum(A['figures'][f][name]['distinctMiBUpperBound'] for f in A['figures'])
        tot[name] = {'twoFigKeysUB': k, 'twoFigMiBUB': round(mb, 3), 'fitsTwoFigCap23_751': mb <= CAP2,
                     'sixFigKeysUB_ESTIMATE': 3 * k, 'sixFigMiBUB_ESTIMATE': round(3 * mb, 3),
                     'fitsSixFigCap_ESTIMATE': 3 * mb <= 72 - 3 * 260640 / MiB}
    A['totals'] = tot
    A['measuredV0'] = {'allTimeDistinct': C['allTimeDistinct'], 'allTimeMiB': C['allTimeMb']}
    res['arms'][arm] = A
json.dump(res, open(os.path.join(HERE, 'p2-estimate.json'), 'w'), indent=1)

for arm, A in res['arms'].items():
    print(f'== {arm} (census MEASURED; V0 measured distinct {A["measuredV0"]["allTimeDistinct"]} keys = {A["measuredV0"]["allTimeMiB"]} MiB) ==')
    for fig, F in A['figures'].items():
        for name in ('V0', 'V3', 'V2'):
            v = F[name]
            print(f'  {fig:>6} {name}: tiers {v["tiers"] if name != "V0" else str(len(v["tiers"])) + " exact widths"}  worst {v["worstErrPct"]}% / {v["worstErrPx"]} px  '
                  f'mean {v["meanAbsErrPctPaintWeighted"]}% / {v["meanAbsErrPxPaintWeighted"]} px (paint-weighted)  jumps {[(j[2], j[3]) for j in v["boundaryJumps"]] if name != "V0" else "1 px per square"}  '
                  f'UB keys {v["distinctKeysUpperBound"]} = {v["distinctMiBUpperBound"]} MiB  per extra frame {v["bytesPerExtraFrameBody"]} B body (+rim x2)')
    for name, t in A['totals'].items():
        print(f'  TOTAL {name}: two-fig UB {t["twoFigKeysUB"]} keys = {t["twoFigMiBUB"]} MiB (fits 23.751 cap: {t["fitsTwoFigCap23_751"]})  six-fig ESTIMATE {t["sixFigKeysUB_ESTIMATE"]} keys = {t["sixFigMiBUB_ESTIMATE"]} MiB (fits 72 - records: {t["fitsSixFigCap_ESTIMATE"]})')
print('\nwritten p2-estimate.json')

# ---- extras (appended): full-universe bound, demand counts + hit-rate lower bound, tier-count curve ----
extra = {}
for arm in ARMS:
    C = P0['census'][arm]
    d = json.load(open(os.path.join(HERE, '..', 'perf-s45-20260913', 'round19', 'verify', 'primary', 'out-a4', arm, f'vero-{arm}.json')))
    cl = d['clipsLast']; P = d['row']['product']
    demands = sum(n * (2 if k.split('/')[2] in RIM_CLIPS else 1) for k, n in cl.items())
    v0hits, v0direct = P['lateHits'], P['directBodyTotal'] + P['directRimTotal']
    e = {'censusDemandsBodyPlusRim': demands, 'productV0': {'lateHits': v0hits, 'directMisses': v0direct,
         'hitRatePct': round(100 * v0hits / (v0hits + v0direct), 2), 'lateEvicted': P['lateEvicted'],
         'lateFillsOffPaint': P['lateFillsOffPaint'], 'refillsOverDistinct_ESTIMATE': P['lateFillsOffPaint'] - C['allTimeDistinct'],
         'residentMiB': P['observedMb'], 'lateCapMiB': P['lateMaxMb']}}
    for name in ('V3', 'V2'):
        ub = res['arms'][arm]['totals'][name]['twoFigKeysUB']
        e[name + 'HitRateLowerBoundPct'] = round(100 * (1 - ub / demands), 2)
    extra[arm] = e
    print(arm, json.dumps(e))
# full universe (all 20 sheets per figure incl. unseen move_out / power front,back / move_in front,back), V3 tiers
full = {}
for fig in ('cyan', 'violet'):
    frames = [(c, s, x['frames']) for c, byskin in MAN['figures'][fig]['clips'].items() for s, x in byskin.items()]
    cells = sum(f for _, _, f in frames) + sum(f for c, _, f in frames if c in RIM_CLIPS)
    F = res['arms'][ARMS[1]]['figures'][fig]
    full[fig] = {'cellsPerTier': cells}
    for name in ('V0', 'V3', 'V2'):
        full[fig][name + 'MiB'] = round(sum(cells * t * height(fig, t) * 4 for t in F[name]['tiers']) / MiB, 3)
full['twoFigV3MiB'] = round(full['cyan']['V3MiB'] + full['violet']['V3MiB'], 3)
full['twoFigV2MiB'] = round(full['cyan']['V2MiB'] + full['violet']['V2MiB'], 3)
full['twoFigV0MiB'] = round(full['cyan']['V0MiB'] + full['violet']['V0MiB'], 3)
print('full universe (all 20 sheets, all frames):', json.dumps(full))
# tier-count curve on the cyan widths (31..46) and violet (31..45)
curve = {}
for fig in ('cyan', 'violet'):
    F = res['arms'][ARMS[1]]['figures'][fig]; widths = F['widths']; rows = []
    for k in range(2, 9):
        tiers = choose(widths, k); m = {w: snap(w, tiers) for w in widths}
        used = sorted(set(m.values()))
        jumps = [round((b / a - 1) * 100, 1) for a, b in zip(used, used[1:])]
        rows.append({'k': k, 'tiers': used, 'worstErrPct': round(max(abs(m[w] / w - 1) for w in widths) * 100, 2),
                     'maxJumpPct': max(jumps), 'maxJumpPx': max(b - a for a, b in zip(used, used[1:])),
                     'cellsUB_MiB': round(sum((F['bodyFramesPerWidth'] + F['rimFramesPerWidth']) * t * height(fig, t) * 4 for t in used) / MiB, 3)})
    curve[fig] = rows
    for r in rows: print(fig, json.dumps(r))
res['extra'] = {'perArm': extra, 'fullUniverse': full, 'tierCountCurve': curve}
json.dump(res, open(os.path.join(HERE, 'p2-estimate.json'), 'w'), indent=1)
print('re-written p2-estimate.json with extras')
