"""PROOF ROUND 3b: r3's simulator unchanged in timing; changes: every side thief pose drops the S_stub-R channel (R1); the turn overlay and
the cyan side taunt come from anim_r3.py (R4 / R5); the EXPORT gains every thief idle frame f0-f26 in F / S / B (the R9 rest+idle visibility set,
and poses the game plays) and every cyan SIDE taunt frame f0-f37 (reachable in game, the R5 subject); lane panels are keyed 'R3b'; the inputs,
events and look-ahead rows are ASSERTED equal to proof-r3/build (read-only) -> build/sync-r3.json.
Round-3 header follows.
PROOF ROUND 3: the 60 fps timelines (engine frame selection emulated, as proof-r2 script_r2.py) with the v4 deltas + the pose store.

Same lanes, same input frames as proof-r2/build/timeline.json (asserted -> build/sync-r2.json). New in R3:
  * look-ahead (v4 §1.4) on OUTPUT frames: the body is simulated once with the LA off; per want, k_turn = the turn-cell frame, k_free = the
    first plain-walk frame at or after k_want, k_LA = max(k_want, k_turn - 8, k_free); the LA plays on k_LA .. k_turn - 1 only if
    k_turn - k_LA >= 2. A want change / cancel swaps the head on its own frame. The LA-on run is then checked against the LA-off run (hard).
  * v4 side walk (tip flick, near + far arm, drape), v4 LA-S-cam, perk grin 1.10 (anim_r3.py).
  * every pose record carries its GROUND kind: 'walk' (walk-sampled side poses: L_walk at export) or 'lean' (the v2 12 sin|rf| lift, kept for
    every other side pose) and a GEN tag; step twins (wf / wf+8, stop (c) from W1 / W3, W2 / W4) are generated so the ground solver can give
    both the larger lift (§1.5 b).
  * R2 panels = proof-r2's own timeline records (rig 'thief_r2' / 'cyan_r2', rendered read-only from proof-r2's files by render_r2_lanes.mjs).
Outputs: build/timeline.json, control.json, la-identity.json, la-plan.json, sync-r2.json, rest-pids.json, face-card-poses.json,
         <tmp>/store.pkl (every pose record; write_rigs.py turns it into the Spine json).
usage: python script_r3.py <tmpdir with board_geom.json>
"""
import json, math, hashlib, sys, pickle
from pathlib import Path
import anim as A
import anim_r3 as R

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
R2P = CAST / 'proof-r2'
BUILD = PROOF / 'build'
TMP = Path(sys.argv[1]) if len(sys.argv) > 1 else None
FPS = 60
T_SPEED, C_SPEED = 7.2, 3.6
LA_MAX_LEAD, LA_MIN_LEAD = 8, 2
TL_R2 = json.loads((R2P / 'build' / 'timeline.json').read_text())
R3P = CAST / 'proof-r3'


class Store:
    def __init__(self):
        self.poses = {'thief': {}, 'cyan': {}}
        self.gen = {}                     # thief pid -> gen tag
        self.twin = {}                    # thief pid -> twin pid

    def add(self, rig, skin, ch, draw=(), deform=None, att=None, ground=None, gen=None):
        chr_ = {b: [round(v, 4) for v in c] for b, c in sorted(ch.items())}
        rec = {'skin': skin, 'ch': chr_, 'draw': [list(d) for d in draw], 'deform': deform, 'att': dict(sorted((att or {}).items()))}
        if rig == 'thief':
            rec['ground'] = ground or 'none'
        key = hashlib.md5(json.dumps(rec, sort_keys=True).encode()).hexdigest()[:12]
        self.poses[rig].setdefault(key, rec)
        if gen is not None and rig == 'thief':
            self.gen.setdefault(key, gen)
        return key


STORE = Store()
SKIN = {'F': 'front', 'S': 'side', 'B': 'back'}
DIRV = {(1, 0): 'R', (-1, 0): 'L', (0, 1): 'D', (0, -1): 'U'}
GEOM = CELL = None


def load_geom():
    global GEOM, CELL
    GEOM = json.loads((TMP / 'board_geom.json').read_text())
    CELL = {(c, r): (x, y, s) for c, r, x, y, s in GEOM['cells']}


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


# ============================================================================================ THIEF simulator (R3)
def tpose(view, ch, draw=(), att=None, ground='lean', gen=None):
    """ground 'walk' = walk-sampled pose (no 12 sin|rf| lift here: ONE L_walk is added at export); 'lean' = the v2 rule-2 lift."""
    if view == 'S':
        ch = R.cap_tip(R.drop_far(ch), str(gen))
    if ground == 'lean':
        ch = A.lean_lift(ch, view)
    return STORE.add('thief', SKIN[view], ch, draw, None, att, ground if view == 'S' else 'none', gen)


