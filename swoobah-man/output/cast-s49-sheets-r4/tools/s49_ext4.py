# -*- coding: utf-8 -*-
"""S49 r4 - stage 'extend': the r4 export (rigotty, 2026-09-27).

 1. Labels the r3 export (md5-asserted, read-only) with the r4 generator (s49_actions with v5.1 + the X1 route) -> build/coverage-r3.json,
    plans the records; every planned cell whose pose id is NOT in the r3 json is a NEW r4 pose. Every such gap must lie in the v5.1 list
    (hit front, idle_break_b front, move_in_from_b front, move_hit front / side); cyan must have none.
 2. REMOVED = r3 poses a r3 sheet cell used that no r4 cell uses (the replaced v5.1 cells); asserted to be cells of the v5.1 list.
 3. CONTROL: every kept r3 pose regenerated through the generator + the r4 writer (s49_r4.entry) with the ground table the r3 export was
    written with (proof-r3c + r2 complete.json + r3 extend.json) must equal the r3 entry as JSON text.
 4. GROUND for the new thief poses: the r3 / r2 solver (raw render SS 12, alpha >= 64 rows below the root, need = rows - 4, twins share).
 5. Writes OUT/export: r3 json minus REMOVED plus the new animations (pose-id order); images = r3 byte copies except front/stub-L = plates-v5.
    Identity: r4 minus the new animations == r3 minus REMOVED, byte for byte. Then the ASSERT render on every new thief pose.
 -> build/extend.json, build/poses-<rig>.json, export/MANIFEST.md
"""
import json, shutil
from pathlib import Path
import s49_lib as L
import s49_label as LB
import s49_plan as PL
import s49_r4 as R4
import write_rigs as W

S = LB.S
UNIT_T = 12 * 45 / 55
CANVAS_T = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}
ROW_CAP, TARGET_ROWS = 14, 4


def ground_tables_r3():
    walk, solve = W.ground_tables()
    tab = dict(solve['poses'])
    tab.update(L.jr(L.R2 / 'build' / 'complete.json')['ground_new']['solved'])
    tab.update(L.jr(L.R3 / 'build' / 'extend.json')['ground_new']['solved'])
    return walk, {'poses': tab}


def r3_cell_pids(r3s, clips=None):
    out = set()
    for sect in ('figures', 'partial'):
        F = r3s[sect]['thief']
        F = F['clips'] if sect == 'figures' else F
        for clip, byskin in F.items():
            for sk, r in byskin.items():
                if clips is None or (clip, sk) in clips:
                    out |= {c['pid'] for c in r['s49']['cells']}
    return out


