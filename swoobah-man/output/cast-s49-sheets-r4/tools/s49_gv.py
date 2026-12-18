# -*- coding: utf-8 -*-
"""S49 r3 - gateotty's OWN r3b pose instrument (the maker runs the verifier's instrument; gateotty still re-runs its own), in the gate text
v5 wording (spec §9): G5-1 islands, G5-2 visible = COMP reading (texel alpha x slot alpha x transmittance >= 26/255, hidden = not visible in
REST and every idle frame of that view), G5-3 cut edge = a straight hidden run is a DEFECT only if its rim contrast (median, k = 5, also
reported at k = 6) is more than 10 below the rest of that plate's outline, G5-4 A7 (main crossing >= 3.0 px in both R12 readings).

Same tools and job as proof-r3c/tools/gv_run.py: the byte copies in proof-r3c/gvtools (PROVENANCE.json) run IN PLACE, read-only
(PYTHONDONTWRITEBYTECODE=1), on a scratch copy of a thief export:
  render_r3bv.mjs  canvas 140 x 128 game px, root (70,108), SS 12, unit 12*45/55, R9 visibility = rest + all 27 idle frames per view
  thief_metrics_r3b.py per pose; a7_variants.py (A7 neck v1 / base v4)
  L2 COMP runs (flag bit 8, straight-run test) + the R11 rim contrast of every flagged run (gv_run.rim_contrast, imported read-only)

instrument() is generic (any json + pose list): stage 'gv' runs it on every r3-new thief pose (G7 / G8 + D4) -> build/gv-new.json;
s49_d4.py runs it on the D4 candidates.
"""
import os, sys, json, shutil, subprocess
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import s49_lib as L

GVT = L.PROOF / 'gvtools'
SS = 12
SK = {'F': 'front', 'S': 'side', 'B': 'back'}


def _run(args):
    L.quiet_check('gv')
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
    r = subprocess.run([str(a) for a in args], env=env, capture_output=True, text=True)
    if r.returncode == 3:
        raise L.Paused('gateotty instrument stopped: QUIET-BOX')
    if r.returncode:
        raise RuntimeError(f'{args[:2]} rc {r.returncode}: {r.stdout[-600:]} {r.stderr[-600:]}')


def crop_mark(rgba, ys, xs, out):
    """the gateotty 12x composite around the run: left = as rendered on a dark plate, right = the run pixels marked magenta; x2 nearest."""
    from PIL import Image
    y0, y1 = max(0, ys.min() - 90), min(rgba.shape[0], ys.max() + 90)
    x0, x1 = max(0, xs.min() - 90), min(rgba.shape[1], xs.max() + 90)
    a = rgba[y0:y1, x0:x1].astype(np.float32) / 255.0
    bg = np.array([0.16, 0.15, 0.24], np.float32)
    flat = a[..., :3] * a[..., 3:4] + bg * (1 - a[..., 3:4])
    mk = flat.copy()
    mk[ys - y0, xs - x0] = [1.0, 0.0, 1.0]
    im = np.concatenate([flat, np.ones((flat.shape[0], 6, 3), np.float32), mk], axis=1)
    im = Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8))
    im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    return out.relative_to(L.OUT).as_posix()


def _gvmods(tmp):
    argv = sys.argv; sys.argv = [argv[0], str(tmp)]
    sys.path.insert(0, str(L.PROOF / 'tools'))
    import gv_run as G                                      # read-only import: rim_contrast (plateotty rim4c construction)
    sys.argv = argv
    from importlib import util
    spec = util.spec_from_file_location('vlib', GVT / 'vlib.py'); vl = util.module_from_spec(spec); spec.loader.exec_module(vl)
    return G, vl


