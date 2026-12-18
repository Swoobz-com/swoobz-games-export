"""PROOF ROUND 2: the 60 fps timelines (engine frame selection emulated, as proof-v1 script.py) with the v3 deltas, plus the pose store.

Same lanes, same input frames as proof-v1/build/timeline.json (asserted). New in R2:
  * look-ahead (v3 §1.2): t_LA = max(t_want, t_cell - 139 ms) on PLAIN walk frames only; skip if t_cell - t_LA < 33 ms; variant swap / cancel
    on the frame the want changes; ends at the turn cell. Body frames are checked against an LA-OFF counterfactual run (hard).
  * stop 9 f, one celebrate clip, the new side walk, cyan mouths (anim_r2.py).
  * later events keep their v1 frame numbers (the idle after the longer stop absorbs the difference).
  * v1 panels = the v1 timeline records (their poses are re-rendered from proof-v1's own Spine file, read-only) and the LIVE panels = v1's.
usage: python script_r2.py <tmpdir with board_geom.json>
"""
import json, math, hashlib, sys
from pathlib import Path
import anim as A
import anim_r2 as R

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
V1 = CAST / 'proof-v1'
BUILD = PROOF / 'build'
TMP = Path(sys.argv[1])
GEOM = json.loads((TMP / 'board_geom.json').read_text())
CELL = {(c, r): (x, y, s) for c, r, x, y, s in GEOM['cells']}
FPS = 60
T_SPEED, C_SPEED = 7.2, 3.6
TL_V1 = json.loads((V1 / 'build' / 'timeline.json').read_text())
LA_WIN, LA_SKIP = 0.139, 0.033


class Store:
    def __init__(self):
        self.poses = {'thief': {}, 'cyan': {}}

    def add(self, rig, skin, ch, draw=(), deform=None, att=None):
        chr_ = {b: [round(v, 4) for v in c] for b, c in sorted(ch.items())}
        rec = {'skin': skin, 'ch': chr_, 'draw': [list(d) for d in draw], 'deform': deform, 'att': dict(sorted((att or {}).items()))}
        key = hashlib.md5(json.dumps(rec, sort_keys=True).encode()).hexdigest()[:12]
        self.poses[rig].setdefault(key, rec)
        return key


STORE = Store()
SKIN = {'F': 'front', 'S': 'side', 'B': 'back'}
DIRV = {(1, 0): 'R', (-1, 0): 'L', (0, 1): 'D', (0, -1): 'U'}


class Lane:
    def __init__(self, waypoints, virtual=False):
        self.cells = [tuple(waypoints[0])]
        for (c0, r0), (c1, r1) in zip(waypoints, waypoints[1:]):
            dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
            c, r = c0, r0
            while (c, r) != (c1, r1):
                c, r = c + dc, r + dr
                assert virtual or (c, r) in CELL, f'cell {(c, r)} not walkable'
                self.cells.append((c, r))
        self.pts = []
        for i, c in enumerate(self.cells):
            if c in CELL:
                self.pts.append(CELL[c][:2])
            else:
                (x0, y0), (x1, y1) = self.pts[-2], self.pts[-1]
                self.pts.append((2 * x1 - x0, 2 * y1 - y0))
        self.corners = [i for i in range(1, len(self.cells) - 1) if self.dir_at(i - 0.5) != self.dir_at(i + 0.5)]
        self.length = len(self.cells) - 1

    def dir_at(self, s):
        i = min(max(int(math.floor(s)), 0), len(self.cells) - 2)
        (c0, r0), (c1, r1) = self.cells[i], self.cells[i + 1]
        return DIRV[(c1 - c0, r1 - r0)]

    def pos(self, s):
        s = min(max(s, 0.0), self.length)
        i = min(int(math.floor(s)), self.length - 1)
        u = s - i
        (x0, y0), (x1, y1) = self.pts[i], self.pts[i + 1]
        return (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)


def extend(waypoints, n=3):
    (c0, r0), (c1, r1) = waypoints[-2], waypoints[-1]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return list(waypoints[:-1]) + [(c1 + dc * n, r1 + dr * n)]


def straight(waypoints, n=3):
    (c0, r0), (c1, r1) = waypoints[0], waypoints[1]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return [(c0, r0), (c1 + dc * n, r1 + dr * n)]


def view_of(d, rig):
    if d == 'D': return 'F', False
    if d == 'U': return 'B', False
    if rig == 'thief': return 'S', d == 'R'
    return 'S', d == 'L'


