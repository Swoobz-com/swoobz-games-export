# -*- coding: utf-8 -*-
"""S49 SHEET BAKE - the one-script rebuild (rigotty, 2026-09-26).

  python output/cast-s49-sheets/tools/rebuild.py            # label -> plan -> render -> sheets -> self-check -> COMPARE.html
  python output/cast-s49-sheets/tools/rebuild.py --no-compare

Reads ONLY: proof-r3c/export (md5-asserted), proof-r3c/build (timeline, poses, la-plan), proof-r3c/tools (generator imported read-only,
renderer + compose run read-only), js/boardxl*.js (via proof-r3c/tools/board_geom.cjs), characterpacman/board-plate-XL.png.
Writes ONLY under output/cast-s49-sheets/. Scratch in %TEMP%/s49_bake_*, deleted in a finally. One node process per render batch.
QUIET-BOX: exits 3 and prints PAUSED if output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt exists (checked before every stage and
by the renderer between poses).
"""
import sys, os, time, shutil, tempfile, json
from pathlib import Path
sys.dont_write_bytecode = True
os.environ.setdefault('PYTHONUTF8', '1')
import s49_lib as L


def main():
    t0 = time.time()
    tmp = Path(tempfile.mkdtemp(prefix='s49_bake_'))
    run = {'started': time.strftime('%Y-%m-%d %H:%M:%S'), 'tmp': str(tmp), 'stages': []}
    code = 0
    try:
        L.guard()
        import s49_label, s49_plan, s49_bake
        cov = s49_label.build(); run['stages'].append('label')
        plan = s49_plan.plan(cov); L.jw(L.OUT / 'build' / 'plan.json', plan); run['stages'].append('plan')
        L.quiet_check('render')
        s49_bake.render_all(tmp); run['stages'].append('render')
        man, geo, written = s49_bake.bake(tmp, cov, plan); run['stages'].append('sheets')
        L.quiet_check('check')
        import s49_check
        s49_check.run(tmp, man); run['stages'].append('check')
        if '--no-compare' not in sys.argv:
            L.quiet_check('compare')
            import s49_compare
            s49_compare.run(tmp, man); run['stages'].append('compare')
        run['sheets_json_md5'] = L.md5(L.OUT / 'sheets.json')
        run['files'] = len(written)
    except L.Paused as e:
        print('PAUSED:', e); run['paused'] = str(e); code = 3
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        run['tmp_deleted'] = not tmp.exists()
        run['minutes'] = round((time.time() - t0) / 60, 2)
        run['exit'] = code
        run['command'] = 'python output/cast-s49-sheets/tools/rebuild.py ' + ' '.join(sys.argv[1:])
        L.jw(L.OUT / 'build' / 'rebuild-run.json', run)
    print(json.dumps(run, indent=1))
    sys.exit(code)


if __name__ == '__main__':
    main()
