# -*- coding: utf-8 -*-
"""S49 SHEET BAKE ROUND 3 - the NEW ACTIONS of spec v5 (G7 + G8) + the D4 key fix + the re-bake + the proof, ONE script (rigotty, 2026-09-26).

  python output/cast-s49-sheets-r3/tools/rebuild.py                 # d4 -> cap -> fix -> extend -> label -> plan -> render -> sheets -> identity -> gv -> check -> v5 -> proof
  python output/cast-s49-sheets-r3/tools/rebuild.py --until sheets  # stop after a stage
  python output/cast-s49-sheets-r3/tools/rebuild.py --from identity # resume on the written export + sheets (d4 key from build/d4.json)

Reads ONLY (md5-asserted where they are inputs): output/cast-s49-sheets-r2 (export = the source, sheets = the identity reference, build tables),
proof-r3c/export (asserted unchanged), proof-r3c/build (timeline, la-plan, control, ground tables, rest pids), proof-r3c/tools (generator + writer
imported read-only; renderer + compose run read-only), proof-r3c/gvtools (gateotty's instrument, run in place with PYTHONDONTWRITEBYTECODE),
KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md (md5), js/boardxl*.js (board_geom.cjs), characterpacman/board-plate-XL.png, and the S38 live sheets in
assets/ (player, player-clips, ghosts-small, ghost-clips/cyan, hunter-clips) for the LIVE proof panels. Writes ONLY under output/cast-s49-sheets-r3/.
Scratch in %TEMP%/s49r3_*, deleted in a finally. QUIET-BOX: exit 3 = PAUSED if output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt exists
(checked before every stage; the renderer checks between poses; the proof checks per frame).
"""
import sys, os, time, shutil, tempfile, json
from pathlib import Path
sys.dont_write_bytecode = True
os.environ.setdefault('PYTHONUTF8', '1')
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
import s49_lib as L

STAGES = ['d4', 'cap', 'fix', 'extend', 'label', 'plan', 'render', 'sheets', 'identity', 'gv', 'check', 'v5', 'proof']


def main():
    t0 = time.time()
    until = sys.argv[sys.argv.index('--until') + 1] if '--until' in sys.argv else None
    start = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else None
    tmp = Path(tempfile.mkdtemp(prefix='s49r3_'))
    run = {'started': time.strftime('%Y-%m-%d %H:%M:%S'), 'tmp': str(tmp), 'stages': []}
    code = 'exception'
    st = {}

    def stage(name):
        L.quiet_check(name)
        run['stages'].append(name)
        print('==== stage', name, round((time.time() - t0) / 60, 2), 'min', flush=True)

    try:
        L.guard()
        import s49_d4, s49_extend, s49_label, s49_plan, s49_bake
        todo = STAGES
        if start:
            import s49_actions as X
            ch = L.jr(L.OUT / 'build' / 'd4.json')['chosen']
            X.D4.update(hood_dx=ch['value'] if ch['kind'] == 'dx' else 0.0, hood_dr=ch['value'] if ch['kind'] == 'dr' else 0.0)
            if STAGES.index(start) > STAGES.index('cap'):
                X.HOVER_CAP.update(L.jr(L.OUT / 'build' / 'cap.json')['chosen_cap_param_units'])
                X.FACE_CAP.update(L.jr(L.OUT / 'build' / 'cap.json')['chosen_face_cap'])
            if STAGES.index(start) > STAGES.index('fix'):
                import s49_fix; s49_fix.restore()
            L.refresh_export_md5()
            st['cov'] = s49_label.build(L.EXPORT, L.EXPORT_MD5, 'coverage.json')
            st['plan'] = s49_plan.plan(st['cov'])
            if STAGES.index(start) > STAGES.index('sheets'):
                st['man'] = L.jr(L.OUT / 'sheets.json')
            todo = STAGES[STAGES.index(start):]
            run['resumed_from'] = start
        for name in todo:
            stage(name)
            if name == 'd4':
                st['d4'] = s49_d4.solve(tmp)
            elif name == 'cap':
                import s49_cap; st['cap'] = s49_cap.solve(tmp)
            elif name == 'fix':
                import s49_fix; st['fix'] = s49_fix.solve(tmp)
            elif name == 'extend':
                st['ext'] = s49_extend.extend(tmp)
            elif name == 'label':
                st['cov'] = s49_label.build(L.EXPORT, L.EXPORT_MD5, 'coverage.json')
            elif name == 'plan':
                st['plan'] = s49_plan.plan(st['cov']); L.jw(L.OUT / 'build' / 'plan.json', st['plan'])
                assert not st['plan']['gaps'], f"r3 plan still has gaps: {[(g['figure'], g['clip'], g['skin']) for g in st['plan']['gaps']][:6]}"
            elif name == 'render':
                s49_bake.render_all(tmp)
            elif name == 'sheets':
                st['man'], _, st['written'] = s49_bake.bake(tmp, st['cov'], st['plan'])
            elif name == 'identity':
                import s49_identity; s49_identity.run(tmp, st['man'])
            elif name == 'gv':
                import s49_gv; s49_gv.run(tmp)
            elif name == 'check':
                import s49_check; s49_check.run(tmp, st['man'])
            elif name == 'v5':
                import s49_v5gates; s49_v5gates.run(tmp, st['man'])
            elif name == 'proof':
                import s49_page; s49_page.run(tmp, st['man'])
            if name == until:
                break
        run['sheets_json_md5'] = L.md5(L.OUT / 'sheets.json') if (L.OUT / 'sheets.json').exists() else None
        run['export_md5'] = dict(L.EXPORT_MD5)
        code = 0
    except L.Paused as e:
        print('PAUSED:', e); run['paused'] = str(e); code = 3
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        run['tmp_deleted'] = not tmp.exists()
        run['minutes'] = round((time.time() - t0) / 60, 2)
        run['exit'] = code
        run['command'] = 'python output/cast-s49-sheets-r3/tools/rebuild.py ' + ' '.join(sys.argv[1:])
        L.jw(L.OUT / 'build' / 'rebuild-run.json', run)
    print(json.dumps(run, indent=1))
    sys.exit(code if isinstance(code, int) else 1)


if __name__ == '__main__':
    main()