def instrument(tmp, tag, json_path, images, poses, skins, pictures=None):
    """poses: pid list to judge; skins: pid -> skin. The rest + idle poses of proof-r3c/build/rest-pids.json must be in the json (they are:
    every export carries them). -> {pid: row}; row = L2 hidden runs (+ rim, class), islands, ground, holes, clip, A7."""
    tmp = Path(tmp)
    S = tmp / f'gv_{tag}'
    if S.exists():
        shutil.rmtree(S)
    src = S / 'src' / 'thief'
    src.mkdir(parents=True)
    shutil.copy(json_path, src / 'thief-proof.json')
    shutil.copytree(images, src / 'images')
    REST = L.jr(L.PROOF / 'build' / 'rest-pids.json')
    rest = [REST['thief'][v] for v in 'FSB']
    allp = list(poses) + [p for p in rest if p not in poses]
    sk = dict(skins)
    for v in 'FSB':
        sk[REST['thief'][v]] = SK[v]
    vis = {SK[v]: [REST['thief'][v]] + REST['thief_idle_all'][v] for v in 'FSB'}
    job = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=12 * 45 / 55, SS=SS,
               canvas={'W': 140, 'H': 128, 'rx': 70, 'ry': 108}, out=str(S / 'r' / 'thief-ex'), vis=vis, bits=True,
               poses=[{'pid': p, 'skin': sk[p]} for p in allp])
    (S / 'jobs').mkdir(parents=True)
    L.jw(S / 'jobs' / 'thief-ex.json', job, None)
    _run(['node', GVT / 'render_r3bv.mjs', S / 'jobs' / 'thief-ex.json'])
    _run([sys.executable, GVT / 'thief_metrics_r3b.py', S / 'r' / 'thief-ex', S / 'tm_ex.json', src / 'thief-proof.json'])
    _run([sys.executable, GVT / 'a7_variants.py', S, S / 'a7.json'])
    T = L.jr(S / 'tm_ex.json'); A7 = L.jr(S / 'a7.json')
    G, vl = _gvmods(tmp)
    D = vl.RD(S / 'r' / 'thief-ex')
    out = {}
    for p in poses:
        m = T[p]
        row = {'skin': sk[p], 'islands_a64': len(m['islands_a64']), 'islands_a128': len(m['islands_a128']),
               'islands_a128_detail': [(i['hires_px'], i['max_alpha_hires']) for i in m['islands_a128']],
               'ground_a64_px': round(m['below_a64_rows'] / SS, 4), 'hole_max_a128_px2': m['hole_max_a128'], 'clip_px2': m['clip_px2'],
               'canvas_edge': bool(m['canvas_edge']), 'cut_runs_top': len(m['cut_runs_top']) if m['cut_runs_top'] else 0, 'runs': []}
        for k in ('C_near', 'near_exposed_px2', 'tip_P'):
            if k in m:
                row[k] = m[k]
        if p in A7:
            v = A7[p]
            row['A7'] = {'C': v['C'], 'exposed_px2': v['exposed_px2'], 'neck_v1': [r[0] for r in v['v1']], 'base_v4': [r[0] for r in v['v4']]}
        if m['cut_runs_comp']:
            a = D.alpha(p); b128, b64, top, fl = D.bits(p); mk = a >= 128
            outl = mk & ~ndi.binary_erosion(mk) & ((fl & 8) > 0)
            sw = [D.sidx[s] for s in m['swapped_excluded'] if s in D.sidx]
            if sw:
                outl &= ~np.isin(top, sw)
            lb, n = ndi.label(outl, structure=np.ones((3, 3)))
            for i in range(1, n + 1):
                ys, xs = np.nonzero(lb == i)
                if len(xs) < 2 * SS:
                    continue
                Q = np.stack([xs, ys], 1).astype(float); Q -= Q.mean(0); u, sv, vt = np.linalg.svd(Q, full_matrices=False)
                ext = np.ptp(Q @ vt[0]) / SS; rms = sv[1] / np.sqrt(len(Q)) / SS
                if ext >= 2.0 and rms <= 1.0 / SS:
                    t = top[ys, xs]; t = t[t >= 0]; slot = D.slots[int(np.bincount(t).argmax())]
                    rc = G.rim_contrast(D, p, ys, xs, slot)
                    rc6 = G.rim_contrast(D, p, ys, xs, slot, k=6)
                    d = round(rc['run'][1] - rc['rest'][1], 1) if rc['run'] and rc['rest'] else None
                    d6 = round(rc6['run'][1] - rc6['rest'][1], 1) if rc6['run'] and rc6['rest'] else None
                    cls = 'CUT' if (d is not None and d < -10) else 'PAINTED OUTLINE'
                    r_ = {'slot': slot, 'extent_px': round(float(ext), 3), 'hires_px': int(len(xs)), 'rim_run': rc['run'],
                          'rim_rest_of_slot_outline': rc['rest'], 'median_delta_k5': d, 'median_delta_k6': d6, 'class': cls,
                          'run_bbox_game_px_from_root': [round((xs.min() - 70 * SS) / SS, 2), round((ys.min() - 108 * SS) / SS, 2),
                                                         round((xs.max() - 70 * SS) / SS, 2), round((ys.max() - 108 * SS) / SS, 2)]}
                    if pictures is not None:
                        r_['picture'] = crop_mark(D.rgba(p), ys, xs, pictures / f'l2-run-{tag}-{p}-{i}.png')
                    row['runs'].append(r_)
        row['cuts'] = [r for r in row['runs'] if r['class'] == 'CUT']
        out[p] = row
    return out, D


