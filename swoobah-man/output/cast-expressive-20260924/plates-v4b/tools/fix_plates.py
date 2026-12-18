"""plates-v4b thief plate repairs (plateotty, 2026-09-25). $0, numpy only. Sources: proof-r3/export/thief/images (md5 in gates.json), never modified.
usage: python fix_plates.py <vis dir> <locate json> <out images dir> [mode] [params json]   mode = all (default) | erode | clean
  clean  (L1) side/stub-L: shadow halo AND the dense cast-shadow crescent removed. Kept: the fully opaque painted teardrop (alpha >= 250, opened,
               largest component) + a 1-texel AA edge alpha = min(src, 255 * clip(1.5 - d, 0, 1)); RGB untouched.
               front/cloak-L, front/cloak-R, front/hood, back/cloak: every texel farther than 2 texels (8-connected dilation) from the main
               alpha>=24 component -> alpha 0 (the 1-px specks AND the faint detached 'echo' lines, alpha <= 16, 3-5 texels off the edge that the key
               left); plus, only within 6 texels of a located alpha>=64 render island (locate.py 'islands64'), 1-texel spikes (cross grey opening
               lowers alpha by > 32) set to the opened alpha.
  erode  (L2 + N3 + stub sleeve runs) every straight cut run located on a plate (locate.py) defines a seed set; around it the plate outline is
               pulled in by depth = 11 plate px (~1 game px) * s_vis * w_roi, only on texels HIDDEN at rest:
                 s_vis = smoothstep((d_visible - G0) / GR)   (0 within G0 texels of any rest-shown texel with alpha > 0)
               the bite = texels closer than depth to a run texel (a disc bite, so the new edge is an arc, not a straight cut)
               removal R = {d_in < depth, alpha > 0, not shown at rest}, d_in = EDT inside the alpha>=128 mask; only the part of R connected to the
               plate exterior is removed (an outline is pulled in, never tunnelled behind a kept edge); removed texels 8-adjacent to the kept
               body keep alpha * (1 - d/1.5) as the new AA edge.
Plate sizes never change (pivots / UVs / mesh vertices stay valid)."""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
CAST = Path(__file__).resolve().parents[2]; SRC = CAST / 'proof-r3' / 'export' / 'thief' / 'images'
VIS, LOC, OUT = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3]); MODE = sys.argv[4] if len(sys.argv) > 4 else 'all'
# erosion parameters per plate: VT = rest-visibility threshold on T*255 (a texel is 'shown at rest' if any render px samples it with remaining
# transmittance * 255 >= VT), G0 / GR = guard and ramp in texels off shown texels. params json: {"default": {...}, "<plate>": {...}}
PAR = json.loads(Path(sys.argv[5]).read_text()) if len(sys.argv) > 5 else {'default': {'VT': 8, 'G0': 3, 'GR': 20}}
def par(pl): d = dict(PAR['default']); d.update(PAR.get(pl, {})); return d
S8 = np.ones((3, 3), bool)
# the stub sleeve runs (R2-inherited, not in the r3b brief): their 'hidden at rest' texels are the hand ends, which hang OUT of the cloak in every idle frame;
# eroding them re-shaped the hand in idle f0 front + back (seen, d_er8). Left as shipped.
ERODE_SKIP = {p: 'hand end is visible in idle f0 (hidden only in the rest pose); R2-inherited sleeve run, not in the r3b brief'
              for p in ('front/stub-R', 'front/stub-L', 'back/stub-R', 'back/stub-L', 'side/stub-L', 'side/stub-R')}
ERODE_SKIP['back/cloak'] = ('BLOCKED: the run texels (collar side edge) lie under the hood AA fringe at rest (median remaining transmittance 119/255): '
                            'any erosion changes the rest outline. Pose-level fix (rigotty).')
ERODE_SKIP['front/cloak-R'] = ('BLOCKED: eroding the collar corner opened a gap at the hood junction in 28 idle frames (max 238/255, seen); the corner is '
                               'part of the idle look. Pose-level fix (rigotty).')
def load(pl): return np.array(Image.open(SRC / f'{pl}.png').convert('RGBA'))
def vis(pl, VT):
    skin = pl.split('/')[0]; f = VIS / f'vis__{skin}__{pl.replace("/", "__")}.raw'; j = json.loads(f.with_suffix('.json').read_text())
    return np.frombuffer(f.read_bytes(), np.uint8).reshape(j['h'], j['w']) >= VT
