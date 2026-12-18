# -*- coding: utf-8 -*-
"""S49 r4 RESUME inventory (rigotty, 2026-09-28): what the interrupted r4 run left on disk, md5 per file, which inputs it was built
from, and whether it post-dates the export / sheets it depends on. Read-only except build/inventory-<tag>.json.

  python output/cast-s49-sheets-r4/tools/s49_inventory.py <tag>
"""
import sys, os, json, time
from pathlib import Path
sys.dont_write_bytecode = True
import s49_lib as L


def main():
    tag = sys.argv[1] if len(sys.argv) > 1 else 'now'
    L.guard()                                             # every input md5 (r3 export / sheets, r2, plates-v5 stub-L, spec v5 + v5.1, rulings, renderer)
    L.refresh_export_md5()
    files = {}
    for p in sorted(L.OUT.rglob('*')):
        if p.is_file():
            rel = p.relative_to(L.OUT).as_posix()
            files[rel] = {'md5': L.md5(p), 'bytes': p.stat().st_size, 'mtime': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(p.stat().st_mtime))}
    sj = L.jr(L.OUT / 'sheets.json')
    doc = {rig: json.loads((L.EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8')) for rig in ('thief', 'cyan')}
    missing = []
    ncell = 0
    for rig, fig in sj['figures'].items():
        for clip, views in fig['clips'].items():
            for view, rec in views.items():
                for c in rec['s49']['cells']:
                    ncell += 1
                    if 'p_' + c['pid'] not in doc[rig]['animations']:
                        missing.append((rig, clip, view, c['n'], c['pid']))
    ex_t = max((L.EXPORT / r / f'{r}-proof.json').stat().st_mtime for r in ('thief', 'cyan'))
    sj_t = (L.OUT / 'sheets.json').stat().st_mtime
    after = {rel: {'after_export': os.path.getmtime(L.OUT / rel) >= ex_t, 'after_sheets': os.path.getmtime(L.OUT / rel) >= sj_t}
             for rel in files if rel.startswith(('build/', 'proof/', 'board/', 'NEW-ACTIONS'))}
    solve = L.jr(L.OUT / 'build' / 'solve51.json')
    rep = {'tag': tag, 'guard': 'PASS (all input md5 asserts in s49_lib.guard held)', 'export_md5': dict(L.EXPORT_MD5),
           'sheets_json_md5': L.md5(L.OUT / 'sheets.json'), 'sheet_cells': ncell, 'cells_without_pose_in_export': missing,
           'solve51_V51': solve.get('V51'), 'solve51_unsolved': solve.get('unsolved'), 'post_dates': after, 'files': files}
    L.jw(L.OUT / 'build' / f'inventory-{tag}.json', rep)
    print(json.dumps({k: v for k, v in rep.items() if k not in ('files', 'post_dates')}, indent=1))
    print('files', len(files), 'not after export:', [k for k, v in after.items() if not v['after_export']][:20])


if __name__ == '__main__':
    main()
