"""quick look: rest composite with hood-34/visor-34 (visor clipped by the poly) vs the current, 2x on grey, plus 45 px (1x) x6 nearest"""
import sys, numpy as np, cv2
from PIL import Image
from p3lib import *
from thief_lib import load_set, place
def comp_with(view, name):
    V, P = load_set(os.path.join(V2, 'thief', 'C-sunlit-form'), view)
    W, H = V['canvas']; cv = np.zeros((H, W, 4), np.float32)
    d = os.path.join(TMP, 'cut34')
    hood = load(os.path.join(d, f'{name}_hood_canvas.png')) if name else None
    vis = load(os.path.join(d, f'{name}_visor_canvas.png')) if name else None
    if name:
        poly = np.load(os.path.join(d, f'{name}_poly.npy')); m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(poly).astype(np.int32)], 1); vis[..., 3] *= m
    for p in V['draw_order']:
        L = place(P[p]['img'], P[p]['bbox'], (H, W))
        if name and p == 'hood': L = hood
        if name and p == 'visor': L = vis
        a = L[..., 3:] / 255; cv[..., :3] = L[..., :3] * a + cv[..., :3] * (1 - a); cv[..., 3:] = 255 * (a + cv[..., 3:] / 255 * (1 - a))
    return cv
if __name__ == '__main__':
    view, name, out = sys.argv[1], sys.argv[2], sys.argv[3]
    tiles = []
    for nm in (None, name):
        c = comp_with(view, nm); g = on_grey(c, 90)
        tiles.append(Image.fromarray(g.astype(np.uint8)).resize((c.shape[1] * 2, c.shape[0] * 2), Image.LANCZOS))
    small = []
    for nm in (None, name):
        c = comp_with(view, nm); g = on_grey(c, 90)
        s = Image.fromarray(g.astype(np.uint8)).resize((round(c.shape[1] * 45 / 496), round(c.shape[0] * 45 / 496)), Image.LANCZOS)
        small.append(s.resize((s.width * 8, s.height * 8), Image.NEAREST))
    W = sum(t.width for t in tiles) + sum(s.width for s in small); H = max(t.height for t in tiles)
    o = Image.new('RGB', (W, H), (0, 0, 0)); x = 0
    for t in tiles + small: o.paste(t, (x, 0)); x += t.width
    o.save(out); print(o.size)