def extend(tmp):
    tmp = Path(tmp)
    src_text, src_doc = {}, {}
    for rig in ('thief', 'cyan'):
        p = L.SRC_EXPORT / rig / f'{rig}-proof.json'
        assert L.md5(p) == L.SRC_MD5[rig]
        t = p.read_text(encoding='utf-8')
        d = json.loads(t)
        assert json.dumps(d) == t
        src_text[rig], src_doc[rig] = t, d
    cov = LB.build(L.SRC_EXPORT, L.SRC_MD5, 'coverage-r3.json')
    plan = PL.plan(cov)
    L.jw(L.OUT / 'build' / 'plan-r3.json', plan)
    old = {rig: [a[2:] for a in src_doc[rig]['animations'] if a.startswith('p_')] for rig in ('thief', 'cyan')}
    olds = {rig: set(v) for rig, v in old.items()}
    new = {'thief': {}, 'cyan': {}}
    for g in plan['gaps']:
        where = f"{g['clip']}/{g['skin']}"
        assert (g['clip'], g['skin']) in R4.CHANGED.get(g['figure'], []), f'unexpected gap outside the v5.1 list: {g["figure"]} {where}'
        for c in g['missing_cells']:
            assert c['pid'] not in olds[g['figure']]
            new[g['figure']].setdefault(c['pid'], []).append(where + ' ' + ','.join(f'{k}{v}' for k, v in c.items() if k in ('n', 'wf', 'j')))
    assert not new['cyan'], 'cyan must not change in r4'
    r3poses = {rig: L.jr(L.R3 / 'build' / f'poses-{rig}.json') for rig in ('thief', 'cyan')}
    used = set()
    for sect in ('figures', 'partial'):
        for byskin in plan[sect]['thief'].values():
            for r in byskin.values():
                used |= {c['pid'] for c in r['cells']}
                used |= {c['pid'] for c in r.get('missing', [])}
    r3s = L.jr(L.R3 / 'sheets.json')
    r3_used = r3_cell_pids(r3s)
    r3_changed = r3_cell_pids(r3s, set(R4.CHANGED['thief']))
    removed = {'thief': sorted(p for p in olds['thief'] if p not in used and p in r3_used), 'cyan': []}
    assert set(removed['thief']) <= r3_changed, 'a removed r3 pose is not a cell of the v5.1 list'
    rep = {'source_md5': dict(L.SRC_MD5), 'new_poses': {r: len(v) for r, v in new.items()}, 'removed_r3_poses': removed,
           'r3_poses_used_by_no_cell_kept': sorted(p for p in olds['thief'] if p not in used and p not in removed['thief'])}
    walk, solve_r3 = ground_tables_r3()
    slot_index = {rig: {s['name']: i for i, s in enumerate(src_doc[rig]['slots'])} for rig in ('thief', 'cyan')}

    def ent(rig, pid, solve_tab):
        rec = S.STORE.poses[rig][pid]
        if rig == 'thief':
            lift, m = W.pose_ground(pid, rec, walk, solve_tab)
            return R4.entry(rec, 'thief', slot_index['thief'], lift, m)
        return R4.entry(rec, 'cyan', slot_index['cyan'], idle=LB.A.IDLE)

    ctl = {}
    for rig in ('thief', 'cyan'):
        eq, miss, diff = 0, [], []
        for pid in old[rig]:
            if pid in removed[rig]:
                continue
            if pid not in S.STORE.poses[rig]:
                miss.append(pid); continue
            if json.dumps(ent(rig, pid, solve_r3)) == json.dumps(src_doc[rig]['animations']['p_' + pid]):
                eq += 1
            else:
                diff.append(pid)
        ctl[rig] = {'r3_poses_kept': len(old[rig]) - len(removed[rig]), 'regenerated_equal_json': eq, 'not_regenerated': miss, 'differ': diff}
        assert not diff, (rig, diff[:5])
    rep['control_regenerate_r3_entries'] = ctl
    PT = S.STORE.poses['thief']
    nw = sorted(new['thief'])
    cells_by = {}
    for v, cells in cov['thief']['move_hit'].items():
        for c in cells:
            cells_by[(v, c['wf'])] = c['pid']
    twin = {}
    for (v, wf), p in cells_by.items():
        q = cells_by[(v, (wf + 8) % 16)]
        if p in new['thief'] and q in new['thief'] and p != q:
            twin[p] = q
    imgs = R4.images_v5(tmp)
    raw_doc = json.loads(src_text['thief'])
    raw_doc['animations'] = {'setup': raw_doc['animations']['setup']}
    for pid in nw:
        raw_doc['animations']['p_' + pid] = ent('thief', pid, {'poses': {}})
    jp = tmp / 'ground_raw_doc.json'
    jp.write_text(json.dumps(raw_doc), encoding='utf-8')
    st = L.render(tmp, 'g_raw', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in nw], 12, UNIT_T, CANVAS_T, json_path=jp, images=imgs)
    rows = {p: st['rec'][p]['stats']['a64']['below_rows'] for p in nw}
    need = {p: max(0, rows[p] - TARGET_ROWS) for p in nw}
    for p in nw:
        if p in twin:
            need[p] = max(need[p], need[twin[p]])
    lift = {p: min(n, ROW_CAP) for p, n in need.items()}
    still = [p for p in nw if rows[p] - lift[p] > TARGET_ROWS]
    assert not still, f'new r4 poses need a cloak reduction (not expected): {still[:5]}'
    solve_new = {p: {'lift_rows': lift[p], 'm': 0} for p in nw if lift[p]}
    rep['ground_new'] = {'rule': 'the r3 / r2 solver on the r4-new poses; move_hit twins wf <-> wf+8 share the larger', 'raw_rows': rows,
                         'solved': solve_new, 'twins': twin, 'lifted': len(solve_new), 'cloak_reduced': 0}
    solve_all = {'poses': dict(solve_r3['poses'], **solve_new)}
    E = L.EXPORT
    if E.exists():
        shutil.rmtree(E)
    pose_tab = {}
    for rig in ('thief', 'cyan'):
        doc = json.loads(src_text[rig])
        for p in removed[rig]:
            del doc['animations']['p_' + p]
        ref = json.dumps(doc)
        for pid in sorted(new[rig]):
            doc['animations']['p_' + pid] = ent(rig, pid, solve_all)
        out_text = json.dumps(doc)
        back = json.loads(out_text)
        for pid in new[rig]:
            del back['animations']['p_' + pid]
        assert json.dumps(back) == ref, f'{rig}: r4 minus the new animations is not r3 minus the removed poses'
        (E / rig).mkdir(parents=True)
        (E / rig / f'{rig}-proof.json').write_text(out_text, encoding='utf-8')
        shutil.copytree(L.SRC_EXPORT / rig / 'images', E / rig / 'images')
        if rig == 'thief':
            shutil.copy(L.PLATE_V5, E / rig / 'images' / 'front' / 'stub-L.png')
        for f in (L.SRC_EXPORT / rig / 'images').rglob('*'):
            if f.is_file():
                rel = f.relative_to(L.SRC_EXPORT / rig / 'images')
                exp = L.PLATE_V5_MD5 if (rig == 'thief' and rel.as_posix() == 'front/stub-L.png') else L.md5(f)
                assert L.md5(E / rig / 'images' / rel) == exp
        pt = {p: r for p, r in r3poses[rig].items() if p not in removed[rig]}
        for pid in sorted(new[rig]):
            rec = S.STORE.poses[rig][pid]
            pt[pid] = {'skin': rec['skin'], 'origin': 'r4-new', 'cells': new[rig][pid], 'ground': rec.get('ground'), 'twin': twin.get(pid),
                       'ground_solve': {'raw_rows': rows[pid], **solve_new.get(pid, {'lift_rows': 0, 'm': 0})}}
        pose_tab[rig] = pt
        L.jw(L.OUT / 'build' / f'poses-{rig}.json', pt)
    L.refresh_export_md5()
    sa = L.render(tmp, 'g_assert', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in nw], 12, UNIT_T, CANVAS_T, mode='assert', ok_codes=(0, 4))
    rep['assert_new_thief'] = {'poses': len(nw), 'exit': sa['_exit'], 'failed': sa.get('failed'),
                               'max_below_a64_game_px': max((v['stats']['a64']['below'] for v in sa['rec'].values()), default=None)}
    assert sa['_exit'] == 0, f"ASSERT render failed on {sa.get('failed')}"
    per = {}
    for pid, wh in new['thief'].items():
        for w in wh:
            per[w.split(' ')[0]] = per.get(w.split(' ')[0], 0) + 1
    rep['new_cells_by_record'] = per
    rep['export_md5'] = dict(L.EXPORT_MD5)
    rep['poses_total'] = {rig: len(pose_tab[rig]) for rig in pose_tab}
    L.jw(L.OUT / 'build' / 'extend.json', rep)
    manifest(rep, pose_tab)
    print('EXTEND4', rep['new_poses'], {k: len(v) for k, v in removed.items()}, per, rep['export_md5'])
    return rep


