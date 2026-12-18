"""PROOF ROUND 3c · = proof-r3b rebuild.py + (export) the cyan rig COPIED from proof-r3b/export/cyan (read-only) and md5-asserted, after
recording whether the regenerated cyan already equals it; (gv) gateotty's own r3b instrument (byte copies in gvtools/) on the r3c export;
(diff) the export diff vs proof-r3b -> build/diff-vs-r3b.json.
PROOF ROUND 3b · the whole build, ONE script end to end (the r3 stages + the R3b changes live in the stage scripts; after the finally the
run record goes to build/rebuild-run.json and BUILD-LOG.txt is regenerated with it).
PROOF ROUND 3 · the whole build, from the plates to PROOF.html, $0. Scratch lives OUTSIDE OneDrive and is deleted in a finally.
Stages (python rebuild.py <scratch> [--keep] [--only a,b,...]):
  rigs    build_rigs.py -> script_r3.py -> write_rigs.py            (structure, timelines, pose store, raw json)
  ground  THE GROUND SOLVER (spec v4 §1.5), in the build, never in the renderer:
            (c) rest baseline: idle f0 F / S / B raw -> smallest uniform setup lift (1/12 px rows, cap 3 rows = 0.25 px)
            (a') L_walk: the 16 plain side-walk frames raw -> ONE body lift for all of them
            (b) every thief pose raw -> body lift in rows (cap 14 rows <= 1.5 rig units), step twins get the larger lift of the pair,
                then cloak rotation (and drape) x 0.85^m where the cap is not enough; all written into the p_ keys (write_rigs.py)
          -> build/ground-baseline.json, ground-walk.json, ground-solve.json, ground-raw.json
  export  copy rigs -> export/ (the production candidates), MANIFEST.md + build/production-candidates.json (md5s, cyan unit)
  render  render_frames.mjs on the EXPORT json in ASSERT mode (exit 4 = a pose needs correction), the same poses from rigs/ for the
          byte-identity assert, visor-only + body-only diagnostic renders, cyan pin + cyan, the R2 lanes (render_r2_lanes.mjs), controls
  measure measure.py -> build/selfcheck.json
  media   compose.py (R2 | R3 videos + strips + focus clips), facecard.py, make_html.py, check_page.cjs
QUIET-BOX: every stage checks output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt and stops with PAUSED (exit 3).
"""
import json, sys, subprocess, shutil, hashlib, os
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
BUILD = PROOF / 'build'
QUIET = CAST.parent / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt'
UNIT_T = 12 * 45 / 55
CANVAS_T = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}
CANVAS_C = {'W': 100, 'H': 100, 'rx': 50, 'ry': 84}
ROW_CAP = 14                                   # 14 rows = 1.167 game px = 1.426 rig units <= the 1.5-unit cap
BASE_CAP = 3                                   # 3 rows = 0.25 game px (§1.5 c)
TARGET_ROWS = 4                                # <= 4 rows = 0.333 game px (rule G on the 1/12 grid)


def quiet():
    if QUIET.exists():
        print('PAUSED: QUIET-BOX-CONFIRMED.txt present (S45 has priority)')
        raise SystemExit(3)


def sh(*args):
    quiet()
    r = subprocess.run([str(a) for a in args], cwd=HERE)
    if r.returncode == 3:
        print('PAUSED (QUIET-BOX)'); raise SystemExit(3)
    if r.returncode:
        raise SystemExit(f'{args} -> rc {r.returncode}')


def py(*a): sh(sys.executable, *a)


def node(*a): sh('node', *a)


def jr(p): return json.loads(Path(p).read_text())


def jw(p, o): Path(p).write_text(json.dumps(o, indent=1))


def md5(p): return hashlib.md5(Path(p).read_bytes()).hexdigest()


def render(tmp, name, rig, json_path, images, poses, mode='render', bits=None, unit=None, canvas=None):
    job = {'name': name, 'rig': rig, 'json': str(json_path), 'images': str(images), 'unit': unit or UNIT_T, 'SS': 12,
           'canvas': canvas or CANVAS_T, 'out': str(tmp / name), 'mode': mode, 'bits': bits if bits is not None else [], 'poses': poses}
    jp = tmp / f'job_{name}.json'; jw(jp, job)
    node(HERE / 'render_frames.mjs', jp)
    return jr(tmp / name / 'stats.json')


def thief_poses():
    return jr(BUILD / 'poses-thief.json')


# ------------------------------------------------------------------------------------------------ stages
def st_rigs(tmp):
    for f in ('ground-baseline.json', 'ground-walk.json', 'ground-solve.json'):
        (BUILD / f).unlink(missing_ok=True)
    node(HERE / 'board_geom.cjs', tmp / 'board_geom.json')
    py('build_rigs.py')
    py('script_r3.py', tmp)
    py('write_rigs.py', tmp)


