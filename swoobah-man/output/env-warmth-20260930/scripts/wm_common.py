"""lv_common.py -- shared loader for the 12 s warmth comparison (codotty, 2026-09-30).

Imports the FROZEN isolated-r3 candidate (-> r2 -> r1 -> r3 preview) read-only, exactly like validation-5s/render-validation.py
load_candidate(), but redirects every output global into env-warmth-20260930/reuse/. Nothing outside this folder is written.
The caller must set PYTHONDONTWRITEBYTECODE=1 (checked here, before any helper import).
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
import json, time, hashlib, importlib.util, subprocess
from pathlib import Path

LV = Path(__file__).resolve().parents[1]              # output/env-warmth-20260930
OUT = LV.parent
GAME = OUT.parent
WORK = OUT / 'env-cave-life-20260929'
VAL = WORK / 'validation-5s'
LOGF = LV / 'BUILD-LOG.md'
STOPS = [LV / 'STOP', WORK / 'STOP', OUT / 'env-livelier-20260930' / 'STOP', OUT / 'env-motion-20260929' / 'STOP', OUT / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt']
FPS, NF12 = 60, 720
LIVE = OUT / 'env-livelier-20260930'
PROTECTED = {'js/xlplay.js': '546b89d6c02bd12c95f62058bf3257a5', 'js/boardxl.js': 'a22e946b82a50fdab16510217fd0b4f9',
             'js/boardxl-map.js': 'b1d51d8b7d3be695056cda058806c7c5'}
FROZEN_5S = VAL / 'video' / 'desktop-full.mp4'
FROZEN_5S_SHA256 = '20ba2b7a25d87331d6388876ddabb203b0021e63f38c0c47030358d9b7cec520'


def log(msg):
    with open(LOGF, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


class Stop(Exception):
    pass


def stop_check(where):
    hit = [str(p) for p in STOPS if p.exists()]
    if hit:
        log('- STOP at %s (%s): %s. Resume = rerun the same command.' % (where, time.strftime('%H:%M:%S'), hit[0]))
        raise Stop(hit[0])


def _load(name, path):
    argv = list(sys.argv); sys.argv = ['x']
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); sys.modules[name] = m; spec.loader.exec_module(m)
    sys.argv = argv
    return m


def deps():
    """the validation-5s dependency list (its deps() is pure: no write at import or call) + that adapter itself."""
    RV = _load('rv5', VAL / 'render-validation.py')
    return RV.deps()


def hash_all():
    return {p.relative_to(GAME).as_posix(): md5(p) for p in deps()}


def candidate_hash(h):
    keys = [k for k in sorted(h) if not k.startswith('js/')]          # identical rule to validation-5s -> must reproduce d2c94447...
    return hashlib.md5(''.join(k + h[k] for k in keys).encode()).hexdigest()


def load_candidate():
    """-> I3 (isolated-r3 module) with install3() applied and every writer redirected into LV/reuse."""
    I3 = _load('iso3', WORK / 'isolated-r3' / 'build-isolated-r3.py')
    X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
    reuse = LV / 'reuse'; reuse.mkdir(exist_ok=True)
    for mod in (B2, M1):
        mod.BUILD = mod.FRAMES = mod.VIDEO = mod.IMGD = reuse
        mod.LOG = reuse / 'reused-helpers.log'
    for mod in (X, C):
        for k in ('BUILD', 'MASKS', 'PLATES', 'PROOF', 'FRAMES', 'STILLS'):
            setattr(mod, k, reuse)
    X.SITE_FILE = WORK / 'build-r2' / 'e1-site.json'                 # read-only (apply_params reads it)
    I3.EVD = reuse
    C.LOG = LOGF
    M1.STOPS = STOPS; C.STOPS = STOPS
    I3.install3()
    return I3


class FF:
    """one ffmpeg child fed raw rgb24 frames on stdin; STOP-aware; always reaped in close()/kill()."""
    def __init__(self, W, H, args, out):
        self.p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H),
                                   '-framerate', str(FPS), '-i', '-'] + list(args) + [str(out)], stdin=subprocess.PIPE)
        self.out = out

    def write(self, img):
        self.p.stdin.write(img.tobytes())

    def close(self):
        self.p.stdin.close()
        while self.p.poll() is None:
            try:
                self.p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                if any(s.exists() for s in STOPS):
                    self.kill(); raise Stop('STOP while waiting for encoder')
        if self.p.returncode != 0:
            raise RuntimeError('ffmpeg rc %s for %s' % (self.p.returncode, self.out))

    def kill(self):
        if self.p.poll() is None:
            try:
                self.p.stdin.close()
            except Exception:
                pass
            self.p.kill(); self.p.wait()


def ffmpeg(args):
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + list(args))
    try:
        while p.poll() is None:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                if any(s.exists() for s in STOPS):
                    p.kill(); p.wait(); raise Stop('STOP during ffmpeg')
    finally:
        if p.poll() is None:
            p.kill(); p.wait()
    if p.returncode != 0:
        raise RuntimeError('ffmpeg rc %s' % p.returncode)


def decode(path, W, H):
    import numpy as np
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        while True:
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3:
                break
            yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        if p.poll() is None:
            p.kill()
        p.wait()


def decode_lossless(path, W, H):
    import numpy as np
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    try:
        while True:
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3:
                break
            yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        if p.poll() is None:
            p.kill()
        p.wait()
