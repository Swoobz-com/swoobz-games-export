"""gateotty v2 DELTA - "Fire gate v2" (RULING-GUNS, FINAL) on 5 real hosts + the full must-fail SET.
(a),(b),(d),(e) on the real rendered cell (my impact2 terms, both readings: ROI/cell = ruling text, box/cell = strict).
(c) -> c_flat: fire layer alone (fire + additive core, rig scale/blend) over flat rgb(162,131,91) at THAT host's render
geometry; px at |dL*| >= 25 counted two ways: in the cell box (ruling text 'cell px') and in the ROI; both / cell box.
Gate: >= 2 consecutive 24 fps frames where (a) >= 45, (b) >= 50 AND c_flat >= 20 on both; (d) <= 2 on all; (e) >= 97 at 292.5.
Controls: flat #F58220 discs 0.8/1.0/1.2/1.4 cell + two-tone 1.0 (40 % #FEFEA9 core) drawn over the host for a/b/d/e and over
flat for c_flat, present frames 0-6, gone at 292.5. Every control must FAIL. Writes numbers_fgv2.json."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast3 import *

SH = os.path.join(KENO, 'output', 'shots-s7r2')
RAFTP = np.asarray(Image.open(os.path.join(KENO, 'art', 'r3', 'deck', 'raft_cell.png')).convert('RGBA')).astype(np.float32)
FLAT = np.array([162, 131, 91], np.float32) / 255
HOSTS = {
    'desk88_dpr1_boat13': ('desktop-picked.png', 1.0, 88.0, 1.0, (725, 325, 90)),
    'desk88_dpr2_boat13': ('desktop-picked.png', 1.0, 88.0, 2.0, (725, 325, 90)),
    'desk88_dpr2_raft21': ('desktop-picked.png', 1.0, 88.0, 2.0, (725, 415, 90)),
    'phone60_dpr3_boat13': ('iphone14pro-picked.png', 3.0, 60.0, 3.0, (488, 568, 196)),
    'phone60_dpr3_raft18': ('iphone14pro-picked.png', 3.0, 60.0, 3.0, (488, 758, 196)),
}
ORANGE = (0xF5 / 255, 0x82 / 255, 0x20 / 255); PALE = (0xFE / 255, 0xFE / 255, 0xA9 / 255)


def find_cell(cap, x0, y0, w):
    best = None
    for sw in np.arange(w * 0.95, w * 1.05, 1.0):
        sh = sw * 320 / 352
        t = cv2.resize(RAFTP, (int(round(sw)), int(round(sh))), interpolation=cv2.INTER_AREA)
        m = (t[..., 3] > 250).astype(np.float32); hh, ww = m.shape
        m[int(hh * .15):int(hh * .85), int(ww * .18):int(ww * .82)] = 0
        reg = cap[max(0, y0 - 14):y0 + hh + 14, max(0, x0 - 14):x0 + ww + 14]
        r = cv2.matchTemplate(reg, t[..., :3], cv2.TM_SQDIFF, mask=np.repeat(m[..., None], 3, -1))
        mn, _, loc, _ = cv2.minMaxLoc(r)
        e = mn / m.sum() / 3
        if best is None or e < best[0]: best = (e, max(0, x0 - 14) + loc[0], max(0, y0 - 14) + loc[1], ww, hh)
    return best


def lab(x): return rgb2lab(np.clip(x, 0, 1))


def hsv(x):
    h = cv2.cvtColor((np.clip(x, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    return h[..., 0] * 360 / 256, h[..., 1] / 255


def host_terms(frame, base, box, roi):
    Lf, Lb = lab(frame), lab(base); de = deltaE_ciede2000(Lf, Lb); H, S = hsv(frame); cell = box.sum()
    ch_roi = (de >= 15) & roi; ch_box = (de >= 15) & box; fire = (H >= 15) & (H <= 55) & (S >= 0.55)
    return dict(a_roi=float(ch_roi.sum() / cell * 100), a_box=float(ch_box.sum() / cell * 100),
                b_roi=float((ch_roi & fire).sum() / max(1, ch_roi.sum()) * 100), b_box=float((ch_box & fire).sum() / max(1, ch_box.sum()) * 100),
                d=float(((frame >= 250 / 255).all(-1) & roi).sum() / cell * 100), e=float(((de <= 3) & roi).sum() / roi.sum() * 100))


def cflat_terms(img, flatbase, box, roi):
    d = np.abs(lab(img)[..., 0] - lab(flatbase)[..., 0]) >= 25; cell = box.sum()
    return dict(cf_box=float((d & box).sum() / cell * 100), cf_roi=float((d & roi).sum() / cell * 100))


def gate(rows, akey, bkey, ckey):
    pairs = [k for k in range(len(rows) - 2) if all(r[akey] >= 45 and r[bkey] >= 50 and r[ckey] >= 20 for r in rows[k:k + 2])]
    a_pairs = [k for k in range(len(rows) - 2) if all(r[akey] >= 45 and r[bkey] >= 50 for r in rows[k:k + 2])]
    d = all(r['d'] <= 2 for r in rows[:-1]); e = rows[-1]['e'] >= 97
    return dict(pairs=pairs, ab_pairs=a_pairs, d_ok=d, e_ok=e, PASS=bool(pairs) and d and e)


out = {}
for name, (capf, cdpr, css, rdpr, approx) in HOSTS.items():
    cap = np.asarray(Image.open(os.path.join(SH, capf)).convert('RGB')).astype(np.float32)
    err, bx, by, bw, bh = find_cell(cap, *approx)
    cw = css * rdpr; f = cw / bw; n = int(round(cw * 3.4)) // 2 * 2; cx, cy = bx + bw / 2, by + bh / 2
    M = np.float32([[f, 0, n / 2 - f * cx + (f - 1) * 0.5], [0, f, n / 2 - f * cy + (f - 1) * 0.5]])
    base = cv2.warpAffine(cap / 255, M, (n, n), flags=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 1)
    ch = bh * f; X0, Y0 = n / 2 - cw / 2, n / 2 - ch / 2
    box = np.zeros((n, n), bool); box[int(round(Y0)):int(round(Y0 + ch)), int(round(X0)):int(round(X0 + cw))] = True
    rg = int(round(0.15 * cw)); roi = np.zeros((n, n), bool); roi[int(round(Y0)) - rg:int(round(Y0 + ch)) + rg, int(round(X0)) - rg:int(round(X0 + cw)) + rg] = True
    flat = np.zeros((n, n, 3), np.float32) + FLAT
    view = (cw / 100.0, -cw / 100.0, n / 2, n / 2)
    rows = []
    for fq in quads('hit24'):
        comp = raster(fq['quads'], view, n, n, base=base)[..., :3]
        fl = raster(fq['quads'], view, n, n, base=flat)[..., :3]
        r = host_terms(comp, base, box, roi); r.update(cflat_terms(fl, flat, box, roi)); r['t'] = round(fq['t'], 1)
        rows.append({k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items()})
    R = out[name] = {'cell_capture_px': [int(bx), int(by), int(bw), int(bh)], 'match_err': round(float(err), 1), 'cell_render_px': [round(cw, 1), round(ch, 1)], 'rows': rows}
    for rd, (ak, bk) in {'text(a,b ROI/cell)': ('a_roi', 'b_roi'), 'strict(a,b box/cell)': ('a_box', 'b_box')}.items():
        for ck in ('cf_box', 'cf_roi'):
            R[f'fire {rd} c_flat={ck}'] = gate(rows, ak, bk, ck)
    ctl = {}
    empty = dict(host_terms(base, base, box, roi), **cflat_terms(flat, flat, box, roi))
    for lab_, d, two in [('disc_0.8', 0.8, False), ('disc_1.0', 1.0, False), ('disc_1.2', 1.2, False), ('disc_1.4', 1.4, False), ('twotone_1.0', 1.0, True)]:
        imgs = []
        for b0 in (base, flat):
            im = b0.copy(); cv2.circle(im, (n // 2, n // 2), int(round(d / 2 * cw)), ORANGE, -1, lineType=cv2.LINE_AA)
            if two: cv2.circle(im, (n // 2, n // 2), int(round(0.2 * d * cw)), PALE, -1, lineType=cv2.LINE_AA)
            imgs.append(im)
        r = host_terms(imgs[0], base, box, roi); r.update(cflat_terms(imgs[1], flat, box, roi))
        rr = [r] * 7 + [empty]
        g = {f'{rd}|{ck}': gate(rr, ak, bk, ck)['PASS'] for rd, (ak, bk) in {'text': ('a_roi', 'b_roi'), 'strict': ('a_box', 'b_box')}.items() for ck in ('cf_box', 'cf_roi')}
        g_old_c = None
        ctl[lab_] = dict({k: round(v, 2) for k, v in r.items()}, gate_PASS_any_reading=any(g.values()), readings=g)
    R['controls'] = ctl
    R['controls_all_fail'] = not any(c['gate_PASS_any_reading'] for c in ctl.values())
    print(name, {k: v['PASS'] for k, v in R.items() if k.startswith('fire ')}, 'controls_all_fail', R['controls_all_fail'],
          [(r['t'], r['a_roi'], r['b_roi'], r['cf_box'], r['cf_roi']) for r in rows[:4]])
json.dump(out, open(os.path.join(HERE, 'numbers_fgv2.json'), 'w'), indent=1)