def sstep(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
out, log = {}, {}
def get(pl):
    if pl not in out: out[pl] = load(pl)
    return out[pl]
if MODE in ('all', 'clean'):
    a = get('side/stub-L'); A = a[..., 3]
    # the painted arm is the FULLY opaque teardrop; the cast shadow under it is dense (alpha 120-210) but never 255, so an alpha>=128 core kept
    # a dark crescent under the arm (seen, R3B-PLATES-ALONE first try). Core = alpha >= 250, opened 2, largest component, holes filled.
    core = ndi.binary_opening(A >= 250, structure=S8, iterations=2)
    lab, n = ndi.label(core, structure=S8); sz = ndi.sum(core, lab, range(1, n + 1)); core = ndi.binary_fill_holes(lab == (int(np.argmax(sz)) + 1))
    d = ndi.distance_transform_edt(~core)
    newA = np.where(core, A, np.minimum(A, np.round(255 * np.clip(1.5 - d, 0, 1)))).astype(np.uint8)   # 1-texel AA edge, never above the source
    removed = A.astype(int) - newA
    log['side/stub-L'] = {'core': 'alpha>=250 opened 2, largest, filled', 'core_texels': int(core.sum()), 'texels_lowered': int((removed > 0).sum()),
                          'alpha_sum_removed': int(removed.sum()), 'texels_kept_outside_core': int(((newA > 0) & ~core).sum())}
    a[..., 3] = newA
    seeds64 = {}
    for e in LOC.get('islands64', []):
        for pl, t in e['texels'].items(): seeds64.setdefault(pl, []).extend(t)
    for pl in ('front/cloak-L', 'front/cloak-R', 'front/hood', 'back/cloak'):
        a = get(pl); A = a[..., 3].astype(np.int32)
        lab, n = ndi.label(A >= 24, structure=S8); sz = ndi.sum(A >= 24, lab, range(1, n + 1)); main = lab == (int(np.argmax(sz)) + 1)
        keep = ndi.binary_dilation(main, structure=S8, iterations=2)
        ghost = (A > 0) & ~keep
        A2 = np.where(keep, A, 0)
        spike = np.zeros(A.shape, bool)
        if pl in seeds64:
            sd = np.ones(A.shape, bool); t = np.array(seeds64[pl]); sd[t[:, 1], t[:, 0]] = False
            near = ndi.distance_transform_edt(sd) <= 6
            op = ndi.grey_opening(A2, footprint=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool))
            spike = near & (A2 - op > 32); A2 = np.where(spike, op, A2)
            lab, n = ndi.label(A2 >= 24, structure=S8); sz = ndi.sum(A2 >= 24, lab, range(1, n + 1)); main = lab == (int(np.argmax(sz)) + 1)
            A2 = np.where(ndi.binary_dilation(main, structure=S8, iterations=2), A2, 0)
        log[pl] = {'ghost_texels_removed': int(ghost.sum()), 'ghost_alpha_max': int(A[ghost].max()) if ghost.any() else 0, 'spike_texels': int(spike.sum()),
                   'components_a16_before': int(ndi.label(A >= 16, structure=S8)[1]), 'components_a1_before': int(ndi.label(A >= 1, structure=S8)[1])}
        a[..., 3] = A2.astype(np.uint8)
