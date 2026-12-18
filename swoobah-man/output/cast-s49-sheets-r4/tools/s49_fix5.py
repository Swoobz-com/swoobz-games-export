# -*- coding: utf-8 -*-
"""S49 r4 RESUME (rigotty, 2026-09-28) - the fix for the one REAL HARD fail of the interrupted run: hit/front f11-f12 detached mitts
(G5-1 islands at alpha >= 64 on the raw json, 7248 / 7251 hi-res px = the whole stub; the sheet cell f11 carries it: 318 sheet px).

Cause (measured here, build/fix5.json): the v5.1 clutch release f10 CLe (r -+165) -> f13 H2 (r -+70) samples the stub through the zone
where the raised mitt neither tucks under the hood (H-13 depth 0) nor overlaps the cloak shoulder (root band clear of both) -> the mitt
floats. The candidates change ONE thing each, smallest first; a candidate is accepted when on hit f9-f14:
  G5-1 islands 0 (gateotty instrument), X1 hole <= 0.5 (bake path), H-15 band overlap 0 f11-f12, G5-3 0 new cuts, and f10 / f13 unchanged
  (H-13 f6-f10 and H-14 f13+ untouched by construction).

  python output/cast-s49-sheets-r4/tools/s49_fix5.py probe      # baseline + the candidate list -> build/fix5.json (chosen written there)
Scratch in %TEMP%/s49r4fix_*, deleted in a finally.
"""
import sys, os, json, shutil, tempfile, time
from pathlib import Path
sys.dont_write_bytecode = True
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
import numpy as np
import s49_lib as L
import s49_r4 as R4
import s49_actions as X
import s49_gv as GV

NS = list(range(9, 15))
# candidates: the ease INTO the f13 H2 stub key after the f10 CLe key (spec table: 'v5' = inout); the hood t ease untouched
CANDS = [
    {'name': 'baseline (solve51 state: CLe -> H2 inout)', 'rel_ease': 'inout'},
    {'name': 'route off (diagnostic only)', 'rel_ease': 'inout', 'route_off': True},
    {'name': 'release ease out (fast let-go)', 'rel_ease': 'out'},
    {'name': 'release ease in (late let-go)', 'rel_ease': 'in'},
] + [{'name': f'release f11-f12 stubs inward dx {dx}', 'rel_ease': 'inout', 'rel': {11: (0.0, dx, 0.0), 12: (0.0, dx, 0.0)}}
     for dx in (0.25, 0.5, 0.75, 1.0)] +     [{'name': f'release ease out + f11 stubs inward dx {dx}', 'rel_ease': 'out', 'rel': {11: (0.0, dx, 0.0)}} for dx in (0.25, 0.5, 0.75, 1.0)]
# (the inout family closes f12 at dx >= 0.25 but f11 (r 140) turns the gap into an enclosed pocket, X1 1.2-2.3 px^2; the 'out' ease puts
#  f11 at r 112, the r3 release range, where an inward nudge joins the cloak shoulder)
# HIT_REL sign: (dr, dx, dy) mirrored as the X1 route (stub-R x + dx, stub-L x - dx); the route (0, -0.5, 0) moves both OUTWARD,
# so + dx moves both mitts INWARD (towards the cloak shoulders)


def patch_release(rel_ease):
    """X.hit_clutch with the ease into the f13 H2 stub key = rel_ease (everything else identical)."""
    src = X.hit_clutch

    def hit_clutch(ch, n, stub_keys, main, _e=rel_ease):
        v = 'F'
        ch = dict(ch)
        hp = X.V51['hit']
        for part, sg, d in (('stub-R', -1.0, hp['dR']), ('stub-L', 1.0, hp['dL'])):
            b = f'F_{part}'
            trk = [(f, {b: X.ch_get(c, b)}, e) for f, c, e in stub_keys]
            a4 = X.sample(trk, 4)[b]
            h1 = X.ch_get(X.P2ch(X.H1, v), b)
            cl = (h1[0], h1[1], sg * (hp['CL'] + d), h1[3], h1[4])
            cle = (h1[0], h1[1], sg * (hp['CLe'] + d), h1[3], h1[4])
            h2 = X.ch_get(X.P2ch(X.H2, v), b)
            ch[b] = X.sample([(4, {b: a4}, 'linear'), (7, {b: cl}, hp.get('ease_cl', 'inout')), (10, {b: cle}, 'linear'), (13, {b: h2}, _e)], n)[b]
        hb = 'F_hood'
        trk = [(f, {hb: X.ch_get(c, hb)}, e) for f, c, e in main]
        a4 = X.sample(trk, 4)[hb]
        h2 = X.ch_get(X.P2ch(X.H2, v), hb)
        tk = X.sample([(4, {'t': (a4[0], a4[1], 0, 1, 1)}, 'linear'), (7, {'t': (0.0, -2.0, 0, 1, 1)}, hp.get('ease_cl', 'inout')),
                       (10, {'t': (0.0, -1.4, 0, 1, 1)}, 'linear'), (12, {'t': (h2[0], h2[1], 0, 1, 1)}, 'inout')], n)['t']
        c = X.ch_get(ch, hb)
        ch[hb] = (tk[0], tk[1], c[2], c[3], c[4])
        return ch
    return src, hit_clutch


