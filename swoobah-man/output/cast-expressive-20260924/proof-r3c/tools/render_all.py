"""PROOF ROUND 3b · = proof-r3 render_all.py with: the ex_thief visibility set = rest + every idle frame of the view (ruling R9); the rigs/
copy render is replaced by a DETERMINISM check (a sample of export poses re-rendered in a second process from a second byte copy of export/ in
scratch); lane keys R3b.
Round-3 header follows.
PROOF ROUND 3 · every render the proof and the self-check need (one node process per batch, scratch only):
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
           rest={{'F': 'front', 'S': 'side', 'B': 'back'}[v]: [p] + rest['thief_idle_all'][v] for v, p in rest['thief'].items()})
    render('ex_cyan', 'cyan', E / 'cyan' / 'cyan-proof.json', E / 'cyan' / 'images', [{'pid': p, 'skin': m['skin']} for p, m in PC.items()],
           bits=True, unit=cu, canvas=CANVAS_C)
    import pickle
    ST = pickle.load(open(TMP / 'store.pkl', 'rb'))
    ill = jr(BUILD / 'illustration-poses.json')['cyan']
    if ill:                                          # face-card-only poses (not in the export): export doc + their animations, scratch
        render('il_cyan', 'cyan', TMP / 'cyan-illustration.json', E / 'cyan' / 'images', [{'pid': p, 'skin': ST['poses']['cyan'][p]['skin']} for p in ill],
               bits=True, unit=cu, canvas=CANVAS_C)
    # ---------------- determinism (R8): a second byte copy of export/ in scratch, a second node process, every 7th pose -> PNG bytes
    ecopy = TMP / 'export_copy'
    if ecopy.exists(): shutil.rmtree(ecopy)
    shutil.copytree(E, ecopy)
    st = sorted(PT)[::7]; sc = sorted(PC)[::7]
    render('dt_thief', 'thief', ecopy / 'thief' / 'thief-proof.json', ecopy / 'thief' / 'images', [{'pid': p, 'skin': PT[p]['skin']} for p in st])
    render('dt_cyan', 'cyan', ecopy / 'cyan' / 'cyan-proof.json', ecopy / 'cyan' / 'images', [{'pid': p, 'skin': PC[p]['skin']} for p in sc],
           unit=cu, canvas=CANVAS_C)
    ident = {}
    for a, b, P in (('ex_thief', 'dt_thief', st), ('ex_cyan', 'dt_cyan', sc)):
        bad = [p for p in P if md5b(TMP / a / f'{p}.png') != md5b(TMP / b / f'{p}.png')]
        ident[a] = {'poses': len(P), 'of': len(PT) if a == 'ex_thief' else len(PC), 'png_bytes_differ': bad, 'PASS': not bad,
                    'what': 'same renderer, second process, second byte copy of export/: determinism only (NOT a cross-renderer tolerance)'}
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
    cel7 = [r for r in tl['thief-main']['panels']['R3c'] if r['state'].startswith('celebrate f7')][0]['pid']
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
    main_side = sorted({r['pid'] for r in tl['thief-main']['panels']['R3c'] if r['view'] == 'S'})
    render('l4', 'thief', E / 'thief' / 'thief-proof.json', l4img, [{'pid': p, 'skin': 'side'} for p in main_side])
    ctl['l4_poses'] = main_side
    ctl.update(cyan_controls(cu))
    ctl['repair_spots'] = r3_spots()
    (BUILD / 'render-identity.json').write_text(json.dumps({'export_determinism_png_bytes': ident, 'controls': ctl}, indent=1))


def r3_spots():
    """the repair sheet's round-3 column: the round-3 poses of spots.py rendered from proof-r3/export (READ-ONLY; same renderer, bits, rest = r3's
    own rest poses = r3's hidden-at-rest construction)."""
    import spots
    sp = spots.resolve()
    r3 = CAST / 'proof-r3'
    rest3 = jr(r3 / 'build' / 'rest-pids.json')['thief']
    render('r3ref', 'thief', r3 / 'export' / 'thief' / 'thief-proof.json', r3 / 'export' / 'thief' / 'images',
           [{'pid': x['r3'], 'skin': x['skin']} for x in sp], bits=True, rest={{'F': 'front', 'S': 'side', 'B': 'back'}[v]: p for v, p in rest3.items()})
    return sp


