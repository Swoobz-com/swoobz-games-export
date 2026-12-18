"""PROOF ROUND 3c · gateotty's OWN r3b instrument on the r3c export (the verifier's instrument, run by the maker; gateotty still re-runs its own).
1. sync: byte copies of proof-r3b-verify/tools/{render_r3bv.mjs, probe_r3b.mjs, vlib.py, a7_variants.py} into proof-r3c/gvtools/ (same depth under
   the cast folder, so their relative imports resolve unchanged) + thief_metrics_r3b.py with ONE token relabelled ('proof-r3b' -> 'proof-r3c': the
   rest-pids file it reads). md5 of every source and copy -> gvtools/PROVENANCE.json. proof-r3b-verify is only read.
2. render: a scratch COPY of export/thief (md5 asserted) through render_r3bv.mjs exactly as gateotty's jobs_r3b.py 'thief-ex' job (canvas 140 x 128
   game px, root 70,108, SS 12, unit 12*45/55, R9 visibility = rest + all 27 idle frames per view, both readings).
3. measure: thief_metrics_r3b.py per pose; a7_variants.py (v1 = gateotty's A7 neck: E grown 4-conn by 1 hi-res px; v4 = base of the exposed part);
   L2 COMP runs (gateotty's flag bit 8, its straight-run test) + the R11 rim contrast of every flagged run (plateotty rim4c.py construction, k = 5,
   on gateotty's 12x composite).
-> build/gv-rerun.json (full run) or build/gv-sweep-<ease>.json (--sweep <ease>, side poses only).
usage: python gv_run.py <scratch> [--sweep <ease>]"""
import json, sys, shutil, hashlib, subprocess, re, collections
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
BUILD = PROOF / 'build'
GVS = CAST / 'proof-r3b-verify' / 'tools'
GVT = PROOF / 'gvtools'
QUIET = CAST.parent / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt'
TMP = Path(sys.argv[1])
SWEEP = sys.argv[sys.argv.index('--sweep') + 1] if '--sweep' in sys.argv else None
SS = 12
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()


def quiet():
    if QUIET.exists():
        print('PAUSED: QUIET-BOX-CONFIRMED.txt present'); raise SystemExit(3)


def run(args):
    quiet()
    r = subprocess.run([str(a) for a in args])
    if r.returncode:
        raise SystemExit(r.returncode)


def sync():
    GVT.mkdir(exist_ok=True)
    prov = {'source_dir': 'proof-r3b-verify/tools (read-only)', 'files': {}}
    for f in ('render_r3bv.mjs', 'probe_r3b.mjs', 'vlib.py', 'a7_variants.py'):
        shutil.copyfile(GVS / f, GVT / f); assert md5(GVS / f) == md5(GVT / f)
        prov['files'][f] = {'source_md5': md5(GVS / f), 'copy_md5': md5(GVT / f), 'relabel': None}
    s = (GVS / 'thief_metrics_r3b.py').read_text(encoding='utf-8')
    assert s.count("'proof-r3b'") == 1
    (GVT / 'thief_metrics_r3b.py').write_text(s.replace("'proof-r3b'", "'proof-r3c'"), encoding='utf-8')
    prov['files']['thief_metrics_r3b.py'] = {'source_md5': md5(GVS / 'thief_metrics_r3b.py'), 'copy_md5': md5(GVT / 'thief_metrics_r3b.py'),
                                             'relabel': "1 token: 'proof-r3b' -> 'proof-r3c' (the build/rest-pids.json it reads)"}
    (GVT / 'PROVENANCE.json').write_text(json.dumps(prov, indent=1))


def rim_contrast(D, p, ys, xs, slot, k=5):
    """plateotty rim4c.py construction (reproduces gateotty's sleeve_edge.json), on gateotty's composite; run px given directly."""
    img = D.rgba(p).astype(float); L = 0.299 * img[..., 0] + 0.587 * img[..., 1] + 0.114 * img[..., 2]
    mk = img[..., 3] >= 128; top = D.bits(p)[2]; st = top == D.sidx[slot]
    edge = mk & ~ndi.binary_erosion(mk) & st
    run = np.zeros(mk.shape, bool); run[ys, xs] = True
    depth = ndi.distance_transform_edt(mk)
    band = st & mk & (depth >= k) & (depth < k + 1); by, bx = np.nonzero(band)
    vals = {'run': [], 'rest': []}
    for y, x in zip(*np.nonzero(edge)):
        r = k + 3; sel = (np.abs(by - y) <= r) & (np.abs(bx - x) <= r); sel &= (by - y) ** 2 + (bx - x) ** 2 <= r * r
        if sel.any():
            vals['run' if run[y, x] else 'rest'].append(L[y, x] - float(np.median(L[by[sel], bx[sel]])))
    return {g: [round(float(np.mean(v)), 1), round(float(np.median(v)), 1), len(v)] if v else None for g, v in vals.items()}


