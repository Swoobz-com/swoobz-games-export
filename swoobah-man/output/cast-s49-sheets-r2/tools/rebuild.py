# -*- coding: utf-8 -*-
"""S49 SHEET BAKE ROUND 2 - export completion (G1-G6) + re-bake, ONE script (rigotty, 2026-09-26).

  python output/cast-s49-sheets-r2/tools/rebuild.py              # complete -> label -> plan -> render -> sheets -> identity -> gv -> check -> NEW-CELLS -> COMPARE
  python output/cast-s49-sheets-r2/tools/rebuild.py --no-compare

Reads ONLY (all md5-asserted where they are inputs): proof-r3c/export (source), proof-r3c/build (timeline, la-plan, control, ground tables,
rest pids), proof-r3c/tools (generator + writer imported read-only; renderer + compose run read-only), proof-r3c/gvtools (gateotty's instrument,
run in place with PYTHONDONTWRITEBYTECODE), output/cast-s49-sheets (r1 sheets, for the identity proof), js/boardxl*.js (board_geom.cjs),
characterpacman/board-plate-XL.png. Writes ONLY under output/cast-s49-sheets-r2/. Scratch in %TEMP%/s49r2_*, deleted in a finally.
QUIET-BOX: exit 3 = PAUSED if output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt exists (checked before every stage; the renderer
checks between poses).
"""
import sys, os, time, shutil, tempfile, json
from pathlib import Path
sys.dont_write_bytecode = True
os.environ.setdefault('PYTHONUTF8', '1')
import s49_lib as L


def main():
    t0 = time.time()
    tmp = Path(tempfile.mkdtemp(prefix='s49r2_'))
    run = {'started': time.strftime('%Y-%m-%d %H:%M:%S'), 'tmp': str(tmp), 'stages': []}
    code = 'exception'

    def stage(name):
        L.quiet_check(name)
        run['stages'].append(name)
        print('==== stage', name, round((time.time() - t0) / 60, 2), 'min', flush=True)

    try:
        L.guard()
        import s49_complete, s49_label, s49_plan, s49_bake
        stage('complete'); comp = s49_complete.complete(tmp)
        stage('label'); cov = s49_label.build(L.EXPORT, L.EXPORT_MD5, 'coverage.json')
        stage('plan'); plan = s49_plan.plan(cov); L.jw(L.OUT / 'build' / 'plan.json', plan)
        stage('render'); s49_bake.render_all(tmp)
        stage('sheets'); man, geo, written = s49_bake.bake(tmp, cov, plan)
        import s49_identity, s49_gv, s49_check, s49_newcells
        stage('identity'); s49_identity.run(tmp, man)
        stage('gv'); s49_gv.run(tmp)
        stage('check'); s49_check.run(tmp, man)
        stage('newcells'); s49_newcells.run(tmp, man)
        if '--no-compare' not in sys.argv:
            stage('compare')
            import s49_compare
            s49_compare.run(tmp, man)
        run['sheets_json_md5'] = L.md5(L.OUT / 'sheets.json')
        run['export_md5'] = dict(L.EXPORT_MD5)
        run['files'] = len(written)
        code = 0
    except L.Paused as e:
        print('PAUSED:', e); run['paused'] = str(e); code = 3
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        run['tmp_deleted'] = not tmp.exists()
        run['minutes'] = round((time.time() - t0) / 60, 2)
        run['exit'] = code
        run['command'] = 'python output/cast-s49-sheets-r2/tools/rebuild.py ' + ' '.join(sys.argv[1:])
        L.jw(L.OUT / 'build' / 'rebuild-run.json', run)
    print(json.dumps(run, indent=1))
    sys.exit(code)


if __name__ == '__main__':
    main()
