# -*- coding: utf-8 -*-
"""S49 r4 - stage 'verifier': gateotty's OWN r3-verify tools, run read-only in place (PYTHONDONTWRITEBYTECODE=1) on the r4 folder
(the maker runs the verifier's instrument; gateotty re-runs its own):
  sheet_gates.py <r4 dir>        every sheet cell from disk (size, islands, holes, clip, ground, top)
  x1_pocket.py   <r4 dir>        the hit/front sheet pocket f0-f12 at sheet and game size (+ picture)
  raw_gates.py                   on a scratch job set made by a COPY of jobs_s49r3.py re-pointed r3 -> r4 and r2 -> r3 (md5 asserts updated),
                                 whose thief-new list is RE-LISTED as: every r4-new pose + every pose of the plates-v5 records (hit, break B
                                 front, move_in_from_b front, caught) so the plate-only cells are gated too; the 'gone' control = the r3 poses
                                 r4 removed, from the r3 json (old plate)
  raw_summary.py                 per gate, poses mapped to their r4 sheet cells
Outputs -> build/verifier/*.json, proof/verifier-x1-pocket.png.
"""
import os, sys, json, shutil, subprocess
from pathlib import Path
import s49_lib as L

VT = L.SM / 'output' / 'cast-s49-sheets-r3-verify' / 'tools'


def _run(args, cwd=None):
    L.quiet_check('verifier')
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
    r = subprocess.run([str(a) for a in args], env=env, capture_output=True, text=True, cwd=cwd)
    if r.returncode == 3:
        raise L.Paused('verifier tool stopped: QUIET-BOX')
    if r.returncode:
        raise RuntimeError(f'{args[:2]} rc {r.returncode}: {r.stdout[-800:]} {r.stderr[-800:]}')
    return r.stdout


def jobs_copy(tmp):
    """the patched COPY of jobs_s49r3.py in scratch (the original stays untouched)."""
    t = (VT / 'jobs_s49r3.py').read_text(encoding='utf-8')
    rep = [("R3, R2 = OUTP / 'cast-s49-sheets-r3', OUTP / 'cast-s49-sheets-r2'", "R3, R2 = OUTP / 'cast-s49-sheets-r4', OUTP / 'cast-s49-sheets-r3'"),
           ("OUTP = Path(__file__).resolve().parents[2]", f"OUTP = Path(r'{L.SM / 'output'}')"),
           ("== 'bbf6cf1daa91a734d5e212f2cceecf69'", f"== '{L.EXPORT_MD5['thief']}'"),
           ("== '46dfe6e08627ff5e0a7655f995938e9e'", f"== '{L.EXPORT_MD5['cyan']}'"),
           ("== 'e717e87e0c2b1d7299579f2c31c6d02a'", f"== '{L.SRC_MD5['thief']}'"),
           ("== '1c47967f6c21d63ee5b2ecae9e4ee253'", f"== '{L.SRC_MD5['cyan']}'")]
    for a, b in rep:
        assert a in t, a
        t = t.replace(a, b)
    # re-list: r4-new + every pose of the plates-v5 records
    a = "new = {f: [p for p in P3[f] if p not in set(P2[f])] for f in P3}"
    assert a in t
    t = t.replace(a, a + "\nPLATE_RECS = [('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front')]\n"
                  "new['thief'] = sorted(set(new['thief']) | {c['pid'] for cl, sk in PLATE_RECS for c in SJ['figures']['thief']['clips'][cl][sk]['s49']['cells']})")
    # r4 RESUME: raw_gates.py reads r/thief-rest (the rest attachments), which jobs_s49r3.py never writes (gateotty made it by hand in r3;
    # h6_cf.py reads jobs/thief-rest.json as the job template) -> the COPY adds the thief-rest job (the 3 rest poses, same base / vis)
    a = "(S / 'jobs').mkdir(exist_ok=True)"
    assert t.count(a) == 1
    t = t.replace(a, "jobs['thief-rest'] = dict(base, rig='thief', json=str(src / 'thief3' / 'thief-proof.json'), images=str(src / 'thief3' / 'images'), "
                     "unit=UT, out=str(S / 'r' / 'thief-rest'), vis=visT, poses=[{'pid': p, 'skin': sk} for sk, p in restT.items()])\n" + a)
    p = Path(tmp) / 'jobs_s49r4_copy.py'
    p.write_text(t, encoding='utf-8')
    return p


def run(tmp):
    tmp = Path(tmp)
    out = L.OUT / 'build' / 'verifier'
    out.mkdir(parents=True, exist_ok=True)
    _run([sys.executable, VT / 'sheet_gates.py', L.OUT, out / 'sheet_gates.json'])
    (L.OUT / 'proof').mkdir(exist_ok=True)
    _run([sys.executable, VT / 'x1_pocket.py', L.OUT, out / 'x1_pocket.json', L.OUT / 'proof' / 'verifier-x1-pocket.png'])
    S = tmp / 'vraw'
    S.mkdir(exist_ok=True)
    jc = jobs_copy(tmp)
    log = _run([sys.executable, jc, S, 150])
    for j in sorted((S / 'jobs').glob('*.json')):
        if j.name == 'index.json':
            continue
        _run(['node', VT / 'render_s49r3.mjs', j])
    _run([sys.executable, VT / 'raw_gates.py', S, out / 'raw_gates.json'])
    _run([sys.executable, VT / 'raw_summary.py', out / 'raw_gates.json', L.OUT, out / 'raw_summary.json'])
    (out / 'jobs_log.txt').write_text(log, encoding='utf-8')
    x1 = L.jr(out / 'x1_pocket.json')
    sg = L.jr(out / 'sheet_gates.json')
    summ = {'sheet_gates_summary': sg.get('summary'), 'x1_pocket': x1, 'raw_summary': L.jr(out / 'raw_summary.json')}
    L.jw(out / 'verifier-summary.json', summ)
    print('verifier', json.dumps(sg.get('summary'))[:400])
    return summ
