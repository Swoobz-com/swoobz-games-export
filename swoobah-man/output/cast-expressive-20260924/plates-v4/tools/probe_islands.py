"""plates-v4: locate the R2 islands on the plates with a MARKER texture (R = plate x, G = plate y, B = slot id) and count islands
per side pose of the R2 rig (RAW json, no render post-pass). usage: python probe_islands.py <tag> [override json]"""
import sys, time
from p4lib import *
from scipy import ndimage as ndi
POSES = [p for p in json.load(open(os.path.join(TMP, 'r2_poses.json'))) if p['views'] == ['S_']]


def marker(src, bid):
    a = load(src); h, w = a.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    m = np.stack([xx * 255.0 / (w - 1), yy * 255.0 / (h - 1), np.full((h, w), bid), a[..., 3]], -1)
    p = os.path.join(TMP, f'marker_{bid}.png'); save(m, p); return p


def islands(a, th):
    m = a >= th; lab, n = ndi.label(m, structure=np.ones((3, 3)))
    if n <= 1: return np.zeros_like(m), 0.0
    sz = ndi.sum(m, lab, range(1, n + 1)); main = int(np.argmax(sz)) + 1
    isl = m & (lab != main); return isl, float(isl.sum()) / SS ** 2


if __name__ == '__main__':
    tag = sys.argv[1]; ov = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    out = os.path.join(TMP, 'isl_' + tag)
    poses = [{'key': p['pid'], 'skin': 'side', 'animation': 'p_' + p['pid'], 'time': 0, 'noBits': True} for p in POSES]
    t = time.time(); render(out, poses, overrides=ov or None, anims=['p_' + p['pid'] for p in POSES]); print('render s', round(time.time() - t))
    res = {}
    for p in POSES:
        a = rgba(out, p['pid'])[..., 3]
        r = {}
        for th in (64, 128):
            isl, area = islands(a, th); r[th] = round(area, 3)
        res[p['pid']] = {'where': p['where'], 'i64': r[64], 'i128': r[128], 'gv_i64': p['i64'], 'gv_i128': p['i128']}
    json.dump(res, open(os.path.join(out, 'islands.json'), 'w'), indent=0)
    n64 = sum(1 for v in res.values() if v['i64'] > 0); n128 = sum(1 for v in res.values() if v['i128'] > 0)
    print(tag, 'side poses', len(res), 'with island a>=64', n64, 'a>=128', n128,
          'max', max(v['i64'] for v in res.values()), max(v['i128'] for v in res.values()))