if MODE in ('all', 'erode'):
    seeds = {}
    for e in LOC['cuts']:
        for pl, t in e['texels'].items(): seeds.setdefault(pl, []).extend(t)
    for pl, t in seeds.items():
        if pl in ERODE_SKIP: log.setdefault(pl, {})['erode'] = 'SKIPPED: ' + ERODE_SKIP[pl]; continue
        P = par(pl); VT, G0, GR = P['VT'], P['G0'], P['GR']
        a = get(pl); A = a[..., 3].astype(float); V = vis(pl, VT)
        sd = np.ones(A.shape, bool); t = np.array(t)
        sd[t[:, 1].clip(0, A.shape[0] - 1), t[:, 0].clip(0, A.shape[1] - 1)] = False
        d_seed = ndi.distance_transform_edt(sd)
        Vp = V & (A > 0)                                # alpha-0 texels are never raised, so only shown texels with alpha matter
        d_vis = ndi.distance_transform_edt(~Vp) if Vp.any() else np.full(A.shape, 1e9)
        depth = 11.0 * sstep((d_vis - G0) / GR)
        if P.get('method', 'pull') == 'pull':
            # the outline is pulled in by depth near the run (w_roi: 1 within 14 texels of a run texel, 0 beyond 40)
            depth = depth * (1 - sstep((d_seed - 14) / 26))
            # distance to the OUTLINE: internal alpha dips (painted creases < 128) are closed first, or the pull tunnels along them (seen: a slit)
            body = ndi.binary_fill_holes(ndi.binary_closing(np.pad(A >= 128, 3), structure=S8, iterations=2))[3:-3, 3:-3]
            d_in = ndi.distance_transform_edt(np.pad(body, 1))[1:-1, 1:-1]
            R = (d_in < depth) & (A > 0) & ~V
            # monotone peel: a texel goes only if EVERY 4-neighbour closer to the outline (lower d_in) is gone, so nothing is ever cut behind
            # a kept edge texel (a plain connectivity test let the removal slip through a 1-texel gap in the shown band and tunnel: seen, a slit)
            gone = (A == 0).copy(); dp = np.pad(d_in, 1, constant_values=-1)
            for L in range(0, 13):
                layer = R & (d_in > L - 1e-9) & (d_in <= L + 1)
                if not layer.any(): continue
                for _ in range(3):
                    gp = np.pad(gone, 1, constant_values=True); ok = layer & ~gone
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nb_d = dp[1 + dy:dp.shape[0] - 1 + dy, 1 + dx:dp.shape[1] - 1 + dx]; nb_g = gp[1 + dy:gp.shape[0] - 1 + dy, 1 + dx:gp.shape[1] - 1 + dx]
                        ok &= ~((nb_d < d_in - 0.5) & ~nb_g)
                    if not ok.any(): break
                    gone |= ok
            R = gone & (A > 0)
        else:
            # a disc bite around the run texels
            R = (d_seed < depth) & (A > 0) & ~V
            ext = np.pad(A == 0, 1, constant_values=True); lab, n = ndi.label(np.pad(R | (A == 0), 1, constant_values=True), structure=S8)
            R &= np.isin(lab, np.unique(lab[ext & (lab > 0)]))[1:-1, 1:-1]
        if P.get('close', 2): R &= ~ndi.binary_closing(np.pad((A > 0) & ~R, 3), structure=S8, iterations=P.get('close', 2))[3:-3, 3:-3]
        M = (A > 0) & ~R
        dM = ndi.distance_transform_edt(~M)             # AA: removed texels next to the kept body keep a 1.5-texel falloff
        f = np.where(R, np.clip(1 - dM / 1.5, 0, 1), 1.0)
        f[V] = 1.0
        A2 = A * f
        changed = np.abs(A2 - A) >= 0.5
        log.setdefault(pl, {}).update({'erode_seed_texels': int(len(t)), 'erode_changed_texels': int(changed.sum()), 'erode_changed_visible_texels': int((changed & V).sum()),
                                       'erode_alpha_removed': int((A - A2).sum()), 'erode_max_depth': round(float(depth.max()), 2), 'params': P})
        a[..., 3] = np.round(A2).clip(0, 255).astype(np.uint8)
# final one-component pass on every changed plate: any alpha>=16 component other than the largest -> its texels capped at alpha 15
for pl, a in out.items():
    A = a[..., 3]; lab, n = ndi.label(A >= 16, structure=S8)
    if n > 1:
        sz = ndi.sum(A >= 16, lab, range(1, n + 1)); minor = (lab > 0) & (lab != int(np.argmax(sz)) + 1)
        a[..., 3] = np.where(minor, np.minimum(A, 15), A); log.setdefault(pl, {})['final_capped_texels'] = int(minor.sum())
for pl, a in out.items():
    p = OUT / f'{pl}.png'; p.parent.mkdir(parents=True, exist_ok=True); Image.fromarray(a, 'RGBA').save(p, optimize=True)
(OUT / '_fixlog.json').write_text(json.dumps(log, indent=1))
print(json.dumps(log, indent=1))
