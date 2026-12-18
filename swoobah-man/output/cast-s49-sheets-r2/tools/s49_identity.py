# -*- coding: utf-8 -*-
"""S49 r2 - stage 3b: PROOF that every pose that existed in proof-r3c is unchanged in the completed export (rigotty, 2026-09-26).

 I1 JSON: the completed json minus the new animations re-serialises to the proof-r3c json byte for byte; every r3c animation entry is
    text-identical (json.dumps) and in the same order; every non-animation key (skeleton, bones, slots, skins, physics) is text-identical.
 I2 RENDER: every r3c pose rendered by the proof renderer from the proof-r3c json (read-only) and from the completed json, at BOTH bake
    resolutions (sheet: SS 4 on the 2x-board unit; proof: 12 px per game px on the proof canvas): decoded RGBA compared pixel for pixel
    (and PNG bytes md5) -> pixels differing must be 0.
 I3 SHEETS: every cell of the r1 bake (output/cast-s49-sheets, read-only) vs the r2 cell of the same pose id + flip, aligned on the root
    (the uniform cell may grow with the new poses): max |d| over RGBA must be 0.
-> build/identity.json
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
import s49_lib as L


def _png(p):
    return np.asarray(Image.open(p).convert('RGBA'))


def run(tmp, man):
    tmp = Path(tmp)
    out = {'what': 'every proof-r3c pose unchanged in the completed export (JSON, render, sheet cell)'}
    # I1
    i1 = {}
    for rig in ('thief', 'cyan'):
        src_t = (L.SRC_EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8')
        new_t = (L.EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8')
        s, n = json.loads(src_t), json.loads(new_t)
        keys_same = {k: json.dumps(s[k]) == json.dumps(n.get(k)) for k in s if k != 'animations'}
        sa = list(s['animations']); na = list(n['animations'])
        order_same = na[:len(sa)] == sa
        ent_same = sum(1 for k in sa if json.dumps(s['animations'][k]) == json.dumps(n['animations'][k]))
        added = [k for k in na if k not in s['animations']]
        back = dict(n); back['animations'] = {k: v for k, v in n['animations'].items() if k in s['animations']}
        i1[rig] = {'source_md5': L.md5(L.SRC_EXPORT / rig / f'{rig}-proof.json'), 'completed_md5': L.md5(L.EXPORT / rig / f'{rig}-proof.json'),
                   'non_animation_keys_identical': keys_same, 'source_animations': len(sa), 'source_entries_text_identical': ent_same,
                   'source_order_kept': order_same, 'added_animations': len(added),
                   'completed_minus_added_reserialises_to_source_bytes': json.dumps(back) == src_t,
                   'images_identical': all(L.md5(f) == L.md5(L.EXPORT / rig / 'images' / f.relative_to(L.SRC_EXPORT / rig / 'images'))
                                           for f in (L.SRC_EXPORT / rig / 'images').rglob('*') if f.is_file())}
        i1[rig]['PASS'] = (all(keys_same.values()) and ent_same == len(sa) and order_same and i1[rig]['completed_minus_added_reserialises_to_source_bytes']
                           and i1[rig]['images_identical'])
    out['I1_json'] = i1
    # I2
    i2 = {}
    for rig in ('thief', 'cyan'):
        P = L.jr(L.OUT / 'build' / f'poses-{rig}.json')
        old = [{'pid': p, 'skin': r['skin']} for p, r in sorted(P.items()) if r['origin'] == 'r3c']
        src_json = L.SRC_EXPORT / rig / f'{rig}-proof.json'
        L.render(tmp, f'old_sheet_{rig}', rig, old, L.SS, L.SS * L.SCALE * L.BOARD_PER_RIG[rig], L.CANVAS[rig], json_path=src_json)
        L.render(tmp, f'old_ex_{rig}', rig, old, 12, L.PROOF_UNIT[rig], L.PROOF_CANVAS[rig], json_path=src_json)
        res = {}
        for lab, a, b in (('sheet_res', f'old_sheet_{rig}', f'sheet_{rig}'), ('proof_res', f'old_ex_{rig}', f'ex_{rig}')):
            npx, nposes, bytes_eq = 0, 0, 0
            for p in old:
                L.quiet_check('identity')
                fa, fb = tmp / a / f"{p['pid']}.png", tmp / b / f"{p['pid']}.png"
                bytes_eq += L.md5(fa) == L.md5(fb)
                x, y = _png(fa), _png(fb)
                d = int((x != y).any(axis=2).sum()) if x.shape == y.shape else x.size
                npx += d
                nposes += d > 0
            res[lab] = {'poses': len(old), 'poses_with_any_pixel_diff': nposes, 'pixels_differing': npx, 'png_bytes_identical': bytes_eq}
        i2[rig] = res
        i2[rig]['PASS'] = all(v['pixels_differing'] == 0 for v in res.values())
    out['I2_render'] = i2
    # I3
    r1 = L.jr(L.R1 / 'sheets.json')
    idx = {}
    for sect, base in (('figures', man['figures']), ('partial', man['partial'])):
        for fig, F in base.items():
            clips = F['clips'] if sect == 'figures' else F
            for clip, bys in clips.items():
                for skin, r in bys.items():
                    for i, c in enumerate(r['s49']['cells']):
                        idx.setdefault((fig, c['pid'], bool(c.get('flip'))), (r, i))
    cache = {}

    def cell(base, r, i):
        f = base / r['file']
        if f not in cache:
            cache[f] = _png(f)
        W = r['cell'][0]
        return cache[f][:, i * W:(i + 1) * W]

    n, mx, miss, worst = 0, 0, [], None
    for sect, base in (('figures', r1['figures']), ('partial', r1['partial'])):
        for fig, F in base.items():
            clips = F['clips'] if sect == 'figures' else F
            for clip, bys in clips.items():
                for skin, r in bys.items():
                    for i, c in enumerate(r['s49']['cells']):
                        k = (fig, c['pid'], bool(c.get('flip')))
                        if k not in idx:
                            miss.append([sect, fig, clip, skin, i]); continue
                        r2, j = idx[k]
                        a, b = cell(L.R1, r, i).astype(np.int32), cell(L.OUT, r2, j).astype(np.int32)
                        (ax, ay), (bx, by) = r['root'], r2['root']
                        # common frame: root at (X, Y)
                        X, Y = max(ax, bx), max(ay, by)
                        Wc = X + max(a.shape[1] - ax, b.shape[1] - bx); Hc = Y + max(a.shape[0] - ay, b.shape[0] - by)
                        A_ = np.zeros((Hc, Wc, 4), np.int32); B_ = np.zeros((Hc, Wc, 4), np.int32)
                        A_[Y - ay:Y - ay + a.shape[0], X - ax:X - ax + a.shape[1]] = a
                        B_[Y - by:Y - by + b.shape[0], X - bx:X - bx + b.shape[1]] = b
                        d = int(np.abs(A_ - B_).max())
                        n += 1
                        if d > mx:
                            mx, worst = d, [sect, fig, clip, skin, i]
    out['I3_r1_sheet_cells'] = {'r1_cells': n + len(miss), 'compared': n, 'r1_cell_pose_missing_in_r2': miss, 'max_abs_rgba_diff': mx, 'worst': worst,
                                'r1_cell_geometry': {f: r1['figures'][f]['cell'] for f in r1['figures']},
                                'r2_cell_geometry': {f: man['figures'][f]['cell'] for f in man['figures']},
                                'PASS': mx == 0 and not miss}
    out['PASS'] = all(v['PASS'] for v in i1.values()) and all(v['PASS'] for v in i2.values()) and out['I3_r1_sheet_cells']['PASS']
    L.jw(L.OUT / 'build' / 'identity.json', out)
    print('identity', 'PASS' if out['PASS'] else 'FAIL', {r: (i1[r]['source_entries_text_identical'], i2[r]['sheet_res']['pixels_differing'],
                                                             i2[r]['proof_res']['pixels_differing']) for r in i1}, 'r1 cells', n, 'max', mx)
    return out