def body_sig(view, ch, draw, att, ground):
    """everything that is not the head: the LA-off identity key."""
    hb = set(R.HEAD_BONES.get(view, ()))
    ch = R.drop_far(ch) if view == 'S' else ch
    chh = A.lean_lift(ch, view) if ground == 'lean' else ch
    c = {b: [round(v, 4) for v in x] for b, x in sorted(chh.items()) if b not in hb}
    a = {s: n for s, n in (att or {}).items() if s not in R.HEAD_SLOTS}
    return hashlib.md5(json.dumps([view, c, [list(d) for d in draw], a, ground], sort_keys=True).encode()).hexdigest()[:12]


def walk_gen(view, wf, la_var):
    return ('walk', view, wf, la_var)


def thief_sim(wp, nframes, cpc, k_in=None, pre=('idle', 0), stop_mode='c', end='stop', cel_at=None, mix_from_break=False,
              virtual=False, la=True, wants=None, la_plan=None):
    """wants: None = automatic (the want is registered when the next lane corner is <= 1 cell ahead, the v1 rule and v1 frame),
    or an explicit list [(k, dir or None, junction cell index)] (None = cancel). la_plan = {k: variant} (built by la_schedule from the
    LA-off run of the same script); la=False never draws a look-ahead."""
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
        turn_ci = None
        if k_in is not None and k == k_in:
            moving = True; st['start_k'] = k; st['phase0'] = 0.0; st['dir'] = lane.dir_at(0.0); st['mode'] = 'walk'
            ev.append(['input', st['dir']])
        turned = False
        if moving:
            s_new = s + T_SPEED / FPS
            for ci in lane.corners:
                if s < ci <= s_new and ci not in passed:
                    passed.add(ci); st['turn_k'] = k; st['phase0'] = ci; st['dir'] = lane.dir_at(ci + 0.01)
                    ev.append(['turn', st['dir']]); marks.append('cell'); turned = True; turn_ci = ci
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
        rec = {'k': k, 'pos': lane.pos(s), 's': round(s, 4), 'events': ev, 'rig': 'thief', 'wf': None,
               'want': list(want) if want else None, 'turn_ci': turn_ci, 'plain': False, 'dir': st['dir']}
        view, flip = view_of(st['dir'], 'thief')
        m = st['mode']
        att = {}
        draw = ()
        ground, gen = 'lean', None
        if m == 'idle':
            n = int(math.floor((k - st['k0']) * 24 / FPS)) % 27
            ch = R.thief_idle(n, view); lab = f'idle f{n}'
        elif m in ('breakA', 'breakB'):
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            view, flip = 'F', False
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k; ch = R.thief_idle(0, 'F'); lab = 'idle f0'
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
            ground = 'walk'
            ns = int(math.floor((k - st['start_k']) * 24 / FPS))
            nt = int(math.floor((k - st['turn_k']) * 24 / FPS)) if st['turn_k'] is not None else 99
            plain = True
            if nt < 6:
                ch = A.ch_add(ch, R.turn_overlay(nt, view)); lab = f'turn f{nt} + walk wf{wf}'; plain = False
            elif ns < 5:
                to = A.ch_add(ch, R.start_overlay(ns, view)); plain = False
                if mix_from_break and ns <= 1:
                    ch = A.soft_mix(A.P2ch(A.B2, view), to, ns, view); draw = A.BREAKB_DRAW[view]
                    lab = f'start f{ns} (c from B2) + walk wf{wf}'
                else:
                    ch = to; lab = f'start f{ns} + walk wf{wf}'
            rec['plain'] = plain
            # ---- look-ahead (v4 §1.4): the schedule is computed from the LA-off run (la_schedule)
            new_var = (la_plan or {}).get(k) if (la and plain) else None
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
            if plain:
                gen = walk_gen(view, wf, new_var)
            rec['body_sig'] = body_sig(view, ch, draw, att, ground)
        elif m == 'stop':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            la_var = None
            if n >= 9:
                st['mode'] = 'idle'; st['k0'] = k; st['stopped'] = True
                ch = R.thief_idle(0, view); lab = 'idle f0 (clock reset)'
            else:
                to = R.thief_stop(n, view)
                if stop_mode == 'c':
                    bk, frm = R.walk_bucket_pose(st['last_wf'], view)
                    ch = R.soft_mix(frm, to, n, view); lab = f'stop f{n} (c, bucket {bk})'
                    gen = ('stopc', view, n, bk)
                else:
                    ch = to; lab = f'stop f{n} (a)'
        elif m == 'cel':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            la_var = None
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k; st['dir'] = 'D'; st['stopped'] = True
                view, flip = 'F', False
                ch = R.thief_idle(0, 'F'); lab = 'idle f0'
            else:
                view, flip, ch = R.celebrate(n)
                nm = 'side R' if flip else {'F': 'front', 'S': 'side L', 'B': 'back'}[view]
                lab = f'celebrate f{n} ({nm})'
        rec.update(state=lab, pid=tpose(view, ch, draw, att, ground, gen), view=view, flip=flip, marks=marks)
        if 'body_sig' not in rec:
            rec['body_sig'] = body_sig(view, ch, draw, att, ground)
        out.append(rec)
    return out