def manifest(rep, pose_tab):
    E = L.EXPORT
    lines = ['# EXPORT MANIFEST · Swoobah Man thief + cyan · S49 r4 export (rigotty, 2026-09-27)', '',
             'Source: `output/cast-s49-sheets-r3/export` (thief `%s`, cyan `%s`), read-only. This export = the r3 json with every kept r3 '
             'animation byte-identical and in the same order, MINUS the %d r3 poses that only the re-baked v5.1 cells used, PLUS the %d new poses '
             'of `KEY-POSES-THIEF-CYAN-v5.1-DELTA.md` (hit front incl. the X1 key route, idle_break_b front, move_in_from_b front, '
             'move_hit front / side) appended in pose-id order. The r4 json minus the new animations re-serialises to the r3 json minus the '
             'removed poses byte for byte. Images: byte copies of r3 except `thief/images/front/stub-L.png` = plates-v5 (`%s`). Cyan: byte-identical to r3.'
             % (L.SRC_MD5['thief'], L.SRC_MD5['cyan'], len(rep['removed_r3_poses']['thief']), rep['new_poses']['thief'], L.PLATE_V5_MD5), '',
             '| file | md5 | bytes | poses |', '|---|---|---|---|']
    for rig in ('thief', 'cyan'):
        p = E / rig / f'{rig}-proof.json'
        n = {o: sum(1 for v in pose_tab[rig].values() if v['origin'] == o) for o in ('r3c', 'r2-new', 'r3-new', 'r4-new')}
        lines.append(f"| `{rig}/{rig}-proof.json` | `{L.md5(p)}` | {p.stat().st_size} | r3c {n['r3c']} + r2 {n['r2-new']} + r3 {n['r3-new']} + r4 {n['r4-new']} |")
    lines += ['', 'Scale unchanged (proof-r3c MANIFEST): thief 45/55 game px per rig unit; cyan_px_per_rig 0.5. Spine 4.2 json, one single-key '
              'animation `p_<pose id>` per distinct pose; the pose id per engine cell is in `../sheets.json` (`s49.cells`).', '',
              '## New cells by record (r4)', '', '| record | cells |', '|---|---|']
    for k, n in sorted(rep['new_cells_by_record'].items()):
        lines.append(f'| thief {k} | {n} |')
    lines += ['', '## Images', '', '| file | md5 |', '|---|---|']
    for rig in ('thief', 'cyan'):
        for f in sorted((E / rig / 'images').rglob('*')):
            if f.is_file():
                lines.append(f'| `{rig}/{f.relative_to(E / rig).as_posix()}` | `{L.md5(f)}` |')
    (E / 'MANIFEST.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