def st_ground(tmp):
    rj, img = PROOF / 'rigs' / 'thief' / 'thief-proof.json', PROOF / 'rigs' / 'thief' / 'images'
    rest = jr(BUILD / 'rest-pids.json')['thief_idle_f0']
    # (c) rest baseline
    s = render(tmp, 'g_rest', 'thief', rj, img, [{'pid': p, 'skin': {'F': 'front', 'S': 'side', 'B': 'back'}[v]} for v, p in rest.items()])
    rows = {v: s['rec'][p]['stats']['a64']['below_rows'] for v, p in rest.items()}
    need0 = max(0, max(rows.values()) - TARGET_ROWS)
    need = need0 if need0 <= BASE_CAP else 0
    jw(BUILD / 'ground-baseline.json', {'setup_lift_rig': need * (1 / 12) * 55 / 45, 'setup_lift_rows': need, 'setup_lift_game_px': round(need / 12, 4),
                                       'rest_idle_f0_rows_below_before': rows, 'rows_needed_for_every_rest': need0,
                                       'applied': need0 <= BASE_CAP,
                                       'note': None if need0 <= BASE_CAP else f'(c) has no solution inside its 0.25 px cap ({need0} rows needed; the raw F / B idle '
                                               f'f0 sink {rows["F"] / 12:.3f} / {rows["B"] / 12:.3f} px): no uniform setup lift is written (it would float the side '
                                               'rest), and every idle pose gets its own (b) lift key instead',
                                       'rule': 'smallest uniform setup lift (1/12 px steps, cap 0.25 px) bringing every idle f0 (F / S / B) to <= 4 rows '
                                               '(0.333 px) at alpha >= 64; spec v4 §1.5 (c)'})
    py('build_rigs.py'); py('write_rigs.py', tmp)
    # (a') L_walk
    P = thief_poses()
    walk = {m['gen'][2]: pid for pid, m in P.items() if m['gen'] and m['gen'][0] == 'walk' and m['gen'][1] == 'S' and m['gen'][3] is None}
    assert sorted(walk) == list(range(16)), sorted(walk)
    s = render(tmp, 'g_walk', 'thief', rj, img, [{'pid': walk[w], 'skin': 'side'} for w in range(16)])
    wrows = [s['rec'][walk[w]]['stats']['a64']['below_rows'] for w in range(16)]
    L = max(0, max(wrows) - TARGET_ROWS)
    jw(BUILD / 'ground-walk.json', {'L_walk_rows': L, 'L_walk_game_px': round(L / 12, 4), 'L_walk_rig': L * (1 / 12) * 55 / 45,
                                   'raw_rows_below_per_wf': wrows, 'rule': 'ONE body t y lift for all 16 side-walk frames (and every pose sampling them), '
                                   'the smallest that brings the lean to rule G; spec v4 §1.5 (a\')'})
    py('write_rigs.py', tmp)
    # (b) every thief pose
    s = render(tmp, 'g_all', 'thief', rj, img, [{'pid': p, 'skin': m['skin']} for p, m in P.items()])
    rows = {p: s['rec'][p]['stats']['a64']['below_rows'] for p in P}
    need = {p: max(0, r - TARGET_ROWS) for p, r in rows.items()}
    for p, m in P.items():                                           # step twins: the larger lift of the pair (R2-D4 principle)
        if m['twin']:
            need[p] = max(need[p], need.get(m['twin'], 0))
    lift = {p: min(n, ROW_CAP) for p, n in need.items()}
    still = [p for p in P if rows[p] - lift[p] > TARGET_ROWS]
    msel = {p: 0 for p in P}
    if still:
        var = {p: [[f'm{m}', lift[p], m, True] for m in range(1, 13)] for p in still}
        jw(tmp / 'variants.json', var)
        py('write_rigs.py', tmp, '--doc', tmp / 'solve_doc.json', '--variants', tmp / 'variants.json')
        s2 = render(tmp, 'g_var', 'thief', tmp / 'solve_doc.json', img,
                    [{'pid': p, 'skin': P[p]['skin'], 'anim': f'p_{p}__m{m}', 'key': f'{p}__m{m}'} for p in still for m in range(1, 13)])
        for p in still:
            ok = [m for m in range(1, 13) if s2['rec'][f'{p}__m{m}']['stats']['a64']['below_rows'] <= TARGET_ROWS]
            assert ok, f'pose {p} cannot reach rule G with lift {lift[p]} rows and cloak x0.85^12'
            msel[p] = ok[0]
        for p, m in P.items():                                       # twins share the stronger cloak reduction
            if m['twin']:
                msel[p] = max(msel[p], msel.get(m['twin'], 0))
    solve = {p: {'lift_rows': lift[p], 'm': msel[p]} for p in P if lift[p] or msel[p]}
    jw(BUILD / 'ground-solve.json', {'rule': '(b) per pose: body t y lift in 1/12 game px rows (cap 14 rows <= 1.5 rig units), then cloak rotation x 0.85^m; '
                                             'step twins (wf / wf+8, stop (c) W1/W3, W2/W4) get the larger lift and m of the pair; spec v4 §1.5 (b)',
                                     'target_rows_a64': TARGET_ROWS, 'poses': solve})
    raw = {p: {'skin': P[p]['skin'], 'ground_kind': P[p]['ground'], 'raw_rows_below_a64_after_baseline_and_Lwalk': rows[p],
               'raw_below_a64_game_px': s['rec'][p]['stats']['a64']['below'], 'raw_below_a128_game_px': s['rec'][p]['stats']['a128']['below'],
               'keyed_lift_rows': lift[p], 'keyed_lift_game_px': round(lift[p] / 12, 4), 'cloak_scale': round(0.85 ** msel[p], 5), 'm': msel[p]} for p in P}
    jw(BUILD / 'ground-raw.json', raw)
    py('write_rigs.py', tmp)
    print('ground: baseline rows', jr(BUILD / 'ground-baseline.json')['setup_lift_rows'], 'L_walk rows', L, 'lifted poses',
          sum(1 for v in solve.values() if v['lift_rows']), 'cloak-reduced', sum(1 for v in solve.values() if v['m']))