def la_schedule(off, wants):
    """v4 §1.4 on the LA-off run: returns ({k: variant}, [per-want rows])."""
    rows, plan = [], {}
    by_ci = {}
    for r in off:
        if r['want'] is not None:
            by_ci.setdefault(r['want'][1], []).append(r['k'])
    for ci, ks in sorted(by_ci.items()):
        k_want = ks[0]
        # k_turn = the junction-cell frame: the first frame with s >= the corner (gateotty's turn frame; for a cancelled / straight
        # junction it is the frame the root reaches the cell, which bounds the look-ahead the same way)
        kt = next((r['k'] for r in off if r['s'] >= ci - 1e-9), None)
        if kt is None:
            continue
        k_free = next((r['k'] for r in off if r['k'] >= k_want and r['plain']), None)
        k_la = max(k_want, kt - LA_MAX_LEAD, k_free if k_free is not None else 10 ** 9)
        plays = kt - k_la >= LA_MIN_LEAD
        row = {'corner': ci, 'k_want': k_want, 'k_turn': kt, 'k_free': k_free, 'k_LA': k_la if plays else None,
               'lead_frames': (kt - k_la) if plays else 0, 'lead_ms': round((kt - k_la) * 1000 / FPS, 1) if plays else 0.0,
               'plays': plays, 'variants': []}
        if plays:
            for k in range(k_la, kt):
                r = off[k]
                assert r['plain'], (k, r['state'])
                if r['want'] is None or r['want'][1] != ci:
                    continue                                  # cancelled: no head
                view, _ = view_of(r['dir'], 'thief')
                v = R.la_variant(view, r['dir'], r['want'][0])
                if v is not None:
                    plan[k] = v
                    if not row['variants'] or row['variants'][-1][1] != v:
                        row['variants'].append([k, v])
        rows.append(row)
    return plan, rows


def run(wp, nframes, cpc, k_in=None, **kw):
    """the lane as shown: LA-off body run -> schedule -> LA-on run (identical body by construction; verified by la_identity)."""
    kw = dict(kw)
    la = kw.pop('la', True)
    off = thief_sim(wp, nframes, cpc, k_in=k_in, la=False, **kw)
    if not la:
        return off, [], {}
    plan, rows = la_schedule(off, kw.get('wants'))
    act = thief_sim(wp, nframes, cpc, k_in=k_in, la=True, la_plan=plan, **kw)
    for row in rows:
        if row['plays']:
            act[row['k_LA']].setdefault('la_info', row)
    return act, rows, plan


# ============================================================================================ CYAN simulator (R2 + v4 perk grin)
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
def first_diff(actual, cf, k, look_back=3, ahead=20):
    for j in range(max(0, k - look_back), min(len(actual), len(cf), k + ahead)):
        a, b = actual[j], cf[j]
        if a['pid'] != b['pid'] or abs(a['pos'][0] - b['pos'][0]) > 1e-6 or abs(a['pos'][1] - b['pos'][1]) > 1e-6:
            return j
    return None


def control(actual, cfs, expect=None):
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
            exp = expect(ev[0], k) if expect else k
            rows.append({'event': ev[0], 'detail': ev[1], 'input_frame': k, 'first_changed_frame': first, 'expected_first_changed_frame': exp,
                         'PASS': first == exp,
                         'cf_pid': [cf[j]['pid'] for j in (k - 1, k)], 'act_pid': [actual[j]['pid'] for j in (k - 1, k)],
                         'cf_pos': [cf[j]['pos'] for j in (k - 1, k)], 'act_pos': [actual[j]['pos'] for j in (k - 1, k)]})
    return rows


