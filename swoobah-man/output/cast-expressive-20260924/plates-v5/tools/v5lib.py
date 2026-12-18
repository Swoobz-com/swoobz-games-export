# -*- coding: utf-8 -*-
"""plateotty plates-v5 (2026-09-27): shared helpers. The front raised-arm ROOT edge of F_stub-L (spec v5 §8 contingency, §9 G5-3 / X1).
Reads ONLY the r3 export (output/cast-s49-sheets-r3/export/thief, md5-asserted) and imports the r3 bake tools read-only
(s49_lib: renderer runner + box downsample; s49_check.cell_gates: the X1 sheet-hole reading; s49_gv.instrument: gateotty's G5-3 instrument).
Scratch lives in %TEMP% (outside OneDrive) and is deleted by the caller in a finally. Writes nothing outside plates-v5/ and the scratch."""
import os, sys, json, shutil, hashlib, tempfile
from pathlib import Path
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
HERE = Path(__file__).resolve().parent
V5 = HERE.parent                                              # output/cast-expressive-20260924/plates-v5
CAST = V5.parent
SM = CAST.parents[1]                                          # swoobah-man
R3 = SM / 'output' / 'cast-s49-sheets-r3'
R3T = R3 / 'tools'
sys.path.insert(0, str(R3T))
import s49_lib as L                                           # noqa: E402  (read-only import)

QUIET = SM / 'output' / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt'
EXPORT = R3 / 'export' / 'thief'
EXPORT_JSON_MD5 = 'bbf6cf1daa91a734d5e212f2cceecf69'          # BAKE-LOG / MANIFEST r3 thief export
STUBL_MD5 = '07c9cc053246a749c68a56cee41c4727'                # = plates-v4c front/stub-L (the file being corrected)
STUBR_MD5 = 'e652700fb8cbcca2d8e1dd869c2e5a3f'
SHEETS_MD5 = '0931aa9cd6023cc81288226baf6c33f3'
RAISED_DEG = 40.0                                             # a front pose is RAISED if |F_stub-L| or |F_stub-R| rotate key > 40 deg
GW = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}                # gateotty canvas (game px), SS 12


class Paused(Exception):
    pass


def quiet(where=''):
    if QUIET.exists():
        raise Paused(f'QUIET-BOX-CONFIRMED.txt present ({where}) - PAUSED')


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def jr(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def jw(p, o, indent=1):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(o, indent=indent), encoding='utf-8')


def guard():
    quiet('start')
    assert md5(EXPORT / 'thief-proof.json') == EXPORT_JSON_MD5, 'r3 thief export json changed'
    assert md5(EXPORT / 'images' / 'front' / 'stub-L.png') == STUBL_MD5, 'r3 front/stub-L changed'
    assert md5(EXPORT / 'images' / 'front' / 'stub-R.png') == STUBR_MD5, 'r3 front/stub-R changed'
    assert md5(R3 / 'sheets.json') == SHEETS_MD5, 'r3 sheets.json changed'


def scratch():
    base = os.environ.get('TEMP') or tempfile.gettempdir()
    assert 'onedrive' not in base.lower()
    return Path(tempfile.mkdtemp(prefix='pv5_', dir=base))


def make_copy(sc, tag, swap=None):
    """a scratch COPY of the r3 thief export; swap = {'front/stub-L.png': path} replaces plates in the copy only. Every other file md5-asserted."""
    dst = Path(sc) / 'src' / tag
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(EXPORT, dst)
    for f in EXPORT.rglob('*'):
        if f.is_file():
            assert md5(f) == md5(dst / f.relative_to(EXPORT)), f
    for rel, p in (swap or {}).items():
        shutil.copyfile(p, dst / 'images' / rel)
    return dst


def poses():
    """pid -> skin (all 591), the front pid list, the RAISED front set (by the json keys) and pid -> record labels."""
    P = jr(R3 / 'build' / 'poses-thief.json')
    d = jr(EXPORT / 'thief-proof.json')
    man = jr(R3 / 'sheets.json')['figures']['thief']['clips']
    lab = {}
    for clip, bs in man.items():
        for sk, r in bs.items():
            for i, c in enumerate(r['s49']['cells']):
                lab.setdefault(c['pid'], []).append(f'{clip}/{sk} f{i}')
    raised = set()
    for pid, r in P.items():
        if r['skin'] != 'front':
            continue
        b = d['animations']['p_' + pid]['bones']
        rot = [b.get(n, {}).get('rotate', [{'value': 0}])[0].get('value', 0) for n in ('F_stub-L', 'F_stub-R')]
        if max(abs(v) for v in rot) > RAISED_DEG:
            raised.add(pid)
    skins = {p: r['skin'] for p, r in P.items()}
    front = sorted(p for p, s in skins.items() if s == 'front')
    return skins, front, raised, lab


def record_pids(clip, skin='front'):
    return [c['pid'] for c in jr(R3 / 'sheets.json')['figures']['thief']['clips'][clip][skin]['s49']['cells']]


