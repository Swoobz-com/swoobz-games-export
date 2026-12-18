# -*- coding: utf-8 -*-
"""S49 sheet bake ROUND 4 (narrow round: plates-v5 + spec v5.1 delta + the X1 key route; rigotty 2026-09-27). r4: OUT = output/cast-s49-sheets-r4;
the SOURCE export is the r3 export output/cast-s49-sheets-r3/export (md5-asserted, read-only); the r3 sheets are the identity reference.
The front/stub-L plate comes from plates-v5 (md5-asserted, byte copy). r3 header follows.
r3 header: S49 sheet bake ROUND 3 (G7 + G8 new actions per spec v5, D4 key fix). r2 header: shared constants + helpers (paths, guards, the
proof renderer runner, premultiplied box average)."""
import sys, json, hashlib, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
OUT = HERE.parent                                       # output/cast-s49-sheets-r4
SM = OUT.parents[1]                                     # swoobah-man
CAST = SM / 'output' / 'cast-expressive-20260924'
PROOF = CAST / 'proof-r3c'
R2 = SM / 'output' / 'cast-s49-sheets-r2'                # the r2 bake: read-only (cell geometry reference, ground table complete.json)
R3 = SM / 'output' / 'cast-s49-sheets-r3'                # r4: the r3 bake = the SOURCE export + the identity reference (read-only)
SRC_EXPORT = R3 / 'export'                              # r4: the r3 export is the source
R3C_EXPORT = PROOF / 'export'                           # proof-r3c export (read-only, asserted unchanged)
EXPORT = OUT / 'export'                                 # the r4 export (r3 + v5.1 + X1 key route + the plates-v5 stub-L)
QUIET = SM / 'output' / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt'
RENDERER = PROOF / 'tools' / 'render_frames.mjs'
RENDERER_MD5 = 'e80352ddd12679bba670c39041ec6af3'
CORE_MD5 = 'da31b342e8ac1fe06bd12b43f53fe55d'
R2_MD5 = {'thief': 'e717e87e0c2b1d7299579f2c31c6d02a', 'cyan': '1c47967f6c21d63ee5b2ecae9e4ee253'}           # r2 export
SRC_MD5 = {'thief': 'bbf6cf1daa91a734d5e212f2cceecf69', 'cyan': '46dfe6e08627ff5e0a7655f995938e9e'}          # r4 source = the r3 export
R3_SHEETS_MD5 = '0931aa9cd6023cc81288226baf6c33f3'
PLATE_V5 = CAST / 'plates-v5' / 'thief' / 'images' / 'front' / 'stub-L.png'
PLATE_V5_MD5 = 'af60394d80afb2a883434eb8f4329912'
PLATE_R3_MD5 = '07c9cc053246a749c68a56cee41c4727'
SPEC51 = CAST / 'KEY-POSES-THIEF-CYAN-v5.1-DELTA.md'
SPEC51_MD5 = 'c4bde99671bc1b12a20ae7bfb9cbf4d9'
RULINGS = CAST / 'ORCHESTRATOR-RULINGS-R3B-2026-09-25.md'
RULINGS_MD5 = '1193ac940b8fdecda2f3c97a918bc6c4'
R3C_MD5 = {'thief': '06d90288ce0cf7aad10ff69a35c83571', 'cyan': '59a8409b4edd5381ed200c85be523181'}
EXPORT_MD5 = {}                                         # the completed export's json md5s (set by s49_complete / refresh_export_md5)
R2_SHEETS_MD5 = '670d266a67a7616a4edb936aae2899bc'
SPEC = CAST / 'KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md'
SPEC_MD5 = '2922d17c96898a90023a4db9627bf11a'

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
    for rig, m in SRC_MD5.items():
        assert md5(SRC_EXPORT / rig / f'{rig}-proof.json') == m, f'{rig} SOURCE export (r3) md5 changed'
    for rig, m in R2_MD5.items():
        assert md5(R2 / 'export' / rig / f'{rig}-proof.json') == m, f'{rig} r2 export md5 changed'
    assert md5(R3 / 'sheets.json') == R3_SHEETS_MD5, 'r3 sheets.json changed'
    assert md5(PLATE_V5) == PLATE_V5_MD5, 'plates-v5 stub-L changed'
    assert md5(SRC_EXPORT / 'thief' / 'images' / 'front' / 'stub-L.png') == PLATE_R3_MD5, 'r3 stub-L changed'
    assert md5(SPEC51) == SPEC51_MD5, 'spec v5.1 delta changed'
    assert md5(RULINGS) == RULINGS_MD5, 'rulings changed'
    for rig, m in R3C_MD5.items():
        assert md5(R3C_EXPORT / rig / f'{rig}-proof.json') == m, f'{rig} proof-r3c export md5 changed'
    assert md5(R2 / 'sheets.json') == R2_SHEETS_MD5, 'r2 sheets.json changed'
    assert md5(SPEC) == SPEC_MD5, 'spec v5 changed'


def refresh_export_md5():
    for rig in ('thief', 'cyan'):
        EXPORT_MD5[rig] = md5(EXPORT / rig / f'{rig}-proof.json')
    return EXPORT_MD5


def jr(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def jw(p, o, indent=1):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(o, indent=indent), encoding='utf-8')


CHUNK = 150                     # r3: the renderer crashes natively (0xC0000409) past ~530 poses in one process; batches of 150


def render(tmp, name, rig, poses, SSv, unit, canvas, json_path=None, images=None, mode='render', ok_codes=(0,)):
    """the proof's renderer in 'render' mode (no bone write, no post-pass) or 'assert' (exit 4 = a thief pose's lowest alpha >= 64 row is
    > 0.40 game px below the ground line). Default json = the r3 export. r3: run in batches of CHUNK poses (one node process each, the same
    out dir); the per-batch stats.json are merged. The renderer exits 3 itself if the QUIET-BOX file appears mid-batch."""
    out = Path(tmp) / name
    json_path = json_path or (EXPORT / rig / f'{rig}-proof.json')
    images = images or (Path(json_path).parent / 'images')
    merged, code, failed = None, 0, None
    for c0 in range(0, max(1, len(poses)), CHUNK):
        quiet_check('render ' + name)
        job = {'name': name, 'rig': rig, 'json': str(json_path), 'images': str(images),
               'unit': unit, 'SS': SSv, 'canvas': canvas, 'out': str(out), 'mode': mode, 'bits': [], 'bones': False, 'poses': poses[c0:c0 + CHUNK]}
        jp = Path(tmp) / f'job_{name}_{c0}.json'
        jw(jp, job, None)
        r = subprocess.run(['node', str(RENDERER), str(jp)], capture_output=True, text=True)
        if r.returncode == 3:
            raise Paused('renderer stopped: QUIET-BOX file appeared')
        if r.returncode not in ok_codes:
            raise RuntimeError(f'renderer {name} exit {r.returncode}: {r.stdout[-800:]} {r.stderr[-800:]}')
        st = jr(out / 'stats.json')
        if merged is None:
            merged = st
        else:
            merged['rec'].update(st.get('rec', {}))
        if r.returncode:
            code = r.returncode; failed = st.get('failed')
            break
    merged['_exit'] = code
    if failed:
        merged['failed'] = failed
    jw(out / 'stats.json', merged, None)
    return merged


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
