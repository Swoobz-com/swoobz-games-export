"""P5: obsidian wardens in the motion frames vs the r3 C obsidian still; phone frames re-created (in MY folder) vs the phone MP4."""
import json, sys, importlib.util, subprocess, hashlib
import numpy as np
from PIL import Image
from vm_common import *
res = {}
r3o = load_u8(LIGHT / 'img-r3' / 'full-desktop-C-obsidian.png')
fig = json.loads((LIGHT / 'build-r3' / 'figures.json').read_text())['figures']['desktop']
for k in (0, 300, 719):
    Rp = load_u8(WORK / 'frames' / 'desktop-reduced' / ('f%04d.png' % k))
    for wid in ('warden_obsidian', 'wardenlava_obsidian'):
        x, y, w, h = fig[wid]['rect']
        d = np.abs(Rp[y:y + h, x:x + w].astype(int) - r3o[y:y + h, x:x + w].astype(int))
        res['%s_k%d_max8_vs_r3C_obsidian' % (wid, k)] = int(d.max())
        res['%s_k%d_px_differing' % (wid, k)] = int((d.max(-1) > 0).sum())
# phone: re-create two frames with the maker's own code, writing ONLY to my folder, twice (determinism), then compare to the decoded MP4
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('bmp_v', WORK / 'build-motion-preview.py')
mod = importlib.util.module_from_spec(spec)
sys.argv = ['x']
spec.loader.exec_module(mod)
mod.build_globals()
amb = mod.Ambient('phone'); cast = mod.Cast('phone')
gp = json.loads((LIGHT / 'build' / 'geometry-phone.json').read_text())
page = np.asarray(Image.open(LIGHT / 'build' / 'page-phone-noactors.png').convert('RGB')).copy()
rect = gp['capture']['rect']; dpr = gp['capture']['dpr']; ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
def render(k):
    stop_check()
    img = mod.composite(amb.frame(k * 1000.0 / 60), cast.overlay(k))
    full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img
    return full
H, W = 2532, 1170
def dec(k):
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(WORK / 'video' / 'phone-full.mp4'), '-vf', 'select=eq(n\,%d)' % k, '-vsync', '0',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try: b = p.stdout.read()
    finally:
        if p.poll() is None: p.kill()
        p.wait()
    return np.frombuffer(b, np.uint8).reshape(H, W, 3)
for k in (0, 377):
    a = render(k); b = render(k)
    Image.fromarray(a).save(HERE / ('phone-recreated-f%04d.png' % k))
    res['phone_k%d_recreate_twice_identical' % k] = bool((a == b).all())
    d = dec(k).astype(np.float32)
    mse = float(((d - a) ** 2).mean()); res['phone_k%d_psnr_vs_mp4_db' % k] = round(10 * np.log10(255 ** 2 / mse), 2)
    # a WRONG frame for contrast: frame k+180 of the MP4 against the re-created k
    d2 = dec((k + 180) % 720).astype(np.float32)
    res['phone_k%d_psnr_vs_mp4_frame_plus180_db' % k] = round(10 * np.log10(255 ** 2 / float(((d2 - a) ** 2).mean())), 2)
# desktop: the same code re-creates the kept desktop PNG byte-identically?
amb_d = mod.Ambient('desktop'); cast_d = mod.Cast('desktop')
for k in (0, 377):
    img = mod.composite(amb_d.frame(k * 1000.0 / 60), cast_d.overlay(k))
    kept = load_u8(WORK / 'frames' / 'desktop-full' / ('f%04d.png' % k))
    res['desktop_k%d_recreated_equals_kept_png' % k] = bool((img == kept).all())
(HERE / 'p5-warden-phone.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