# ---------------------------------------------------------------- the sheet bake (s49_bake method), for chosen poses
def sheet_geo():
    r = jr(R3 / 'sheets.json')['figures']['thief']
    cv = L.CANVAS['thief']
    W, H = r['cell']
    return {'x0': cv['rx'] - int(r['root'][0]), 'y0': cv['ry'] - int(r['root'][1]), 'W': W, 'H': H, 'root': [int(r['root'][0]), int(r['root'][1])]}


def render_sheet(sc, name, src, pids, skins):
    """SS 4 render + premultiplied 4x4 box -> straight uint8 cells cropped to the r3 cell (the r3 bake path). -> {pid: HxWx4 u8}"""
    quiet('sheet ' + name)
    unit = L.SS * L.SCALE * L.BOARD_PER_RIG['thief']
    L.render(sc, name, 'thief', [{'pid': p, 'skin': skins[p]} for p in pids], L.SS, unit, L.CANVAS['thief'],
             json_path=src / 'thief-proof.json', images=src / 'images')
    g = sheet_geo(); out = {}
    for p in pids:
        pm = L.box(L.load_premul(Path(sc) / name / f'{p}.png'), L.SS)
        a = L.to_straight_u8(pm)
        out[p] = a[g['y0']:g['y0'] + g['H'], g['x0']:g['x0'] + g['W']]
    return out


def render_hi(sc, name, src, pids, skins, SS=12, hide=None):
    """proof-resolution render (12 px per game px, the gateotty canvas 140 x 128, root 70,108) -> {pid: png path}"""
    quiet('hi ' + name)
    L.render(sc, name, 'thief', [dict({'pid': p, 'skin': skins[p]}, **({'hideRe': hide} if hide else {})) for p in pids], SS, 12 * 45 / 55,
             GW, json_path=src / 'thief-proof.json', images=src / 'images')
    return {p: Path(sc) / name / f'{p}.png' for p in pids}


def r3_sheet_cell(clip, i, skin='front'):
    r = jr(R3 / 'sheets.json')['figures']['thief']['clips'][clip][skin]
    a = np.asarray(Image.open(R3 / r['file']).convert('RGBA'))
    W = r['cell'][0]
    return a[:, i * W:(i + 1) * W]


def cell_gates(a, root):
    import s49_check as K                                     # read-only import (r3 X1 reading)
    return K.cell_gates(a, root)


# ---------------------------------------------------------------- the potential-footprint probe (probe_v5.mjs)
PROBE = HERE / 'probe_v5.mjs'
SLOTS = ['F_stub-L', 'F_stub-R']


def run_probe(sc, name, src, pids, skins, sheet=False, chunk=120):
    """probe_v5 over pids; sheet=True -> the r3 sheet canvas (SS 4, 8 px per rig unit), else the gateotty canvas (SS 12). -> out dir"""
    import subprocess
    out = Path(sc) / name
    meta = {}
    for c0 in range(0, len(pids), chunk):
        quiet('probe ' + name)
        if sheet:
            job = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=L.SS * L.SCALE * L.BOARD_PER_RIG['thief'],
                       SS=L.SS, canvas=L.CANVAS['thief'], out=str(out), slots=SLOTS)
        else:
            job = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=12 * 45 / 55, SS=12, canvas=GW,
                       out=str(out), slots=SLOTS)
        job['poses'] = [{'pid': p, 'skin': skins[p]} for p in pids[c0:c0 + chunk]]
        jp = Path(sc) / f'job_{name}_{c0}.json'
        jw(jp, job, None)
        r = subprocess.run(['node', str(PROBE), str(jp)], capture_output=True, text=True)
        if r.returncode == 3:
            raise Paused('probe stopped: QUIET-BOX')
        assert r.returncode == 0, r.stderr[-800:]
        m = jr(out / 'meta.json')
        meta.update(m['meta'])
        head = {k: v for k, v in m.items() if k != 'meta'}
    jw(out / 'meta.json', dict(head, meta=meta), None)
    return out


def probe_rec(d, pid, slot):
    """-> float32 (n, 5): pix, tx, ty (texel units, continuous), alpha (texel a x slot a, 0..255), Tr above; and (tw, th)"""
    m = jr(Path(d) / 'meta.json')
    mt = m['meta'][pid].get(slot)
    if mt is None:
        return None, None
    a = np.fromfile(Path(d) / f'{pid}__{slot}.f32', np.float32).reshape(-1, 5)
    return a, (mt['tw'], mt['th'])


def footprint_max(q, tw, th, val):
    """max of val over the 2 x 2 bilinear footprint texels of each sample (sampleA: x = u*w - 0.5) -> (th, tw) map"""
    out = np.zeros((th, tw), np.float32)
    x0 = np.floor(q[:, 1] - 0.5).astype(int); y0 = np.floor(q[:, 2] - 0.5).astype(int)
    for dy in (0, 1):
        for dx in (0, 1):
            tx, ty = x0 + dx, y0 + dy
            ok = (tx >= 0) & (ty >= 0) & (tx < tw) & (ty < th)
            np.maximum.at(out, (ty[ok], tx[ok]), val[ok])
    return out
