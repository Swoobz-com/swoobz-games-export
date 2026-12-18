# -*- coding: utf-8 -*-
"""S49 SHEET BAKE ROUND 4 - the narrow round: plates-v5 + spec v5.1 delta + the X1 key route, the re-bake, the full HARD self-check, the
proof. ONE script (rigotty, 2026-09-27).

  python output/cast-s49-sheets-r4/tools/rebuild.py                  # restore -> solve51 -> extend -> label -> plan -> render -> sheets -> identity
                                                                     #  -> gv -> check -> v51 -> v5 -> proof -> verifier
  python output/cast-s49-sheets-r4/tools/rebuild.py --until sheets   # stop after a stage
  python output/cast-s49-sheets-r4/tools/rebuild.py --from identity  # resume on the written export + sheets (solved values from build/*.json)

Reads ONLY (md5-asserted where they are inputs): output/cast-s49-sheets-r3 (export = the source, sheets = the identity reference, build
d4 / cap / fix / extend / poses tables), output/cast-s49-sheets-r2 (cell geometry, ground table), proof-r3c (generator, writer, renderer,
gvtools: imported / run read-only), plates-v5/thief/images/front/stub-L.png, KEY-POSES v5 + v5.1, the rulings, cast-s49-sheets-r3-verify/tools
(gateotty's tools, run in place read-only), the S38 live sheets in assets/ (LIVE panels). Writes ONLY under output/cast-s49-sheets-r4/.
Scratch in %TEMP%/s49r4_*, deleted in a finally. QUIET-BOX: exit 3 = PAUSED if output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt exists
(checked before every stage; the renderer checks between poses; the proof checks per frame).
"""
import sys, os, time, shutil, tempfile, json
from pathlib import Path
sys.dont_write_bytecode = True
os.environ.setdefault('PYTHONUTF8', '1')
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
import s49_lib as L

STAGES = ['restore', 'solve51', 'extend', 'label', 'plan', 'render', 'sheets', 'identity', 'gv', 'check', 'v51', 'v5', 'proof', 'verifier']


def main():
    t0 = time.time()
    until = sys.argv[sys.argv.index('--until') + 1] if '--until' in sys.argv else None
    start = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else None
    tmp = Path(tempfile.mkdtemp(prefix='s49r4_'))
    run = {'started': time.strftime('%Y-%m-%d %H:%M:%S'), 'tmp': str(tmp), 'stages': [], 'stage_minutes': {}}
    code = 'exception'
    st = {}

    def stage(name):
        L.quiet_check(name)
        run['stages'].append(name)
        print('==== stage', name, round((time.time() - t0) / 60, 2), 'min', flush=True)

    try:
        L.guard()
        import s49_r4 as R4, s49_label, s49_plan, s49_bake
        todo = STAGES
        if start:
            R4.restore(write=False)                       # r3 values + v5.1 changes + build/solve51.json (if present)
            if STAGES.index(start) > STAGES.index('extend'):
                L.refresh_export_md5()
                st['cov'] = s49_label.build(L.EXPORT, L.EXPORT_MD5, 'coverage.json')
                st['plan'] = s49_plan.plan(st['cov'])
            if STAGES.index(start) > STAGES.index('sheets'):
                st['man'] = L.jr(L.OUT / 'sheets.json')
            todo = STAGES[STAGES.index(start):]
            run['resumed_from'] = start
        for name in todo:
            ts = time.time()
            stage(name)
            if name == 'restore':
                st['restore'] = R4.restore()
            elif name == 'solve51':
                st['solve'] = R4.solve51(tmp)
            elif name == 'extend':
                import s49_ext4; st['ext'] = s49_ext4.extend(tmp)
            elif name == 'label':
                st['cov'] = s49_label.build(L.EXPORT, L.EXPORT_MD5, 'coverage.json')
            elif name == 'plan':
                st['plan'] = s49_plan.plan(st['cov']); L.jw(L.OUT / 'build' / 'plan.json', st['plan'])
                assert not st['plan']['gaps'], f"r4 plan still has gaps: {[(g['figure'], g['clip'], g['skin']) for g in st['plan']['gaps']][:6]}"
            elif name == 'render':
                s49_bake.render_all(tmp)
            elif name == 'sheets':
                st['man'], _, st['written'] = s49_bake.bake(tmp, st['cov'], st['plan'])
            elif name == 'identity':
                import s49_identity4; s49_identity4.run(tmp, st['man'])
            elif name == 'gv':
                import s49_gv; s49_gv.run(tmp)
            elif name == 'check':
                import s49_check; s49_check.run(tmp, st['man'])
            elif name == 'v51':
                import s49_v51gates; s49_v51gates.run(tmp, st['man'])
            elif name == 'v5':
                import s49_v5gates; s49_v5gates.run(tmp, st['man'])
            elif name == 'proof':
                import s49_page; s49_page.run(tmp, st['man'])
            elif name == 'verifier':
                import s49_verif; s49_verif.run(tmp)
            run['stage_minutes'][name] = round((time.time() - ts) / 60, 2)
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
        run['command'] = 'python output/cast-s49-sheets-r4/tools/rebuild.py ' + ' '.join(sys.argv[1:])
        L.jw(L.OUT / 'build' / 'rebuild-run.json', run)
    print(json.dumps(run, indent=1))
    sys.exit(code if isinstance(code, int) else 1)


if __name__ == '__main__':
    main()
