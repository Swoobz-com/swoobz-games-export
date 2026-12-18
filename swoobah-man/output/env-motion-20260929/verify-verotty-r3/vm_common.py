"""verotty shared helpers for the motion-preview verification (read-only on maker files)."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).resolve().parent
WORK = HERE.parent
GAME = WORK.parents[1]
LIGHT = GAME / 'output' / 'env-light-20260928'
STOPS = [GAME / 'output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt', WORK / 'STOP']
NF, FPS = 720, 60

def stop_check():
    for s in STOPS:
        if s.exists():
            (HERE / 'STOPPED.txt').write_text('stop flag seen: %s' % s)
            sys.exit(3)

def load_u8(p):
    return np.asarray(Image.open(p).convert('RGB'))

_lut = None
def Lstar_u8(a):
    """8-bit sRGB -> L* via exact per-channel linearisation (LUT) + Y -> L*."""
    global _lut
    if _lut is None:
        c = np.arange(256) / 255.0
        _lut = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)
    Y = _lut[a[..., 0]] * 0.2126 + _lut[a[..., 1]] * 0.7152 + _lut[a[..., 2]] * 0.0722
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32), Y

def masks():
    z = np.load(LIGHT / 'build-r3' / 'masks-desktop.npz')
    return {k: z[k] for k in z.files}