def st_export(tmp):
    E = PROOF / 'export'
    if E.exists():
        shutil.rmtree(E)
    for rig in ('thief', 'cyan'):
        (E / rig).mkdir(parents=True)
        shutil.copyfile(PROOF / 'rigs' / rig / f'{rig}-proof.json', E / rig / f'{rig}-proof.json')
        shutil.copytree(PROOF / 'rigs' / rig / 'images', E / rig / 'images')
    # R3c: the cyan rig stays byte-identical to r3b: compare the regenerated copy, then COPY r3b's export over rigs/ and export/ and assert
    R3B_C = CAST / 'proof-r3b' / 'export' / 'cyan'
    regen = {f.relative_to(E / 'cyan').as_posix(): md5(f) for f in (E / 'cyan').rglob('*') if f.is_file()}
    ref = {f.relative_to(R3B_C).as_posix(): md5(f) for f in R3B_C.rglob('*') if f.is_file()}
    for dst in (E / 'cyan', PROOF / 'rigs' / 'cyan'):
        shutil.copyfile(R3B_C / 'cyan-proof.json', dst / 'cyan-proof.json')
        if (dst / 'images').exists():
            shutil.rmtree(dst / 'images')
        shutil.copytree(R3B_C / 'images', dst / 'images')
    now = {f.relative_to(E / 'cyan').as_posix(): md5(f) for f in (E / 'cyan').rglob('*') if f.is_file()}
    assert now == ref and now['cyan-proof.json'] == '59a8409b4edd5381ed200c85be523181', 'cyan copy differs from proof-r3b'
    jw(BUILD / 'cyan-identity.json', {'rule': 'the cyan rig is byte-identical to proof-r3b/export/cyan (copied, read-only source)',
                                     'files': len(ref), 'cyan_json_md5': now['cyan-proof.json'], 'export_equals_r3b': now == ref,
                                     'regenerated_equals_r3b_before_copy': regen == ref,
                                     'regenerated_diff': sorted(k for k in set(regen) | set(ref) if regen.get(k) != ref.get(k))})
    py('export_manifest.py', tmp)


def st_gv(tmp):
    py('gv_run.py', tmp)


def st_render(tmp):
    py('render_all.py', tmp)


def st_measure(tmp):
    py('measure.py', tmp)


def st_media(tmp):
    py('compose.py', tmp)
    py('focus.py', tmp)
    py('facecard.py', tmp)
    py('deviations.py')
    py('diff_r3b.py')
    py('make_html.py')
    node(HERE / 'check_page.cjs')
    py('build_log.py')


STAGES = [('rigs', st_rigs), ('ground', st_ground), ('export', st_export), ('render', st_render), ('measure', st_measure), ('gv', st_gv),
          ('media', st_media)]

if __name__ == '__main__':
    tmp = Path(sys.argv[1]); tmp.mkdir(parents=True, exist_ok=True)
    only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else [s for s, _ in STAGES]
    keep = '--keep' in sys.argv
    import time
    t0 = time.time(); started = time.strftime('%Y-%m-%d %H:%M:%S'); code = 'exception'
    try:
        for name, fn in STAGES:
            if name in only:
                quiet(); print('==== stage', name, flush=True); fn(tmp)
        code = 0
    except SystemExit as e:
        code = e.code; raise
    finally:
        if not keep:
            shutil.rmtree(tmp, ignore_errors=True); print('scratch deleted:', tmp)
        jw(BUILD / 'rebuild-run.json', {'started': started, 'finished': time.strftime('%Y-%m-%d %H:%M:%S'), 'minutes': round((time.time() - t0) / 60, 1),
                                         'stages': only, 'exit': code, 'tmp': str(tmp), 'tmp_deleted': (not keep) and not tmp.exists(),
                                         'command': 'python tools/rebuild.py ' + ' '.join(sys.argv[1:])})
        if code == 0 and 'media' in only:
            subprocess.run([sys.executable, str(HERE / 'build_log.py')], cwd=HERE)