# ============================================================================================ THIEF simulator (R2)
def tpose(view, ch, draw=(), att=None):
    return STORE.add('thief', SKIN[view], A.lean_lift(ch, view), draw, None, att)


def body_sig(view, ch, draw, att):
    """everything that is not the head: the LA-off identity key."""
    hb = set(R.HEAD_BONES.get(view, ()))
    c = {b: [round(v, 4) for v in x] for b, x in sorted(A.lean_lift(ch, view).items()) if b not in hb}
    a = {s: n for s, n in (att or {}).items() if s not in R.HEAD_SLOTS}
    return hashlib.md5(json.dumps([view, c, [list(d) for d in draw], a], sort_keys=True).encode()).hexdigest()[:12]


def thief_sim(wp, nframes, cpc, k_in=None, pre=('idle', 0), stop_mode='c', end='stop', cel_at=None, mix_from_break=False,
              virtual=False, la=True, wants=None):
    """wants: None = automatic (the want is registered when the next lane corner is <= 1 cell ahead, the v1 rule and v1 frame),
    or an explicit list [(k, dir or None, junction cell index)] (None = cancel)."""
    lane = Lane(wp, virtual)
    out = []
    s = 0.0
    moving = False
    st = {'mode': pre[0], 'k0': pre[1], 'dir': 'D', 'phase0': 0.0, 'turn_k': None, 'start_k': None, 'last_wf': 0}
    passed = set()
    want = None                      # (dir, junction index)
    la_var = None
    want_done = set()
    for k in range(nframes):
        ev, marks = [], []
        if k_in is not None and k == k_in:
            moving = True; st['start_k'] = k; st['phase0'] = 0.0; st['dir'] = lane.dir_at(0.0); st['mode'] = 'walk'
            ev.append(['input', st['dir']])
        turned = False
        if moving:
            s_new = s + T_SPEED / FPS
            for ci in lane.corners:
                if s < ci <= s_new and ci not in passed:
                    passed.add(ci); st['turn_k'] = k; st['phase0'] = ci; st['dir'] = lane.dir_at(ci + 0.01)
                    ev.append(['turn', st['dir']]); marks.append('cell'); turned = True
                    want = None
            s = s_new
            if s >= lane.length - 1e-9:
                s = lane.length; moving = False
                if end == 'stop':
                    st['mode'] = 'stop'; st['k0'] = k; ev.append(['release', 'stop'])
                else:
                    st['mode'] = 'cel'; st['k0'] = k; ev.append(['cashout', st['dir']])
        if cel_at is not None and k == cel_at:
            assert st['mode'] == 'idle', 'cash-out while standing must land in idle'
            st['mode'] = 'cel'; st['k0'] = k; ev.append(['cashout', st['dir']])
        # ---- want bookkeeping (presentation only: reads s / lane / dir, writes nothing the body uses)
        if st['mode'] == 'walk' and not turned:
            if wants is None:
                nxt = [ci for ci in lane.corners if ci not in passed]
                if nxt and 0 < nxt[0] - s <= 1.0 + 1e-9 and nxt[0] not in want_done:
                    want_done.add(nxt[0]); want = (lane.dir_at(nxt[0] + 0.01), nxt[0]); ev.append(['want', want[0]])
            else:
                for (kw, d, ci) in wants:
                    if kw == k:
                        if d is None:
                            want = None; ev.append(['want-cancel', '-'])
                        else:
                            want = (d, ci); ev.append(['want', d])
        rec = {'k': k, 'pos': lane.pos(s), 's': round(s, 4), 'events': ev, 'rig': 'thief', 'wf': None}
        view, flip = view_of(st['dir'], 'thief')
        m = st['mode']
        att = {}
        draw = ()
        if m == 'idle':
            n = int(math.floor((k - st['k0']) * 24 / FPS)) % 27
            ch = A.thief_idle(n, view); lab = f'idle f{n}'
        elif m in ('breakA', 'breakB'):
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            view, flip = 'F', False
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k; ch = A.thief_idle(0, 'F'); lab = 'idle f0'
            elif m == 'breakA':
                ch = A.breakA(n, 'F'); lab = f'idle-break A f{n}'
            else:
                ch, draw = A.breakB(n, 'F'); lab = f'idle-break B f{n}'
        elif m == 'walk':
            d = s - st['phase0']
            wf = int(math.floor(((d / cpc) % 1.0) * 16))
            st['last_wf'] = wf; rec['wf'] = wf
            ch = R.thief_walk(wf, view)
            lab = f'walk {st["dir"]} wf{wf}'
            ns = int(math.floor((k - st['start_k']) * 24 / FPS))
            nt = int(math.floor((k - st['turn_k']) * 24 / FPS)) if st['turn_k'] is not None else 99
            plain = True
            if nt < 6:
                ch = A.ch_add(ch, A.turn_overlay(nt, view)); lab = f'turn f{nt} + walk wf{wf}'; plain = False
            elif ns < 5:
                to = A.ch_add(ch, A.start_overlay(ns, view)); plain = False
                if mix_from_break and ns <= 1:
                    ch = A.soft_mix(A.P2ch(A.B2, view), to, ns, view); draw = A.BREAKB_DRAW[view]
                    lab = f'start f{ns} (c from B2) + walk wf{wf}'
                else:
                    ch = to; lab = f'start f{ns} + walk wf{wf}'
            # ---- look-ahead (v3 §1.2)
            new_var = None
            if la and plain and want is not None:
                ttc = (want[1] - s) / T_SPEED                         # s to the junction cell centre
                if 0 < ttc <= LA_WIN + 1e-9 and (la_var is not None or ttc >= LA_SKIP):
                    new_var = R.la_variant(view, st['dir'], want[0])
            if new_var is not None:
                if la_var is None:
                    marks.append('LA')
                elif new_var != la_var:
                    marks.append('LAswap')
                ch, att = R.la_apply(ch, att, new_var)
                lab += f' +{new_var}'
            elif la_var is not None:
                marks.append('LAend')
            la_var = new_var
            sig = body_sig(view, ch, draw, att)
            rec['body_sig'] = sig
        elif m == 'stop':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            la_var = None
            if n >= 9:
                st['mode'] = 'idle'; st['k0'] = k; st['stopped'] = True
                ch = A.thief_idle(0, view); lab = 'idle f0 (clock reset)'
            else:
                to = R.thief_stop(n, view)
                if stop_mode == 'c':
                    bk, frm = R.walk_bucket_pose(st['last_wf'], view)
                    ch = R.soft_mix(frm, to, n, view); lab = f'stop f{n} (c, bucket {bk})'
                else:
                    ch = to; lab = f'stop f{n} (a)'
        elif m == 'cel':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            la_var = None
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k; st['dir'] = 'D'; st['stopped'] = True
                view, flip = 'F', False
                ch = A.thief_idle(0, 'F'); lab = 'idle f0'
            else:
                view, flip, ch = R.celebrate(n)
                nm = 'side R' if flip else {'F': 'front', 'S': 'side L', 'B': 'back'}[view]
                lab = f'celebrate f{n} ({nm})'
        rec.update(state=lab, pid=tpose(view, ch, draw, att), view=view, flip=flip, marks=marks)
        if 'body_sig' not in rec:
            rec['body_sig'] = body_sig(view, ch, draw, att)
        out.append(rec)
    return out


