# Visual reviewer (aliveness-director) evidence extractor. Reads decoded MP4s only; writes under reviews/visual/.
import sys, os, subprocess, numpy as np
sys.dont_write_bytecode = True
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
V = os.path.join(ROOT, 'media', 'video'); OUT = os.path.join(ROOT, 'reviews', 'visual', 'ev'); os.makedirs(OUT, exist_ok=True)
W, H = 1568, 846
REG = {'fE': (20, 520, 160, 680), 'Rc': (255, 625, 365, 720), 'Ra': (1110, 395, 1185, 465),
       'E1': (1100, 330, 1185, 425), 'P1': (1280, 0, 1372, 155)}
def frames(name):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', os.path.join(V, name), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = W * H * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    p.wait()
res = {}
for tag in ['current', 'livelier']:
    crops = {k: [] for k in REG}; mn = None; mx = None; prev = None; acc = np.zeros((H, W), np.float32)
    for i, f in enumerate(frames(f'{tag}-desktop-10s.mp4')):
        for k, (x0, y0, x1, y1) in REG.items(): crops[k].append(f[y0:y1, x0:x1].copy())
        g = f.astype(np.int16).mean(2)
        mn = g if mn is None else np.minimum(mn, g); mx = g if mx is None else np.maximum(mx, g)
        if prev is not None: acc += np.abs(g - prev) > 6
        prev = g
    for k in REG: np.save(os.path.join(OUT, f'{tag}-{k}.npy'), np.stack(crops[k]))
    np.save(os.path.join(OUT, f'{tag}-range.npy'), (mx - mn).astype(np.float32)); np.save(os.path.join(OUT, f'{tag}-activity.npy'), acc)
    print(tag, i + 1, 'frames')
