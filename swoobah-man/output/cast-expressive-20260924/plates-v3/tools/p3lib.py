"""plateotty plates-v3 (2026-09-24) shared paths/helpers. Reads plates-v2 / proof-v1 read-only; writes only under plates-v3/."""
import os, sys, json, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
V3 = os.path.dirname(HERE)
CE = os.path.dirname(V3)
V2 = os.path.join(CE, 'plates-v2')
PROOF = os.path.join(CE, 'proof-v1')
RIGS = os.path.join(PROOF, 'rigs')
SWM = os.path.dirname(os.path.dirname(CE))
TMP = os.environ.get('PV3_TMP', r'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/356b5ff3-4c6a-47fe-85f4-7e9438b76690/scratchpad/pv3')
sys.path.insert(0, os.path.join(V2, 'tools'))
os.environ.setdefault('PV2_TMP', TMP)
QUIET = os.path.join(CE, '..', 'perf-s45-20260913', 'round20', 'QUIET-BOX-CONFIRMED.txt')
K = 496.0 / 55.0          # thief plate px per rig unit (proof-v1 build_rigs.py)
ROOT_Y = 504.0
PAD = 40

def quiet():
    return os.path.exists(QUIET)

def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)

def save(a, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(p)

def on_grey(rgba, g=128):
    a = rgba[..., 3:] / 255.0
    return rgba[..., :3] * a + g * (1 - a)
