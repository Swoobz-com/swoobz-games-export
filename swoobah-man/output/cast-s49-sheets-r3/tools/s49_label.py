"""S49 r3: + the new-action cells (s49_actions: G7 / G8) and the D4 LA-F-L wf4 key. r2 header: S49 sheet bake r2 - stage 1: LABEL every pose of an EXPORT (r2: first the proof-r3c source -> build/coverage-r3c.json, used by the
completion stage; then the COMPLETED export -> build/coverage.json) and map it onto engine clips (rigotty, 2026-09-26).

Read-only use of the proof-r3c generator (tools/anim.py, anim_r3.py, script_r3.py: imported, never written, no .pyc). For every engine cell
the r3c design can play (clip x view x clip frame x walk frame x variant), the pose id is recomputed with the SAME function the proof used
(script_r3.tpose / cpose -> md5 of the pose record), then looked up in the export json. A cell whose pose id is NOT an animation of the export
cannot be baked from the export and is recorded as a GAP (the bake never invents a pose).

Outputs build/coverage.json:
  thief / cyan: {clip: {view: [{cell descriptor..., pid, in_export}]}}, plus export poses no enumeration explains (must be 0 or listed).
usage: python s49_label.py
"""
import sys, json, math, hashlib
from pathlib import Path
sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
SM = OUT.parents[1]
PROOF = SM / 'output' / 'cast-expressive-20260924' / 'proof-r3c'
sys.path.insert(0, str(PROOF / 'tools'))
_argv = sys.argv; sys.argv = [sys.argv[0]]           # script_r3 reads argv[1] as its scratch dir at import; give it none
import anim as A           # noqa: E402
import anim_r3 as R        # noqa: E402
import script_r3 as S      # noqa: E402
sys.argv = _argv
import s49_actions as X  # noqa: E402  (r3 new actions + D4; imports this module's A / R / S)

EXPORT_MD5 = {'thief': '06d90288ce0cf7aad10ff69a35c83571', 'cyan': '59a8409b4edd5381ed200c85be523181'}   # the proof-r3c SOURCE


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def export_anims(rig, export_dir=None, md5s=None):
    export_dir = Path(export_dir) if export_dir else PROOF / 'export'
    md5s = md5s or EXPORT_MD5
    p = export_dir / rig / f'{rig}-proof.json'
    assert md5(p) == md5s[rig], f'{rig} export md5 changed'
    return {a[2:] for a in json.loads(p.read_text())['animations'] if a.startswith('p_')}


LA_BY_VIEW = {'S': ['LA-S-cam', 'LA-S-up'], 'F': ['LA-F-L', 'LA-F-R', 'LA-F-U'], 'B': ['LA-B-L', 'LA-B-R']}