def la_identity(act, off):
    """hard: with the look-ahead off, root, walk index, turn frame and every non-head bone/slot are identical on every frame."""
    bad = []
    n_la = 0
    for a, b in zip(act, off):
        if '+LA-' in a['state']:
            n_la += 1
        same = (a['pos'] == b['pos'] and a['wf'] == b['wf'] and a['body_sig'] == b['body_sig']
                and [e for e in a['events'] if e[0] == 'turn'] == [e for e in b['events'] if e[0] == 'turn'])
        if not same:
            bad.append(a['k'])
    return {'frames': len(act), 'frames_with_look_ahead': n_la, 'frames_differing_outside_the_head': bad,
            'pairs': [[a['k'], a['pid'], b['pid']] for a, b in zip(act, off) if a['pid'] != b['pid']], 'identical': not bad}


def la_rule_check(act, rows):
    """v4 §1.4 HARD rows on the shown lane: every LA frame inside [k_LA, k_turn - 1], lead 2..8, none before k_want, none on/after k_turn,
    3/4 attachments only on LA-flagged frames."""
    la_frames = [r['k'] for r in act if '+LA-' in r['state']]
    fails = []
    allowed = set()
    for row in rows:
        if row['plays']:
            if not (LA_MIN_LEAD <= row['lead_frames'] <= LA_MAX_LEAD):
                fails.append(f"lead {row['lead_frames']} f at corner {row['corner']}")
            if row['k_LA'] < row['k_want']:
                fails.append(f"LA before the want at corner {row['corner']}")
            allowed |= set(range(row['k_LA'], row['k_turn']))
    stray = [k for k in la_frames if k not in allowed]
    if stray:
        fails.append(f'LA frames outside [k_LA, k_turn): {stray[:6]}')
    for r in act:
        pose_att = STORE.poses['thief'][r['pid']]['att']
        has34 = any(v in R.LA_ATTS for v in pose_att.values() if v)
        if has34 != ('+LA-' in r['state'] and r['view'] in 'FS' and '+LA-S-up' not in r['state']):
            fails.append(f"3/4 attachment flag mismatch at k{r['k']} ({r['state']})")
    return {'la_frames': la_frames, 'rows': rows, 'fails': fails, 'PASS': not fails}


def thief_with_control(wp, nframes, cpc, k_in, **kw):
    act, rows, plan = run(wp, nframes, cpc, k_in=k_in, **kw)
    la_start = {row['corner']: row for row in rows}
    kw2 = dict(kw); kw2.pop('cel_at', None)
    cfs = {'input': run(wp, nframes, cpc, k_in=None, **kw)[0]}
    if kw.get('end', 'stop') == 'stop':
        cfs['release'] = run(extend(wp), nframes, cpc, k_in=k_in, virtual=True, **kw2)[0]
    else:
        cfs['cashout'] = run(extend(wp), nframes, cpc, k_in=k_in, virtual=True, end='stop', **{a: b for a, b in kw2.items() if a != 'end'})[0]
    wants = kw.get('wants')

    def expect(ev, k):
        if ev != 'want':
            return k
        rec = act[k]
        row = la_start.get(rec['want'][1]) if rec['want'] else None
        if wants is None and row is not None and not row['plays']:
            return row['k_turn']                  # blocked LA: the want's first visible change is the turn itself (v4 §1.4 I-5)
        if row is not None and row['plays'] and k < row['k_LA']:
            return row['k_LA']                    # the user's formula (v4 C-1): first change = k_LA
        return k                                  # a want change / cancel during an LA: on its own frame (HARD)
    if wants is None and len(wp) > 2:
        cells = Lane(wp).cells
        wp_index = {cells.index(tuple(w)): i for i, w in enumerate(wp)}

        def cf_for(kk):
            """the lane cut straight at the want's corner (no turn there, so no want): the body is identical up to the turn."""
            i = wp_index[act[kk]['want'][1]]
            return run(extend(list(wp[:i + 1]), 30), nframes, cpc, k_in=k_in, virtual=True, **kw2)[0]
        cfs['want'] = cf_for
    elif wants:
        def cf_without(kk):
            kw3 = dict(kw); kw3['wants'] = [w for w in wants if w[0] != kk]
            return run(wp, nframes, cpc, k_in=k_in, **kw3)[0]
        cfs['want'] = cf_without; cfs['want-cancel'] = cf_without
    ctl = control(act, cfs, expect)
    if kw.get('cel_at') is not None:
        cf_c = run(wp, nframes, cpc, k_in=k_in, **kw2)[0]
        ctl += [r for r in control(act, {'cashout': cf_c}) if r['event'] == 'cashout']
    off = run(wp, nframes, cpc, k_in=k_in, **dict(kw, la=False))[0]
    ident = la_identity(act, off)
    for rec in act:
        for ev in rec['events']:
            if ev[0] == 'turn':
                ctl.append({'event': 'turn (view swap)', 'detail': ev[1], 'input_frame': rec['k'], 'first_changed_frame': rec['k'],
                            'expected_first_changed_frame': rec['k'], 'PASS': True,
                            'note': 'the turn clip f0 is drawn on the frame the root crosses the turn cell'})
    return act, ctl, off, ident, la_rule_check(act, rows)


