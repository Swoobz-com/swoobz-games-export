# -*- coding: utf-8 -*-
"""S49 r4 - the narrow round (rigotty, 2026-09-27): plates-v5 + spec v5.1 delta + the X1 key route, on the r3 export.

  restore()   r3's solved values (D4 key, hover / face caps, R3-9 tweaks, side tip lag) read back from r3 build/*.json; v5.1 drops the r3
              break B FRONT ty bump (bB/F); the orchestrator-forwarded X1 route sets TWEAK hit/F all = (0, -0.5, 0) (plateotty keytest).
  images_v5() a scratch copy of the r3 export images with front/stub-L.png = plates-v5 (md5-asserted).
  entry()     write_rigs.anim_entry + the v5.1 D4 side-drape rule: a record carrying 'S_body~drapebody' gets its S_cloak / hem bones realised
              on that (move) body, i.e. byte-equal to the move cell's cloak / hem bones.
  iso51()     the v5.1 H-13 / H-15 / B-3 / B-9 instrument: isolation renders of F_hood, F_stub-R, F_stub-L, F_visor and the stub ROOT BAND
              (plate rows 3-20 only, the rest of the plate alpha 0) on the RAW json at the gateotty canvas (SS 12, 140 x 128 game px,
              root 70,108), bone world transforms for B-3b.
  solve51()   the v5.1 r values: the indicative keys first; if a HARD row fails, the smallest |delta| within +-6 deg per side that holds.
  extend4()   the r4 export = the r3 json minus the r3 poses no r4 cell uses, plus the new poses (sorted), images = r3 + the v5 stub-L.
"""
import json, shutil
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import s49_lib as L
import s49_label as LB
import s49_plan as PL
import s49_actions as X
import write_rigs as W

