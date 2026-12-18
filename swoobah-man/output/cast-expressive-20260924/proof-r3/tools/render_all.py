"""PROOF ROUND 3 · every render the proof and the self-check need (one node process per batch, scratch only):
  ex_thief   EXPORT thief json, every pose, ASSERT mode (render_frames.mjs exits 4 if a pose's lowest alpha>=64 row is > 0.40 px below
             ground), per-slot coverage bits for every side pose              -> the R3 proof frames
  ex_cyan    EXPORT cyan json, every pose, bits (dome / eye / pupil / mouth masks), unit = cyan_px_per_rig from production-candidates.json
  rg_thief / rg_cyan   the SAME poses from rigs/ (a second copy of the files): must be byte-identical to ex_* (proof == export render)
  visor      side profile poses with every slot but the visor hidden (plateotty's E1 / E3 instrument)
  body       LA-identity pairs with the head slots hidden (the LA-off body identity, pixel check)
  r2         the R2 lanes from proof-r2's own files + its post-pass (render_r2_lanes.mjs, read-only)
  controls   ground must-fail (lift keys zeroed), shear must-fail (shearY 12 vs 0), L4 must-fail (the R2 cloak-R plate in the R3 rig)
usage: python render_all.py <tmp>
"""
import json, sys, subprocess, shutil, hashlib, copy
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
BUILD = PROOF / 'build'
E = PROOF / 'export'
TMP = Path(sys.argv[1])
UNIT_T = 12 * 45 / 55
CANVAS_T = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}
CANVAS_C = {'W': 100, 'H': 100, 'rx': 50, 'ry': 84}
HEAD_RE = '^[FSB]_(hood|hood-tip|visor|visor-clip)$'
VISOR_ONLY = '^(?!S_visor$|S_visor-clip$).*'


def jr(p): return json.loads(Path(p).read_text())


def md5b(p): return hashlib.md5(Path(p).read_bytes()).hexdigest()


def run(args):
    r = subprocess.run([str(a) for a in args], cwd=HERE)
    if r.returncode == 3:
        print('PAUSED (QUIET-BOX)'); raise SystemExit(3)
    if r.returncode == 4:
        print('GROUND ASSERT FAILED on the export json'); raise SystemExit(4)
    if r.returncode:
        raise SystemExit(f'{args} rc {r.returncode}')


def render(name, rig, json_path, images, poses, mode='render', bits=None, unit=UNIT_T, canvas=CANVAS_T, rest=None):
    job = {'name': name, 'rig': rig, 'json': str(json_path), 'images': str(images), 'unit': unit, 'SS': 12, 'canvas': canvas,
           'out': str(TMP / name), 'mode': mode, 'bits': bits if bits is not None else [], 'poses': poses, 'rest': rest or {}}
    (TMP / f'job_{name}.json').write_text(json.dumps(job))
    run(['node', HERE / 'render_frames.mjs', TMP / f'job_{name}.json'])
    return jr(TMP / name / 'stats.json')


