# -*- coding: utf-8 -*-
"""plateotty plates-v5 end to end ($0, deterministic). usage: python tools/run5.py [g]
 1. guard (QUIET-BOX -> PAUSED exit 3; r3 export / sheets md5), scratch in %TEMP% (deleted in finally)
 2. pose sets: TARGET = the RAISED cells (stub rotate > 40 deg or a stub drawn above the cloaks) of the four raised-arm front records
    (idle_break_b, hit, caught, move_in_from_b), minus any pid another record also uses; PROTECTED = every other pose (incl. the lowered cells
    of those records; side / back never reference front/stub-L but are rendered anyway)
 3. potential footprint maps of F_stub-L over PROTECTED (12x gateotty canvas + SS 4 sheet canvas) -> the safe map
 4. BEFORE: gateotty's instrument on every TARGET pose (runs, rim contrast, holes, islands) + the run texels; sheet cells of the four records
 5. paint the root rim (RGB only) -> plates-v5/thief/images/front/stub-L.png
 6. AFTER: the same export copy with ONLY front/stub-L swapped: instrument, sheet cells, and the identity renders of EVERY pose
 7. data/*.json, gates.json, board/ARM-ROOT.png"""
import sys, json, time, shutil, traceback
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import v5lib as V
import locate5 as LC
import paint5 as PT

TARGET_RECORDS = ['idle_break_b', 'hit', 'caught', 'move_in_from_b']
DATA = V.V5 / 'data'
OUT_PLATE = V.V5 / 'thief' / 'images' / 'front' / 'stub-L.png'


def sets(skins, front):
    man = V.jr(V.R3 / 'sheets.json')
    use = {}
    for sect in ('figures', 'partial'):
        base = man[sect]['thief']['clips'] if sect == 'figures' else man[sect]['thief']
        for clip, bs in base.items():
            for sk, r in bs.items():
                for i, c in enumerate(r['s49']['cells']):
                    use.setdefault(c['pid'], set()).add(f'{clip}/{sk}')
    rec = {c: V.record_pids(c) for c in TARGET_RECORDS}
    tgt_recs = {f'{c}/front' for c in TARGET_RECORDS}
    d = V.jr(V.EXPORT / 'thief-proof.json')

    def is_raised(p):
        a = d['animations']['p_' + p]
        rot = [a['bones'].get(n, {}).get('rotate', [{'value': 0}])[0].get('value', 0) for n in ('F_stub-L', 'F_stub-R')]
        above = any(o['slot'] in ('F_stub-L', 'F_stub-R') for k in a.get('drawOrder', []) for o in k.get('offsets', []))
        return max(abs(v) for v in rot) > V.RAISED_DEG or above
    # TARGET = the RAISED cells of the four records (stub rotated > 40 deg or drawn above the cloaks), used by no other record
    target = sorted({p for c in TARGET_RECORDS for p in rec[c] if use[p] <= tgt_recs and is_raised(p)})
    shared = sorted({p for c in TARGET_RECORDS for p in rec[c]} - set(target))
    protected = sorted(p for p in front if p not in target)
    return rec, target, shared, protected


def pot_map(d, pids, slot):
    acc = None
    for p in pids:
        q, (tw, th) = V.probe_rec(d, p, slot)
        m = V.footprint_max(q, tw, th, q[:, 4])
        acc = m if acc is None else np.maximum(acc, m)
    return acc


def holes_of(cells, g):
    out = {}
    for p, c in cells.items():
        G = V.cell_gates(c, g['root'])
        out[p] = {'hole_max_gpx2': round(G['hole_max_gpx2'], 3), 'holes_gpx2': [round(h, 3) for h in G['holes_gpx2']],
                  'islands_a64': G['islands_a64'], 'islands_a128': G['islands_a128']}
    return out


def plate_components(png):
    a = np.asarray(Image.open(png).convert('RGBA'))[..., 3]
    return {th: int(ndi.label(a >= th, structure=np.ones((3, 3)))[1]) for th in (1, 16, 64, 128)}


