import sys, numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter, uniform_filter
vp, st = sys.argv[1], sys.argv[2]
A = np.asarray(Image.open(f"shots-n3/{vp}/{st}.png").convert("L")).astype(float); B = np.asarray(Image.open(f"shots-b1/{vp}/{st}.png").convert("L")).astype(float)
def grad(X): gx = np.abs(np.diff(X, axis=1))[:-1, :]; gy = np.abs(np.diff(X, axis=0))[:, :-1]; return np.maximum(gx, gy)
ga, gb = grad(A), grad(B)
smooth = maximum_filter(ga, size=9) <= 1.5          # n3 is locally smooth (grad <= 1.5 levels in a 9x9 window)
print(vp, st, "smooth-area px %.1f%% of frame" % (100 * smooth.mean()))
step_a = (ga >= 2)[smooth].mean() * 100; step_b = (gb >= 2)[smooth].mean() * 100
print("  px with step >= 2 levels inside n3-smooth areas: n3 %.4f%%  b1 %.4f%%" % (step_a, step_b))
d = (B - A)[:-1, :-1]; print("  mean abs luma diff in smooth areas %.3f, p99 %.2f, max %.1f" % (np.abs(d[smooth]).mean(), np.percentile(np.abs(d[smooth]), 99), np.abs(d[smooth]).max()))
# block-edge energy: mean |grad| on 8/16-px grid lines vs off-grid in smooth areas (blockiness)
H, W = gb.shape; xs = np.arange(W)
for P in (8, 16):
    on = gb[:, (xs % P) == P - 1][smooth[:, (xs % P) == P - 1]].mean(); off = gb[:, (xs % P) == P // 2][smooth[:, (xs % P) == P // 2]].mean()
    onA = ga[:, (xs % P) == P - 1][smooth[:, (xs % P) == P - 1]].mean(); offA = ga[:, (xs % P) == P // 2][smooth[:, (xs % P) == P // 2]].mean()
    print("  blockiness P=%d: b1 on-grid/off-grid %.3f / %.3f (ratio %.2f) | n3 %.3f / %.3f (ratio %.2f)" % (P, on, off, on / max(off, 1e-6), onA, offA, onA / max(offA, 1e-6)))
