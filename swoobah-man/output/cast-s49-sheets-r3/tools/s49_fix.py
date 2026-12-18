# -*- coding: utf-8 -*-
"""S49 r3 - R3-9: the smallest KEY fixes for gate findings on new thief cells that a key can fix (no plate work), judged by gateotty's own
instrument (s49_gv.instrument) on candidate poses in a scratch copy of the r2 thief export:
  A. idle_break_b SIDE f2-f6 (the reach): the near stub crosses the front edge with a thin neck (G5-4 A7 fails at f3 / f4 / f5 in the first
     bake). A stub-L offset bump (weights 1/3, 2/3, 1, 2/3, 1/3 on f2-f6) of (rf, tf) is swept; the smallest that leaves every f0-f12 cell
     with A7 PASS (or no exposure), no island, no hole > 0.5, and no NEW hidden straight run.
  B. caught FRONT (optional record): an enclosed background pocket between the raised stubs and the hood (hole 1.0-1.1 game px^2 > 0.5 on
     f2-f11). Both stubs, mirrored, offset (r, t x) swept; the smallest with hole <= 0.5 on every cell and no new island / run.
  C. hit FRONT f1-f15 (stubs drawn above the cloaks): an enclosed semi-transparent pocket where the raised stub root meets the hood / cloak
     at SHEET resolution (B2 / X1: 1.0-1.5 game px^2 on f3-f10; the 12x raw render has none > 0.31). Both stubs, mirrored, (r, t) swept;
     judged on the baked cell (the bake's own render + box-down + the r2 cell) and then by the gateotty instrument (no new run / island).
  D. idle_break_b FRONT f4-f11: the same pocket at the raised stub-L root (f7 / f8). A stub-L offset bump (weights 1/4 .. 1 .. 1/4) swept.
  E. move_hit SIDE: the hood toss pushes the tip past the v4 B1 envelope (tip P 5.75 > 5.0 px); the tip's world-lag factor (spec x 0.7) is
     lowered in 0.1 steps until P <= 5.0 on every side wf.
-> build/fix.json"""
import json, math
from pathlib import Path
import s49_lib as L
import s49_label as LB
import s49_actions as X
import s49_gv as GV
import write_rigs as W

W5 = {2: 1 / 3, 3: 2 / 3, 4: 1.0, 5: 2 / 3, 6: 1 / 3}
W8 = {4: 0.25, 5: 0.5, 6: 0.75, 7: 1.0, 8: 1.0, 9: 0.75, 10: 0.5, 11: 0.25}


def gen_b(doc, si, dr, dtx):
    X.TWEAK[('bB', 'S')] = {n: (w * dr, w * dtx, 0.0) for n, w in W5.items()} if (dr or dtx) else {}
    out = {}
    for n in range(0, 13):
        ch, draw, att = X.breakB(n, 'S')
        p = LB.S.tpose('S', ch, draw, att, 'lean')
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        out[n] = p
    X.TWEAK.pop(('bB', 'S'), None)
    return out


def gen_c(doc, si, dr, dx):
    X.TWEAK[('caught', 'F')] = {'all': (dr, dx, 0.0)} if (dr or dx) else {}
    out = {}
    for n in range(12):
        ch, draw, att = X.caught(n)
        p = LB.S.tpose('F', ch, draw, att, 'lean')
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        out[n] = p
    X.TWEAK.pop(('caught', 'F'), None)
    return out


def ok_a7(r):
    a = r.get('A7')
    if not a:
        return True
    good = lambda x: len(x) == 1 and x[0] >= 3.0
    return good(a['neck_v1']) and good(a['base_v4'])


