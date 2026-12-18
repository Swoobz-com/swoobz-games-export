"""P2: temporal analysis of the ambient delta field D = L*(full) - L*(reduced), stride-2 grid, 720 frames."""
import json
import numpy as np
from scipy import ndimage
from vm_common import *

M = masks(); S = 2
Dg = np.load(HERE / '_Dgrid.npy').astype(np.float32)          # (720, h, w)
T, h, w = Dg.shape
pool = M['pool'][::S, ::S]; route = M['route'][::S, ::S]
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png'); Ls, _ = Lstar_u8(still); Lsg = Ls[::S, ::S]
hot = pool & (Lsg >= 64.89)
res = {}
fr = np.fft.rfftfreq(T, 1 / FPS)
# per-pixel spectrum in chunks of rows
band_amp = np.zeros((h, w), np.float32); above03 = np.zeros((h, w), np.float32); rng = np.zeros((h, w), np.float32)
comp = {f: np.zeros((h, w), np.complex64) for f in (1 / 12, 1 / 6, 1 / 4)}
for r0 in range(0, h, 40):
    stop_check()
    blk = Dg[:, r0:r0 + 40]
    Fk = np.fft.rfft(blk - blk.mean(0), axis=0) * 2 / T
    band = (fr >= 0.5) & (fr <= 3.0)
    band_amp[r0:r0 + 40] = np.abs(Fk[band]).max(0)
    above03[r0:r0 + 40] = np.abs(Fk[fr > 0.3]).max(0)
    rng[r0:r0 + 40] = blk.max(0) - blk.min(0)
    for f in comp:
        comp[f][r0:r0 + 40] = Fk[int(round(f * T / FPS))]
N = h * w
res['band_0.5_3Hz_share_pct_amp_gt_0.5L'] = round(float((band_amp > 0.5).sum() / N * 100), 3)
res['band_0.5_3Hz_share_pct_amp_gt_0.25L'] = round(float((band_amp > 0.25).sum() / N * 100), 3)
res['band_max_amp_L'] = round(float(band_amp.max()), 2)
res['share_pct_range_over_loop_gt_1L'] = round(float((rng > 1).sum() / N * 100), 2)
res['share_pct_range_over_loop_gt_3L'] = round(float((rng > 3).sum() / N * 100), 2)
res['pool_share_of_canvas_pct'] = round(float(pool.sum() / N * 100), 2)
# area in motion, my definitions
a250 = []; a1s = []
for k in range(0, T, 6):
    a250.append(float((np.abs(Dg[k] - Dg[k - 15]) > 1).sum() / N * 100))
    a1s.append(float((np.abs(Dg[k] - Dg[k - 60]) > 1).sum() / N * 100))
res['area_pct_dL_gt1_in_250ms_max'] = round(max(a250), 3)
res['area_pct_dL_gt1_in_1s_max'] = round(max(a1s), 3)
# phase speed from the phase gradient of each loop harmonic (independent of the maker's phase correlation)
sp = {}
for f, z in comp.items():
    amp = np.abs(z)
    gy, gx = np.gradient(z)
    kx = np.imag(np.conj(z) * gx) / np.maximum(amp ** 2, 1e-9); ky = np.imag(np.conj(z) * gy) / np.maximum(amp ** 2, 1e-9)
    kmag = np.hypot(kx, ky) / S                                    # rad per desktop px
    ok = pool & (amp > 0.3) & ndimage.binary_erosion(pool, iterations=3) & (kmag > 1e-3)
    v = 2 * np.pi * f / kmag[ok]
    sp['%.3fHz' % f] = {'n': int(ok.sum()), 'median_px_s': round(float(np.median(v)), 2) if ok.any() else None,
                        'p95_px_s': round(float(np.quantile(v, .95)), 2) if ok.any() else None,
                        'median_amp_L': round(float(np.median(amp[ok])), 2) if ok.any() else None,
                        'median_wavelength_px': round(float(np.median(2 * np.pi / kmag[ok])), 1) if ok.any() else None}