# ============================================================================================ CYAN simulator (R2: + mouths)
def cpose(view, ch, deform=None, kind='other', n=0):
    ch, att = R.with_mouth(ch, view, kind, n)
    return STORE.add('cyan', SKIN[view], ch, (), deform, att), att.get('mouth')


def cyan_sim(wp, nframes, k_in=None, pre='perk', taunt_at=None, turn_mode='c', blink_after_stop=8, stop_at=None, virtual=False):
    lane = Lane(wp, virtual)
    out = []
    s = 0.0
    moving = False
    st = {'mode': 'idle', 'k0': 0, 'vdir': 'D', 'turn_k': None, 'start_k': None, 'taunt_k': None, 'pre': pre}
    trig = [c - 67.0 / 1000.0 * C_SPEED for c in lane.corners]
    done = set()
    end_s = stop_at if stop_at is not None else lane.length
    for k in range(nframes):
        ev = []
        if k_in is not None and k == k_in:
            moving = True; st['start_k'] = k; st['vdir'] = lane.dir_at(0.0); st['mode'] = 'move'
            ev.append(['input', st['vdir']])
        if moving:
            s_new = s + C_SPEED / FPS
            for i, tp in enumerate(trig):
                if s < tp <= s_new and i not in done:
                    done.add(i)
                    st['vdir'] = lane.dir_at(lane.corners[i] + 0.01)
                    nu = int(math.floor((k - st['taunt_k']) * 38 / (1.25 * FPS))) if st['taunt_k'] is not None else 99
                    if nu < 38:
                        ev.append(['junction-in-taunt', st['vdir']])
                    else:
                        st['turn_k'] = k; st['turn_entry'] = (s_new / 1.5) % 1.0
                        ev.append(['turn', st['vdir']])
            if taunt_at is not None and st['taunt_k'] is None and s < taunt_at <= s_new + 1e-9:
                st['taunt_k'] = k; ev.append(['taunt', 'thief screen-right'])
            s = s_new
            if s >= end_s - 1e-9:
                s = end_s; moving = False; st['mode'] = 'stop'; st['k0'] = k; ev.append(['release', 'stop'])
        rec = {'k': k, 'pos': lane.pos(s), 's': round(s, 4), 'events': ev, 'rig': 'cyan', 'marks': []}
        m = st['mode']
        view, flip = view_of(st['vdir'], 'cyan')
        if m == 'idle':
            n = int(math.floor((k - st['k0']) * 30 / FPS))
            if st['pre'] == 'perk' and n < 51:
                ch, bf = A.cyan_perk(n, 'F'); lab = f'idle + perk f{n}' if n < 26 else f'idle f{n}'
                pid, mo = cpose('F', ch, bf, 'perk', n)
            elif st['pre'] == 'scan' and n < 51:
                ch, bf = A.cyan_scan(n, 'F'); lab = f'idle scan f{n}'
                pid, mo = cpose('F', ch, bf)
            else:
                bl = st.get('blink')
                ch, bf = A.cyan_idle(n % 51, 'F', blink_at=bl)
                lab = f'idle f{n % 51}' + (' blink' if bl is not None and 0 <= n - bl < 5 else '')
                pid, mo = cpose('F', ch, bf)
            rec.update(state=lab, pid=pid, view='F', flip=False, mouth=mo, clip='perk' if (st['pre'] == 'perk' and n < 26) else 'idle')
        elif m == 'move':
            ff = int(math.floor(((s / 1.5) % 1.0) * 12))
            ns = int(math.floor((k - st['start_k']) * 30 / FPS))
            nt = int(math.floor((k - st['turn_k']) * 30 / FPS)) if st['turn_k'] is not None else 99
            nu = int(math.floor((k - st['taunt_k']) * 38 / (1.25 * FPS))) if st['taunt_k'] is not None else 99
            if nu < 38:
                pid, mo = cpose(view, R.cyan_taunt(nu, view), None, 'taunt', nu); lab = f'taunt f{nu}'; clip = 'taunt'
            elif nt < 7:
                exit_ph = st['turn_entry'] + (7 * FPS / 30) * (C_SPEED / FPS) / 1.5
                exit_ff = int(math.floor((exit_ph % 1.0) * 12))
                pid, mo = cpose(view, A.cyan_turn(nt, view, turn_mode, st['turn_entry'], exit_ff))
                lab = f'turn f{nt} ({turn_mode}, entry phase {st["turn_entry"]:.3f})'; clip = 'turn'
            elif ns < 5:
                hs = (C_SPEED / FPS) * (int(math.ceil(5 * FPS / 30)) + 1)
                hff = int(math.floor(((hs / 1.5) % 1.0) * 12))
                pid, mo = cpose(view, A.cyan_start(ns, view, hff / 12.0)); lab = f'start f{ns}'; clip = 'start'
            else:
                pid, mo = cpose(view, A.cyan_float(ff, view)); lab = f'float ff{ff}'; clip = 'float'
            rec.update(state=lab, pid=pid, view=view, flip=flip, mouth=mo, clip=clip)
        elif m == 'stop':
            n = int(math.floor((k - st['k0']) * 30 / FPS))
            if n >= 6:
                st['mode'] = 'idle'; st['k0'] = k; st['pre'] = None; st['blink'] = blink_after_stop
                ch, bf = A.cyan_idle(0, 'F')
                pid, mo = cpose('F', ch, bf)
                rec.update(state='idle f0', pid=pid, view='F', flip=False, mouth=mo, clip='idle')
            else:
                ch, _ = R.cyan_stop(n, view)
                pid, mo = cpose(view, ch)
                rec.update(state=f'stop f{n}', pid=pid, view=view, flip=flip, mouth=mo, clip='stop')
        rec['state'] = rec['state'] + (f' · {rec["mouth"][6:]}' if rec.get('mouth') else '')
        out.append(rec)
    return out


