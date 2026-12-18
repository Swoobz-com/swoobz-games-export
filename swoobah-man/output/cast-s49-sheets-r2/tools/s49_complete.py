# -*- coding: utf-8 -*-
"""S49 r2 - stage 0: COMPLETE the export (gaps G1-G6 of the r1 bake) with the round-3c GENERATOR, no new keys, no new motion design.

What it does (rigotty, 2026-09-26):
 1. Labels the proof-r3c SOURCE export (md5-asserted) with the proof's own generator (s49_label -> build/coverage-r3c.json) and plans the
    engine records (s49_plan). Every reachable cell that is NOT in the source export is a gap cell; its pose record comes from the SAME
    generator call the proof uses for that cell (script_r3.tpose / cpose over anim.py / anim_r3.py, imported read-only). G7 (thief
    idle-break A / B) is reserved for animotty and is NOT generated; G8 has no generator at all.
 2. Step twins (script_r3.make_twins rule): every new walk-sampled / stop (c) pose gets its twin too (wf <-> wf+8, W1 <-> W3, W2 <-> W4).
 3. CONTROL of the path: every pose of the source export is regenerated through proof-r3c/tools/write_rigs.anim_entry with the proof's own
    ground tables (build/ground-walk.json + ground-solve.json) and compared as JSON text with the exported entry (must be equal for all).
 4. GROUND for the new thief poses = the proof's solver (proof-r3c/tools/rebuild.py st_ground (b)), re-run on the new poses only:
    raw render (lift = L_walk for walk-sampled side poses, m 0) at SS 12 / unit 12*45/55 / canvas 100x96 root (50,80) -> alpha >= 64 rows
    below the root; need = max(0, rows - 4); twins take the larger need; lift = min(need, 14 rows); if still > 4 rows, cloak x0.85^m,
    m = the first of 1..12 that passes, twins share the larger m. CONTROL of the solver: the same raw render of every SOURCE thief pose must
    reproduce proof-r3c/build/ground-raw.json row for row.
 5. Writes OUT/export/<rig>/<rig>-proof.json = the source doc, every source animation byte-identical and in the same order, the new
    animations appended (sorted by pose id); images = byte copies. Then the proof's ASSERT render (exit 4 = ground > 0.40 game px) on every
    new thief pose. -> build/complete.json, build/poses-<rig>.json, export/MANIFEST.md.
"""
import json, shutil, math
from pathlib import Path
import s49_lib as L
import s49_label as LB
import s49_plan as PL
import write_rigs as W                     # proof-r3c/tools (on sys.path via s49_label), read-only
A, R, S = LB.A, LB.R, LB.S

UNIT_T = 12 * 45 / 55
CANVAS_T = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}
ROW_CAP, TARGET_ROWS = 14, 4
SKIN = {'F': 'front', 'S': 'side', 'B': 'back'}
GAP_ID = {('thief', 'turn'): 'G1', ('thief', 'look_s_up'): 'G2', ('thief', 'look_f_l'): 'G2', ('thief', 'look_f_r'): 'G2',
          ('thief', 'look_b_l'): 'G2', ('thief', 'look_b_r'): 'G2', ('thief', 'move_out'): 'G3', ('thief', 'move_out_w2'): 'G3',
          ('thief', 'move_out_w4'): 'G3', ('cyan', 'idle'): 'G4', ('cyan', 'move'): 'G5', ('cyan', 'move_in'): 'G5', ('cyan', 'move_out'): 'G5',
          ('cyan', 'taunt'): 'G5', ('cyan', 'turn_0172'): 'G6', ('cyan', 'turn_0506'): 'G6', ('cyan', 'turn_0839'): 'G6'}


def twin_of(pid):
    """script_r3.make_twins, for ONE pose (same code path; registers the twin in the store)."""
    g = S.STORE.gen.get(pid)
    if not g:
        return None
    if g[0] == 'walk':
        _, view, wf, lav = g
        twf = (wf + 8) % 16
        ch = R.thief_walk(twf, view); att = {}
        if lav:
            ch, att = R.la_apply(ch, att, lav)
        return S.tpose(view, ch, (), att, 'walk', S.walk_gen(view, twf, lav))
    if g[0] == 'stopc':
        flip = {'W1': 'W3', 'W3': 'W1', 'W2': 'W4', 'W4': 'W2'}
        _, view, n, bk = g
        tb = flip[bk]
        frm = R.thief_walk(4 * ['W1', 'W2', 'W3', 'W4'].index(tb), view)
        return S.tpose(view, R.soft_mix(frm, R.thief_stop(n, view), n, view), (), {}, 'lean', ('stopc', view, n, tb))
    return None


