# -*- coding: utf-8 -*-
"""S49 r3 - stage 0: EXTEND the r2 export with the NEW ACTIONS of spec v5 (G7 thief idle-break A / B + move_in_from_b; G8 thief hit +
move_hit, cyan strike + spook; the optional thief caught) and apply D4 (rigotty, 2026-09-26).

 1. Labels the r2 export (md5-asserted, read-only) with the generator + s49_actions (s49_label -> build/coverage-r2.json) and plans the
    records (s49_plan). Every planned cell whose pose id is NOT an animation of the r2 export is a NEW pose (G7 / G8 / D4).
 2. CONTROL: every r2 pose except the D4 cell is regenerated through proof-r3c write_rigs.anim_entry with the ground tables the r2 export
    was written with (proof-r3c build/ground-walk.json + ground-solve.json + the r2 solve table build/complete.json 'ground_new') and must
    equal the r2 entry as JSON text (proves the generator path is the one that made the r2 poses).
 3. GROUND for the new thief poses = the proof's solver (as r2 s49_complete): raw render (L_walk for walk-ground side poses) at SS 12, alpha
    >= 64 rows below the root; need = max(0, rows - 4); move_hit twins (wf <-> wf + 8) take the larger; lift = min(need, 14 rows); then the
    cloak x0.85^m reduction if still > 4 rows. The lift is written into the pose's own p_ keys (X4).
 4. Writes OUT/export/<rig>/<rig>-proof.json = the r2 doc with p_6d483fad14cf (the D4 cell's r2 pose, used by no other cell) removed and the
    new animations appended (sorted by pose id); images = byte copies. Identity: r3 minus the added animations == r2 minus p_6d483fad14cf,
    byte for byte. Then the proof's ASSERT render (ground <= 0.40 game px) on every new thief pose.
 -> build/extend.json, build/poses-<rig>.json, export/MANIFEST.md
"""
import json, shutil
from pathlib import Path
import s49_lib as L
import s49_label as LB
import s49_plan as PL
import write_rigs as W
S = LB.S

UNIT_T = 12 * 45 / 55
CANVAS_T = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}
ROW_CAP, TARGET_ROWS = 14, 4
D4_OLD = '6d483fad14cf'
GAP_ID = {'idle_break_a': 'G7', 'idle_break_b': 'G7', 'move_in_from_b': 'G7', 'hit': 'G8', 'move_hit': 'G8', 'caught': 'G8 (optional)',
          'strike': 'G8', 'spook': 'G8', 'look_f_l': 'D4'}


