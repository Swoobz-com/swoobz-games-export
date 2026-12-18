"""plates-v4b: map every straight cut run and every alpha>=16 island of a render set back to PLATE texels.
usage: python locate.py <render dir> <metrics json> <rig json> <out json>
Cut runs: the same outline-flag + straight-run definition as thief_metrics.py (gateotty); each run's px -> top slot texel (tex.gz).
Islands (a>=16, not the largest component): texels of every slot whose b64/top covers them; top slot where a>=26."""
import json, sys, gzip
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent))
from vlib import RD, components
D = RD(sys.argv[1]); M = json.loads(Path(sys.argv[2]).read_text()); DOC = json.loads(Path(sys.argv[3]).read_text()); SS = D.SS
att_img = {}
for sk in DOC['skins']:
    for s, v in sk['attachments'].items():
        for n, a in v.items(): att_img[(s, n)] = a.get('path', n)
REST = json.loads((Path(__file__).resolve().parents[2] / 'proof-r3' / 'build' / 'rest-pids.json').read_text())
restT = {{'F': 'front', 'S': 'side', 'B': 'back'}[v]: p for v, p in REST['thief'].items()}
rest_att = {skin: D.rec[pid]['atts'] for skin, pid in restT.items()}
out = {'cuts': [], 'islands': [], 'islands64': []}
for key, r in D.rec.items():
    m = M[key]
    if not m['cut_runs'] and not m['islands_a16'] and not m['islands_a64']: continue
    rgba = D.rgba(key); a = rgba[..., 3]; b128, b64, top, fl = D.bits(key)
    tex = np.frombuffer(gzip.decompress((D.d / f'{key}.tex.gz').read_bytes()), np.uint16).reshape(D.H, D.W, 2)
    def texels(mask):
        ys, xs = np.nonzero(mask & (top >= 0)); res = {}
        for y, x in zip(ys, xs):
            s = D.slots[top[y, x]]; img = att_img.get((s, r['atts'].get(s)), '?'); res.setdefault(img, []).append([int(tex[y, x, 0]), int(tex[y, x, 1])])
        return res
    if m['cut_runs']:
        ra = rest_att.get(r['skin'], {}); sw = [D.sidx[s] for s, v in r['atts'].items() if s in D.sidx and ra.get(s) != v]
        mk = a >= 128; outl = mk & ~ndi.binary_erosion(mk) & ((fl & 2) > 0)
        if sw: outl &= ~np.isin(top, sw)
        lab, n = ndi.label(outl, structure=np.ones((3, 3)))
        for i in range(1, n + 1):
            ys, xs = np.nonzero(lab == i)
            if len(xs) < 2 * SS: continue
            P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s_, vt = np.linalg.svd(P, full_matrices=False)
            ext = np.ptp(P @ vt[0]) / SS; rms = s_[1] / np.sqrt(len(P)) / SS
            if ext >= 2.0 and rms <= 1.0 / SS:
                out['cuts'].append({'pose': key, 'skin': r['skin'], 'ext': round(float(ext), 2), 'texels': texels(lab == i)})
    if m['islands_a64']:
        lab, n, sz = components(a >= 64); main = int(np.argmax(sz)) + 1
        for i in range(1, n + 1):
            if i == main: continue
            out['islands64'].append({'pose': key, 'skin': r['skin'], 'hires': int((lab == i).sum()), 'texels': texels(lab == i)})
    if m['islands_a16']:
        raw1 = gzip.decompress((D.d / f'{key}.tex1.gz').read_bytes()); N = D.W * D.H
        tex1 = np.frombuffer(raw1[:4 * N], np.uint16).reshape(D.H, D.W, 2); top1 = np.frombuffer(raw1[4 * N:], np.int8).reshape(D.H, D.W)
        mk = a >= 16; lab, n, sz = components(mk); main = int(np.argmax(sz)) + 1
        for i in range(1, n + 1):
            if i == main: continue
            isl = lab == i; ys, xs = np.nonzero(isl & (top1 >= 0)); tx = {}
            for y, x in zip(ys, xs):
                s = D.slots[top1[y, x]]; img = att_img.get((s, r['atts'].get(s)), '?'); tx.setdefault(img, []).append([int(tex1[y, x, 0]), int(tex1[y, x, 1])])
            out['islands'].append({'pose': key, 'skin': r['skin'], 'hires': int(isl.sum()), 'amax': int(a[isl].max()), 'texels': tx})
Path(sys.argv[4]).write_text(json.dumps(out))
from collections import Counter
print('cuts', len(out['cuts']), Counter(k for c in out['cuts'] for k in c['texels']))
print('islands64', len(out['islands64']), Counter(k for c in out['islands64'] for k in c['texels']))
print('islands', len(out['islands']), Counter(k for c in out['islands'] for k in c['texels']))