def img_diff(pa, pb):
    a = np.asarray(Image.open(pa).convert('RGBA')).astype(np.int16); b = np.asarray(Image.open(pb).convert('RGBA')).astype(np.int16)
    d = np.abs(a - b)
    return int(d.max()), int((d.max(-1) > 0).sum()), int(d[..., 3].max())


def main(g):
    t00 = time.time()
    V.guard()
    skins, front, raised, lab = V.poses()
    rec, target, shared, protected = sets(skins, front)
    sc = V.scratch()
    log = {'g': g, 'scratch': str(sc), 'stages': {}}
    try:
        old = V.make_copy(sc, 'old')
        # ---- 3. safe map
        t0 = time.time()
        pH = V.run_probe(sc, 'potH', old, protected, skins, sheet=False)
        pS = V.run_probe(sc, 'potS', old, protected, skins, sheet=True)
        pot = np.maximum(pot_map(pH, protected, 'F_stub-L'), pot_map(pS, protected, 'F_stub-L'))
        safe = ndi.maximum_filter(pot, size=3, mode='constant', cval=0.0) == 0
        potR = np.maximum(pot_map(pH, protected, 'F_stub-R'), pot_map(pS, protected, 'F_stub-R'))
        log['stages']['safe_map_s'] = round(time.time() - t0, 1)
        # ---- 4. before
        t0 = time.time()
        res0, D0, runs0 = LC.locate(sc, 'old', old, target, skins)
        allrec = sorted({p for c in TARGET_RECORDS for p in rec[c]})
        cells0 = V.render_sheet(sc, 'sheet_old', old, allrec, skins)
        ctl = {c: max(int(np.abs(cells0[p].astype(int) - V.r3_sheet_cell(c, i).astype(int)).max()) for i, p in enumerate(rec[c])) for c in TARGET_RECORDS}
        assert all(v == 0 for v in ctl.values()), ('re-bake control != r3 sheets', ctl)
        log['stages']['before_s'] = round(time.time() - t0, 1)
        cut0 = [r for r in runs0 if r['class'] == 'CUT' and r['slot'] == 'F_stub-L']
        run_tex = sorted({tuple(t) for r in cut0 for t in r['texels']})
        # the pocket texels (X1), for the record: stub-R quad texels under the sheet hole pixels, and their exposure over PROTECTED
        # ---- 5. paint
        DATA.mkdir(parents=True, exist_ok=True)
        np.save(DATA / 'safe_stub-L.npy', safe)
        OUT_PLATE.parent.mkdir(parents=True, exist_ok=True)
        plog = PT.paint(old / 'images' / 'front' / 'stub-L.png', safe, run_tex, g, OUT_PLATE)
        plog['run_texels_from'] = f'{len(cut0)} CUT runs (F_stub-L) on {len({r["pid"] for r in cut0})} target poses'
        V.jw(DATA / 'paint_log.json', plog)
        print('paint', json.dumps(plog))
        # ---- 6. after
        t0 = time.time()
        new = V.make_copy(sc, 'new', {'front/stub-L.png': OUT_PLATE})
        res1, D1, runs1 = LC.locate(sc, 'new', new, target, skins)
        cells1 = V.render_sheet(sc, 'sheet_new', new, allrec, skins)
        log['stages']['after_s'] = round(time.time() - t0, 1)
        # identity: every pose of the export, sheet res (SS 4 + box) and gateotty 12x (front); side / back at sheet res
        t0 = time.time()
        allp = sorted(skins)
        idn = {}
        for tag, src in (('old', old), ('new', new)):
            V.L.render(sc, f'id_sheet_{tag}', 'thief', [{'pid': p, 'skin': skins[p]} for p in allp], V.L.SS,
                       V.L.SS * V.L.SCALE * V.L.BOARD_PER_RIG['thief'], V.L.CANVAS['thief'], json_path=src / 'thief-proof.json', images=src / 'images')
            V.render_hi(sc, f'id_hi_{tag}', src, front, skins)
        for p in allp:
            r = {'skin': skins[p], 'target': p in target}
            r['sheet_ss4'] = img_diff(sc / 'id_sheet_old' / f'{p}.png', sc / 'id_sheet_new' / f'{p}.png')
            ca = V.L.to_straight_u8(V.L.box(V.L.load_premul(sc / 'id_sheet_old' / f'{p}.png'), V.L.SS))
            cb = V.L.to_straight_u8(V.L.box(V.L.load_premul(sc / 'id_sheet_new' / f'{p}.png'), V.L.SS))
            r['sheet_cell_maxdiff'] = int(np.abs(ca.astype(int) - cb.astype(int)).max())
            if skins[p] == 'front':
                r['hi12'] = img_diff(sc / 'id_hi_old' / f'{p}.png', sc / 'id_hi_new' / f'{p}.png')
            idn[p] = r
        log['stages']['identity_s'] = round(time.time() - t0, 1)
        prot_rows = [r for p, r in idn.items() if not r['target']]
        identity = {
            'poses_total': len(idn), 'protected': len(prot_rows), 'target': len(target),
            'protected_max_abs_diff_sheet_ss4': max(r['sheet_ss4'][0] for r in prot_rows),
            'protected_max_abs_diff_sheet_cell': max(r['sheet_cell_maxdiff'] for r in prot_rows),
            'protected_max_abs_diff_hi12_front': max(r['hi12'][0] for r in prot_rows if 'hi12' in r),
            'protected_byte_identical_png_pixels': sum(1 for r in prot_rows if r['sheet_ss4'][0] == 0 and r.get('hi12', (0,))[0] == 0),
            'alpha_max_diff_any_pose': max(max(r['sheet_ss4'][2], r.get('hi12', (0, 0, 0))[2]) for r in idn.values()),
            'target_changed': {lab.get(p, ['?'])[0]: {'hi12_px': idn[p]['hi12'][1], 'hi12_max': idn[p]['hi12'][0], 'sheet_cell_max': idn[p]['sheet_cell_maxdiff']}
                               for p in target if idn[p]['hi12'][1] > 0},
            'target_unchanged': [lab.get(p, ['?'])[0] for p in target if idn[p]['hi12'][1] == 0],
            'side_back_note': 'front/stub-L is referenced only by the front skin (F_stub-L); side / back rendered anyway at sheet res'}
        identity['PASS'] = identity['protected_max_abs_diff_sheet_ss4'] <= 1 and identity['protected_max_abs_diff_hi12_front'] <= 1 \
            and identity['protected_max_abs_diff_sheet_cell'] <= 1 and identity['alpha_max_diff_any_pose'] == 0
        V.jw(DATA / 'identity.json', {'summary': identity, 'per_pose': idn})
        # ---- X1 / X3 / islands tables
        geo = V.sheet_geo()
        h0, h1 = holes_of(cells0, geo), holes_of(cells1, geo)
        x1 = {}
        for c in TARGET_RECORDS:
            x1[c] = {'before_max_gpx2': max(h0[p]['hole_max_gpx2'] for p in rec[c]), 'after_max_gpx2': max(h1[p]['hole_max_gpx2'] for p in rec[c]),
                     'per_frame_after': [h1[p]['hole_max_gpx2'] for p in rec[c]], 'per_frame_before': [h0[p]['hole_max_gpx2'] for p in rec[c]]}
        raw_holes = {'before': max(res0[p]['hole_max_a128_px2'] for p in target), 'after': max(res1[p]['hole_max_a128_px2'] for p in target)}
        # the X1 pocket: the stub-R texels under the hit sheet holes, and whether ANY protected pose shows them (Tr of the layers above)
        pocket = pocket_texels(sc, old, rec['hit'], cells0, skins, geo)
        pk = np.array(sorted(pocket)) if pocket else np.zeros((0, 2), int)
        pocket_info = {'stub-R_texels_under_the_hit_sheet_holes': len(pk),
                       'max_Tr_over_protected': float(potR[pk[:, 1], pk[:, 0]].max()) if len(pk) else None,
                       'protected_poses_with_Tr_1_on_them': count_poses(pH, protected, 'F_stub-R', pk),
                       'reading': 'the hole is OUTSIDE the stub-R silhouette (alpha 0 texels next to its outer upper contour) - background at rest'}
        def cut_rows(runs):
            return [dict(pose=lab.get(r['pid'], ['?'])[0], pid=r['pid'], slot=r['slot'], ext=r['extent_px'], d5=r['delta_k5'], d6=r['delta_k6'],
                         rim_run=r['rim_run'], rim_rest=r['rim_rest'], cls=r['class']) for r in runs]
        x3 = {'before': {'runs': len(runs0), 'CUT': [x for x in cut_rows(runs0) if x['cls'] == 'CUT']},
              'after': {'runs': len(runs1), 'CUT': [x for x in cut_rows(runs1) if x['cls'] == 'CUT']},
              'stub-L root runs before -> after (same pose, same run)': pair_runs(runs0, runs1, lab)}
        comps = {'before': plate_components(old / 'images' / 'front' / 'stub-L.png'), 'after': plate_components(OUT_PLATE)}
        isl = {'before': sum(1 for p in target if res0[p]['islands_a64']), 'after': sum(1 for p in target if res1[p]['islands_a64'])}
        V.jw(DATA / 'x1.json', {'sheet': x1, 'raw_12x_json_hole_max_a128_px2': raw_holes, 'pocket': pocket_info, 'sheet_holes_before': h0, 'sheet_holes_after': h1})
        V.jw(DATA / 'x3.json', x3)
        V.jw(DATA / 'runs_before.json', runs0); V.jw(DATA / 'runs_after.json', runs1)
        # ---- board
        import board5
        board5.board(sc, old, new, rec, skins, V.V5 / 'board' / 'ARM-ROOT.png', cells0, cells1)
        # ---- gates
        a_old = np.asarray(Image.open(old / 'images' / 'front' / 'stub-L.png').convert('RGBA')); a_new = np.asarray(Image.open(OUT_PLATE).convert('RGBA'))
        n_cut_after_stubL = sum(1 for x in x3['after']['CUT'] if x['slot'] == 'F_stub-L')
        x1_after = max(v['after_max_gpx2'] for v in x1.values())
        gates = {
            'what': 'plates-v5: front/stub-L root-edge rim paint (spec v5 §8 contingency; §9 G5-3 wording), plateotty self-check; gateotty has not verified',
            'plate': {'file': 'thief/images/front/stub-L.png', 'md5': V.md5(OUT_PLATE), 'source_md5': V.STUBL_MD5, 'size': list(a_new.shape[1::-1]),
                      'size_same': a_new.shape == a_old.shape, 'alpha_identical': bool((a_new[..., 3] == a_old[..., 3]).all()),
                      'rgb_changed_texels': int(np.any(a_new[..., :3] != a_old[..., :3], -1).sum()), 'components': comps},
            'rows': {
                'X3 / G5-3 cut edges, F_stub-L root (every target pose)': {'before': len([x for x in x3['before']['CUT'] if x['slot'] == 'F_stub-L']),
                                                                         'after': n_cut_after_stubL, 'bound': '0 defects', 'PASS': n_cut_after_stubL == 0},
                'X3 / G5-3 all slots (every target pose)': {'before': len(x3['before']['CUT']), 'after': len(x3['after']['CUT']),
                                                            'after_list': [(x['pose'], x['slot'], x['d5']) for x in x3['after']['CUT']],
                                                            'PASS': len(x3['after']['CUT']) == 0},
                'X1 sheet holes (hit f0-29, break B, caught, B start)': {'before': max(v['before_max_gpx2'] for v in x1.values()), 'after': x1_after,
                                                                         'bound': '<= 0.5 game px^2', 'PASS': x1_after <= 0.5},
                'X1 raw 12x json holes (target poses)': dict(raw_holes, bound='<= 0.5', PASS=raw_holes['after'] <= 0.5),
                'plate one component at alpha >= 16': {'before': comps['before'][16], 'after': comps['after'][16], 'PASS': comps['after'][16] == 1},
                'G5-1 islands a>=64 (target poses)': dict(isl, PASS=isl['after'] == 0),
                'identity: every protected pose (all side / back + every front pose outside the four records)': {
                    k: identity[k] for k in ('protected', 'protected_max_abs_diff_sheet_ss4', 'protected_max_abs_diff_sheet_cell',
                                             'protected_max_abs_diff_hi12_front', 'alpha_max_diff_any_pose', 'PASS')},
            },
            'pocket': pocket_info,
            'stages_s': log['stages'], 'total_s': round(time.time() - t00, 1)}
        V.jw(V.V5 / 'gates.json', gates)
        for k, v in gates['rows'].items():
            print(k, json.dumps(v)[:300])
        return 0
    finally:
        shutil.rmtree(sc, ignore_errors=True)


