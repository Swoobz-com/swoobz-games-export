# vdecode.py (verotty): every ship webp vs its PNG: size, alpha exactness, colour delta on visible px, edge-pixel delta over dark/light backdrops
import os, sys, json, glob
import numpy as np
from PIL import Image
W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man'
files = []
for root, dirs, fs in os.walk(W):
    if '/node_modules' in root.replace(chr(92),'/'): continue
    r = root.replace(chr(92),'/')
    if r.endswith('/_img/ship'):
        for f in fs:
            if f.endswith('.webp'): files.append(r + '/' + f)
files.sort()
out = []
for wp in files:
    d = os.path.dirname(os.path.dirname(os.path.dirname(wp)))  # strip /_img/ship/x
    png = d + '/' + os.path.basename(wp)[:-5] + '.png'
    rel = png[len(W)+1:]
    row = {'asset': rel, 'ship_bytes': os.path.getsize(wp)}
    if not os.path.exists(png):
        row['err'] = 'no png'; out.append(row); continue
    P = Image.open(png); P.load(); S = Image.open(wp); S.load()
    row['png_bytes'] = os.path.getsize(png); row['png_mode'] = P.mode; row['webp_mode'] = S.mode
    row['size_png'] = P.size; row['size_webp'] = S.size
    if P.size != S.size: row['err'] = 'size mismatch'; out.append(row); continue
    A = np.asarray(P.convert('RGBA')).astype(np.int16); B = np.asarray(S.convert('RGBA')).astype(np.int16)
    ad = np.abs(A[..., 3] - B[..., 3])
    row['alpha_maxdiff'] = int(ad.max())
    vis = A[..., 3] > 0
    row['n_vis'] = int(vis.sum()); row['n_edge'] = int(((A[..., 3] > 0) & (A[..., 3] < 255)).sum())
    out.append(row)
    # composite deltas over backdrops
    for name, bg in (('black', 0), ('white', 255), ('mid', 128), ('lava', None)):
        if bg is None: bgc = np.array([255, 90, 10], np.int16)
        else: bgc = np.array([bg] * 3, np.int16)
        def comp(X):
            a = X[..., 3:4].astype(np.float64) / 255.0
            return X[..., :3] * a + bgc * (1 - a)
        CA, CB = comp(A), comp(B)
        d = np.abs(CA - CB).max(axis=2)
        m = d[vis] if vis.any() else np.zeros(1)
        row['comp_' + name + '_p99'] = round(float(np.percentile(m, 99)), 2); row['comp_' + name + '_max'] = round(float(m.max()), 2)
        e = (A[..., 3] > 0) & (A[..., 3] < 255)
        if e.any():
            row['edge_' + name + '_p99'] = round(float(np.percentile(d[e], 99)), 2); row['edge_' + name + '_max'] = round(float(d[e].max()), 2)
            row['edge_' + name + '_mean'] = round(float(d[e].mean()), 3)
json.dump(out, open('../vdecode.json', 'w'), indent=0)
print('files', len(out))
bad = [r for r in out if 'err' in r]
print('errors', bad[:5])
print('alpha maxdiff != 0:', [(r['asset'], r['alpha_maxdiff']) for r in out if r.get('alpha_maxdiff', 0) != 0][:10])
print('size mismatches:', [r['asset'] for r in out if r.get('size_png') != r.get('size_webp')])
