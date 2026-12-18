import sys, numpy as np
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
for vp, st in (("iphone", "03-ten-picks"), ("iphone", "05-big-settle"), ("d1440", "05-big-settle")):
    A = np.asarray(Image.open(f"shots-n3/{vp}/{st}.png").convert("RGB")) / 255.0; B = np.asarray(Image.open(f"shots-b1/{vp}/{st}.png").convert("RGB")) / 255.0
    de = deltaE_ciede2000(rgb2lab(A), rgb2lab(B))
    print(vp, st, "dE00 mean %.3f  p99 %.2f  p99.9 %.2f  max %.1f | share >1: %.2f%%  >2: %.3f%%  >5: %.3f%%  >10: %.4f%%" % (de.mean(), np.percentile(de, 99), np.percentile(de, 99.9), de.max(), 100 * (de > 1).mean(), 100 * (de > 2).mean(), 100 * (de > 5).mean(), 100 * (de > 10).mean()))