def check_refs(doc, entry, skin):
    bones = {b['name'] for b in doc['bones']}
    slots = {s['name'] for s in doc['slots']}
    atts = {(sl, a) for x in doc['skins'] if x['name'] in (skin, 'default') for sl, d in x.get('attachments', {}).items() for a in d}
    bad = [b for b in entry.get('bones', {}) if b not in bones]
    bad += [s for s in entry.get('slots', {}) if s not in slots]
    for d in entry.get('drawOrder', []):
        bad += [o['slot'] for o in d['offsets'] if o['slot'] not in slots]
    for sl, t in entry.get('slots', {}).items():
        for k in t.get('attachment', []):
            if k['name'] is not None and (sl, k['name']) not in atts:
                bad.append(f'{sl}:{k["name"]}')
    return bad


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
    cov = LB.build(L.SRC_EXPORT, L.SRC_MD5, 'coverage-r2.json')
    plan = PL.plan(cov)
    L.jw(L.OUT / 'build' / 'plan-r2.json', plan)
    old = {rig: [a[2:] for a in src_doc[rig]['animations'] if a.startswith('p_')] for rig in ('thief', 'cyan')}
    olds = {rig: set(v) for rig, v in old.items()}
    new = {'thief': {}, 'cyan': {}}
    for g in plan['gaps']:
        where = f"{g['clip']}/{g['skin']}"
        for c in g['missing_cells']:
            assert c['pid'] not in olds[g['figure']]
            new[g['figure']].setdefault(c['pid'], []).append(where + ' ' + ','.join(f'{k}{v}' for k, v in c.items() if k in ('n', 'wf', 'j')))
    for fig, byc in plan['figures'].items():                       # records that are complete in r2 already hold no new pose
        pass
    # the D4 cell: its r2 pose leaves the export (no other cell uses it)
    used = {c['pid'] for fig in ('thief',) for byc in plan['figures'][fig].values() for r in byc.values() for c in r['cells']}
    used |= {c['pid'] for byc in plan['partial']['thief'].values() for r in byc.values() for c in r['cells']}
    removed = sorted(p for p in olds['thief'] if p not in used and p == D4_OLD)
    assert removed == [D4_OLD], f'D4: the r2 pose {D4_OLD} is still used by a cell, or is not the only one removed'
    unused_other = sorted(p for p in olds['thief'] if p not in used and p != D4_OLD)
    rep = {'source_md5': dict(L.SRC_MD5), 'new_poses': {r: len(v) for r, v in new.items()}, 'removed_r2_poses': removed,
           'r2_poses_used_by_no_cell_kept': {'count': len(unused_other), 'why': 'step twins / rest / idle refs exported by r3c/r2 (kept unchanged)'}}
    # ---- CONTROL: every r2 pose (except the D4 one) regenerated == the r2 entry (JSON text)
    walk, solve = W.ground_tables()
    r2comp = L.jr(L.R2 / 'build' / 'complete.json')
    solve_r2 = {'poses': dict(solve['poses'], **r2comp['ground_new']['solved'])}
    slot_index = {rig: {s['name']: i for i, s in enumerate(src_doc[rig]['slots'])} for rig in ('thief', 'cyan')}

    def entry(rig, pid, solve_tab):
        rec = S.STORE.poses[rig][pid]
        if rig == 'thief':
            lift, m = W.pose_ground(pid, rec, walk, solve_tab)
            return W.anim_entry(rec, 'thief', slot_index['thief'], lift, m)
        return W.anim_entry(rec, 'cyan', slot_index['cyan'], idle=LB.A.IDLE)

    ctl = {}
    for rig in ('thief', 'cyan'):
        eq, miss, diff = 0, [], []
        for pid in old[rig]:
            if pid in removed:
                continue
            if pid not in S.STORE.poses[rig]:
                miss.append(pid); continue
            if json.dumps(entry(rig, pid, solve_r2)) == json.dumps(src_doc[rig]['animations']['p_' + pid]):
                eq += 1
            else:
                diff.append(pid)
        ctl[rig] = {'r2_poses': len(old[rig]) - len(removed if rig == 'thief' else []), 'regenerated_equal_json': eq, 'not_regenerated': miss, 'differ': diff}
        assert not diff, (rig, diff[:5])
    rep['control_regenerate_r2_entries'] = ctl
    # ---- GROUND (b) for the new thief poses
    PT = S.STORE.poses['thief']
    nw = sorted(new['thief'])
    twin = {}
    cells_by_pid = {}
    for clip in ('move_hit',):
        for v, cells in cov['thief'][clip].items():
            for c in cells:
                cells_by_pid[(v, c['wf'])] = c['pid']
    for (v, wf), p in cells_by_pid.items():
        q = cells_by_pid[(v, (wf + 8) % 16)]
        if p in new['thief'] and q in new['thief'] and p != q:
            twin[p] = q
    raw_doc = json.loads(src_text['thief'])
    raw_doc['animations'] = {'setup': raw_doc['animations']['setup']}
    for pid in nw:
        raw_doc['animations']['p_' + pid] = entry('thief', pid, {'poses': {}})
    jp = tmp / 'ground_raw_doc.json'
    jp.write_text(json.dumps(raw_doc), encoding='utf-8')
    st = L.render(tmp, 'g_raw', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in nw], 12, UNIT_T, CANVAS_T, json_path=jp,
                  images=L.SRC_EXPORT / 'thief' / 'images')
    rows = {p: st['rec'][p]['stats']['a64']['below_rows'] for p in nw}
    need = {p: max(0, rows[p] - TARGET_ROWS) for p in nw}
    for p in nw:
        if p in twin:
            need[p] = max(need[p], need[twin[p]])
    lift = {p: min(n, ROW_CAP) for p, n in need.items()}
    still = [p for p in nw if rows[p] - lift[p] > TARGET_ROWS]
    msel = {p: 0 for p in nw}
    if still:
        vd = json.loads(src_text['thief'])
        vd['animations'] = {'setup': vd['animations']['setup']}
        for p in still:
            base = walk['L_walk_rows'] if PT[p].get('ground') == 'walk' else 0
            for m in range(1, 13):
                vd['animations'][f'p_{p}__m{m}'] = W.anim_entry(PT[p], 'thief', slot_index['thief'], (base + lift[p]) * W.ROW_RIG, m)
        vp = tmp / 'ground_var_doc.json'
        vp.write_text(json.dumps(vd), encoding='utf-8')
        s2 = L.render(tmp, 'g_var', 'thief', [{'pid': p, 'skin': PT[p]['skin'], 'anim': f'p_{p}__m{m}', 'key': f'{p}__m{m}'}
                                              for p in still for m in range(1, 13)], 12, UNIT_T, CANVAS_T, json_path=vp,
                      images=L.SRC_EXPORT / 'thief' / 'images')
        for p in still:
            ok = [m for m in range(1, 13) if s2['rec'][f'{p}__m{m}']['stats']['a64']['below_rows'] <= TARGET_ROWS]
            assert ok, f'new pose {p} cannot reach the ground rule'
            msel[p] = ok[0]
        for p in nw:
            if p in twin:
                msel[p] = max(msel[p], msel.get(twin[p], 0))
    solve_new = {p: {'lift_rows': lift[p], 'm': msel[p]} for p in nw if lift[p] or msel[p]}
    rep['ground_new'] = {'rule': 'r2 s49_complete (= proof-r3c rebuild.py st_ground (b)) on the r3-new poses; move_hit twins wf <-> wf+8 share the larger',
                         'L_walk_rows': walk['L_walk_rows'], 'raw_rows': rows, 'solved': solve_new, 'twins': twin,
                         'lifted': sum(1 for v in solve_new.values() if v['lift_rows']), 'cloak_reduced': sum(1 for v in solve_new.values() if v['m'])}
    solve_all = {'poses': dict(solve_r2['poses'], **solve_new)}
    # ---- write the r3 export
    E = L.EXPORT
    if E.exists():
        shutil.rmtree(E)
    r2poses = {rig: L.jr(L.R2 / 'build' / f'poses-{rig}.json') for rig in ('thief', 'cyan')}
    pose_tab = {}
    for rig in ('thief', 'cyan'):
        doc = json.loads(src_text[rig])
        for p in (removed if rig == 'thief' else []):
            del doc['animations']['p_' + p]
        ref = json.dumps(doc)                                     # r2 minus the removed pose
        refs_bad = {}
        for pid in sorted(new[rig]):
            e = entry(rig, pid, solve_all)
            b = check_refs(doc, e, S.STORE.poses[rig][pid]['skin'])
            if rig == 'cyan':
                b = [x for x in b if not (S.STORE.poses[rig][pid]['skin'] == 'back' and x.startswith('eyelid-'))]   # r3c back skin: eyelids resolve to null (r2 fact 2)
            if b:
                refs_bad[pid] = b
            doc['animations']['p_' + pid] = e
        assert not refs_bad, (rig, list(refs_bad.items())[:3])
        out_text = json.dumps(doc)
        back = json.loads(out_text)
        for pid in new[rig]:
            del back['animations']['p_' + pid]
        assert json.dumps(back) == ref, f'{rig}: r3 minus the new animations is not r2 minus the removed pose'
        (E / rig).mkdir(parents=True)
        (E / rig / f'{rig}-proof.json').write_text(out_text, encoding='utf-8')
        shutil.copytree(L.SRC_EXPORT / rig / 'images', E / rig / 'images')
        for f in (L.SRC_EXPORT / rig / 'images').rglob('*'):
            if f.is_file():
                assert L.md5(f) == L.md5(E / rig / 'images' / f.relative_to(L.SRC_EXPORT / rig / 'images'))
        pt = {p: r for p, r in r2poses[rig].items() if p not in removed}
        for pid in sorted(new[rig]):
            rec = S.STORE.poses[rig][pid]
            row = {'skin': rec['skin'], 'origin': 'r3-new', 'cells': new[rig][pid]}
            if rig == 'thief':
                row.update(ground=rec.get('ground'), twin=twin.get(pid), ground_solve={'raw_rows': rows[pid], **solve_new.get(pid, {'lift_rows': 0, 'm': 0})})
            pt[pid] = row
        pose_tab[rig] = pt
        L.jw(L.OUT / 'build' / f'poses-{rig}.json', pt)
    L.refresh_export_md5()
    sa = L.render(tmp, 'g_assert', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in nw], 12, UNIT_T, CANVAS_T, mode='assert', ok_codes=(0, 4))
    rep['assert_new_thief'] = {'poses': len(nw), 'exit': sa['_exit'], 'failed': sa.get('failed'),
                               'max_below_a64_game_px': max((v['stats']['a64']['below'] for v in sa['rec'].values()), default=None)}
    assert sa['_exit'] == 0, f"ASSERT render failed on {sa.get('failed')}"
    per = {}
    for rig in ('thief', 'cyan'):
        for pid, wh in new[rig].items():
            for w in wh:
                clip = w.split('/')[0]
                per.setdefault(GAP_ID.get(clip, '?'), {}).setdefault(f'{rig} {w.split(" ")[0]}', 0)
                per[GAP_ID.get(clip, '?')][f'{rig} {w.split(" ")[0]}'] += 1
    rep['new_cells_by_gap'] = per
    rep['export_md5'] = dict(L.EXPORT_MD5)
    rep['poses_total'] = {rig: len(pose_tab[rig]) for rig in pose_tab}
    L.jw(L.OUT / 'build' / 'extend.json', rep)
    manifest(rep, pose_tab)
    return rep


