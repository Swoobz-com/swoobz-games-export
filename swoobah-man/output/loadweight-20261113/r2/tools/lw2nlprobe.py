# lw2nlprobe.py - probe: flat near-lossless (NLs) vs left-DPCM near-lossless (Ds) at coarser steps, on representative sheets.
import io, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
sys.path.insert(0, sys.argv[1]); import lw2grid as G
ROOT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
FILES = ['assets/player-clips/hit/walk_D.png', 'assets/ghost-clips/pink/spook/small_U.png', 'assets/hunter-clips/lunge/walk_D.png', 'assets/ghost-clips/cyan/taunt/small_L.png']

def dpcm(A, s):
    B = A.astype(np.int32).copy(); vis = A[..., 3] > 0
    H, W = A.shape[:2]
    prev = np.zeros((H, 3), np.int32)
    for x in range(W):
        v = A[:, x, :3].astype(np.int32)
        r = np.clip(prev + np.round((v - prev) / s).astype(np.int32) * s, 0, 255)
        r = np.where(np.abs(r - v) > s // 2, v, r)          # clip can push the error past s/2: keep the true value there
        m = vis[:, x]
        B[:, x, :3][m] = r[m]
        prev = np.where(m[:, None], B[:, x, :3], v)
    return B.astype(np.uint8)

def job(a):
    f, kind, s = a
    A = np.asarray(Image.open(ROOT + f).convert('RGBA'))
    Q = G.nl_quant(A, s) if kind == 'NL' else dpcm(A, s)
    b = io.BytesIO(); Image.fromarray(Q, 'RGBA').save(b, 'WEBP', lossless=True, quality=100, method=6, exact=True); data = b.getvalue()
    back = G.premul(np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))); ref = G.premul(A)
    return (f, kind + str(s), len(data) // 1024, G.dstats(ref, back, 1), G.dstats(ref, back, 4))

if __name__ == '__main__':
    jobs = [(f, k, s) for f in FILES for k, s in (('NL', 8), ('NL', 16), ('NL', 24), ('D', 8), ('D', 16), ('D', 24), ('D', 32))]
    with Pool(10) as p:
        for f, k, kb, d1, d4 in p.imap(job, jobs):
            print(f'{f:45s} {k:5s} {kb:5d}K  d1 p99 {d1["p99"]:5.1f} max {d1["max"]:5.1f} mean {d1["mean"]:.2f} | d4 p99 {d4["p99"]:5.1f}', flush=True)