def check_refs(doc, entry, skin):
    """every bone / slot an animation names exists in the structure (spine-core would refuse it otherwise); every attachment key names an
    attachment of the pose's skin or the default skin (a name that is in neither resolves to null = hidden at runtime)."""
    bones = {b['name'] for b in doc['bones']}
    slots = {s['name'] for s in doc['slots']}
    atts = {(sl, a) for x in doc['skins'] if x['name'] in (skin, 'default') for sl, d in x.get('attachments', {}).items() for a in d}
    bad = [b for b in entry.get('bones', {}) if b not in bones]
    bad += [s for s in entry.get('slots', {}) if s not in slots]
    for sl, t in entry.get('slots', {}).items():
        for k in t.get('attachment', []):
            if k['name'] is not None and (sl, k['name']) not in atts:
                bad.append(f'{sl}:{k["name"]}')
    return bad


def complete(tmp):
    tmp = Path(tmp)
    src_text, src_doc = {}, {}
    for rig in ('thief', 'cyan'):
        p = L.SRC_EXPORT / rig / f'{rig}-proof.json'
        assert L.md5(p) == L.SRC_MD5[rig]
        t = p.read_text(encoding='utf-8')
        d = json.loads(t)
        assert json.dumps(d) == t, f'{rig}: the source json does not round-trip through json.loads / dumps byte for byte'
        src_text[rig], src_doc[rig] = t, d
    cov = LB.build(L.SRC_EXPORT, L.SRC_MD5, 'coverage-r3c.json')
    plan = PL.plan(cov)
    L.jw(L.OUT / 'build' / 'plan-r3c.json', plan)
    old = {rig: [a[2:] for a in src_doc[rig]['animations'] if a.startswith('p_')] for rig in ('thief', 'cyan')}
    olds = {rig: set(v) for rig, v in old.items()}
    new = {'thief': {}, 'cyan': {}}                              # pid -> [where]
    left_for_animotty = []
    for g in plan['gaps']:
        where = f"{g['clip']}/{g['skin']}"
        if g.get('reserved_for'):
            left_for_animotty.append({'figure': g['figure'], 'clip': g['clip'], 'skin': g['skin'], 'cells': g['missing'], 'why': g['reserved_for']})
            continue
        for c in g['missing_cells']:
            assert c['pid'] not in olds[g['figure']]
            new[g['figure']].setdefault(c['pid'], []).append(where + ' ' + ','.join(f'{k}{v}' for k, v in c.items() if k in ('n', 'wf', 'ff', 'entry_phase')))
    # step twins of the new thief poses
    twins = {}
    for pid in sorted(new['thief']):
        t = twin_of(pid)
        if t is None:
            continue
        twins[pid] = t
        assert t not in olds['thief'], f'the twin {t} of a NEW pose {pid} is a SOURCE pose: the pair rule would change a source lift'
        new['thief'].setdefault(t, []).append(f'step twin of {pid}')
    for pid in list(twins):
        twins.setdefault(twins[pid], pid)
    rep = {'source_md5': dict(L.SRC_MD5), 'left_for_animotty': left_for_animotty, 'new_poses': {r: len(v) for r, v in new.items()}}
    # ---- CONTROL 1: every source pose regenerated through the proof's writer == the exported entry (JSON text)
    walk, solve = W.ground_tables()
    ctl = {}
    slot_index = {rig: {s['name']: i for i, s in enumerate(src_doc[rig]['slots'])} for rig in ('thief', 'cyan')}

    def entry(rig, pid, lift=None, m=None, solve_tab=None):
        rec = S.STORE.poses[rig][pid]
        if rig == 'thief':
            if lift is None:
                lift, m = W.pose_ground(pid, rec, walk, solve_tab if solve_tab is not None else solve)
            return W.anim_entry(rec, 'thief', slot_index['thief'], lift, m)
        return W.anim_entry(rec, 'cyan', slot_index['cyan'], idle=A.IDLE)

    for rig in ('thief', 'cyan'):
        eq, miss, diff = 0, [], []
        for pid in old[rig]:
            if pid not in S.STORE.poses[rig]:
                miss.append(pid); continue
            if json.dumps(entry(rig, pid)) == json.dumps(src_doc[rig]['animations']['p_' + pid]):
                eq += 1
            else:
                diff.append(pid)
        ctl[rig] = {'source_poses': len(old[rig]), 'regenerated_equal_json': eq, 'not_regenerated': miss, 'differ': diff}
        assert not miss and not diff, (rig, miss[:5], diff[:5])
    rep['control_regenerate_source_entries'] = ctl
    # ---- GROUND (b) for the new thief poses (+ CONTROL 2: the solver's raw render reproduces the proof's ground-raw.json)
    PT = S.STORE.poses['thief']
    raw_doc = json.loads(src_text['thief'])
    raw_doc['animations'] = {'setup': raw_doc['animations']['setup']}
    allp = old['thief'] + sorted(new['thief'])
    for pid in allp:
        raw_doc['animations']['p_' + pid] = entry('thief', pid, solve_tab={'poses': {}})       # L_walk only, m 0 (the solver's raw state)
    jp = tmp / 'ground_raw_doc.json'
    jp.write_text(json.dumps(raw_doc), encoding='utf-8')
    st = L.render(tmp, 'g_raw', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in allp], 12, UNIT_T, CANVAS_T, json_path=jp,
                  images=L.SRC_EXPORT / 'thief' / 'images')
    rows = {p: st['rec'][p]['stats']['a64']['below_rows'] for p in allp}
    graw = L.jr(L.PROOF / 'build' / 'ground-raw.json')
    bad_raw = [p for p in old['thief'] if graw[p]['raw_rows_below_a64_after_baseline_and_Lwalk'] != rows[p]]
    rep['control_ground_raw_rows'] = {'source_thief_poses': len(old['thief']), 'equal_to_proof_ground_raw': len(old['thief']) - len(bad_raw),
                                      'differ': bad_raw[:20]}
    assert not bad_raw, f'the raw ground render does not reproduce proof-r3c ground-raw.json: {bad_raw[:5]}'
    nw = sorted(new['thief'])
    need = {p: max(0, rows[p] - TARGET_ROWS) for p in nw}
    for p in nw:
        if p in twins:
            need[p] = max(need[p], need[twins[p]])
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
            assert ok, f'new pose {p} cannot reach rule G with lift {lift[p]} rows and cloak x0.85^12'
            msel[p] = ok[0]
        for p in nw:
            if p in twins:
                msel[p] = max(msel[p], msel.get(twins[p], 0))
    solve_new = {p: {'lift_rows': lift[p], 'm': msel[p]} for p in nw if lift[p] or msel[p]}
    rep['ground_new'] = {'rule': 'proof-r3c rebuild.py st_ground (b) on the new poses: need = max(0, raw rows - 4), twins the larger, cap 14 rows, '
                                 'then cloak x0.85^m (first m 1..12 that passes), twins share m', 'L_walk_rows': walk['L_walk_rows'],
                         'raw_rows': {p: rows[p] for p in nw}, 'solved': solve_new, 'lifted': sum(1 for v in solve_new.values() if v['lift_rows']),
                         'cloak_reduced': sum(1 for v in solve_new.values() if v['m'])}
    # ---- write the completed export
    E = L.EXPORT
    if E.exists():
        shutil.rmtree(E)
    pose_tab = {}
    for rig in ('thief', 'cyan'):
        doc = json.loads(src_text[rig])
        refs_bad = {}
        src_unres = set()                                          # unresolved attachment keys the SOURCE export already carries, per skin
        for pid in old[rig]:
            sk = S.STORE.poses[rig][pid]['skin']
            src_unres |= {(sk, b) for b in check_refs(doc, doc['animations']['p_' + pid], sk)}
        for pid in sorted(new[rig]):
            e = entry(rig, pid, solve_tab={'poses': solve_new}) if rig == 'thief' else entry(rig, pid)
            sk = S.STORE.poses[rig][pid]['skin']
            b = [x for x in check_refs(doc, e, sk) if (sk, x) not in src_unres]
            if b:
                refs_bad[pid] = b
            doc['animations']['p_' + pid] = e
        assert not refs_bad, (rig, list(refs_bad.items())[:3])
        rep.setdefault('unresolved_attachment_keys_inherited_from_source', {})[rig] = sorted('%s %s' % x for x in src_unres)
        out_text = json.dumps(doc)
        back = json.loads(out_text)
        for pid in new[rig]:
            del back['animations']['p_' + pid]
        assert json.dumps(back) == src_text[rig], f'{rig}: the completed json minus the new animations is not the source text'
        (E / rig).mkdir(parents=True)
        (E / rig / f'{rig}-proof.json').write_text(out_text, encoding='utf-8')
        shutil.copytree(L.SRC_EXPORT / rig / 'images', E / rig / 'images')
        for f in (L.SRC_EXPORT / rig / 'images').rglob('*'):
            if f.is_file():
                assert L.md5(f) == L.md5(E / rig / 'images' / f.relative_to(L.SRC_EXPORT / rig / 'images'))
        pt = {}
        for pid in old[rig] + sorted(new[rig]):
            rec = S.STORE.poses[rig][pid]
            row = {'skin': rec['skin'], 'origin': 'r3c' if pid in olds[rig] else 'r2-new'}
            if rig == 'thief':
                row.update(ground=rec.get('ground'), gen=S.STORE.gen.get(pid), twin=twins.get(pid))
            if pid in new[rig]:
                row['cells'] = new[rig][pid]
                if rig == 'thief':
                    row['ground_solve'] = {'raw_rows': rows[pid], **solve_new.get(pid, {'lift_rows': 0, 'm': 0})}
            pt[pid] = row
        pose_tab[rig] = pt
        L.jw(L.OUT / 'build' / f'poses-{rig}.json', pt)
    L.refresh_export_md5()
    # ---- the proof's ASSERT render on every new thief pose (ground <= 0.40 game px, alpha >= 64)
    sa = L.render(tmp, 'g_assert', 'thief', [{'pid': p, 'skin': PT[p]['skin']} for p in nw], 12, UNIT_T, CANVAS_T, mode='assert', ok_codes=(0, 4))
    rep['assert_new_thief'] = {'poses': len(nw), 'exit': sa['_exit'], 'failed': sa.get('failed'),
                               'max_below_a64_game_px': max((v['stats']['a64']['below'] for v in sa['rec'].values()), default=None)}
    assert sa['_exit'] == 0, f"ASSERT render failed on {sa.get('failed')}"
    # ---- per gap summary
    per_gap = {}
    twin_only = []
    for rig in ('thief', 'cyan'):
        for pid, wh in new[rig].items():
            cells = [w for w in wh if not w.startswith('step twin')]
            if not cells:
                twin_only.append(pid)
            for w in cells:
                clip = w.split('/')[0]
                gid = GAP_ID.get((rig, clip), '?')
                per_gap.setdefault(gid, {}).setdefault(f'{rig} {w.split(" ")[0]}', 0)
                per_gap[gid][f'{rig} {w.split(" ")[0]}'] += 1
    rep['new_cells_by_gap'] = per_gap
    rep['new_poses_that_are_only_step_twins'] = twin_only
    rep['note_cells_vs_poses'] = ('cells count engine cells; poses count distinct pose ids (a pose that serves two cells is exported once), so '
                                  'the per-gap cell sum can exceed the new pose count')
    rep['export_md5'] = dict(L.EXPORT_MD5)
    rep['poses_total'] = {rig: len(pose_tab[rig]) for rig in pose_tab}
    L.jw(L.OUT / 'build' / 'complete.json', rep)
    manifest(rep, pose_tab, new)
    return rep


