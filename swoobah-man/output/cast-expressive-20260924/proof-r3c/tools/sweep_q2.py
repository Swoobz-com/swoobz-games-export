"""PROOF ROUND 3c · R12 knob sweep: the side turn near-stub Q2 key (spec rf -4; r3b -3). For each ease (deg added to -4): rebuild rigs + ground +
export with R3C_Q2_SWEEP=<ease>, then gateotty's own instrument (gv_run.py --sweep, side poses) -> A7 at turn f2 / f3 / f4 and A1.
Writes build/q2-sweep.json. The shipped value is the constant in anim_r3.py; the full rebuild afterwards overwrites every sweep artefact.
usage: python sweep_q2.py <scratch root> <ease> [<ease> ...]"""
import json, sys, os, subprocess, shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE.parent / 'build'
root = Path(sys.argv[1]); eases = sys.argv[2:]
res = json.loads((BUILD / 'q2-sweep.json').read_text()) if (BUILD / 'q2-sweep.json').exists() else {'rule': 'R12', 'runs': {}}
try:
    for e in eases:
        tmp = root / f'sw_{e}'
        env = dict(os.environ, R3C_Q2_SWEEP=e)
        r = subprocess.run([sys.executable, str(HERE / 'rebuild.py'), str(tmp), '--only', 'rigs,ground,export'], cwd=HERE, env=env)
        if r.returncode:
            raise SystemExit(r.returncode)
        r = subprocess.run([sys.executable, str(HERE / 'gv_run.py'), str(tmp), '--sweep', e], cwd=HERE, env=env)
        if r.returncode:
            raise SystemExit(r.returncode)
        g = json.loads((BUILD / f'gv-sweep-{e}.json').read_text())
        res['runs'][e] = {'Q2_rf_deg': -4 + float(e), 'A7_all_side': {k: g['rows']['A7 (gateotty method, every side pose)'][k] for k in ('PASS', 'fails', 'min_neck_v1', 'min_base_v4')},
                          'turn': g['rows']['A7 turn f2 / f3 / f4 side poses'], 'A1': g['rows']['A1 near peak clearance C, walk wf14-wf2 (gateotty C_near)']}
        (BUILD / 'q2-sweep.json').write_text(json.dumps(res, indent=1))
        (BUILD / f'gv-sweep-{e}.json').unlink()
        shutil.rmtree(tmp, ignore_errors=True)
finally:
    shutil.rmtree(root, ignore_errors=True)
