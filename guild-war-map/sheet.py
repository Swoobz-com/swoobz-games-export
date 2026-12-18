import sys, glob
from PIL import Image
pat, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 4
fs = sorted(glob.glob(pat))
ims = [Image.open(f) for f in fs]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
s = Image.new("RGB", (w * cols, h * rows))
for k, i in enumerate(ims):
    s.paste(i, ((k % cols) * w, (k // cols) * h))
s.save(out, quality=80)
print(out, len(ims))