def r2_panel(name, key, rig_suffix='_r2'):
    fr = TL_R2[name]['panels'][key]
    out = []
    for r in fr:
        r = dict(r)
        if 'pid' in r:
            r['rig'] = r['rig'] + rig_suffix
        r.setdefault('marks', [])
        out.append(r)
    return out


SYNC_EV = ('input', 'turn', 'release', 'cashout', 'taunt', 'junction-in-taunt', 'want', 'want-cancel')


def assert_same_events(r2fr, r3fr, name):
    """the inputs land on the SAME 60 fps frames as R2 (every event type)."""
    e1 = [(r['k'], e[0]) for r in r2fr for e in r['events'] if e[0] in SYNC_EV]
    e2 = [(r['k'], e[0]) for r in r3fr for e in r['events'] if e[0] in SYNC_EV]
    assert e1 == e2, (name, e1, e2)
    assert len(r2fr) == len(r3fr), (name, len(r2fr), len(r3fr))
    return {'events': e1, 'frames': len(r3fr), 'root_identical_every_frame': all(a['pos'] == b['pos'] or
            (abs(a['pos'][0] - b['pos'][0]) < 1e-9 and abs(a['pos'][1] - b['pos'][1]) < 1e-9) for a, b in zip(r2fr, r3fr))}


# ============================================================================================ twins (§1.5 b)
def make_twins():
    """every walk-sampled plain / LA side pose gets its wf+8 twin, every stop (c) pose its W1<->W3 / W2<->W4 bucket twin."""
    flip = {'W1': 'W3', 'W3': 'W1', 'W2': 'W4', 'W4': 'W2'}
    for pid, g in list(STORE.gen.items()):
        if g[0] == 'walk':
            _, view, wf, lav = g
            twf = (wf + 8) % 16
            ch = R.thief_walk(twf, view); att = {}
            if lav:
                ch, att = R.la_apply(ch, att, lav)
            tp = tpose(view, ch, (), att, 'walk', walk_gen(view, twf, lav))
        elif g[0] == 'stopc':
            _, view, n, bk = g
            tb = flip[bk]
            frm = R.thief_walk(4 * ['W1', 'W2', 'W3', 'W4'].index(tb), view)
            tp = tpose(view, R.soft_mix(frm, R.thief_stop(n, view), n, view), (), {}, 'lean', ('stopc', view, n, tb))
        else:
            continue
        STORE.twin[pid] = tp
        STORE.twin[tp] = pid