def run(tmp):
    """every r3-new thief pose (G7 / G8 + D4) through the instrument, on a scratch copy of the r3 export -> build/gv-new.json."""
    PT = L.jr(L.OUT / 'build' / 'poses-thief.json')
    new = sorted(p for p, r in PT.items() if r['origin'] in ('r3-new', 'r4-new'))    # r4: every new-action pose (the v5 plate touches r3-new front poses too)
    res, D = instrument(tmp, 'new', L.EXPORT / 'thief' / 'thief-proof.json', L.EXPORT / 'thief' / 'images', new,
                        {p: PT[p]['skin'] for p in new}, pictures=L.OUT / 'proof' / 'gv')
    lab = lambda p: f"{'; '.join(PT[p].get('cells', ['?'])[:2])} ({p})"
    rows = {}
    a7 = {p: r['A7'] for p, r in res.items() if 'A7' in r}
    ok = lambda r: len(r) == 1 and r[0] >= 3.0
    rows['G5-4 A7 (gateotty method, new side poses with an exposed near stub)'] = {
        'poses_exposed': len(a7), 'fails': {lab(p): v for p, v in a7.items() if not (ok(v['neck_v1']) and ok(v['base_v4']))},
        'PASS': all(ok(v['neck_v1']) and ok(v['base_v4']) for v in a7.values())}
    hid = [dict(r_, pose=lab(p), pid=p) for p, r in res.items() for r_ in r['runs']]
    rows['G5-3 cut edge (R9 COMP hidden + R11 rim, k 5; k 6 reported), every new pose'] = {
        'hidden_straight_runs': hid, 'cuts': [h for h in hid if h['class'] == 'CUT'], 'PASS': not [h for h in hid if h['class'] == 'CUT']}
    isl = {th: [lab(p) for p, r in res.items() if r[f'islands_a{th}']] for th in (64, 128)}
    # G5-1 (gateotty r3b ruling a): an alpha >= 128 island counts only if it is also separate at alpha >= 64, or covers >= 9 hi-res px
    dfx = [lab(p) for p, r in res.items() if r['islands_a64'] or any(px >= 9 for px, _ in r['islands_a128_detail'])]
    rows['G5-1 islands (new poses)'] = {'a64_poses': isl[64], 'a128_poses_reported': [(lab(p), r['islands_a128_detail']) for p, r in res.items() if r['islands_a128']],
                                        'defects_ruling_a': dfx, 'PASS': not dfx}
    gmax = max(r['ground_a64_px'] for p, r in res.items())
    rows['X4 ground a>=64 (new poses, raw json)'] = {'max_px': gmax, 'PASS': gmax <= 0.40 + 1e-9}
    hmax = max(r['hole_max_a128_px2'] for r in res.values()); cmax = max(r['clip_px2'] for r in res.values())
    ce = sum(1 for r in res.values() if r['canvas_edge'])
    rows['X1 holes / clip / canvas edge (new poses)'] = {'hole_max_a128_px2': hmax, 'clip_max_px2': cmax, 'canvas_edge_poses': ce,
                                                         'PASS': hmax <= 0.5 and cmax == 0 and ce == 0}
    side = [p for p in new if PT[p]['skin'] == 'side']
    rows['A8 near reach / tip P (new side poses, DIAG)'] = {
        'C_max': max((res[p].get('C_near', -99) for p in side), default=None),
        'exposed_max_px2': max((res[p].get('near_exposed_px2', 0) for p in side), default=None),
        'tip_P_max': max((res[p].get('tip_P') or 0 for p in side), default=None)}
    out = {'instrument': 'gateotty proof-r3b-verify tools (byte copies in proof-r3c/gvtools, PROVENANCE.json), run in place read-only by rigotty; '
                         'gate text v5 §9 (G5-3 defect = hidden run with rim contrast more than 10 below the slot outline)',
           'export_thief_md5': L.md5(L.EXPORT / 'thief' / 'thief-proof.json'), 'new_poses': len(new), 'rows': rows,
           'per_pose': {p: {k: v for k, v in r.items() if k not in ('runs',)} for p, r in res.items()}}
    L.jw(L.OUT / 'build' / 'gv-new.json', out)
    for k, v in rows.items():
        print('gv', k, v.get('PASS', ''), json.dumps({x: y for x, y in v.items() if x not in ('hidden_straight_runs',)})[:300])
    return out