# ============================================================================================ control
def first_diff(actual, cf, k, look_back=3, ahead=12, body_only=False):
    for j in range(max(0, k - look_back), min(len(actual), len(cf), k + ahead)):
        a, b = actual[j], cf[j]
        key = 'body_sig' if body_only else 'pid'
        if a[key] != b[key] or abs(a['pos'][0] - b['pos'][0]) > 1e-6 or abs(a['pos'][1] - b['pos'][1]) > 1e-6:
            return j
    return None


def control(actual, cfs):
    rows = []
    for rec in actual:
        for ev in rec['events']:
            if ev[0] not in cfs:
                continue
            cf = cfs[ev[0]] if not callable(cfs[ev[0]]) else cfs[ev[0]](rec['k'])
            if cf is None:
                continue
            k = rec['k']
            first = first_diff(actual, cf, k)
            rows.append({'event': ev[0], 'detail': ev[1], 'input_frame': k, 'first_changed_frame': first,
                         'cf_pid': [cf[j]['pid'] for j in (k - 1, k)], 'act_pid': [actual[j]['pid'] for j in (k - 1, k)],
                         'cf_pos': [cf[j]['pos'] for j in (k - 1, k)], 'act_pos': [actual[j]['pos'] for j in (k - 1, k)]})
    return rows