def solve(tmp):
    tmp = Path(tmp)
    doc = json.loads((L.SRC_EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))
    si = {s['name']: i for i, s in enumerate(doc['slots'])}
    cb = [(0.0, 0.0)] + [(dr, dt) for dt in (0.0, -0.5, -1.0, -1.5, -2.0, 0.5, 1.0) for dr in (0.0, 8.0, -8.0, 16.0, -16.0) if (dr, dt) != (0.0, 0.0)]
    cc = [(0.0, 0.0)] + [(dr, dx) for dx in (0.0, 0.5, 1.0, 1.5, -0.5, -1.0) for dr in (0.0, 4.0, -4.0, 8.0, -8.0) if (dr, dx) != (0.0, 0.0)]
    B = {c: gen_b(doc, si, *c) for c in cb}
    Cc = {c: gen_c(doc, si, *c) for c in cc}
    jp = tmp / 'fix_doc.json'; jp.write_text(json.dumps(doc), encoding='utf-8')
    judge = sorted({p for d in list(B.values()) + list(Cc.values()) for p in d.values()})
    skins = {p: LB.S.STORE.poses['thief'][p]['skin'] for p in judge}
    res = {}
    for c0 in range(0, len(judge), 150):
        r, _ = GV.instrument(tmp, f'fix{c0}', jp, L.SRC_EXPORT / 'thief' / 'images', judge[c0:c0 + 150], skins)
        res.update(r)
    rep = {}
    base_runs = {n: len(res[p]['runs']) for n, p in B[(0.0, 0.0)].items()}
    rowsb = []
    for c, d in B.items():
        good = all(ok_a7(res[p]) and not res[p]['islands_a64'] and res[p]['hole_max_a128_px2'] <= 0.5 and len(res[p]['runs']) <= base_runs[n]
                   and not res[p]['cuts'] for n, p in d.items())
        rowsb.append({'dr': c[0], 'dtf': c[1], 'size': round(abs(c[1]) + abs(c[0]) / 8.0, 3), 'ok': good,
                      'a7': {n: res[p].get('A7') for n, p in d.items() if res[p].get('A7')}})
    okb = sorted([r for r in rowsb if r['ok']], key=lambda r: (r['size'], abs(r['dr'])))
    rowsc = []
    for c, d in Cc.items():
        good = all(res[p]['hole_max_a128_px2'] <= 0.5 and not res[p]['islands_a64'] for n, p in d.items())
        rowsc.append({'dr': c[0], 'dx': c[1], 'size': round(abs(c[1]) + abs(c[0]) / 8.0, 3), 'ok': good,
                      'hole_max': max(res[p]['hole_max_a128_px2'] for p in d.values()),
                      'cut_runs': sum(len(res[p]['cuts']) for p in d.values())})
    okc = sorted([r for r in rowsc if r['ok']], key=lambda r: (r['size'], r['cut_runs'], abs(r['dr'])))
    chosen = {}
    if okb:
        b = okb[0]
        if b['dr'] or b['dtf']:
            X.TWEAK[('bB', 'S')] = {n: (w * b['dr'], w * b['dtf'], 0.0) for n, w in W5.items()}
        chosen['idle_break_b side reach'] = {'rf_bump_deg': b['dr'], 'tf_bump_rig': b['dtf']}
    else:
        chosen['idle_break_b side reach'] = 'NO KEY IN THE SWEEP PASSES (reported, cells shipped as the spec keys)'
    if okc:
        c = okc[0]
        if c['dr'] or c['dx']:
            X.TWEAK[('caught', 'F')] = {'all': (c['dr'], c['dx'], 0.0)}
        chosen['caught stubs'] = {'r_deg_mirrored': c['dr'], 't_x_rig_mirrored': c['dx']}
    else:
        chosen['caught stubs'] = 'NO KEY IN THE SWEEP PASSES (reported)'
    rep = {'what': 'R3-9 key fixes (gateotty instrument on candidates)', 'chosen': chosen, 'TWEAK': {f'{k[0]}/{k[1]}': v for k, v in X.TWEAK.items()},
           'break_b_side_sweep': sorted(rowsb, key=lambda r: r['size']), 'caught_sweep': sorted(rowsc, key=lambda r: r['size'])}
    L.jw(L.OUT / 'build' / 'fix.json', rep)
    print('FIX', chosen)
    return solve_sheet(tmp, rep)


