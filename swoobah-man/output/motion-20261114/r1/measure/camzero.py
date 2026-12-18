# r1/measure/camzero.py -- phone camera step on frames where the thief walks straight in play (no warden).
# Per motion axis: share of frames whose camera step ON THAT AXIS is 0 (exact: < 0.05 px; rounded: < 0.5 px).
# If the frame carries f.wc (r1 page-lib: focus held at the plate edge on that axis) those frames are split
# out as 'held' (a camera that cannot move there is not a stall). python camzero.py FILE.ndjson [...]
import json, sys, math, collections
for path in sys.argv[1:]:
    F = [json.loads(l) for l in open(path)]
    R = collections.defaultdict(list)
    for k in range(1, len(F)):
        a, b = F[k - 1], F[k]
        if a['rid'] != b['rid'] or b['ph'] != 'game' or a['ph'] != 'game' or a.get('H') or b.get('H'): continue
        ta, tb = a['T'], b['T']
        if not (ta.get('mv') == 1 and tb.get('mv') == 1 and ta['dir'] == tb['dir'] and not tb.get('st')): continue
        ax = 0 if tb['dir'] in ('1,0', '-1,0') else 1
        c = abs((tb.get('cam') or [0, 0])[ax])
        held = 'n/a' if b.get('wc') is None else ('held' if (b['wc'][ax] or a.get('wc', [0, 0])[ax]) else 'free')
        R[('x' if ax == 0 else 'y', held)].append(c)
    allfree = [x for (ax, h), v in R.items() if h != 'held' for x in v]
    out = {f'{ax}/{h}': dict(n=len(v), exact0=round(100.0 * sum(1 for x in v if x < 0.05) / len(v), 2),
                             rounded0=round(100.0 * sum(1 for x in v if x < 0.5) / len(v), 2)) for (ax, h), v in sorted(R.items())}
    print(path.split('/')[-1], json.dumps(out))
    print('   all non-held: n', len(allfree), 'exact0 %.2f%%' % (100.0 * sum(1 for x in allfree if x < 0.05) / len(allfree)),
          'rounded0 %.2f%%' % (100.0 * sum(1 for x in allfree if x < 0.5) / len(allfree)))