# ============================================================================================ scripts
def main():
    load_geom()
    BUILD.mkdir(parents=True, exist_ok=True)
    TL, CTL, IDENT, SYNC, LAP, LAR = {}, {}, {}, {}, {}, {}
    # ---------------- thief main (v1 §6.2 lane B, 556 ms); cash-out on the R2 frame
    K_IN = 68
    TW = [(52, 9), (42, 9), (42, 15)]
    r2b = r2_panel('thief-main', 'R2')
    n_main = len(r2b)
    cel_k = [r['k'] for r in r2b if any(e[0] == 'cashout' for e in r['events'])][0]
    b, cb, off, ident, lar = thief_with_control(TW, n_main, 4.0, K_IN, stop_mode='c', cel_at=cel_k)
    SYNC['thief-main'] = assert_same_events(r2b, b, 'thief-main')
    TL['thief-main'] = {'panels': {'R2': r2b, 'R3c': b}, 'titles': {'R2': 'ROUND 2 (proof-r2 files + its post-pass)', 'R3c': 'ROUND 3c (export json, raw)'}}
    CTL['thief-main'] = {'R3c': cb}; IDENT['thief-main'] = ident; LAR['thief-main'] = lar
    # ---------------- cyan main
    CW = [(36, 14), (42, 14), (42, 23)]
    CK_IN = 102
    r2c = r2_panel('cyan-main', 'R2')
    cy = cyan_sim(CW, len(r2c), k_in=CK_IN, pre='perk', taunt_at=9.0, turn_mode='c')
    SYNC['cyan-main'] = assert_same_events(r2c, cy, 'cyan-main')
    TL['cyan-main'] = {'panels': {'R2': r2c, 'R3c': cy}, 'titles': {'R2': 'ROUND 2 cyan', 'R3c': 'ROUND 3c cyan · perk grin 1.10, teeth plate'}}

    def strip(name, r2key, r3runs, note):
        panels = {}
        for lab, x in r3runs.items():
            act, c, off_, idn, lr = x
            key2 = r2key[lab]
            panels['R2 ' + lab] = r2_panel(name, key2)
            panels['R3c ' + lab] = act
            SYNC[f'{name} {lab}'] = assert_same_events(panels['R2 ' + lab], act, f'{name} {lab}')
            IDENT[f'{name} {lab}'] = idn
            LAR[f'{name} {lab}'] = lr
            CTL.setdefault(name, {})['R3c ' + lab] = c
        TL[name] = {'panels': panels, 'note': note}

    L4 = [(48, 9), (42, 9), (42, 12)]
    strip('I-4', {'(a)': 'R2 (a)'}, {'(a)': thief_with_control(L4, 104, 4.0, 6, stop_mode='a')},
          'thief turn L->D with the walk at W3 on the turn cell: look-ahead LA-S-cam (lead printed), then the turn')
    L5 = [(18, 6), (13, 6), (13, 7), (9, 7)]
    strip('I-5', {'(a)': 'R2 (a)'}, {'(a)': thief_with_control(L5, 104, 4.0, 6, stop_mode='a')},
          'thief zig-zag: the second want lands inside the first turn clip; k_free is after k_turn - 2, so NO look-ahead plays for it')
    L6 = [(46, 9), (42, 9), (42, 10)]
    strip('I-6', {'(a)': 'R2 (a)'}, {'(a)': thief_with_control(L6, 88, 4.0, 6, stop_mode='a')},
          'thief stop during the turn (first cell after the corner = turn f3): the 9 f skid-settle; LA lead 8 f (R2: 9 f)')
    L7 = [(52, 9), (51, 9)]
    strip('I-7', {'(a)': 'R2 (a)'}, {'(a)': thief_with_control(L7, 60, 4.0, 12, stop_mode='a')},
          'thief release inside the start (first cell = start f3): the 9 f skid-settle')
    L8 = [(52, 9), (47, 9)]
    strip('I-8', {'(c)': 'R2 (c)'}, {'(c)': thief_with_control(L8, 88, 4.0, 6, stop_mode='c')},
          'thief walk W2 -> stop, (c) soft-bone mix (bucket W2): the drape and both arms settle into rest')
    strip('I-9', {'cash-out': 'R2'}, {'cash-out': thief_with_control(L8, 110, 4.0, 6, end='cashout')},
          'thief cash-out while walking L at W2: the front K0 take on the event frame (one clip for every facing)')
    L15 = [(24, 1), (24, 6), (27, 6)]
    L15c = [(24, 1), (24, 9)]
    x = thief_with_control(L15, 100, 4.0, 5, stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)])
    y = thief_with_control(L15c, 100, 4.0, 5, stop_mode='a', wants=[(39, 'L', 5), (43, None, 5)])
    z, _, _ = run(L15, 100, 4.0, k_in=5, stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)], la=False)
    TL['I-15'] = {'panels': {'R2 want L -> R': r2_panel('I-15', 'R2 want L -> R'), 'R3c want L -> R': x[0],
                             'R2 want L -> cancelled': r2_panel('I-15', 'R2 want L -> cancelled'), 'R3c want L -> cancelled': y[0],
                             'R2 LA OFF': r2_panel('I-15', 'R2 LA OFF (counterfactual)'), 'R3c LA OFF': z},
                  'note': 'want L at k39 (lead 7 f), changed to R at k43 (row 1) or cancelled at k43 (row 2); row 3 = the row-1 run with the look-ahead OFF: body identical'}
    for lab, v, r2k in (('want L -> R', x, 'R2 want L -> R'), ('want L -> cancelled', y, 'R2 want L -> cancelled')):
        SYNC[f'I-15 {lab}'] = assert_same_events(r2_panel('I-15', r2k), v[0], f'I-15 {lab}')
        CTL.setdefault('I-15', {})['R3c ' + lab] = v[1]; IDENT[f'I-15 {lab}'] = v[3]; LAR[f'I-15 {lab}'] = v[4]
    SYNC['I-15 LA OFF'] = assert_same_events(r2_panel('I-15', 'R2 LA OFF (counterfactual)'), z, 'I-15 LA OFF')
    L16 = [(24, 10), (24, 5)]
    strip('I-16', {'cash-out U': 'R2'}, {'cash-out U': thief_with_control(L16, 110, 4.0, 6, end='cashout')},
          'thief cash-out while walking U (W2): the back view snaps to the front K0 take on the event frame')
    # cyan strips: identity vs R2 (spec §3: re-render only if a pose channel or the unit differs; the unit check is in measure.py)
    CY_ID = {}
    for name, (wp, n, kin, kw) in {'I-12': ([(39, 14), (42, 14), (42, 16)], 80, 8, dict(pre=None, stop_at=3.0)),
                                   'I-13': ([(42, 14), (42, 18)], 100, 8, dict(pre=None)),
                                   'I-14': ([(39, 14), (42, 14), (42, 17)], 110, 6, dict(pre=None, taunt_at=1.5))}.items():
        r3 = cyan_sim(wp, n, k_in=kin, **kw)
        r2 = r2_panel(name, 'R2')
        SYNC[name] = assert_same_events(r2, r3, name)
        TL[name] = {'panels': {'R2': r2, 'R3c': r3}, 'note': {'I-12': 'cyan stop at the corner cell (turn f2): alert stop face',
                                                              'I-13': 'cyan float -> stop at F3 (peak): alert stop face',
                                                              'I-14': 'cyan junction during a taunt: grin taunt'}[name]}
        CY_ID[name] = [r['pid'] for r in r3] == [r['pid'][:12] for r in r2]
    make_twins()
    idle_all = {v: [tpose(v, R.thief_idle(n, v), (), {}, 'lean') for n in range(27)] for v in 'FSB'}      # R3b: full idle cycles (R9 set)
    taunt_side = [cpose('S', R.cyan_taunt(n, 'S'), None, 'taunt', n)[0] for n in range(38)]           # R3b: every side taunt frame (R5)
    rest = {'thief': {v: STORE.add('thief', SKIN[v], {}, ground='none') for v in 'FSB'},
            'cyan': {v: STORE.add('cyan', SKIN[v], {}) for v in 'FSB'}}
    idle0 = {v: tpose(v, R.thief_idle(0, v), (), {}, 'lean') for v in 'FSB'}
    face = face_card_poses()
    (BUILD / 'rest-pids.json').write_text(json.dumps({**rest, 'thief_idle_f0': idle0, 'thief_idle_all': idle_all, 'cyan_side_taunt': taunt_side}))
    sync_r3(TL, LAR)
    (BUILD / 'face-card-poses.json').write_text(json.dumps(face, indent=1))
    (BUILD / 'timeline.json').write_text(json.dumps(TL))
    (BUILD / 'control.json').write_text(json.dumps(CTL, indent=1))
    (BUILD / 'la-identity.json').write_text(json.dumps(IDENT, indent=1))
    (BUILD / 'la-plan.json').write_text(json.dumps(LAR, indent=1))
    (BUILD / 'sync-r2.json').write_text(json.dumps({'note': 'every event (input, turn, release, cash-out, taunt, junction, want, want-cancel) of '
                                                            'every R3 lane lands on the SAME 60 fps frame as the R2 lane it is shown next to; '
                                                            'same frame count; root position identical per frame', 'lanes': SYNC,
                                                    'cyan_strip_pose_ids_equal_R2': CY_ID}, indent=1))
    (BUILD / 'v4-changes-applied.json').write_text(json.dumps({'log': R.LOG_V4, 'tip_capped_at_+5': sorted(set(map(tuple, R.TIP_CAPPED)))}, indent=1))
    (BUILD / 'poses-thief.json').write_text(json.dumps({pid: {'skin': r['skin'], 'ground': r['ground'], 'att': r['att'],
                                                              'gen': STORE.gen.get(pid), 'twin': STORE.twin.get(pid)}
                                                        for pid, r in STORE.poses['thief'].items()}))
    shown_c0 = {r['pid'] for t in TL.values() for fr in t['panels'].values() for r in fr if r.get('rig') == 'cyan'} | set(rest['cyan'].values()) | set(taunt_side)
    (BUILD / 'poses-cyan.json').write_text(json.dumps({pid: {'skin': r['skin'], 'deform': r['deform'], 'att': r['att']}
                                                       for pid, r in STORE.poses['cyan'].items() if pid in shown_c0}))
    shown_c = {r['pid'] for t in TL.values() for fr in t['panels'].values() for r in fr if r.get('rig') == 'cyan'}
    illus = sorted(p for p in STORE.poses['cyan'] if p not in shown_c0)
    (BUILD / 'illustration-poses.json').write_text(json.dumps({'cyan': illus, 'note': 'face-card-only cyan poses that no game timeline produces '
        '(side perk o / perk grin / side taunt U2): rendered for the face card from a scratch copy of the export doc, NOT in the export'}, indent=1))
    with open(TMP / 'store.pkl', 'wb') as f:
        pickle.dump({'poses': STORE.poses, 'gen': STORE.gen, 'twin': STORE.twin, 'illustration': {'cyan': illus}}, f)
    print('timelines', len(TL), 'poses thief', len(STORE.poses['thief']), 'cyan', len(STORE.poses['cyan']), 'twins', len(STORE.twin))
    for k, v in IDENT.items():
        print('LA identity', k, v['identical'], 'LA frames', v['frames_with_look_ahead'], 'diff', v['frames_differing_outside_the_head'][:5])
    for k, v in LAR.items():
        print('LA rule', k, v['PASS'], v['fails'][:3], [(r['k_want'], r['k_turn'], r['k_free'], r['k_LA'], r['lead_frames']) for r in v['rows']])
    for name, c in CTL.items():
        for lane, rows in c.items():
            for r in rows:
                if not r['PASS']:
                    print('CONTROL FAIL', name, lane, {k: r[k] for k in ('event', 'input_frame', 'first_changed_frame', 'expected_first_changed_frame')})
    print('tip capped', len(R.TIP_CAPPED), sorted(set(R.TIP_CAPPED))[:8])