def thief_cells():
    """every cell the r3c thief design can play, in engine-clip terms. ground / gen exactly as script_r3.thief_sim."""
    tp = S.tpose
    C = {}
    def put(clip, view, cell):
        C.setdefault(clip, {}).setdefault(view, []).append(cell)
    for v in 'FSB':
        put('rest', v, {'n': 0, 'pid': S.STORE.add('thief', S.SKIN[v], {}, ground='none')})
        for n in range(27):
            put('idle', v, {'n': n, 'pid': tp(v, R.thief_idle(n, v), (), {}, 'lean')})
        for wf in range(16):
            put('move', v, {'wf': wf, 'pid': tp(v, R.thief_walk(wf, v), (), {}, 'walk', S.walk_gen(v, wf, None))})
        for var in LA_BY_VIEW[v]:
            for wf in range(16):
                ch, att = X.la_cell(wf, v, var)                  # r3: = R.la_apply(walk) except the D4 cell (LA-F-L front wf4)
                put('look_' + var[3:].lower().replace('-', '_'), v, {'wf': wf, 'variant': var, 'pid': tp(v, ch, (), att, 'walk', S.walk_gen(v, wf, var))})
        for n in range(5):
            for wf in range(16):
                ch = A.ch_add(R.thief_walk(wf, v), R.start_overlay(n, v))
                put('move_in', v, {'n': n, 'wf': wf, 'pid': tp(v, ch, (), {}, 'walk', None)})
        for n in range(6):
            for wf in range(16):
                ch = A.ch_add(R.thief_walk(wf, v), R.turn_overlay(n, v))
                put('turn', v, {'n': n, 'wf': wf, 'pid': tp(v, ch, (), {}, 'walk', None)})
        for n in range(9):
            put('move_out', v, {'n': n, 'mode': 'a', 'pid': tp(v, R.thief_stop(n, v), (), {}, 'lean')})
        for bk_i, bk in enumerate(['W1', 'W2', 'W3', 'W4']):
            frm = R.thief_walk(4 * bk_i, v)
            for n in range(9):
                ch = R.soft_mix(frm, R.thief_stop(n, v), n, v)
                put('move_out_' + bk.lower(), v, {'n': n, 'mode': 'c', 'bucket': bk, 'pid': tp(v, ch, (), {}, 'lean', ('stopc', v, n, bk))})
    for n in range(30):
        view, flip, ch = R.celebrate(n)
        put('celebrate', 'seq', {'n': n, 'view': view, 'flip': flip, 'pid': tp(view, ch, (), {}, 'lean')})
    # ---- r3: the NEW ACTIONS of spec v5 (s49_actions.py), G7 + G8
    for v in 'FSB':
        for n in range(30):
            ch, draw, att = X.breakA(n, v)
            put('idle_break_a', v, {'n': n, 'pid': tp(v, ch, draw, att, 'lean')})
        for wf in range(16):
            ch, draw, att = X.move_hit(wf, v)
            put('move_hit', v, {'wf': wf, 'pid': tp(v, ch, draw, att, 'walk', None)})
    for v in 'FS':
        for n in range(30):
            ch, draw, att = X.breakB(n, v)
            put('idle_break_b', v, {'n': n, 'pid': tp(v, ch, draw, att, 'lean')})
        for j in range(13):
            ch, draw, att = X.move_in_from_b(j, v)
            n, wf = X.START_SEQ[j]
            put('move_in_from_b', v, {'j': j, 'n': n, 'wf': wf, 'pid': tp(v, ch, draw, att, 'walk', None)})
    for n in range(30):
        ch, draw, att = X.hit(n)
        put('hit', 'F', {'n': n, 'pid': tp('F', ch, draw, att, 'lean')})
    for n in range(12):
        ch, draw, att = X.caught(n)
        put('caught', 'F', {'n': n, 'pid': tp('F', ch, draw, att, 'lean')})
    return C


def cyan_cells(turn_entries):
    cp_ = S.cpose
    C = {}
    def put(clip, view, cell):
        C.setdefault(clip, {}).setdefault(view, []).append(cell)
    for v in 'FSB':
        put('rest', v, {'n': 0, 'pid': S.STORE.add('cyan', S.SKIN[v], {})})
        for n in range(51):
            ch, bf = A.cyan_idle(n, v)
            pid, mo = cp_(v, ch, bf)
            put('idle', v, {'n': n, 'pid': pid, 'mouth': mo})
        for n in range(8, 13):                            # the blink baked into idle f8-f12 (blink_at = 8 after a stop)
            ch, bf = A.cyan_idle(n, v, blink_at=8)
            pid, mo = cp_(v, ch, bf)
            put('blink', v, {'n': n - 8, 'idle_n': n, 'pid': pid, 'mouth': mo})
        for n in range(26):
            ch, bf = A.cyan_perk(n, v)
            pid, mo = cp_(v, ch, bf, 'perk', n)
            put('perk', v, {'n': n, 'pid': pid, 'mouth': mo})
        for ff in range(12):
            pid, mo = cp_(v, A.cyan_float(ff, v))
            put('move', v, {'ff': ff, 'pid': pid, 'mouth': mo})
        hs = (S.C_SPEED / S.FPS) * (int(math.ceil(5 * S.FPS / 30)) + 1)
        hff = int(math.floor(((hs / 1.5) % 1.0) * 12))
        for n in range(5):
            pid, mo = cp_(v, A.cyan_start(n, v, hff / 12.0))
            put('move_in', v, {'n': n, 'handoff_ff': hff, 'pid': pid, 'mouth': mo})
        for n in range(6):
            ch, _ = R.cyan_stop(n, v)
            pid, mo = cp_(v, ch)
            put('move_out', v, {'n': n, 'pid': pid, 'mouth': mo})
        for n in range(38):
            pid, mo = cp_(v, R.cyan_taunt(n, v), None, 'taunt', n)
            put('taunt', v, {'n': n, 'pid': pid, 'mouth': mo})
        for e in turn_entries:
            exit_ph = e + (7 * S.FPS / 30) * (S.C_SPEED / S.FPS) / 1.5
            exit_ff = int(math.floor((exit_ph % 1.0) * 12))
            for n in range(7):
                pid, mo = cp_(v, A.cyan_turn(n, v, 'c', e, exit_ff))
                put('turn', v, {'n': n, 'entry_phase': round(e, 6), 'pid': pid, 'mouth': mo})
    for v in 'FSB':                                         # r3: G8 cyan strike / spook (s49_actions.py)
        for n in range(15):
            pid, mo = X.cyan_pose(v, *X.strike(n, v))
            put('strike', v, {'n': n, 'pid': pid, 'mouth': mo})
        for n in range(29):
            pid, mo = X.cyan_pose(v, *X.spook(n, v))
            put('spook', v, {'n': n, 'pid': pid, 'mouth': mo})
    for n in range(51):
        ch, bf = A.cyan_scan(n, 'F')
        pid, mo = cp_('F', ch, bf)
        put('scan', 'F', {'n': n, 'pid': pid, 'mouth': mo})
    return C