def la_identity(act, off):
    """hard: with the look-ahead off, root, walk index, turn frame and every non-head bone/slot are identical on every frame."""
    bad = []
    n_la = 0
    for a, b in zip(act, off):
        if any(mk in a['marks'] for mk in ('LA', 'LAswap')) or '+LA-' in a['state']:
            n_la += 1
        same = (a['pos'] == b['pos'] and a['wf'] == b['wf'] and a['body_sig'] == b['body_sig']
                and [e for e in a['events'] if e[0] == 'turn'] == [e for e in b['events'] if e[0] == 'turn'])
        if not same:
            bad.append(a['k'])
    return {'frames': len(act), 'frames_with_look_ahead': n_la, 'frames_differing_outside_the_head': bad,
            'pairs': [[a['k'], a['pid'], b['pid']] for a, b in zip(act, off) if a['pid'] != b['pid']], 'identical': not bad}


def thief_with_control(wp, nframes, cpc, k_in, **kw):
    act = thief_sim(wp, nframes, cpc, k_in=k_in, **kw)
    cfs = {'input': thief_sim(wp, nframes, cpc, k_in=None, **kw)}
    kw2 = dict(kw); kw2.pop('cel_at', None)
    if kw.get('end', 'stop') == 'stop':
        cfs['release'] = thief_sim(extend(wp), nframes, cpc, k_in=k_in, virtual=True, **kw2)
    else:
        cfs['cashout'] = thief_sim(extend(wp), nframes, cpc, k_in=k_in, virtual=True, end='stop', **{a: b for a, b in kw2.items() if a != 'end'})
    wants = kw.get('wants')
    if wants is None and len(wp) > 2:
        cfs['want'] = thief_sim(straight(wp), nframes, cpc, k_in=k_in, virtual=True, **kw2)
    elif wants:
        def cf_without(kk):
            kw3 = dict(kw); kw3['wants'] = [w for w in wants if w[0] != kk]
            return thief_sim(wp, nframes, cpc, k_in=k_in, **kw3)
        cfs['want'] = cf_without; cfs['want-cancel'] = cf_without
    ctl = control(act, cfs)
    if kw.get('cel_at') is not None:
        cf_c = thief_sim(wp, nframes, cpc, k_in=k_in, **kw2)
        ctl += [r for r in control(act, {'cashout': cf_c}) if r['event'] == 'cashout']
    off = thief_sim(wp, nframes, cpc, k_in=k_in, **dict(kw, la=False))
    ident = la_identity(act, off)
    seen = False; out = []
    for r in ctl:
        if r['event'] == 'want' and wants is None:
            la_frames = [x['k'] for x in act if 'LA' in x['marks']]
            if seen:
                r['first_changed_frame'] = 'n/a (2nd corner: no straight counterfactual)'
            seen = True
            if not any(r['input_frame'] <= q <= r['input_frame'] + 9 for q in la_frames):
                r['note'] = 'look-ahead blocked by design (want inside a start/turn clip or < 33 ms before the cell): no head change'
                r['first_changed_frame'] = 'n/a (LA blocked: ' + str(r['first_changed_frame']) + ')'
        out.append(r)
    for rec in act:
        for ev in rec['events']:
            if ev[0] == 'turn':
                out.append({'event': 'turn (view swap)', 'detail': ev[1], 'input_frame': rec['k'], 'first_changed_frame': rec['k'],
                            'note': 'the turn clip f0 is drawn on the frame the root crosses the turn cell'})
    return act, out, off, ident


def v1_panel(name, key):
    fr = TL_V1[name]['panels'][key]
    out = []
    for r in fr:
        r = dict(r)
        if 'pid' in r:
            r['rig'] = r['rig'] + '_v1'
        r.setdefault('marks', [])
        out.append(r)
    return out


