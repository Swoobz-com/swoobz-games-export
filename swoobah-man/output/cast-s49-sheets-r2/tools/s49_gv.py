# -*- coding: utf-8 -*-
"""S49 r2 - stage 4b: gateotty's OWN r3b pose instrument on the NEW thief poses (the maker runs the verifier's instrument; gateotty still
re-runs its own). Same tools and job as proof-r3c/tools/gv_run.py (which ran them on the r3c export): the byte copies in proof-r3c/gvtools
(PROVENANCE.json) are run IN PLACE, read-only (PYTHONDONTWRITEBYTECODE=1), on a scratch copy of the COMPLETED thief export:
  render_r3bv.mjs  canvas 140 x 128 game px, root (70,108), SS 12, unit 12*45/55, R9 visibility = rest + all 27 idle frames per view
  thief_metrics_r3b.py  per pose; a7_variants.py (A7 neck v1 / base v4)
  L2 COMP runs (flag bit 8, straight-run test) + the R11 rim contrast of every flagged run (gv_run.rim_contrast, imported read-only)
Poses: every r2-new thief pose + the three REST poses (the metric needs the rest attachments). -> build/gv-new.json
"""
import os, sys, json, shutil, subprocess, collections
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import s49_lib as L

GVT = L.PROOF / 'gvtools'
SS = 12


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