R3C_CYAN = set()


def _r3c_cyan():
    if not R3C_CYAN:
        R3C_CYAN.update(export_anims('cyan'))
    return R3C_CYAN


def turn_entries_from_proof():
    """the cyan turn entry phases the proof lanes actually used (re-simulated, read-only): the exact floats, not the printed 0.840."""
    TL = json.loads((PROOF / 'build' / 'timeline.json').read_text())
    ents = set()
    for L in TL.values():
        for pn, fr in L['panels'].items():
            if 'R3c' not in pn and pn not in ('R3c',):
                continue
            for r in fr:
                st = r.get('state', '')
                if r.get('rig') == 'cyan' and 'entry phase' in st:
                    ents.add(st.split('entry phase ')[1][:5])
    return sorted(ents)


def build(export_dir=None, md5s=None, out_name='coverage.json'):
    """-> the coverage dict (also written to build/<out_name>)."""
    md5s = md5s or EXPORT_MD5
    ex = {'thief': export_anims('thief', export_dir, md5s), 'cyan': export_anims('cyan', export_dir, md5s)}
    ex['thief'].discard('setup'); ex['cyan'].discard('setup')      # the export's 'setup' animation is not a pose
    printed = turn_entries_from_proof()
    _r3c_cyan()                                   # the 0.839 entry is recovered against the proof-r3c SOURCE export (the one the proof played)
    # cyan turn: the spec's three entry phases (v2 §4.4: 0.172 / 0.506 / 0.839); the proof lane used 0.8394 (printed 0.840), recovered by
    # searching the printed value's neighbourhood for a pose id that is in the export. The 0.839 variant is kept as the spec's label.
    exact = None
    for i in range(-600, 601):
        e = round(float(printed[0]) + i * 1e-6, 6)
        exit_ph = e + (7 * S.FPS / 30) * (S.C_SPEED / S.FPS) / 1.5
        exit_ff = int(math.floor((exit_ph % 1.0) * 12))
        pid, _ = S.cpose('F', A.cyan_turn(0, 'F', 'c', e, exit_ff))
        if pid in ex['cyan'] and pid in R3C_CYAN:
            exact = e; break
    th = thief_cells()
    cy = cyan_cells([0.172, 0.506, exact])
    out = {'export_md5': dict(md5s), 'export_dir': str(export_dir or PROOF / 'export'), 'cyan_turn_entry_in_export': exact, 'cyan_turn_entries_printed': printed,
           'cyan_turn_entries_spec': [0.172, 0.506, 0.839]}
    for rig, C in (('thief', th), ('cyan', cy)):
        seen = set()
        for clip, byv in C.items():
            for v, cells in byv.items():
                for c in cells:
                    c['in_export'] = c['pid'] in ex[rig]
                    if c['in_export']:
                        seen.add(c['pid'])
        out[rig] = C
        out[rig + '_unexplained_export_poses'] = sorted(ex[rig] - seen)
        out[rig + '_export_poses'] = len(ex[rig])
    (OUT / 'build').mkdir(exist_ok=True)
    (OUT / 'build' / out_name).write_text(json.dumps(out, indent=1))
    return out


def main():
    out = build()
    for rig in ('thief', 'cyan'):
        print(rig, 'export poses', out[rig + '_export_poses'], 'unexplained', out[rig + '_unexplained_export_poses'])
        for clip, byv in out[rig].items():
            print('  ', clip, {v: f"{sum(c['in_export'] for c in cells)}/{len(cells)}" for v, cells in byv.items()})
    print('cyan turn entry in export', out['cyan_turn_entry_in_export'])


if __name__ == '__main__':
    main()