def assert_same_events(v1fr, r2fr, name):
    """the inputs land on the SAME 60 fps frames as v1 (every event type both runs have)."""
    e1 = [(r['k'], e[0]) for r in v1fr for e in r['events'] if e[0] in ('input', 'turn', 'release', 'cashout', 'taunt', 'junction-in-taunt')]
    e2 = [(r['k'], e[0]) for r in r2fr for e in r['events'] if e[0] in ('input', 'turn', 'release', 'cashout', 'taunt', 'junction-in-taunt')]
    assert e1 == e2[:len(e1)] and len(e1) == len(e2), (name, e1, e2)
    return e1


# ============================================================================================ scripts
def main():
    BUILD.mkdir(parents=True, exist_ok=True)
    TL, CTL, IDENT, SYNC = {}, {}, {}, {}
    # ---------------- thief main (v1 §6.2 lane B, 556 ms); cash-out on v1's frame 284 (the longer stop's idle absorbs it)
    K_IN = 68
    TW = [(52, 9), (42, 9), (42, 15)]
    n_main = len(TL_V1['thief-main']['panels']['B'])
    cel_k = [r['k'] for r in TL_V1['thief-main']['panels']['B'] if any(e[0] == 'cashout' for e in r['events'])][0]
    b, cb, off, ident = thief_with_control(TW, n_main, 4.0, K_IN, stop_mode='c', cel_at=cel_k)
    v1b = v1_panel('thief-main', 'B')
    SYNC['thief-main'] = assert_same_events(v1b, b, 'thief-main')
    TL['thief-main'] = {'panels': {'V1': v1b, 'R2': b, 'LIVE': TL_V1['thief-main']['panels']['C']},
                        'titles': {'V1': 'PROOF v1 · lane B · 556 ms', 'R2': 'ROUND 2 · 556 ms · grade C', 'LIVE': 'LIVE sheet today (lane C)'}}
    CTL['thief-main'] = {'R2': cb}; IDENT['thief-main'] = ident
    # ---------------- cyan main (v1 §6.3)
    CW = [(36, 14), (42, 14), (42, 23)]
    CK_IN = 102
    n_cy = len(TL_V1['cyan-main']['panels']['A'])
    cy = cyan_sim(CW, n_cy, k_in=CK_IN, pre='perk', taunt_at=9.0, turn_mode='c')
    v1c = v1_panel('cyan-main', 'A')
    SYNC['cyan-main'] = assert_same_events(v1c, cy, 'cyan-main')
    TL['cyan-main'] = {'panels': {'V1': v1c, 'R2': cy, 'LIVE': TL_V1['cyan-main']['panels']['C']},
                       'titles': {'V1': 'PROOF v1 cyan', 'R2': 'ROUND 2 cyan · 2.00 t · mouths', 'LIVE': 'LIVE Blender ghost today'}}
    # ---------------- strips (same lanes and input frames as v1; lengths extended where the 9 f stop needs it)
    S = {}

    def strip(name, v1keys, r2runs, note, n=None):
        panels, ctl = {}, {}
        for lab, key in v1keys:
            panels[lab] = v1_panel(name, key)
        for lab, (act, c, off_, idn) in r2runs.items():
            panels[lab] = act
            ctl[lab] = c
            IDENT[f'{name} {lab}'] = idn
        for lab, key in v1keys:
            for rl in r2runs:
                if rl.endswith(key) or len(r2runs) == 1:
                    SYNC[f'{name} {lab}/{rl}'] = assert_same_events(panels[lab], panels[rl], name)
        TL[name] = {'panels': panels, 'note': note}
        CTL[name] = ctl

    L4 = [(48, 9), (42, 9), (42, 12)]
    strip('I-4', [('v1 (a)', 'a')], {'R2 (a)': thief_with_control(L4, 104, 4.0, 6, stop_mode='a')},
          'thief turn L->D with the walk at W3 on the turn cell: R2 = look-ahead LA-S-cam over the last 139 ms, then the turn')
    L5 = [(18, 6), (13, 6), (13, 7), (9, 7)]
    strip('I-5', [('v1 (a)', 'a')], {'R2 (a)': thief_with_control(L5, 104, 4.0, 6, stop_mode='a')},
          'thief zig-zag: the second turn comes 139 ms after the first, inside the turn clip, so NO look-ahead plays for it')
    L6 = [(46, 9), (42, 9), (42, 10)]
    strip('I-6', [('v1 (a)', 'a')], {'R2 (a)': thief_with_control(L6, 88, 4.0, 6, stop_mode='a')},
          'thief stop during the turn (first cell after the corner = turn f3): R2 = the 9 f skid-settle')
    L7 = [(52, 9), (51, 9)]
    strip('I-7', [('v1 (a)', 'a')], {'R2 (a)': thief_with_control(L7, 60, 4.0, 12, stop_mode='a')},
          'thief release inside the start (first cell = start f3): R2 = the 9 f skid-settle')
    L8 = [(52, 9), (47, 9)]
    strip('I-8', [('v1 (c)', 'c')], {'R2 (c)': thief_with_control(L8, 88, 4.0, 6, stop_mode='c')},
          'thief walk W2 -> stop, (c) soft-bone mix (bucket W2): v1 (c) | R2 (c) with the 9 f stop and the trailing walk')
    strip('I-9', [('v1 (a)', 'a')], {'R2': thief_with_control(L8, 110, 4.0, 6, end='cashout')},
          'thief cash-out while walking L at W2: R2 = the front K0 take on the event frame (one clip for every facing)')
    # I-15 (new): junction (24,6), approach D from (24,1); want L at k 39 (0.92 cell = 128 ms before the cell), then 4 frames (67 ms) later
    L15 = [(24, 1), (24, 6), (27, 6)]
    L15c = [(24, 1), (24, 9)]
    x = thief_with_control(L15, 100, 4.0, 5, stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)])
    y = thief_with_control(L15c, 100, 4.0, 5, stop_mode='a', wants=[(39, 'L', 5), (43, None, 5)])
    z = thief_sim(L15, 100, 4.0, k_in=5, stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)], la=False)
    S15 = {'R2 want L -> R': x, 'R2 want L -> cancelled': y}
    TL['I-15'] = {'panels': {'R2 want L -> R': x[0], 'R2 LA OFF (counterfactual)': z, 'R2 want L -> cancelled': y[0]},
                  'note': 'NEW · want L 111 ms before the junction cell, 67 ms later changed to R (left panel) or cancelled (right panel); middle = the left run with the look-ahead OFF: body frames identical'}
    CTL['I-15'] = {k: v[1] for k, v in S15.items()}
    for k, v in S15.items():
        IDENT[f'I-15 {k}'] = v[3]
    L16 = [(24, 10), (24, 5)]
    strip('I-16', [], {'R2': thief_with_control(L16, 110, 4.0, 6, end='cashout')},
          'NEW · thief cash-out while walking U (W2): the back view snaps to the front K0 take on the event frame')
    for name, (wp, n, kin, kw) in {'I-12': ([(39, 14), (42, 14), (42, 16)], 80, 8, dict(pre=None, stop_at=3.0)),
                                   'I-13': ([(42, 14), (42, 18)], 100, 8, dict(pre=None)),
                                   'I-14': ([(39, 14), (42, 14), (42, 17)], 110, 6, dict(pre=None, taunt_at=1.5))}.items():
        r2 = cyan_sim(wp, n, k_in=kin, **kw)
        v1 = v1_panel(name, 'a')
        SYNC[name] = assert_same_events(v1, r2, name)
        TL[name] = {'panels': {'v1': v1, 'R2': r2}, 'note': {'I-12': 'cyan stop at the corner cell (turn f2): the new alert stop face (wide eyes + smile)',
                                                              'I-13': 'cyan float -> stop at F3 (peak): the new alert stop face',
                                                              'I-14': 'cyan junction during a taunt: grin taunt, U1 gleeful wind-up (no sneer)'}[name]}
    rest = {'thief': {v: STORE.add('thief', SKIN[v], {}) for v in 'FSB'}, 'cyan': {v: STORE.add('cyan', SKIN[v], {}) for v in 'FSB'}}
    face = face_card_poses()
    (BUILD / 'rest-pids.json').write_text(json.dumps(rest))
    (BUILD / 'face-card-poses.json').write_text(json.dumps(face, indent=1))
    (BUILD / 'timeline.json').write_text(json.dumps(TL))
    (BUILD / 'control.json').write_text(json.dumps(CTL, indent=1))
    (BUILD / 'la-identity.json').write_text(json.dumps(IDENT, indent=1))
    (BUILD / 'sync-v1.json').write_text(json.dumps(SYNC, indent=1))
    (BUILD / 'v3-changes-applied.json').write_text(json.dumps(R.LOG_V3, indent=1))
    write_rigs()
    print('timelines', len(TL), 'poses thief', len(STORE.poses['thief']), 'cyan', len(STORE.poses['cyan']))
    for k, v in IDENT.items():
        print('LA identity', k, v['identical'], 'LA frames', v['frames_with_look_ahead'], 'diff', v['frames_differing_outside_the_head'][:5])


