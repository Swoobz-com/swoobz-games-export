# verotty shared helpers (read-only decoding of delivered MP4s + lossless PNGs)
import os, sys, subprocess
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
V = os.path.dirname(os.path.abspath(__file__)); VAL = os.path.dirname(V); WORK = os.path.dirname(VAL); OUT = os.path.dirname(WORK)
MOT = os.path.join(OUT, 'env-motion-20260929'); LIGHT = os.path.join(OUT, 'env-light-20260928')
STOPS = [os.path.join(WORK, 'STOP'), os.path.join(MOT, 'STOP'), os.path.join(OUT, 'perf-s45-20260913', 'round20', 'QUIET-BOX-CONFIRMED.txt')]
N = 300
def stop():
    if any(os.path.exists(p) for p in STOPS): raise SystemExit('STOP marker present')
def dec(path, W, H, n=N):
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-frames:v', str(n), '-vf',
                          'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    try:
        for _ in range(n):
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        if p.poll() is None: p.kill()
        p.wait()
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)
def rel_lum(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
