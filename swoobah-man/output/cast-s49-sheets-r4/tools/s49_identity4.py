# -*- coding: utf-8 -*-
"""S49 r4 - stage 'identity': PROOF that every record outside the changed list is byte / pixel identical to r3 (rigotty, 2026-09-27).

 Changed list (declared before the bake):
   v5.1 re-key   hit/front, idle_break_b/front, move_in_from_b/front, move_hit/front, move_hit/side (new pose ids on the re-keyed cells)
   plates-v5     the same front records + caught/front (the stub-L root rim shows on raised cells; the pose ids stay)
 I1 JSON   r4 json vs r3 json: every kept r3 animation text-identical and in order, non-animation keys identical, r4 minus the added
           animations == r3 minus the removed poses (bytes); images byte-identical except thief front/stub-L.png (= plates-v5).
 I3 SHEETS every r3 record (figures + partial): the r4 record entry (sheets.json, whole dict) equal; the PNG file md5 equal; decoded RGBA
           equal. For the changed records, per cell: the pose id kept or replaced, max |d|, changed px; every cell outside the v5.1 re-key list
           must keep its pose id (a pixel change there = the plate only).
 -> build/identity.json
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
import s49_lib as L
import s49_r4 as R4

REKEY = {('hit', 'front'): set(range(1, 16)), ('idle_break_b', 'front'): set(range(1, 26)), ('move_in_from_b', 'front'): set(range(0, 5)),
         ('move_hit', 'front'): set(range(16)), ('move_hit', 'side'): set(range(16))}      # v5.1 cells (+ the X1 route on hit f1-f4 / f13-f15)
PLATE = {('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front')}


def _png(p):
    return np.asarray(Image.open(p).convert('RGBA'))


def records(man):
    for sect in ('figures', 'partial'):
        for fig, F in man[sect].items():
            clips = F['clips'] if sect == 'figures' else F
            for clip, bys in clips.items():
                for skin, r in bys.items():
                    yield sect, fig, clip, skin, r


def run(tmp, man):
    out = {'what': 'every r3 record outside the changed list byte / pixel identical in r4; the changed cells listed with their cause'}
    ext = L.jr(L.OUT / 'build' / 'extend.json')
    i1 = {}
    for rig in ('thief', 'cyan'):
        s = json.loads((L.SRC_EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8'))
        n = json.loads((L.EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8'))
        rem = ['p_' + p for p in ext['removed_r3_poses'][rig]]
        keys_same = {k: json.dumps(s[k]) == json.dumps(n.get(k)) for k in s if k != 'animations'}
        sa = [k for k in s['animations'] if k not in rem]
        na = list(n['animations'])
        added = [k for k in na if k not in s['animations']]
        ent_same = sum(1 for k in sa if k in n['animations'] and json.dumps(s['animations'][k]) == json.dumps(n['animations'][k]))
        back = dict(n); back['animations'] = {k: v for k, v in n['animations'].items() if k in s['animations']}
        ref = dict(s); ref['animations'] = {k: v for k, v in s['animations'].items() if k not in rem}
        imd = {}
        for f in (L.SRC_EXPORT / rig / 'images').rglob('*'):
            if f.is_file():
                rel = f.relative_to(L.SRC_EXPORT / rig / 'images').as_posix()
                if L.md5(f) != L.md5(L.EXPORT / rig / 'images' / rel):
                    imd[rel] = [L.md5(f), L.md5(L.EXPORT / rig / 'images' / rel)]
        i1[rig] = {'r3_md5': L.md5(L.SRC_EXPORT / rig / f'{rig}-proof.json'), 'r4_md5': L.md5(L.EXPORT / rig / f'{rig}-proof.json'),
                   'non_animation_keys_identical': all(keys_same.values()), 'r3_animations_kept': len(sa), 'kept_entries_text_identical': ent_same,
                   'order_kept': na[:len(sa)] == sa, 'removed': len(rem), 'added': len(added),
                   'r4_minus_added_equals_r3_minus_removed_bytes': json.dumps(back) == json.dumps(ref), 'images_differing': imd}
        i1[rig]['PASS'] = (i1[rig]['non_animation_keys_identical'] and ent_same == len(sa) and i1[rig]['order_kept']
                           and i1[rig]['r4_minus_added_equals_r3_minus_removed_bytes']
                           and imd == ({'front/stub-L.png': [L.PLATE_R3_MD5, L.PLATE_V5_MD5]} if rig == 'thief' else {}))
    out['I1_json'] = i1
    r3 = L.jr(L.R3 / 'sheets.json')
    idx4 = {(sect, fig, clip, skin): r for sect, fig, clip, skin, r in records(man)}
    same_rec, diff_rec, missing, drive_changes = [], [], [], []
    changed = {}
    for sect, fig, clip, skin, r in records(r3):
        key = (sect, fig, clip, skin)
        r4 = idx4.get(key)
        if r4 is None:
            missing.append('/'.join(key)); continue
        f3, f4 = L.R3 / r['file'], L.OUT / r4['file']
        md_same = L.md5(f3) == L.md5(f4)
        a, b = _png(f3).astype(np.int32), _png(f4).astype(np.int32)
        px_same = a.shape == b.shape and not np.any(a != b)
        nodrive = lambda x: dict(x, s49={k: v for k, v in x['s49'].items() if k != 'drive'})
        rec_same = json.dumps(nodrive(r), sort_keys=True) == json.dumps(nodrive(r4), sort_keys=True)
        if r['s49'].get('drive') != r4['s49'].get('drive'):
            drive_changes.append({'record': '/'.join(key), 'r3': r['s49'].get('drive'), 'r4': r4['s49'].get('drive')})
        in_list = fig == 'thief' and ((clip, skin) in REKEY or (clip, skin) in PLATE)
        if not in_list:
            (same_rec if (md_same and px_same and rec_same) else diff_rec).append({'record': '/'.join(key), 'png_md5_same': md_same,
                                                                                   'pixels_same': px_same, 'record_entry_same': rec_same})
            continue
        W = r['cell'][0]
        cells = []
        for i, (c3, c4) in enumerate(zip(r['s49']['cells'], r4['s49']['cells'])):
            d = np.abs(a[:, i * W:(i + 1) * W] - b[:, i * W:(i + 1) * W])
            cells.append({'i': i, 'pid_r3': c3['pid'], 'pid_r4': c4['pid'], 'rekeyed': c3['pid'] != c4['pid'], 'max_abs_d': int(d.max()),
                          'changed_px': int((d.max(axis=2) > 0).sum())})
        rk = REKEY.get((clip, skin), set())
        bad = [c['i'] for c in cells if c['rekeyed'] and c['i'] not in rk]
        changed['/'.join(key)] = {'frames': len(cells), 'rekeyed_cells': [c['i'] for c in cells if c['rekeyed']],
                                  'plate_only_changed_cells': [c['i'] for c in cells if not c['rekeyed'] and c['max_abs_d'] > 0],
                                  'identical_cells': [c['i'] for c in cells if not c['rekeyed'] and c['max_abs_d'] == 0],
                                  'rekeyed_outside_the_v5.1_list': bad, 'per_cell': cells,
                                  'record_entry_same_except_cells': json.dumps({k: v for k, v in r.items() if k != 's49'}, sort_keys=True) ==
                                  json.dumps({k: v for k, v in r4.items() if k != 's49'}, sort_keys=True)}
    added = sorted('/'.join(k) for k in idx4 if k not in {(s_, f_, c_, k_) for s_, f_, c_, k_, _ in records(r3)})
    out['I3_sheets'] = {'records_r3': len(same_rec) + len(diff_rec) + len(missing) + len(changed), 'outside_changed_list': len(same_rec) + len(diff_rec),
                        'outside_identical_png_bytes_pixels_entry': len(same_rec), 'outside_differing': diff_rec, 'missing_in_r4': missing,
                        'added_in_r4': added, 'changed_list': changed, 'drive_text_changes (declared: v5.1 D3 rule text)': drive_changes,
                        'PASS': not diff_rec and not missing and not added and all(not v['rekeyed_outside_the_v5.1_list'] and v['record_entry_same_except_cells']
                                                                                 for v in changed.values())}
    tot = {'rekeyed': sum(len(v['rekeyed_cells']) for v in changed.values()),
           'plate_only': sum(len(v['plate_only_changed_cells']) for v in changed.values()),
           'identical_in_changed_records': sum(len(v['identical_cells']) for v in changed.values())}
    out['I3_sheets']['totals'] = tot
    out['sheets_json_top'] = {k: json.dumps(r3.get(k), sort_keys=True) == json.dumps(man.get(k), sort_keys=True) for k in r3 if k not in ('figures', 'partial')}
    out['PASS'] = all(v['PASS'] for v in i1.values()) and out['I3_sheets']['PASS']
    L.jw(L.OUT / 'build' / 'identity.json', out)
    print('identity', 'PASS' if out['PASS'] else 'FAIL', {r: (i1[r]['kept_entries_text_identical'], i1[r]['r3_animations_kept']) for r in i1},
          'outside identical', len(same_rec), 'differ', len(diff_rec), 'changed', tot)
    return out