def face_card_poses():
    """face card: cyan front + side smile / perk o / perk grin / taunt U2 grin / stop B1; thief side profile vs hood-34, front vs hood-34 (R, L)."""
    out = {'cyan': [], 'thief': []}
    for view in 'FS':
        v = {'F': 'front', 'S': 'side'}[view]
        items = [('smile (idle f0)', A.cyan_idle(0, view), 'other', 0),
                 ('perk "o" (P2 snap f12)', A.cyan_perk(12, view), 'perk', 12),
                 ('perk grin (P2 hold f18)', A.cyan_perk(18, view), 'perk', 18),
                 ('taunt U2 grin (f27)', (R.cyan_taunt(27, view), None), 'taunt', 27),
                 ('stop B1 (f0)', (R.cyan_stop(0, view)[0], None), 'other', 0)]
        for lab, (ch, bf), kind, n in items:
            pid, mo = cpose(view, ch, bf, kind, n)
            out['cyan'].append({'label': f'cyan {v} · {lab}', 'pid': pid, 'flip': False})
    wS = R.thief_walk(0, 'S')
    out['thief'].append({'label': 'thief side · profile (walk W1)', 'pid': tpose('S', wS), 'flip': False})
    c, a = R.la_apply(wS, {}, 'LA-S-cam')
    out['thief'].append({'label': 'thief side · hood-34 (LA-S-cam, W1)', 'pid': tpose('S', c, (), a), 'flip': False})
    wF = A.thief_idle(0, 'F')
    out['thief'].append({'label': 'thief front · I1', 'pid': tpose('F', wF), 'flip': False})
    for var, lab in (('LA-F-R', 'hood-34 (turn R)'), ('LA-F-L', 'hood-34-left (turn L)')):
        c, a = R.la_apply(wF, {}, var)
        out['thief'].append({'label': f'thief front · {lab}', 'pid': tpose('F', c, (), a), 'flip': False})
    return out