def sheet_holes(tmp, name, doc_path, poses):
    """the bake's own path on candidate poses: render (SS 4, 2x board), premultiplied box-down, the r2 cell -> max hole (game px^2) per pose."""
    import s49_check as K
    L.render(tmp, name, 'thief', [{'pid': p, 'skin': LB.S.STORE.poses['thief'][p]['skin']} for p in poses], L.SS,
             L.SS * L.SCALE * L.BOARD_PER_RIG['thief'], L.CANVAS['thief'], json_path=doc_path, images=L.SRC_EXPORT / 'thief' / 'images')
    r2 = L.jr(L.R2 / 'sheets.json')['figures']['thief']
    cv = L.CANVAS['thief']
    x0, y0 = cv['rx'] - r2['root'][0], cv['ry'] - r2['root'][1]
    out = {}
    for p in poses:
        a = L.to_straight_u8(L.box(L.load_premul(Path(tmp) / name / f'{p}.png'), L.SS))[y0:y0 + r2['cell'][1], x0:x0 + r2['cell'][0]]
        out[p] = K.cell_gates(a, r2['root'])['hole_max_gpx2']
    return out


def gen_h(doc, si, dr, dx, dy):
    X.TWEAK[('hit', 'F')] = {'all': (dr, dx, dy)} if (dr or dx or dy) else {}
    out = {}
    for n in range(0, 17):
        ch, draw, att = X.hit(n)
        p = LB.S.tpose('F', ch, draw, att, 'lean')
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        out[n] = p
    X.TWEAK.pop(('hit', 'F'), None)
    return out


def gen_bf(doc, si, dr, dx, dy):
    X.TWEAK[('bB', 'F')] = {n: (w * dr, w * dx, w * dy) for n, w in W8.items()} if (dr or dx or dy) else {}
    out = {}
    for n in range(2, 14):
        ch, draw, att = X.breakB(n, 'F')
        p = LB.S.tpose('F', ch, draw, att, 'lean')
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        out[n] = p
    X.TWEAK.pop(('bB', 'F'), None)
    return out


def gen_t(doc, si, f):
    X.TIPF['S'] = f
    out = {}
    for wf in range(16):
        ch, draw, att = X.move_hit(wf, 'S')
        p = LB.S.tpose('S', ch, draw, att, 'walk', None)
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', si, 0.0, 0)
        out[wf] = p
    X.TIPF['S'] = 0.7
    return out