def stub_r(n):
    ch, _, _ = X.hit(n)
    return {s: [round(x, 3) for x in X.ch_get(ch, f'F_stub-{s}')[:3]] for s in 'RL'}


def trial(tmp, c):
    orig_hc = X.hit_clutch
    orig_tw = dict(X.TWEAK)
    orig_rel = dict(X.HIT_REL)
    try:
        X.HIT_REL.clear(); X.HIT_REL.update(c.get('rel', {}))
        if c.get('route_off'):
            X.TWEAK.pop(('hit', 'F'), None)
        _, X.hit_clutch = patch_release(c['rel_ease'])
        tag = f"t{abs(hash(c['name'])) % 10 ** 6}"
        gens = {f'hit{n}': (X.hit, (n,)) for n in NS}
        jp, pids = R4.cand_doc(tmp, f'cand_{tag}', gens)
        hol = R4.sheet_holes(tmp, f'hol_{tag}', jp, pids)
        iso = R4.iso51(tmp, tag, jp, pids)
        res, _ = GV.instrument(tmp, f'gv{tag}', jp, R4.images_v5(tmp), sorted(set(pids.values())), {p: 'front' for p in pids.values()})
        rows = {}
        for k, p in pids.items():
            n = int(k[3:])
            r = res[p]
            rows[n] = {'pid': p, 'stub_t_r': stub_r(n), 'islands_a64': r['islands_a64'], 'islands_a128': r['islands_a128_detail'],
                       'cuts': [(q['slot'], q['extent_px'], q['median_delta_k5']) for q in r['cuts']], 'hole_raw': r['hole_max_a128_px2'],
                       'x1_sheet_gpx2': hol[k], 'R': R4.contact(iso[k], 'R'), 'L': R4.contact(iso[k], 'L')}
        ok = all(v['islands_a64'] == 0 and not any(px >= 9 for px, _ in v['islands_a128']) and not v['cuts'] and v['x1_sheet_gpx2'] <= 0.5
                 and v['R']['band_overlap_hires_px'] == 0 and v['L']['band_overlap_hires_px'] == 0 for v in rows.values())
        return {'cand': c, 'ok': ok, 'rows': rows}
    finally:
        X.hit_clutch = orig_hc
        X.TWEAK.clear(); X.TWEAK.update(orig_tw)
        X.HIT_REL.clear(); X.HIT_REL.update(orig_rel)


def main():
    L.guard()
    L.refresh_export_md5()
    R4.restore(write=False)
    tmp = Path(tempfile.mkdtemp(prefix='s49r4fix_'))
    rep = {'what': 'hit f11-f12 detached-mitt fix: candidates on the RAW json (gateotty instrument SS 12, bake-path X1, iso51 H-15)', 'trials': []}
    fp = L.OUT / 'build' / 'fix5.json'
    if fp.exists():                                   # resume: keep measured trials (same code path, same inputs)
        rep['trials'] = [t for t in L.jr(fp)['trials']]
    done = {t['cand']['name'] for t in rep['trials']}
    try:
        for c in CANDS:
            if c['name'] in done:
                continue
            if any(t['ok'] and not t['cand'].get('route_off') for t in rep['trials']):
                break
            t0 = time.time()
            r = trial(tmp, c)
            r['cand'] = json.loads(json.dumps(c))
            r['minutes'] = round((time.time() - t0) / 60, 2)
            rep['trials'].append(r)
            print(c['name'], 'ok' if r['ok'] else 'FAIL', {n: (v['islands_a64'], v['x1_sheet_gpx2'], v['stub_t_r']['L'][2], len(v['cuts'])) for n, v in r['rows'].items()}, flush=True)
            L.jw(L.OUT / 'build' / 'fix5.json', rep)
        acc = [t for t in rep['trials'] if t['ok'] and not t['cand'].get('route_off')]
        rep['chosen'] = acc[0]['cand'] if acc else None
        L.jw(L.OUT / 'build' / 'fix5.json', rep)
        print('CHOSEN', rep['chosen'])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        print('tmp deleted', not tmp.exists())


if __name__ == '__main__':
    main()