def write_rigs():
    for rig in ('thief', 'cyan'):
        doc = json.loads((PROOF / 'rigs' / rig / f'{rig}-structure.json').read_text())
        idle = A.IDLE
        slot_index = {s['name']: i for i, s in enumerate(doc['slots'])}
        anims = {'setup': {'bones': {}}}
        for pid, rec in STORE.poses[rig].items():
            bones = {b: {'rotate': [{'time': 0, 'value': r}], 'translate': [{'time': 0, 'x': tx, 'y': ty}], 'scale': [{'time': 0, 'x': sx, 'y': sy}]}
                     for b, (tx, ty, r, sx, sy) in rec['ch'].items()}
            an = {'bones': bones}
            if rec['draw']:
                offs = [{'slot': a, 'offset': slot_index[b] - slot_index[a]} for a, b in rec['draw']]
                offs.sort(key=lambda o: slot_index[o['slot']])
                an['drawOrder'] = [{'time': 0, 'offsets': offs}]
            slots = {}
            for sl, nm in rec.get('att', {}).items():
                slots[sl] = {'attachment': [{'time': 0, 'name': nm}]}
            if rig == 'cyan':
                slots['eyelid-L'] = {'attachment': [{'time': 0, 'name': 'eyelid-L'}]}
                slots['eyelid-R'] = {'attachment': [{'time': 0, 'name': 'eyelid-R'}]}
                if rec['deform'] is not None:
                    t = (rec['deform'] % 51) / 30.0
                    att = {}
                    for sl, atts in idle['attachments'].get(rec['skin'], {}).items():
                        for an_, tl in atts.items():
                            kk = A._at(tl['deform'], t)
                            e = {'time': 0}
                            e.update({x: y for x, y in kk.items() if x in ('vertices', 'offset')})
                            att.setdefault(sl, {})[an_] = {'deform': [e]}
                    an['attachments'] = {rec['skin']: att}
            if slots:
                an['slots'] = slots
            anims['p_' + pid] = an
        doc['animations'] = anims
        (PROOF / 'rigs' / rig / f'{rig}-proof.json').write_text(json.dumps(doc), encoding='utf-8')
        (BUILD / f'poses-{rig}.json').write_text(json.dumps({pid: {'skin': r['skin'], 'deform': r['deform'], 'att': r['att']}
                                                             for pid, r in STORE.poses[rig].items()}))


if __name__ == '__main__':
    main()
