import json, os, sys
# c7an.py <dir> <vp> <pg> <normalTag> <rmTag> : reduced motion vs normal, same build, same seeds (CA).
D, vp, pg, N, RM = sys.argv[1:6]
def load(t):
    fr = [json.loads(l) for l in open(os.path.join(D, '%s-%s-%s.ndjson' % (t, vp, pg))) if l.strip()]
    seeds, cur = [], None
    for f in fr:
        if f['i'] == 0: cur = []; seeds.append(cur)
        cur.append(f)
    return seeds
def thief_sx(f):
    return [e.get('sx') for e in f['ev'] if e.get('k') == 'img' and e.get('fn') == 'drawPlayer']
for tag in (N, RM):
    S = load(tag)
    mx = 1.0; npun = 0; maxfl = 0.0; nfl = 0; maxdim = 0.0; frames = 0
    for sd in S:
        for f in sd:
            frames += 1
            im = f.get('im') or [1, 0, 0]
            if im[0] > 1: npun += 1
            mx = max(mx, im[0]); maxfl = max(maxfl, im[2]); nfl += im[2] > 0; maxdim = max(maxdim, im[1])
    print(tag, vp, pg, 'seeds', len(S), 'frames', frames, '| frames with punch>1:', npun, 'max punch', round(mx, 6), '| flare>0 frames', nfl, 'max flare', round(maxfl, 4), '| max warden dim', round(maxdim, 4))
    shown = 0
    for si, sd in enumerate(S):
        prev = None
        for i, f in enumerate(sd):
            if prev is not None and f['cel'] != prev['cel'] and f['cel'] > -1e8:
                seq = []
                for j in range(i, min(i + 14, len(sd))):
                    sx = thief_sx(sd[j]); seq.append(sx[0] if sx else None)
                print('   seed idx', si, 'cash-out at frame', i, 'thief source-x on the 14 frames from the cash frame:', seq)
                shown += 1
                break
            prev = f
        if shown >= 2: break