def main():
    PT, PC = jr(BUILD / 'poses-thief.json'), jr(BUILD / 'poses-cyan.json')
    pc = jr(BUILD / 'production-candidates.json')
    cu = 12 * pc['cyan_px_per_rig']
    tl = jr(BUILD / 'timeline.json')
    # ---------------- export renders (the proof frames)
    tp = [{'pid': p, 'skin': m['skin']} for p, m in PT.items()]
    side = [p for p, m in PT.items() if m['skin'] == 'side']
    rest = jr(BUILD / 'rest-pids.json')
    render('ex_thief', 'thief', E / 'thief' / 'thief-proof.json', E / 'thief' / 'images', tp, mode='assert', bits=True,
           rest={{'F': 'front', 'S': 'side', 'B': 'back'}[v]: p for v, p in rest['thief'].items()})
    render('ex_cyan', 'cyan', E / 'cyan' / 'cyan-proof.json', E / 'cyan' / 'images', [{'pid': p, 'skin': m['skin']} for p, m in PC.items()],
           bits=True, unit=cu, canvas=CANVAS_C)
    import pickle
    ST = pickle.load(open(TMP / 'store.pkl', 'rb'))
    ill = jr(BUILD / 'illustration-poses.json')['cyan']
    if ill:                                          # face-card-only poses (not in the export): export doc + their animations, scratch
        render('il_cyan', 'cyan', TMP / 'cyan-illustration.json', E / 'cyan' / 'images', [{'pid': p, 'skin': ST['poses']['cyan'][p]['skin']} for p in ill],
               bits=True, unit=cu, canvas=CANVAS_C)
    # ---------------- second copy (rigs/) -> byte identity
    render('rg_thief', 'thief', PROOF / 'rigs' / 'thief' / 'thief-proof.json', PROOF / 'rigs' / 'thief' / 'images', tp)
    render('rg_cyan', 'cyan', PROOF / 'rigs' / 'cyan' / 'cyan-proof.json', PROOF / 'rigs' / 'cyan' / 'images',
           [{'pid': p, 'skin': m['skin']} for p, m in PC.items()], unit=cu, canvas=CANVAS_C)
    ident = {}
    for a, b, P in (('ex_thief', 'rg_thief', PT), ('ex_cyan', 'rg_cyan', PC)):
        bad = [p for p in P if md5b(TMP / a / f'{p}.png') != md5b(TMP / b / f'{p}.png')]
        ident[a] = {'poses': len(P), 'png_bytes_differ': bad, 'PASS': not bad}
    # ---------------- visor-only (side profile poses) and body-only (LA identity pairs)
    prof = [p for p in side if not any(v in ('hood-34-notip', 'visor-34') for v in PT[p]['att'].values())]
    render('visor', 'thief', E / 'thief' / 'thief-proof.json', E / 'thief' / 'images',
           [{'pid': p, 'skin': 'side', 'hideRe': VISOR_ONLY} for p in prof])
    pairs = set()
    for v in jr(BUILD / 'la-identity.json').values():
        for _, a, b in v['pairs']:
            pairs |= {a, b}
    render('body', 'thief', E / 'thief' / 'thief-proof.json', E / 'thief' / 'images',
           [{'pid': p, 'skin': PT[p]['skin'], 'hideRe': HEAD_RE} for p in sorted(pairs)])
    # ---------------- R2 lanes (proof-r2's own files and post-pass)
    (TMP / 'r2').mkdir(exist_ok=True)
    run(['node', HERE / 'render_r2_lanes.mjs', TMP / 'r2', 'thief', 'cyan'])
    # ---------------- controls
    doc = jr(E / 'thief' / 'thief-proof.json')
    ctl = {}
    cel7 = [r for r in tl['thief-main']['panels']['R3'] if r['state'].startswith('celebrate f7')][0]['pid']
    import write_rigs as WR, pickle
    st = pickle.load(open(TMP / 'store.pkl', 'rb'))
    si = {s['name']: i for i, s in enumerate(doc['slots'])}
    d2 = copy.deepcopy(doc)
    d2['animations'] = {'setup': {'bones': {}}, 'p_raw': WR.anim_entry(st['poses']['thief'][cel7], 'thief', si, 0.0, 0),
                        'p_ship': doc['animations']['p_' + cel7]}
    walk0 = [p for p, m in PT.items() if m['gen'] and m['gen'][0] == 'walk' and m['gen'][1] == 'S' and m['gen'][2] == 0 and m['gen'][3] is None][0]
    a12 = copy.deepcopy(doc['animations']['p_' + walk0]); a0 = copy.deepcopy(a12)
    a12['bones']['S_cloak-L']['shear'] = [{'time': 0, 'x': 0, 'y': 12}]
    a0['bones']['S_cloak-L']['shear'] = [{'time': 0, 'x': 0, 'y': 0}]
    d2['animations'].update({'p_shear12': a12, 'p_shear0': a0})
    (TMP / 'ctl_doc.json').write_text(json.dumps(d2))
    s = render('ctl', 'thief', TMP / 'ctl_doc.json', E / 'thief' / 'images',
               [{'pid': 'raw', 'skin': 'side'}, {'pid': 'ship', 'skin': 'side'}, {'pid': 'shear12', 'skin': 'side'}, {'pid': 'shear0', 'skin': 'side'}])
    from PIL import Image
    import numpy as np
    A12 = np.asarray(Image.open(TMP / 'ctl' / 'shear12.png')).astype(int); A0 = np.asarray(Image.open(TMP / 'ctl' / 'shear0.png')).astype(int)
    ctl['ground_must_fail'] = {'pose': cel7, 'state': 'celebrate f7 (side R)', 'raw_lift_keys_zeroed_below_a64': s['rec']['raw']['stats']['a64']['below'],
                               'raw_below_a128': s['rec']['raw']['stats']['a128']['below'], 'shipped_below_a64': s['rec']['ship']['stats']['a64']['below'],
                               'control_fails_as_required': s['rec']['raw']['stats']['a64']['below'] > 0.40}
    ctl['shear_must_fail'] = {'pose': walk0, 'px_differing_shearY12_vs_0': int((np.abs(A12 - A0).max(-1) > 8).sum()),
                              'renderer_honours_shear': bool((np.abs(A12 - A0).max(-1) > 8).sum() > 0)}
    l4img = TMP / 'l4img'
    if l4img.exists(): shutil.rmtree(l4img)
    shutil.copytree(E / 'thief' / 'images', l4img)
    shutil.copyfile(CAST / 'proof-r2' / 'rigs' / 'thief' / 'images' / 'side' / 'cloak-R.png', l4img / 'side' / 'cloak-R.png')
    main_side = sorted({r['pid'] for r in tl['thief-main']['panels']['R3'] if r['view'] == 'S'})
    render('l4', 'thief', E / 'thief' / 'thief-proof.json', l4img, [{'pid': p, 'skin': 'side'} for p in main_side])
    ctl['l4_poses'] = main_side
    (BUILD / 'render-identity.json').write_text(json.dumps({'export_vs_rigs_png_bytes': ident, 'controls': ctl}, indent=1))
    print(json.dumps(ident), json.dumps({k: v for k, v in ctl.items() if k != 'l4_poses'}))


if __name__ == '__main__':
    main()
