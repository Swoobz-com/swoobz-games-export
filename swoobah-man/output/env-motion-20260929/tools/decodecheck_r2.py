"""decodecheck_r2.py -- the MP4 as the user sees it: decoded (BT.709 matrix) and Chrome screenshots vs the PNG source, dE00 per frame;
keyframe structure (ffprobe). Writes build-r2/decodecheck.json."""
import sys, json, subprocess
import numpy as np
from PIL import Image
from skimage import color as sk

B = sys.modules['bmp2']
KS = [0, 1, 250, 359, 500, 719]


def de(a, b, mask=None):
    la = sk.rgb2lab(a.astype(np.float32) / 255); lb = sk.rgb2lab(b.astype(np.float32) / 255)
    d = sk.deltaE_ciede2000(la, lb)
    return d if mask is None else d[mask]


def main():
    out = {}
    for view, W, H in (('desktop', 1568, 846), ('phone', 1170, 2532)):
        for mode in ('full', 'reduced'):
            v = B.VIDEO / ('%s-%s.mp4' % (view, mode))
            if not v.exists():
                continue
            B.stop_check('decodecheck/%s/%s' % (view, mode))
            probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                    'stream=color_space,color_primaries,color_transfer,color_range,pix_fmt,width,height,nb_frames', '-of', 'json', str(v)],
                                   capture_output=True, text=True).stdout
            kf = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey', '-show_entries', 'frame=pts',
                                 '-of', 'csv=p=0', str(v)], capture_output=True, text=True).stdout.split()
            rec = {'stream': json.loads(probe)['streams'][0], 'keyframes': len(kf), 'size_bytes': v.stat().st_size, 'decoded_vs_png_dE00': {}}
            for k, fr in B.decode_frames(v, W, H, frames=set(KS)):
                png = np.asarray(Image.open(B.FRAMES / ('%s-%s' % (view, mode)) / ('f%04d.png' % k)).convert('RGB'))
                d = de(fr, png)
                rec['decoded_vs_png_dE00']['k%d' % k] = {'median': round(float(np.median(d)), 3), 'p95': round(float(np.quantile(d, 0.95)), 3)}
            out['%s-%s' % (view, mode)] = rec
    # codec pops: per frame, mean |L*(decoded reduced) - L*(PNG reduced)| on a stride-4 grid + the max on lane ink; a keyframe pop is a jump
    # of that error between consecutive frames (the wrap 719 -> 0 included)
    gy, gx = np.mgrid[0:846:4, 0:1568:4]
    Md = dict(np.load(B.LIGHT / 'build-r3' / 'masks-desktop.npz'))
    lane = (Md['lane'] & ~Md['pellets'])
    err = np.zeros(B.NF); lane_err = np.zeros(B.NF)
    for k, fr in B.decode_frames(B.VIDEO / 'desktop-reduced.mp4', 1568, 846):
        B.stop_check('decodecheck/pops/%d' % k)
        png = np.asarray(Image.open(B.FRAMES / 'desktop-reduced' / ('f%04d.png' % k)).convert('RGB'))
        la = sk.rgb2lab(fr[gy, gx].astype(np.float32) / 255)[..., 0]; lb = sk.rgb2lab(png[gy, gx].astype(np.float32) / 255)[..., 0]
        err[k] = np.abs(la - lb).mean()
        ll = sk.rgb2lab(fr[lane][None].astype(np.float32) / 255)[0][:, 0] - sk.rgb2lab(png[lane][None].astype(np.float32) / 255)[0][:, 0]
        lane_err[k] = np.abs(ll).max()
    steps = np.abs(err - np.roll(err, 1))
    out['codec_pop'] = {'mean_err_L_min_max': [round(float(err.min()), 3), round(float(err.max()), 3)], 'max_step_mean_err_L': round(float(steps.max()), 3),
                        'max_step_frame': int(steps.argmax()), 'wrap_step_L': round(float(steps[0]), 3), 'lane_max_err_L': round(float(lane_err.max()), 3)}
    # Chrome screenshots of the desktop full video vs the PNG
    ks = ','.join(str(k) for k in KS)
    r = subprocess.run(['node', str(B.WORK / 'tools' / 'browser_frame.mjs'), 'video-r2/desktop-full.mp4', '1568', '846', 'build-r2/browser', ks],
                       capture_output=True, text=True, timeout=600)
    out['browser_log'] = (r.stdout + r.stderr)[-400:]
    br = {}
    for k in KS:
        p = B.BUILD / 'browser' / ('k%04d.png' % k)
        if p.exists():
            s = np.asarray(Image.open(p).convert('RGB'))
            png = np.asarray(Image.open(B.FRAMES / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))
            d = de(s, png)
            # a seek can land one frame off in the browser: report the best of k-1, k, k+1
            best = (np.median(d), k)
            for kk in (k - 1, k + 1):
                if 0 <= kk < B.NF:
                    d2 = de(s, np.asarray(Image.open(B.FRAMES / 'desktop-full' / ('f%04d.png' % kk)).convert('RGB')))
                    if np.median(d2) < best[0]:
                        best, d = (np.median(d2), kk), d2
            br['k%d' % k] = {'matched_frame': best[1], 'median': round(float(np.median(d)), 3), 'p95': round(float(np.quantile(d, 0.95)), 3)}
    out['browser_vs_png_dE00'] = br
    meds = [v['median'] for v in br.values()] + [x['median'] for r_ in out.values() if isinstance(r_, dict) and 'decoded_vs_png_dE00' in r_
                                                  for x in r_['decoded_vs_png_dE00'].values()]
    out['max_median_dE00'] = round(float(max(meds)), 3) if meds else None
    out['pass_median_lt_1'] = bool(meds and max(meds) < 1.0)
    (B.BUILD / 'decodecheck.json').write_text(json.dumps(out, indent=1), encoding='utf8')
    B.log('### stage decodecheck — DONE: max median dE00 (decoded + Chrome vs PNG) %s -> pass %s' % (out['max_median_dE00'], out['pass_median_lt_1']))
    print(json.dumps({k: v for k, v in out.items() if k != 'browser_log'}, indent=1)[:4000])