def solve_sheet(tmp, rep):
    """C / D / E (run after A / B, whose tweaks stay applied)."""
    tmp = Path(tmp)
    doc = json.loads((L.SRC_EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))
    si = {s['name']: i for i, s in enumerate(doc['slots'])}
    Z3 = (0.0, 0.0, 0.0)
    offs = [Z3] + [(dr, dx, dy) for dy in (0.0, -0.5, -1.0, -1.5) for dx in (0.0, 0.5, -0.5, 1.0, -1.0) for dr in (0.0, 5.0, -5.0)
                   if (dr, dx, dy) != Z3]
    H = {c: gen_h(doc, si, *c) for c in offs}
    BF = {c: gen_bf(doc, si, *c) for c in offs}
    TF = {f: gen_t(doc, si, f) for f in (0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.0)}
    jp = tmp / 'fix2_doc.json'
    jp.write_text(json.dumps(doc), encoding='utf-8')
    allp = sorted({p for d in list(H.values()) + list(BF.values()) for p in d.values()})
    hol = sheet_holes(tmp, 'fix2', jp, allp)
    size = lambda c: abs(c[0]) / 5.0 + abs(c[1]) + abs(c[2])
    candH = sorted([c for c in offs if all(hol[p] <= 0.5 for p in H[c].values())], key=lambda c: (size(c), c))
    candB = sorted([c for c in offs if all(hol[p] <= 0.5 for p in BF[c].values())], key=lambda c: (size(c), c))
    judge = set(H[Z3].values()) | set(BF[Z3].values())
    for c in candH[:4]:
        judge |= set(H[c].values())
    for c in candB[:4]:
        judge |= set(BF[c].values())
    for d in TF.values():
        judge |= set(d.values())
    judge = sorted(judge)
    skins = {p: LB.S.STORE.poses['thief'][p]['skin'] for p in judge}
    res = {}
    for c0 in range(0, len(judge), 150):
        r, _ = GV.instrument(tmp, f'fix2_{c0}', jp, L.SRC_EXPORT / 'thief' / 'images', judge[c0:c0 + 150], skins)
        res.update(r)

    def clean(d0, d):
        # no NEW defect: G5-3 cuts (rim more than 10 below) not more than the zero candidate's, no island, no raw hole (painted-outline runs may move)
        return all(not res[p]['islands_a64'] and res[p]['hole_max_a128_px2'] <= 0.5 and len(res[p]['cuts']) <= len(res[d0[n]]['cuts'])
                   for n, p in d.items())
    pickH = next((c for c in candH[:4] if clean(H[Z3], H[c])), None)
    pickB = next((c for c in candB[:4] if clean(BF[Z3], BF[c])), None)
    tipP = {f: max(res[p].get('tip_P') or 0 for p in d.values()) for f, d in TF.items()}
    pickT = next((f for f in sorted(TF, reverse=True) if tipP[f] <= 5.0), None)
    if pickH and pickH != Z3:
        X.TWEAK[('hit', 'F')] = {'all': pickH}
    if pickB and pickB != Z3:
        X.TWEAK[('bB', 'F')] = {n: (w * pickB[0], w * pickB[1], w * pickB[2]) for n, w in W8.items()}
    if pickT is not None:
        X.TIPF['S'] = pickT
    rep['chosen']['hit stubs (sheet pocket)'] = ({'r_deg_mirrored': pickH[0], 't_x_rig_mirrored': pickH[1], 't_y_rig': pickH[2]} if pickH
                                                 else 'NO KEY IN THE SWEEP PASSES (reported)')
    rep['chosen']['idle_break_b front stub-L (sheet pocket)'] = ({'r_bump_deg': pickB[0], 't_x_bump_rig': pickB[1], 't_y_bump_rig': pickB[2]} if pickB
                                                                 else 'NO KEY IN THE SWEEP PASSES (reported)')
    rep['chosen']['move_hit side tip world-lag factor'] = pickT if pickT is not None else 'NO FACTOR PASSES (reported)'
    rep['sheet_holes'] = {'hit_zero': {n: hol[p] for n, p in H[Z3].items()}, 'breakB_front_zero': {n: hol[p] for n, p in BF[Z3].items()},
                          'hit_candidates_passing_sheet': candH[:8], 'breakB_candidates_passing_sheet': candB[:8]}
    rep['tip_P_by_factor'] = tipP
    rep['TWEAK'] = {f'{k[0]}/{k[1]}': v for k, v in X.TWEAK.items()}
    rep['TIPF'] = dict(X.TIPF)
    L.jw(L.OUT / 'build' / 'fix.json', rep)
    print('FIX2', rep['chosen'])
    return rep


def restore():
    """--from resume: re-apply the solved tweaks from build/fix.json."""
    rep = L.jr(L.OUT / 'build' / 'fix.json')
    X.TIPF.update(rep.get('TIPF', {}))
    for k, v in rep['TWEAK'].items():
        clip, view = k.split('/')
        X.TWEAK[(clip, view)] = {(int(n) if n != 'all' else n): tuple(x) for n, x in v.items()}