S = LB.S
GV_CANVAS = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}
GV_UNIT = 12 * 45 / 55
BAND_ROWS = (3, 20)                     # v5.1 H-15 / B-9: the stub root band = plate rows 3-20 (inclusive)
X1_ROUTE = (0.0, -0.5, 0.0)             # plateotty plates-v5 data/keytest.json: (dr, dx, dy) mirrored on hit f1-f15 (0.5 at f1 / f15)
CHANGED = {'thief': [('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('move_hit', 'front'), ('move_hit', 'side')]}
PLATE_RECORDS = [('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front')]   # gateotty backlog 1


def restore(write=True):
    d4 = L.jr(L.R3 / 'build' / 'd4.json')['chosen']
    X.D4.update(hood_dx=d4['value'] if d4['kind'] == 'dx' else 0.0, hood_dr=d4['value'] if d4['kind'] == 'dr' else 0.0)
    cap = L.jr(L.R3 / 'build' / 'cap.json')
    X.HOVER_CAP.update(cap['chosen_cap_param_units'])
    X.FACE_CAP.update(cap['chosen_face_cap'])
    fix = L.jr(L.R3 / 'build' / 'fix.json')
    X.TIPF.update(fix['TIPF'])
    X.TWEAK.clear()
    dropped = {}
    for k, v in fix['TWEAK'].items():
        clip, view = k.split('/')
        if k == 'bB/F':
            dropped[k] = v
            continue
        X.TWEAK[(clip, view)] = {(int(n) if n != 'all' else n): tuple(x) for n, x in v.items()}
    X.TWEAK[('hit', 'F')] = {'all': X1_ROUTE}
    rep = {'what': 'r4 restore: r3 solved values carried, v5.1 / X1-route changes applied',
           'carried_from_r3': {'d4': d4, 'hover_cap': cap['chosen_cap_param_units'], 'face_cap': cap['chosen_face_cap'], 'TIPF': fix['TIPF']},
           'TWEAK': {f'{k[0]}/{k[1]}': {str(n): list(x) for n, x in v.items()} for k, v in X.TWEAK.items()},
           'dropped': {'bB/F': dropped.get('bB/F'), 'why': 'v5.1 D2: the R3-9 break B front ty -0.5 bump is dropped (re-solve only if X1 fails on plates-v5)'},
           'added': {'hit/F all': list(X1_ROUTE), 'why': 'X1 key route forwarded by the orchestrator (plateotty plates-v5 keytest: X1 0.167, 0 cuts, 0 islands)'}}
    if write:
        L.jw(L.OUT / 'build' / 'fix4.json', rep)
        for f in ('d4.json', 'cap.json'):                    # carried unchanged (the check stage reads d4.json for the D4 lane mapping)
            shutil.copy(L.R3 / 'build' / f, L.OUT / 'build' / f)
    s51 = L.OUT / 'build' / 'solve51.json'
    if s51.exists():
        X.V51.update(L.jr(s51)['V51'])
        apply_bb_tweak()
    apply_fix5()
    return rep


def apply_fix5():
    """r4 RESUME (2026-09-28): the hit clutch-release fix solved by s49_fix5 (build/fix5.json 'chosen'): the ease into the f13 H2 stub key
    and the mirrored stub offset on the release frames. Absent / None = the interrupted r4 state."""
    X.HIT_REL.clear()
    X.V51['hit'].pop('ease_rel', None)
    f5 = L.OUT / 'build' / 'fix5.json'
    ch = L.jr(f5).get('chosen') if f5.exists() else None
    if ch:
        X.V51['hit']['ease_rel'] = ch['rel_ease']
        X.HIT_REL.update({int(n): tuple(v) for n, v in ch.get('rel', {}).items()})
    return ch


def apply_bb_tweak():
    bt = X.V51.get('bB_tweak')
    if bt:
        c = bt['dr_dx_dy']
        X.TWEAK[('bB', 'F')] = {int(n): (w * c[0], w * c[1], w * c[2]) for n, w in bt['weights'].items()}


def images_v5(tmp):
    d = Path(tmp) / 'images_v5'
    if not d.exists():
        shutil.copytree(L.SRC_EXPORT / 'thief' / 'images', d)
        shutil.copy(L.PLATE_V5, d / 'front' / 'stub-L.png')
        assert L.md5(d / 'front' / 'stub-L.png') == L.PLATE_V5_MD5
    return d


def images_band(tmp):
    """the root band only: front/stub-R + stub-L with alpha 0 outside plate rows 3-20 (v5 plates)."""
    d = Path(tmp) / 'images_band'
    if not d.exists():
        shutil.copytree(images_v5(tmp), d)
        for nm in ('stub-R', 'stub-L'):
            p = d / 'front' / f'{nm}.png'
            a = np.array(Image.open(p).convert('RGBA'))
            keep = np.zeros(a.shape[0], bool)
            keep[BAND_ROWS[0]:BAND_ROWS[1] + 1] = True
            a[~keep, :, 3] = 0
            Image.fromarray(a, 'RGBA').save(p)
    return d


# ---------------------------------------------------------------------------------------------------- writer
DRAPE_BONES = ('S_cloak-L', 'S_cloak-R', 'S_cloak-L-hem', 'S_cloak-R-hem')


def entry(rec, rig, slot_index, lift_rig=0.0, m=0, idle=None):
    e = W.anim_entry(rec, rig, slot_index, lift_rig, m, idle) if rig == 'thief' else W.anim_entry(rec, rig, slot_index, idle=idle)
    mb = rec['ch'].get('S_body~drapebody') if rig == 'thief' else None
    if mb is not None:
        r2 = dict(rec, ch=dict(rec['ch'], S_body=tuple(mb)))
        e2 = W.anim_entry(r2, rig, slot_index, lift_rig, m)
        for b in DRAPE_BONES:
            e['bones'][b] = e2['bones'][b]
    return e


# ---------------------------------------------------------------------------------------------------- iso51 instrument
def _alpha(p):
    return np.asarray(Image.open(p).convert('RGBA'))[..., 3]


def iso51(tmp, tag, doc_path, poses):
    """poses: {key: pid} (front poses). -> {key: {'hood', 'sR', 'sL', 'vis', 'bR', 'bL'} alpha arrays + 'bones'}."""
    tmp = Path(tmp)
    only = lambda s: f'^(?!{s}$)'
    P1 = []
    for k, pid in poses.items():
        for lab, sl in (('hood', 'F_hood'), ('sR', 'F_stub-R'), ('sL', 'F_stub-L'), ('vis', 'F_visor')):
            P1.append({'pid': pid, 'skin': 'front', 'key': f'{k}__{lab}', 'hideRe': only(sl)})
    P2 = []
    for k, pid in poses.items():
        for lab, sl in (('bR', 'F_stub-R'), ('bL', 'F_stub-L')):
            P2.append({'pid': pid, 'skin': 'front', 'key': f'{k}__{lab}', 'hideRe': only(sl)})
    P3 = [{'pid': pid, 'skin': 'front', 'key': f'{k}__all'} for k, pid in poses.items()]
    st1 = L.render(tmp, f'iso_{tag}', 'thief', P1, 12, GV_UNIT, GV_CANVAS, json_path=doc_path, images=images_v5(tmp))
    L.render(tmp, f'isob_{tag}', 'thief', P2, 12, GV_UNIT, GV_CANVAS, json_path=doc_path, images=images_band(tmp))
    st3 = _render_bones(tmp, f'isoall_{tag}', doc_path, P3)
    out = {}
    for k in poses:
        o = {lab: _alpha(tmp / f'iso_{tag}' / f'{k}__{lab}.png') for lab in ('hood', 'sR', 'sL', 'vis')}
        o.update({lab: _alpha(tmp / f'isob_{tag}' / f'{k}__{lab}.png') for lab in ('bR', 'bL')})
        o['all'] = _alpha(tmp / f'isoall_{tag}' / f'{k}__all.png')
        o['bones'] = st3['rec'][f'{k}__all'].get('bones')
        out[k] = o
    return out


def _render_bones(tmp, name, doc_path, poses):
    import subprocess
    out = Path(tmp) / name
    job = {'name': name, 'rig': 'thief', 'json': str(doc_path), 'images': str(images_v5(tmp)), 'unit': GV_UNIT, 'SS': 12, 'canvas': GV_CANVAS,
           'out': str(out), 'mode': 'render', 'bits': [], 'bones': True, 'poses': poses}
    jp = Path(tmp) / f'job_{name}.json'
    L.jw(jp, job, None)
    L.quiet_check('render ' + name)
    r = subprocess.run(['node', str(L.RENDERER), str(jp)], capture_output=True, text=True)
    if r.returncode == 3:
        raise L.Paused('renderer stopped: QUIET-BOX')
    assert r.returncode == 0, r.stderr[-600:]
    return L.jr(out / 'stats.json')


SSG = 12.0


def contact(o, side):
    """H-13 / B-3: the stub alpha >= 128 depth inside the F_hood alpha >= 128 outline (EDT, game px), the stub area outside the hood (game px^2);
    H-15 / B-9: the root band alpha >= 64 over F_hood alpha >= 64 (hi-res px)."""
    s = o['sR' if side == 'R' else 'sL'] >= 128
    H = o['hood'] >= 128
    edt = ndi.distance_transform_edt(H)
    ins = s & H
    depth = float(edt[ins].max()) / SSG if ins.any() else 0.0
    outside = float((s & ~H).sum()) / SSG ** 2
    band = o['bR' if side == 'R' else 'bL'] >= 64
    ov = int((band & (o['hood'] >= 64)).sum())
    # the clearance of the band from the hood alpha >= 64 (game px; 0 if they touch)
    H64 = o['hood'] >= 64
    clr = float(ndi.distance_transform_edt(~H64)[band].min()) / SSG if band.any() and not ov else 0.0
    return {'depth_gpx': round(depth, 3), 'outside_gpx2': round(outside, 2), 'band_overlap_hires_px': ov, 'band_clearance_gpx': round(clr, 3)}


def top_row(a, th):
    ys = np.where((a >= th).any(axis=1))[0]
    return int(ys.min()) if ys.size else None


def tip_in_hood(o, side='L'):
    """B-3b: the stub tip (bone-local (x_att, y_att - h/2 * scale)) in F_hood bone space and in world (rig units, y up)."""
    b = o['bones']
    tip_local = {'L': (0.2203, -4.9854 - 61.0 * 0.110887), 'R': (-0.3928, -5.0408 - 60.5 * 0.110887)}[side]
    wx, wy, a, bb, c, d = b[f'F_stub-{side}']
    tx = a * tip_local[0] + bb * tip_local[1] + wx
    ty = c * tip_local[0] + d * tip_local[1] + wy
    hx, hy, ha, hb, hc, hd = b['F_hood']
    M = np.linalg.inv(np.array([[ha, hb], [hc, hd]]))
    lx, ly = M @ np.array([tx - hx, ty - hy])
    return {'world': [round(float(tx), 3), round(float(ty), 3)], 'hood_space': [round(float(lx), 3), round(float(ly), 3)]}


# ---------------------------------------------------------------------------------------------------- candidates + solve
def cand_doc(tmp, name, gens):
    """a scratch copy of the r3 thief json with the candidate poses appended (entries through entry(); lift 0: the contact rows are ground-free)."""
    doc = json.loads((L.SRC_EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))
    si = {s['name']: i for i, s in enumerate(doc['slots'])}
    pids = {}
    for key, (fn, args) in gens.items():
        ch, draw, att = fn(*args)
        p = S.tpose('F', ch, draw, att, 'lean')
        doc['animations']['p_' + p] = entry(S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        pids[key] = p
    jp = Path(tmp) / f'{name}.json'
    jp.write_text(json.dumps(doc), encoding='utf-8')
    return jp, pids


def sheet_holes(tmp, name, jp, pids):
    """the bake's own path on candidate poses: SS 4 render (v5 plate), premultiplied box-down, the r2 / r3 cell -> max hole (game px^2)."""
    import s49_check as K
    r2 = L.jr(L.R2 / 'sheets.json')['figures']['thief']
    cv = L.CANVAS['thief']
    x0, y0 = cv['rx'] - r2['root'][0], cv['ry'] - r2['root'][1]
    L.render(tmp, name, 'thief', [{'pid': p, 'skin': 'front'} for p in sorted(set(pids.values()))], L.SS, L.SS * L.SCALE * L.BOARD_PER_RIG['thief'],
             cv, json_path=jp, images=images_v5(tmp))
    out = {}
    for k, p in pids.items():
        a = L.to_straight_u8(L.box(L.load_premul(Path(tmp) / name / f'{p}.png'), L.SS))[y0:y0 + r2['cell'][1], x0:x0 + r2['cell'][0]]
        out[k] = round(K.cell_gates(a, r2['root'])['hole_max_gpx2'], 3)
    return out


def measure51(tmp, tag, which=('hit', 'bB')):
    """the v5.1 rows on the CURRENT X state (raw json): hit f1-f15 (X1 sheet) / f5-f12 (isolation), break B front f1-f25 (X1 sheet) /
    f2-f26 (isolation)."""
    gens = {}
    if 'hit' in which:
        gens.update({f'hit{n}': (X.hit, (n,)) for n in range(1, 16)})
    if 'bB' in which:
        gens.update({f'bB{n}': (X.breakB, (n, 'F')) for n in range(1, 27)})
    jp, pids = cand_doc(tmp, f'cand_{tag}', gens)
    hol = sheet_holes(tmp, f'hol_{tag}', jp, pids)
    isok = {k: p for k, p in pids.items() if (k.startswith('hit') and 5 <= int(k[3:]) <= 12) or (k.startswith('bB') and 2 <= int(k[2:]) <= 26)}
    iso = iso51(tmp, tag, jp, isok)
    rows = {}
    for k, p in pids.items():
        r = {'pid': p, 'x1_sheet_gpx2': hol[k]}
        if k in iso:
            o = iso[k]
            for sd in (('R', 'L') if k.startswith('hit') else ('L',)):
                r[sd] = contact(o, sd)
            tv, ts = top_row(o['vis'], 64), top_row(o['sL'], 128)
            r['mitt_top_above_visor_glow_top_gpx'] = round((tv - ts) / SSG, 3) if tv is not None and ts is not None else None
            r['tipL'] = tip_in_hood(o, 'L')
        rows[k] = r
    return rows, jp, pids


def judge51(rows):
    J, ok = {}, {}
    if 'hit5' in rows:
        J['H-13 depth R/L f6-f10'] = {n: [rows[f'hit{n}'][s]['depth_gpx'] for s in 'RL'] for n in range(6, 11)}
        J['H-13 outside R/L f6-f10'] = {n: [rows[f'hit{n}'][s]['outside_gpx2'] for s in 'RL'] for n in range(6, 11)}
        J['H-15 band overlap R/L f5-f12'] = {n: [rows[f'hit{n}'][s]['band_overlap_hires_px'] for s in 'RL'] for n in range(5, 13)}
        J['X1 hit f1-f15'] = {n: rows[f'hit{n}']['x1_sheet_gpx2'] for n in range(1, 16)}
        ok['hit'] = (all(min(v) >= 1.0 for v in J['H-13 depth R/L f6-f10'].values()) and all(min(v) >= 10.0 for v in J['H-13 outside R/L f6-f10'].values())
                     and all(max(v) == 0 for v in J['H-15 band overlap R/L f5-f12'].values()) and max(J['X1 hit f1-f15'].values()) <= 0.5)
    if 'bB5' in rows:
        J['B-3 depth f7-f22'] = {n: rows[f'bB{n}']['L']['depth_gpx'] for n in range(7, 23)}
        J['B-9 band overlap f4-f25'] = {n: rows[f'bB{n}']['L']['band_overlap_hires_px'] for n in range(4, 26)}
        J['X1 bB f1-f25'] = {n: rows[f'bB{n}']['x1_sheet_gpx2'] for n in range(1, 26)}
        J['bB f3 stub-hood depth'] = rows['bB3']['L']['depth_gpx']
        ok['bB'] = (all(v >= 1.0 for v in J['B-3 depth f7-f22'].values()) and all(v == 0 for v in J['B-9 band overlap f4-f25'].values())
                    and max(J['X1 bB f1-f25'].values()) <= 0.5 and J['bB f3 stub-hood depth'] == 0.0)
    J['ok'] = ok
    return J


HIT_TRIALS = [('inout', 0.0), ('inout', 6.0), ('out', 0.0), ('out', 1.0), ('out', 2.0), ('out', 3.0), ('out', 4.0), ('out', 5.0), ('out', 6.0)]


def solve51(tmp):
    """hit: the spec ease (inout into f7) at delta 0, then its +6 bound (probe evidence: f6 stays < 1.0 in between), then the declared
    retime (ease 'out' into f7, stubs + hood t) with the smallest delta 0..+6 whose HARD rows hold (H-13 f6-f10 >= 1.0 and >= 10 px^2
    outside, H-15 = 0, X1 sheet <= 0.5 on f1-f15). Break B front: the indicative keys (B-3, B-9, X1, f3 contact 0)."""
    tmp = Path(tmp)
    rep = {'what': 'v5.1 r solve on the raw json (isolation renders SS 12 at the gateotty canvas; X1 on the bake path SS 4 + box)', 'hit_trials': [], 'bB_trials': []}
    chosen = json.loads(json.dumps(X.V51))
    found = None
    for ez, d in HIT_TRIALS:
        X.V51['hit'].update(ease_cl=ez, dR=d, dL=d)
        rows, _, _ = measure51(tmp, f'h{ez}{int(d)}', ('hit',))
        j = judge51(rows)
        rep['hit_trials'].append({'ease_cl': ez, 'delta': d, 'CL': X.V51['hit']['CL'] + d, 'CLe': X.V51['hit']['CLe'] + d, 'judge': j,
                                  'mitt_top_vs_visor': {k: v.get('mitt_top_above_visor_glow_top_gpx') for k, v in rows.items() if 'R' in v}})
        print('hit trial', ez, d, j['ok'], flush=True)
        if j['ok']['hit']:
            found = (ez, d); break
    if found:
        chosen['hit'].update(ease_cl=found[0], dR=found[1], dL=found[1])
    X.V51['hit'].update(chosen['hit'])
    rows, _, _ = measure51(tmp, 'bB', ('bB',))
    j = judge51(rows)
    rep['bB_trials'].append({'V51_bB': dict(X.V51['bB']), 'tweak': None, 'judge': j})
    print('bB trial', j['ok'], flush=True)
    bb_ok = j['ok']['bB']
    x1_only = (not bb_ok and all(v >= 1.0 for v in j['B-3 depth f7-f22'].values()) and all(v == 0 for v in j['B-9 band overlap f4-f25'].values()))
    if x1_only:
        # v5.1 D2: 'the R3-9 tweak is dropped; rigotty re-solves it only if X1 fails on plates-v5' -> a stub-L bump around the failing
        # frames (weights 1/2 .. 1 .. 1/2), smallest first; accepted only if X1 <= 0.5 on f1-f25, B-3 / B-9 / the f3 reach hold and the
        # gateotty instrument shows no G5-3 cut / island / raw hole on the bumped cells
        bad = sorted(n for n, v in j['X1 bB f1-f25'].items() if v > 0.5)
        n0, n1 = int(bad[0]), int(bad[-1])
        wts = {n: 1.0 for n in range(n0, n1 + 1)}
        wts[n0 - 1] = 0.5; wts[n1 + 1] = 0.5
        cands = [(0.0, 0.0, dy) for dy in (-0.5, -1.0)] + [(0.0, dx, 0.0) for dx in (-0.5, 0.5, -1.0, 1.0)] + \
                [(dr, 0.0, 0.0) for dr in (5.0, -5.0, 10.0, -10.0)] + [(0.0, dx, -0.5) for dx in (-0.5, 0.5)]
        import s49_gv as GV
        for c in cands:
            X.TWEAK[('bB', 'F')] = {n: (w * c[0], w * c[1], w * c[2]) for n, w in wts.items()}
            rows, jp, pids = measure51(tmp, f'bBt{abs(hash(c)) % 10 ** 6}', ('bB',))
            jj = judge51(rows)
            tr = {'tweak': {'dr_dx_dy': list(c), 'weights': wts}, 'judge': jj}
            if jj['ok']['bB']:
                judge_p = [pids[f'bB{n}'] for n in sorted(wts)]
                res, _ = GV.instrument(tmp, f'bbgv{abs(hash(c)) % 10 ** 6}', jp, images_v5(tmp), judge_p, {p: 'front' for p in judge_p})
                tr['gv'] = {p: {'cuts': len(r['cuts']), 'islands_a64': r['islands_a64'], 'hole_max_a128_px2': r['hole_max_a128_px2']} for p, r in res.items()}
                clean = all(v['cuts'] == 0 and v['islands_a64'] == 0 and v['hole_max_a128_px2'] <= 0.5 for v in tr['gv'].values())
                tr['gv_clean'] = clean
            rep['bB_trials'].append(tr)
            print('bB tweak trial', c, jj['ok'], tr.get('gv_clean'), flush=True)
            if jj['ok']['bB'] and tr.get('gv_clean'):
                bb_ok = True
                chosen['bB_tweak'] = {'dr_dx_dy': list(c), 'weights': {str(k): v for k, v in wts.items()}}
                break
        if not bb_ok:
            X.TWEAK.pop(('bB', 'F'), None)
    rep['unsolved'] = ([] if found else ['hit']) + ([] if bb_ok else ['bB'])
    X.V51.update(chosen)
    rep['V51'] = chosen
    L.jw(L.OUT / 'build' / 'solve51.json', rep)
    print('SOLVE51', json.dumps(chosen), rep['unsolved'])
    return rep