def pocket_texels(sc, src, hit, cells, skins, geo):
    d = V.run_probe(sc, 'pocket', src, hit, skins, sheet=True)
    W4 = V.L.CANVAS['thief']['W'] * V.L.SS
    tex = set()
    for p in hit:
        al = cells[p][..., 3]
        bg, nb = ndi.label(al < 128)
        border = set(np.unique(np.concatenate([bg[0], bg[-1], bg[:, 0], bg[:, -1]]))) - {0}
        for k in range(1, nb + 1):
            if k in border:
                continue
            ys, xs = np.nonzero(bg == k)
            if len(ys) < 2:
                continue                                              # the 1-px holes (0.167 game px^2) that idle / walk cells carry too
            pix = {((y + geo['y0']) * 4 + dy) * W4 + (x + geo['x0']) * 4 + dx for y, x in zip(ys, xs) for dy in range(4) for dx in range(4)}
            q, (tw, th) = V.probe_rec(d, p, 'F_stub-R')
            sel = np.isin(q[:, 0].astype(np.int64), np.fromiter(pix, np.int64)) & (q[:, 3] == 0)
            tex |= {(int(np.floor(x)), int(np.floor(y))) for x, y in q[sel, 1:3]}
    return tex


def count_poses(d, pids, slot, tex):
    if not len(tex):
        return 0
    n = 0
    for p in pids:
        q, (tw, th) = V.probe_rec(d, p, slot)
        m = V.footprint_max(q, tw, th, q[:, 4])
        n += int(m[tex[:, 1], tex[:, 0]].max() >= 0.999)
    return n


def pair_runs(r0, r1, lab):
    out = []
    for a in r0:
        if a['slot'] != 'F_stub-L' or a['class'] != 'CUT':
            continue
        cand = [b for b in r1 if b['pid'] == a['pid'] and b['slot'] == a['slot'] and abs(b['extent_px'] - a['extent_px']) < 0.05]
        b = cand[0] if cand else None
        out.append({'pose': lab.get(a['pid'], ['?'])[0], 'ext': a['extent_px'], 'd5_before': a['delta_k5'], 'd5_after': b['delta_k5'] if b else None,
                    'd6_before': a['delta_k6'], 'd6_after': b['delta_k6'] if b else None, 'class_after': b['class'] if b else 'no run'})
    return out


if __name__ == '__main__':
    try:
        sys.exit(main(float(sys.argv[1]) if len(sys.argv) > 1 else 1.3))
    except V.Paused as e:
        print('PAUSED:', e); sys.exit(3)
    except Exception:
        traceback.print_exc(); sys.exit(1)