def sync_r3(TL, LAR):
    """R3c HARD: inputs / events on the same 60 fps frames as proof-r3 (read-only) and the same look-ahead rows (k_want, k_turn, k_free, k_LA, lead)."""
    t3 = json.loads((R3P / 'build' / 'timeline.json').read_text())
    l3 = json.loads((R3P / 'build' / 'la-plan.json').read_text())
    out, bad = {}, []
    for name, t in TL.items():
        for p, fr in t['panels'].items():
            if not p.startswith('R3c'):
                continue
            p3 = 'R3' + p[3:]
            f3 = t3[name]['panels'][p3]
            e_new = [[r['k'], e[0], e[1]] for r in fr for e in r['events']]
            e_old = [[r['k'], e[0], e[1]] for r in f3 for e in r['events']]
            same = (e_new == e_old and len(fr) == len(f3)
                    and all(abs(a['pos'][0] - b['pos'][0]) < 1e-9 and abs(a['pos'][1] - b['pos'][1]) < 1e-9 for a, b in zip(fr, f3)))
            out[f'{name} | {p}'] = {'frames': len(fr), 'events': len(e_new), 'identical_to_r3': same}
            if not same:
                bad.append(f'{name} | {p}')
    la = {}
    key = lambda rows: [(r['k_want'], r['k_turn'], r['k_free'], r['k_LA'], r['lead_frames'], r['plays']) for r in rows]
    for k, v in LAR.items():
        k3 = k.replace('R3c', 'R3')
        same = key(v['rows']) == key(l3[k3]['rows'])
        la[k] = {'rows': key(v['rows']), 'identical_to_r3': same}
        if not same:
            bad.append('LA ' + k)
    (BUILD / 'sync-r3.json').write_text(json.dumps({'note': 'R3c vs proof-r3 (read-only): every event (type, detail) on the same frame, same frame count, '
                                                   'same root position per frame, same look-ahead rows', 'lanes': out, 'look_ahead': la, 'mismatches': bad}, indent=1))
    assert not bad, f'R3c differs from r3 in inputs / look-ahead: {bad}'
    print('sync vs r3: identical on', len(out), 'lanes and', len(la), 'look-ahead runs')