def manifest(rep, pose_tab):
    E = L.EXPORT
    lines = ['# EXPORT MANIFEST · Swoobah Man thief + cyan · S49 r3 export (rigotty, 2026-09-26)', '',
             'Source: `output/cast-s49-sheets-r2/export` (thief `%s`, cyan `%s`), read-only. This export = the r2 json with every r2 animation '
             'byte-identical and in the same order EXCEPT `p_%s` (the D4 cell look_f_l front wf4, replaced), plus the new actions of '
             '`KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md` (G7 idle-break A / B + move_in_from_b; G8 hit + move_hit, strike + spook; the optional '
             'caught). The r3 json minus the new animations re-serialises to the r2 json minus p_%s byte for byte. Images are byte copies.'
             % (L.SRC_MD5['thief'], L.SRC_MD5['cyan'], D4_OLD, D4_OLD), '',
             '| file | md5 | bytes | poses |', '|---|---|---|---|']
    for rig in ('thief', 'cyan'):
        p = E / rig / f'{rig}-proof.json'
        n = {o: sum(1 for v in pose_tab[rig].values() if v['origin'] == o) for o in ('r3c', 'r2-new', 'r3-new')}
        lines.append(f"| `{rig}/{rig}-proof.json` | `{L.md5(p)}` | {p.stat().st_size} | r3c {n['r3c']} + r2 {n['r2-new']} + r3 {n['r3-new']} |")
    lines += ['', 'Scale unchanged (proof-r3c MANIFEST): thief 45/55 game px per rig unit; cyan_px_per_rig 0.5. Spine 4.2 json, one single-key '
              'animation `p_<pose id>` per distinct pose; the pose id per engine cell is in `../sheets.json` (`s49.cells`).', '',
              '## New cells by gap', '', '| gap | record | cells |', '|---|---|---|']
    for gid, d in sorted(rep['new_cells_by_gap'].items()):
        for k, n in sorted(d.items()):
            lines.append(f'| {gid} | {k} | {n} |')
    lines += ['', '## Images', '', '| file | md5 |', '|---|---|']
    for rig in ('thief', 'cyan'):
        for f in sorted((E / rig / 'images').rglob('*')):
            if f.is_file():
                lines.append(f'| `{rig}/{f.relative_to(E / rig).as_posix()}` | `{L.md5(f)}` |')
    (E / 'MANIFEST.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
