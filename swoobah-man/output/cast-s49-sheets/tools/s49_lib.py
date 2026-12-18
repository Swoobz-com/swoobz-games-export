# -*- coding: utf-8 -*-
"""S49 sheet bake - shared constants + helpers (paths, guards, the proof renderer runner, premultiplied box average)."""
import sys, json, hashlib, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
OUT = HERE.parent                                       # output/cast-s49-sheets
SM = OUT.parents[1]                                     # swoobah-man
CAST = SM / 'output' / 'cast-expressive-20260924'
PROOF = CAST / 'proof-r3c'
EXPORT = PROOF / 'export'
QUIET = SM / 'output' / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt'
RENDERER = PROOF / 'tools' / 'render_frames.mjs'
RENDERER_MD5 = 'e80352ddd12679bba670c39041ec6af3'
CORE_MD5 = 'da31b342e8ac1fe06bd12b43f53fe55d'
EXPORT_MD5 = {'thief': '06d90288ce0cf7aad10ff69a35c83571', 'cyan': '59a8409b4edd5381ed200c85be523181'}

# ---- scale (written once) --------------------------------------------------------------------------------------------
TILE_BOARD_PX = 27.5            # engine: 1 sheet px = 1 board px at scale 1, tile = 27.5 board px (castset-s41.js)
SCALE = 2.0                     # sheets are baked at 2x board, as the s41 set (sheet px per board px)
GAME_TILE_PX = 22.5             # proof: 22.5 game px per tile at 1x
SHEET_PER_GAME = TILE_BOARD_PX * SCALE / GAME_TILE_PX          # 2.4444 sheet px per proof game px
BOARD_PER_RIG = {'thief': (45.0 / 55.0) * TILE_BOARD_PX / GAME_TILE_PX,   # 1.0 board px per thief rig unit
                 'cyan': 0.5 * TILE_BOARD_PX / GAME_TILE_PX}               # 0.6111 board px per cyan rig unit (cyan_px_per_rig 0.5)
SS = 4                          # hi-res render px per sheet px (the proof's 3x path uses the same factor 4)
# the render canvas in SHEET px (>= the proof's 100 x 96 / 100 x 100 game px canvas x 2.444), root on a row / column boundary
CANVAS = {'thief': {'W': 246, 'H': 236, 'rx': 123, 'ry': 196}, 'cyan': {'W': 246, 'H': 246, 'rx': 123, 'ry': 206}}
# the proof's own renders (compose.py RIGC, rebuild.py UNIT_T / CANVAS_T / CANVAS_C)
PROOF_UNIT = {'thief': 12 * 45 / 55, 'cyan': 12 * 0.5}
PROOF_CANVAS = {'thief': {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}, 'cyan': {'W': 100, 'H': 100, 'rx': 50, 'ry': 84}}


class Paused(Exception):
    pass


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def quiet_check(where=''):
    if QUIET.exists():
        raise Paused(f'QUIET-BOX-CONFIRMED.txt present ({where}): S45 round 20 PART B has priority - PAUSED')


def guard():
    quiet_check('start')
    assert md5(RENDERER) == RENDERER_MD5, 'render_frames.mjs changed'
    assert md5(PROOF / 'tools' / 'renderer-r4-thief.mjs') == CORE_MD5, 'renderer core changed'
    for rig, m in EXPORT_MD5.items():
        assert md5(EXPORT / rig / f'{rig}-proof.json') == m, f'{rig} export md5 changed'


def jr(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def jw(p, o, indent=1):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(o, indent=indent), encoding='utf-8')


def render(tmp, name, rig, poses, SSv, unit, canvas):
    """ONE node process for the batch; the proof's assert-only renderer in 'render' mode (no bone write, no post-pass).
    The renderer exits 3 itself if the QUIET-BOX file appears mid-batch."""
    quiet_check('render ' + name)
    out = Path(tmp) / name
    job = {'name': name, 'rig': rig, 'json': str(EXPORT / rig / f'{rig}-proof.json'), 'images': str(EXPORT / rig / 'images'),
           'unit': unit, 'SS': SSv, 'canvas': canvas, 'out': str(out), 'mode': 'render', 'bits': [], 'bones': False, 'poses': poses}
    jp = Path(tmp) / f'job_{name}.json'
    jw(jp, job, None)
    r = subprocess.run(['node', str(RENDERER), str(jp)], capture_output=True, text=True)
    if r.returncode == 3:
        raise Paused('renderer stopped: QUIET-BOX file appeared')
    if r.returncode != 0:
        raise RuntimeError(f'renderer {name} exit {r.returncode}: {r.stdout[-800:]} {r.stderr[-800:]}')
    return jr(out / 'stats.json')


def load_premul(p):
    a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255.0
    a[..., :3] *= a[..., 3:4]
    return a


def box(a, f):
    h, w = a.shape[0] // f * f, a.shape[1] // f * f
    return a[:h, :w].reshape(h // f, f, w // f, f, a.shape[2]).mean(axis=(1, 3))


def to_straight_u8(pm):
    """premultiplied float -> straight-alpha uint8 RGBA (alpha 0 -> rgb 0)."""
    al = pm[..., 3:4]
    rgb = np.where(al > 0, pm[..., :3] / np.maximum(al, 1e-8), 0.0)
    out = np.concatenate([rgb, al], axis=2)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


def u8_to_premul(u8):
    a = u8.astype(np.float32) / 255.0
    a[..., :3] *= a[..., 3:4]
    return a


def save_png(arr_u8, p):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(arr_u8, 'RGBA').save(p, optimize=True)