def main():
    sync()
    S = TMP / 'gv'
    if S.exists(): shutil.rmtree(S)
    src = S / 'src' / 'thief'; shutil.copytree(PROOF / 'export' / 'thief', src)
    for f in (PROOF / 'export' / 'thief').rglob('*'):
        if f.is_file(): assert md5(f) == md5(src / f.relative_to(PROOF / 'export' / 'thief')), f
    PT = json.loads((BUILD / 'poses-thief.json').read_text()); REST = json.loads((BUILD / 'rest-pids.json').read_text())
    TL = json.loads((BUILD / 'timeline.json').read_text())
    dt = json.loads((src / 'thief-proof.json').read_text())
    tp = [n[2:] for n in dt['animations'] if n.startswith('p_')]
    SK = {'F': 'front', 'S': 'side', 'B': 'back'}
    skin = {p: PT[p]['skin'] for p in tp}
    vis = {SK[v]: [REST['thief'][v]] + REST['thief_idle_all'][v] for v in 'FSB'}
    poses = [p for p in tp if (skin[p] == 'side' or not SWEEP)]
    if SWEEP:
        vis = {'side': vis['side']}
    job = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=12 * 45 / 55, SS=12,
               canvas={'W': 140, 'H': 128, 'rx': 70, 'ry': 108}, out=str(S / 'r' / 'thief-ex'), vis=vis, bits=True,
               poses=[{'pid': p, 'skin': skin[p]} for p in poses])
    (S / 'jobs').mkdir(parents=True); (S / 'jobs' / 'thief-ex.json').write_text(json.dumps(job))
    run(['node', GVT / 'render_r3bv.mjs', S / 'jobs' / 'thief-ex.json'])
    run([sys.executable, GVT / 'thief_metrics_r3b.py', S / 'r' / 'thief-ex', S / 'tm_ex.json', src / 'thief-proof.json'])
    run([sys.executable, GVT / 'a7_variants.py', S, S / 'a7.json'])
    T = json.loads((S / 'tm_ex.json').read_text()); A7 = json.loads((S / 'a7.json').read_text())
    state = collections.defaultdict(list)
    for ln, v in TL.items():
        for pn, fr in v['panels'].items():
            if pn.startswith('R3c'):
                for r in fr:
                    if r['rig'] == 'thief' and r['state'] not in state[r['pid']]:
                        state[r['pid']].append(r['state'])
    lab = lambda p: (state[p][0] if state[p] else (f'export-only {PT[p]["gen"]}' if PT[p]['gen'] else 'export-only')) + f' ({p})'
    rows = {}
    # A7 (gateotty rule: one run >= 3.0 on v1; plus the base v4)
    a7 = {p: {'labels': state[p][:3], 'C': v['C'], 'exposed_px2': v['exposed_px2'], 'neck_v1': [r[0] for r in v['v1']], 'base_v4': [r[0] for r in v['v4']],
              'maker_r3b_v2': [r[0] for r in v['v2']]} for p, v in A7.items()}
    ok = lambda r: len(r) == 1 and r[0] >= 3.0
    fails = {lab(p): v for p, v in a7.items() if not (ok(v['neck_v1']) and ok(v['base_v4']))}
    turn = {}
    for p in poses:
        for st in state[p]:
            if re.search(r'turn f[0-5]\b', st) and skin[p] == 'side':
                t = T[p]; turn[f'{st} ({p})'] = {'C_near': t.get('C_near'), 'near_exposed_px2': t.get('near_exposed_px2'),
                                                 'A7_neck_v1': a7.get(p, {}).get('neck_v1', []), 'A7_base_v4': a7.get(p, {}).get('base_v4', [])}
    rows['A7 (gateotty method, every side pose)'] = {'poses_exposed': len(a7), 'fails': fails,
                                                     'min_neck_v1': min((min(v['neck_v1']) for v in a7.values() if v['neck_v1']), default=None),
                                                     'min_base_v4': min((min(v['base_v4']) for v in a7.values() if v['base_v4']), default=None),
                                                     'PASS': not fails}
    rows['A7 turn f2 / f3 / f4 side poses'] = dict(sorted(turn.items()))
    walk = {PT[p]['gen'][2]: p for p in tp if PT[p]['gen'] and PT[p]['gen'][0] == 'walk' and PT[p]['gen'][1] == 'S' and PT[p]['gen'][3] is None}
    a1 = {w: T[walk[w]]['C_near'] for w in (14, 15, 0, 1, 2)}
    rows['A1 near peak clearance C, walk wf14-wf2 (gateotty C_near)'] = {'per_wf': a1, 'max': max(a1.values()), 'margin_vs_2.0': round(max(a1.values()) - 2.0, 4),
                                                                         'PASS': max(a1.values()) >= 2.0}
    if not SWEEP:
        from importlib import util
        spec = util.spec_from_file_location('vlib', GVT / 'vlib.py'); vl = util.module_from_spec(spec); spec.loader.exec_module(vl)
        D = vl.RD(S / 'r' / 'thief-ex')
        l2 = []
        for p, m in T.items():
            if not m['cut_runs_comp']:
                continue
            a = D.alpha(p); b128, b64, top, fl = D.bits(p); mk = a >= 128
            outl = mk & ~ndi.binary_erosion(mk) & ((fl & 8) > 0)
            sw = [D.sidx[s] for s in m['swapped_excluded'] if s in D.sidx]
            if sw: outl &= ~np.isin(top, sw)
            lb, n = ndi.label(outl, structure=np.ones((3, 3)))
            for i in range(1, n + 1):
                ys, xs = np.nonzero(lb == i)
                if len(xs) < 2 * SS: continue
                Q = np.stack([xs, ys], 1).astype(float); Q -= Q.mean(0); u, sv, vt = np.linalg.svd(Q, full_matrices=False)
                ext = np.ptp(Q @ vt[0]) / SS; rms = sv[1] / np.sqrt(len(Q)) / SS
                if ext >= 2.0 and rms <= 1.0 / SS:
                    t = top[ys, xs]; t = t[t >= 0]; slot = D.slots[int(np.bincount(t).argmax())]
                    rc = rim_contrast(D, p, ys, xs, slot)
                    d = round(rc['run'][1] - rc['rest'][1], 1) if rc['run'] and rc['rest'] else None
                    l2.append({'pose': lab(p), 'slot': slot, 'extent_px': round(float(ext), 3), 'hires_px': int(len(xs)), 'rim_run': rc['run'],
                               'rim_rest_of_slot_outline': rc['rest'], 'median_delta': d,
                               'class': 'PAINTED OUTLINE' if d is not None and abs(d) <= 10 else 'CUT'})
        rows['L2 COMP reading (R9) + R11 rim, every export pose'] = {'hidden_runs': l2, 'cuts': [r for r in l2 if r['class'] == 'CUT'],
                                                                     'PASS': not [r for r in l2 if r['class'] == 'CUT']}
        rows['L2 TOP reading (reported, withdrawn as R9 by gateotty)'] = {'poses_with_runs': sum(1 for m in T.values() if m['cut_runs_top'])}
        isl = {th: [p for p, m in T.items() if m[f'islands_a{th}']] for th in (64, 128)}
        rows['L1 islands (every export pose)'] = {'a64_poses': len(isl[64]), 'a128_poses': [(lab(p), [(i['hires_px'], i['max_alpha_hires']) for i in T[p]['islands_a128']])
                                                                                             for p in isl[128]]}
        rows['G ground a>=64 (every export pose)'] = {'max_px': round(max(m['below_a64_rows'] for m in T.values()) / SS, 4)}
        rows['L3 / CLIP / canvas edge'] = {'hole_max_a128_px2': max(m['hole_max_a128'] for m in T.values()), 'clip_max_px2': max(m['clip_px2'] for m in T.values()),
                                           'canvas_edge_poses': sum(1 for m in T.values() if m['canvas_edge'])}
        side = [p for p in tp if skin[p] == 'side']
        rows['A8 near reach'] = {'C_max': max(T[p].get('C_near', -99) for p in side), 'exposed_max_px2': max(T[p].get('near_exposed_px2', 0) for p in side)}
        rows['A5 / A6'] = {'root_cover_min': min(T[p]['A5_root_cover'] for p in side if T[p].get('A5_root_cover') is not None),
                           'covered_share_min': min(T[p]['A6_covered_share'] for p in side if 'A6_covered_share' in T[p])}
    out = {'instrument': 'gateotty proof-r3b-verify tools (byte copies in proof-r3c/gvtools, PROVENANCE.json); run by rigotty on the r3c export',
           'export_thief_md5': md5(PROOF / 'export' / 'thief' / 'thief-proof.json'), 'poses_rendered': len(poses), 'sweep_ease_deg': SWEEP, 'rows': rows}
    (BUILD / (f'gv-sweep-{SWEEP}.json' if SWEEP else 'gv-rerun.json')).write_text(json.dumps(out, indent=1))
    print(json.dumps({k: v for k, v in rows.items() if 'turn' in k or 'A1' in k or 'A7 (' in k}, indent=1)[:4000])


if __name__ == '__main__':
    main()