def cyan_controls(cu):
    """R3c cyan renders (scratch docs = the export cyan doc + extra animations; never written to export/):
      cy_ctl  (export images): r5ctl_<n> = the side taunt f21-f33 with the R5 key removed (eye_in 0) -> the C-eye must-fail control;
      cy_v3   (export images with the plates-v3 grin swapped back in): g_front_110 = perk f18 as exported (1.10) = the R3 grin;
              g_front_100 = perk f18 at mouth scale 1.00 = the R2 grin; g_side_r2 = side taunt f27 with the R2 keys (eye_in 0) = the R2 side grin."""
    import anim as A, anim_r3 as R, write_rigs as WR
    doc = jr(E / 'cyan' / 'cyan-proof.json')
    si = {s_['name']: i for i, s_ in enumerate(doc['slots'])}
    face = jr(BUILD / 'face-card-poses.json')['cyan']
    pg = next(f['pid'] for f in face if f['label'].startswith('cyan front') and 'perk grin' in f['label'])

    def rec(ch, att):
        return {'skin': 'side', 'ch': {b_: [round(v, 4) for v in c] for b_, c in sorted(ch.items())}, 'draw': [], 'deform': None, 'att': att}
    keep = R.CYAN_SIDE_TAUNT_EYE_IN
    R.CYAN_SIDE_TAUNT_EYE_IN = 0.0
    try:
        an = {'setup': {'bones': {}}}
        for n in range(21, 34):
            ch, att = R.with_mouth(R.cyan_taunt(n, 'S'), 'S', 'taunt', n)
            an[f'p_r5ctl_{n}'] = WR.anim_entry(rec(ch, att), 'cyan', si, idle=A.IDLE)
        ch, att = R.with_mouth(R.cyan_taunt(27, 'S'), 'S', 'taunt', 27)
        side_r2 = WR.anim_entry(rec(ch, att), 'cyan', si, idle=A.IDLE)
    finally:
        R.CYAN_SIDE_TAUNT_EYE_IN = keep
    d1 = dict(doc); d1['animations'] = an
    (TMP / 'cy_ctl.json').write_text(json.dumps(d1))
    render('cy_ctl', 'cyan', TMP / 'cy_ctl.json', E / 'cyan' / 'images', [{'pid': f'r5ctl_{n}', 'skin': 'side'} for n in range(21, 34)],
           bits=True, unit=cu, canvas=CANVAS_C)
    a110 = copy.deepcopy(doc['animations']['p_' + pg]); a100 = copy.deepcopy(a110)
    a100['bones']['mouth']['scale'] = [{'time': 0, 'x': 1.0, 'y': 1.0}]
    d2 = dict(doc); d2['animations'] = {'setup': {'bones': {}}, 'p_g_front_110': a110, 'p_g_front_100': a100, 'p_g_side_r2': side_r2}
    (TMP / 'cy_v3.json').write_text(json.dumps(d2))
    img3 = TMP / 'cy_v3_images'
    if img3.exists(): shutil.rmtree(img3)
    shutil.copytree(E / 'cyan' / 'images', img3)
    for f in ('mouth-grin.png', 'mouth-grin-side.png'):
        shutil.copyfile(CAST / 'plates-v3' / 'cyan' / 'images' / f, img3 / f)
    render('cy_v3', 'cyan', TMP / 'cy_v3.json', img3, [{'pid': 'g_front_110', 'skin': 'front'}, {'pid': 'g_front_100', 'skin': 'front'},
                                                        {'pid': 'g_side_r2', 'skin': 'side'}], bits=True, unit=cu, canvas=CANVAS_C)
    return {'cyan_r5_control': [f'r5ctl_{n}' for n in range(21, 34)], 'cyan_v3_grin': {'perk_pid': pg, 'renders': ['g_front_110', 'g_front_100', 'g_side_r2'],
            'images': 'export images with plates-v3/cyan/images/mouth-grin(-side).png swapped back in (scratch only)'}}
    print(json.dumps(ident), json.dumps({k: v for k, v in ctl.items() if k != 'l4_poses'}))


if __name__ == '__main__':
    main()