def run(tmp):
    tmp = Path(tmp)
    S = tmp / 'gv'
    if S.exists():
        shutil.rmtree(S)
    src = S / 'src' / 'thief'
    shutil.copytree(L.EXPORT / 'thief', src)
    PT = L.jr(L.OUT / 'build' / 'poses-thief.json')
    REST = L.jr(L.PROOF / 'build' / 'rest-pids.json')
    SK = {'F': 'front', 'S': 'side', 'B': 'back'}
    new = sorted(p for p, r in PT.items() if r['origin'] == 'r2-new')
    rest = [REST['thief'][v] for v in 'FSB']
    poses = new + [p for p in rest if p not in new]
    vis = {SK[v]: [REST['thief'][v]] + REST['thief_idle_all'][v] for v in 'FSB'}
    job = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=12 * 45 / 55, SS=SS,
               canvas={'W': 140, 'H': 128, 'rx': 70, 'ry': 108}, out=str(S / 'r' / 'thief-ex'), vis=vis, bits=True,
               poses=[{'pid': p, 'skin': PT[p]['skin']} for p in poses])
    (S / 'jobs').mkdir(parents=True)
    L.jw(S / 'jobs' / 'thief-ex.json', job, None)
    _run(['node', GVT / 'render_r3bv.mjs', S / 'jobs' / 'thief-ex.json'])
    _run([sys.executable, GVT / 'thief_metrics_r3b.py', S / 'r' / 'thief-ex', S / 'tm_ex.json', src / 'thief-proof.json'])
    _run([sys.executable, GVT / 'a7_variants.py', S, S / 'a7.json'])
    T = L.jr(S / 'tm_ex.json'); A7 = L.jr(S / 'a7.json')
    argv = sys.argv; sys.argv = [argv[0], str(tmp)]
    sys.path.insert(0, str(L.PROOF / 'tools'))
    import gv_run as G                                      # read-only import: rim_contrast (plateotty rim4c construction)
    sys.argv = argv
    from importlib import util
    spec = util.spec_from_file_location('vlib', GVT / 'vlib.py'); vl = util.module_from_spec(spec); spec.loader.exec_module(vl)
    D = vl.RD(S / 'r' / 'thief-ex')
    lab = lambda p: f"{'; '.join(PT[p].get('cells', ['rest'])[:2])} ({p})"
    rows = {}
    ok = lambda r: len(r) == 1 and r[0] >= 3.0
    a7 = {p: {'cells': PT[p].get('cells', [])[:2], 'C': v['C'], 'exposed_px2': v['exposed_px2'], 'neck_v1': [r[0] for r in v['v1']],
              'base_v4': [r[0] for r in v['v4']]} for p, v in A7.items() if p in new}
    fails = {lab(p): v for p, v in a7.items() if not (ok(v['neck_v1']) and ok(v['base_v4']))}
    rows['A7 (gateotty method, new side poses with an exposed near stub)'] = {'poses_exposed': len(a7), 'fails': fails, 'all': a7, 'PASS': not fails}
    l2 = []
    for p in new:
        m = T[p]
        if not m['cut_runs_comp']:
            continue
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
                d = round(rc['run'][1] - rc['rest'][1], 1) if rc['run'] and rc['rest'] else None
                cls = 'PAINTED OUTLINE' if d is not None and abs(d) <= 10 else 'CUT'
                img = crop_mark(D.rgba(p), ys, xs, L.OUT / 'newcells' / f'l2-run-{p}.png')
                l2.append({'pose': lab(p), 'pid': p, 'slot': slot, 'extent_px': round(float(ext), 3), 'hires_px': int(len(xs)), 'rim_run': rc['run'],
                           'rim_rest_of_slot_outline': rc['rest'], 'median_delta': d, 'class': cls,
                           'run_bbox_game_px_from_root': [round((xs.min() - 70 * SS) / SS, 2), round((ys.min() - 108 * SS) / SS, 2),
                                                          round((xs.max() - 70 * SS) / SS, 2), round((ys.max() - 108 * SS) / SS, 2)],
                           'picture': img})
    rows['L2 COMP reading (R9) + R11 rim, every new pose'] = {'hidden_runs': l2, 'cuts': [r for r in l2 if r['class'] == 'CUT'],
                                                              'PASS': not [r for r in l2 if r['class'] == 'CUT']}
    rows['L2 TOP reading (reported only; withdrawn as R9)'] = {'poses_with_runs': sum(1 for p in new if T[p]['cut_runs_top'])}
    isl = {th: [p for p in new if T[p][f'islands_a{th}']] for th in (64, 128)}
    rows['L1 islands (new poses)'] = {'a64_poses': [lab(p) for p in isl[64]],
                                      'a128_poses': [(lab(p), [(i['hires_px'], i['max_alpha_hires']) for i in T[p]['islands_a128']]) for p in isl[128]],
                                      'PASS': not isl[64] and not isl[128]}
    rows['G ground a>=64 (new poses)'] = {'max_px': round(max(T[p]['below_a64_rows'] for p in new) / SS, 4),
                                         'PASS': max(T[p]['below_a64_rows'] for p in new) / SS <= 0.40 + 1e-9}
    rows['L3 / CLIP / canvas edge (new poses)'] = {'hole_max_a128_px2': max(T[p]['hole_max_a128'] for p in new),
                                                  'clip_max_px2': max(T[p]['clip_px2'] for p in new),
                                                  'canvas_edge_poses': sum(1 for p in new if T[p]['canvas_edge'])}
    rows['L3 / CLIP / canvas edge (new poses)']['PASS'] = (rows['L3 / CLIP / canvas edge (new poses)']['hole_max_a128_px2'] <= 0.5
                                                         and rows['L3 / CLIP / canvas edge (new poses)']['clip_max_px2'] == 0
                                                         and rows['L3 / CLIP / canvas edge (new poses)']['canvas_edge_poses'] == 0)
    side = [p for p in new if PT[p]['skin'] == 'side']
    rows['A8 near reach (new side poses)'] = {'C_max': max((T[p].get('C_near', -99) for p in side), default=None),
                                             'exposed_max_px2': max((T[p].get('near_exposed_px2', 0) for p in side), default=None)}
    rows['tip P (new side poses)'] = {'max': max((T[p].get('tip_P') or 0 for p in side), default=None)}
    out = {'instrument': 'gateotty proof-r3b-verify tools (byte copies in proof-r3c/gvtools, PROVENANCE.json), run in place read-only by rigotty',
           'export_thief_md5': L.md5(L.EXPORT / 'thief' / 'thief-proof.json'), 'poses_rendered': len(poses), 'new_poses': len(new), 'rows': rows,
           'r3c_reference': 'proof-r3c/build/gv-rerun.json (the same instrument on the 282 r3c poses)'}
    L.jw(L.OUT / 'build' / 'gv-new.json', out)
    for k, v in rows.items():
        print('gv', k, v.get('PASS', ''), json.dumps({x: y for x, y in v.items() if x not in ('all', 'hidden_runs')})[:300])
    return out