res['phase_speed'] = sp
# pool rhythm: per-pool mean D and per-pool dominant harmonic phase
lbl, n = ndimage.label(M['pool'], np.ones((3, 3))); lbg = lbl[::S, ::S]
sizes = ndimage.sum(np.ones_like(lbg), lbg, range(1, n + 1))
big = [i + 1 for i in np.argsort(sizes)[::-1][:20]]
series = np.stack([Dg[:, lbg == p].mean(1) for p in big])
std = series.std(1); C = np.corrcoef(series)
pairs = [(big[i], big[j], C[i, j], std[i], std[j]) for i in range(len(big)) for j in range(i + 1, len(big))]
hi = [p for p in pairs if p[2] > 0.9]
res['pool_mean_std_L_range'] = [round(float(std.min()), 3), round(float(std.max()), 3)]
res['pool_pairs_corr_gt_0.9'] = len(hi)
res['pool_pairs_corr_gt_0.9_max_min_std'] = round(float(max([min(p[3], p[4]) for p in hi], default=0)), 3)
sh = series.mean(0)
res['board_shared_component_std_L'] = round(float(sh.std()), 4)
res['coherence_mine_std_shared_over_mean_individual'] = round(float(sh.std() / std.mean()), 3)
# local rhythm: per pool, the dominant harmonic by energy + its circular-mean phase-free period; count same-period neighbours
dom = {}
for p in big:
    m = lbg == p
    e = {f: float((np.abs(z[m]) ** 2).mean()) for f, z in comp.items()}
    dom[p] = max(e, key=e.get)
res['dominant_period_s_of_20_largest'] = {str(p): round(1 / dom[p], 1) for p in big}
# sparks: small, short positive bumps
Sk = []
ev = []
for k in range(T):
    s = Dg[k] - 0.5 * (Dg[(k - 30) % T] + Dg[(k + 30) % T])
    m = s > 3.0
    if m.any():
        l2, n2 = ndimage.label(m)
        for i, sl in enumerate(ndimage.find_objects(l2), 1):
            yy, xx = np.nonzero(l2[sl] == i)
            ev.append((k, float(yy.mean() + sl[0].start), float(xx.mean() + sl[1].start), int((l2[sl] == i).sum()), float(s[sl][l2[sl] == i].max())))
# group detections into events (same place within 3 grid px, consecutive frames)
evs = []
for k, y, x, a, mx in ev:
    for e in evs:
        if abs(e['y'] - y) <= 4 and abs(e['x'] - x) <= 4 and k - e['k1'] <= 2:
            e['k1'] = k; e['area'] = max(e['area'], a); e['max'] = max(e['max'], mx); break
    else:
        evs.append({'k0': k, 'k1': k, 'y': y, 'x': x, 'area': a, 'max': mx})
evs = [e for e in evs if e['k1'] - e['k0'] >= 3]
dist_route = ndimage.distance_transform_edt(~M['route'])
dist_hot = ndimage.distance_transform_edt(~(M['pool'] & (Ls >= 64.89)))
res['spark_events'] = [{'k0': e['k0'], 'dur_ms': round((e['k1'] - e['k0'] + 1) * 1000 / 60), 'x': int(e['x'] * S), 'y': int(e['y'] * S),
                        'area_px_desk': e['area'] * S * S, 'peak_L': round(e['max'], 1),
                        'dist_route_px': round(float(dist_route[int(e['y'] * S), int(e['x'] * S)]), 1),
                        'dist_hot_px': round(float(dist_hot[int(e['y'] * S), int(e['x'] * S)]), 1)} for e in evs]
on = sorted(e['k0'] for e in evs)
res['spark_n'] = len(evs)
res['spark_min_onset_gap_ms'] = round(float(min(np.diff(on + [on[0] + T])) * 1000 / 60), 1) if len(on) > 1 else None
vis = np.zeros(T, int)
for e in evs:
    for k in range(e['k0'], e['k1'] + 1): vis[k % T] += 1
res['spark_max_visible'] = int(vis.max())
(HERE / 'p2-field.json').write_text(json.dumps(res, indent=1))
print(json.dumps(res))