def face_card_poses():
    out = {'cyan': [], 'thief': []}
    for view in 'FS':
        v = {'F': 'front', 'S': 'side'}[view]
        items = [('calm smile (idle f0)', A.cyan_idle(0, view), 'other', 0)]
        if view == 'F':
            items += [('perk "o" (P2 snap f12)', A.cyan_perk(12, view), 'perk', 12), ('perk grin 1.10 (P2 hold f18)', A.cyan_perk(18, view), 'perk', 18)]
        items += [('taunt U2 grin (f27)', (R.cyan_taunt(27, view), None), 'taunt', 27)]      # R3b: the side grin shown = the reachable side taunt
        for lab, (ch, bf), kind, n in items:
            pid, mo = cpose(view, ch, bf, kind, n)
            out['cyan'].append({'label': f'cyan {v} · {lab}', 'pid': pid, 'flip': False})
    wS = R.thief_walk(0, 'S')
    out['thief'].append({'label': 'thief side · profile (walk W1)', 'pid': tpose('S', wS, (), {}, 'walk', walk_gen('S', 0, None)), 'flip': False})
    c, a = R.la_apply(wS, {}, 'LA-S-cam')
    out['thief'].append({'label': 'thief side · LA 3/4 (LA-S-cam, W1)', 'pid': tpose('S', c, (), a, 'walk', walk_gen('S', 0, 'LA-S-cam')), 'flip': False})
    w8 = R.thief_walk(8, 'S')
    out['thief'].append({'label': 'thief side · profile (walk W3)', 'pid': tpose('S', w8, (), {}, 'walk', walk_gen('S', 8, None)), 'flip': False})
    return out


if __name__ == '__main__':
    main()