def manifest(rep, pose_tab, new):
    E = L.EXPORT
    lines = ['# EXPORT MANIFEST · Swoobah Man thief + cyan · S49 r2 COMPLETED export (rigotty, 2026-09-26)', '',
             'Source: `output/cast-expressive-20260924/proof-r3c/export` (thief `%s`, cyan `%s`), read-only. This export = the source json with every '
             'source animation byte-identical and in the same order (the new json minus the new animations re-serialises to the source text byte for byte), plus the '
             'poses the engine can reach that the proof never played (r1 bake gaps G1-G6), generated by the round-3c generator (same keys, same '
             'rules, the proof\'s ground solver). Images are byte copies. G7 (thief idle-break A/B) and G8 (thief hit, cyan strike/spook) are NOT here: '
             'reserved for animotty\'s spec.' % (L.SRC_MD5['thief'], L.SRC_MD5['cyan']), '',
             '| file | md5 | bytes | poses (source + new) |', '|---|---|---|---|']
    for rig in ('thief', 'cyan'):
        p = E / rig / f'{rig}-proof.json'
        n_old = sum(1 for v in pose_tab[rig].values() if v['origin'] == 'r3c')
        lines.append(f'| `{rig}/{rig}-proof.json` | `{L.md5(p)}` | {p.stat().st_size} | {n_old} + {len(new[rig])} |')
    lines += ['', 'Scale unchanged (proof-r3c MANIFEST): thief 45/55 game px per rig unit; cyan_px_per_rig 0.5. Runtime: Spine 4.2 json, one '
              'single-key animation `p_<pose id>` per distinct pose; the pose id per engine cell is in `../sheets.json` (`s49.cells`).', '',
              '## New poses by gap', '', '| gap | record | poses |', '|---|---|---|']
    for gid, d in sorted(rep['new_cells_by_gap'].items()):
        for k, n in sorted(d.items()):
            lines.append(f'| {gid} | {k} | {n} |')
    lines += ['', '## Images', '', '| file | md5 |', '|---|---|']
    for rig in ('thief', 'cyan'):
        for f in sorted((E / rig / 'images').rglob('*')):
            if f.is_file():
                lines.append(f'| `{rig}/{f.relative_to(E / rig).as_posix()}` | `{L.md5(f)}` |')
    (E / 'MANIFEST.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
