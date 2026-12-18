"""ROUGH MOVING PROOF v1: the 60 fps timelines (engine frame selection emulated) for every deliverable, plus the pose store.

Engine rules emulated (KEY-POSES v2 §6.1, xlplay.js):
  * display 60 fps; the root moves PLAYER_SPEED 7.2 / GHOST_SPEED 3.6 cells per second along the lane (cell centres from
    boardxl.js cellToScreen, headless); the first displacement happens ON the input frame;
  * walk frame = floor(phase*16), phase = (distance since the phase origin) / cells-per-cycle; float frame = floor(phase*12),
    phase = distance / 1.5 squares; thief phase origin = the move edge and every turn cell; cyan origin = the move edge only (v2 §4.4);
  * clips play from entry at their own fps (thief 24, cyan 30; taunt 38 cells over 1250 ms): frame = floor(elapsed * fps);
  * the view follows the travel direction; thief side authored facing L (R = flip), cyan side native R (L = flip).
Counterfactual runs (the same script without the event) give the input-frame control: the first frame that differs.
usage: python script.py <tmpdir with board_geom.json>
"""
import json, math, hashlib, sys
from pathlib import Path
import anim as A

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
BUILD = PROOF / 'build'
TMP = Path(sys.argv[1])
GEOM = json.loads((TMP / 'board_geom.json').read_text())
CELL = {(c, r): (x, y, s) for c, r, x, y, s in GEOM['cells']}
FPS = 60
T_SPEED, C_SPEED = 7.2, 3.6


class Store:
    def __init__(self):
        self.poses = {'thief': {}, 'cyan': {}}

    def add(self, rig, skin, ch, draw=(), deform=None):
        chr_ = {b: [round(v, 4) for v in c] for b, c in sorted(ch.items())}
        rec = {'skin': skin, 'ch': chr_, 'draw': [list(d) for d in draw], 'deform': deform}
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
            else:                                    # virtual continuation (counterfactual only): extrapolate the last step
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

    def cellpx(self):
        return [CELL[c][2] for c in self.cells if c in CELL]


def extend(waypoints, n=3):
    """counterfactual lane: the last segment continued n cells (virtual)."""
    (c0, r0), (c1, r1) = waypoints[-2], waypoints[-1]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return list(waypoints[:-1]) + [(c1 + dc * n, r1 + dr * n)]


def straight(waypoints, n=3):
    """counterfactual lane: no turn, the first segment continued n cells past the first corner (virtual)."""
    (c0, r0), (c1, r1) = waypoints[0], waypoints[1]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return [(c0, r0), (c1 + dc * n, r1 + dr * n)]


def view_of(d, rig):
    if d == 'D': return 'F', False
    if d == 'U': return 'B', False
    if rig == 'thief': return 'S', d == 'R'
    return 'S', d == 'L'


# ============================================================================================ THIEF simulator
def tpose(view, ch, draw=()):
    return STORE.add('thief', SKIN[view], A.lean_lift(ch, view), draw)


def thief_sim(wp, nframes, cpc, k_in=None, pre=('idle', 0), stop_mode='c', end='stop', cel_after=None, mix_from_break=False,
              virtual=False, lead=True):
    lane = Lane(wp, virtual)
    out = []
    s = 0.0
    moving = False
    st = {'mode': pre[0], 'k0': pre[1], 'dir': 'D', 'phase0': 0.0, 'turn_k': None, 'start_k': None, 'last_wf': 0}
    passed = set()
    for k in range(nframes):
        ev = []
        if k_in is not None and k == k_in:
            st['from_mode'] = st['mode']
            moving = True; st['start_k'] = k; st['phase0'] = 0.0; st['dir'] = lane.dir_at(0.0); st['mode'] = 'walk'
            ev.append(['input', st['dir']])
        if moving:
            s_new = s + T_SPEED / FPS
            for ci in lane.corners:
                if s < ci <= s_new and ci not in passed:
                    passed.add(ci); st['turn_k'] = k; st['phase0'] = ci; st['dir'] = lane.dir_at(ci + 0.01)
                    ev.append(['turn', st['dir']])
            s = s_new
            if s >= lane.length - 1e-9:
                s = lane.length; moving = False
                if end == 'stop':
                    st['mode'] = 'stop'; st['k0'] = k; ev.append(['release', 'stop'])
                else:
                    st['mode'] = 'cel'; st['k0'] = k; st['celE'] = st['dir']; ev.append(['cashout', st['dir']])
        rec = {'k': k, 'pos': lane.pos(s), 's': round(s, 4), 'events': ev, 'rig': 'thief'}
        view, flip = view_of(st['dir'], 'thief')
        m = st['mode']
        if m == 'idle':
            n = int(math.floor((k - st['k0']) * 24 / FPS)) % 27
            rec.update(state=f'idle f{n}', pid=tpose(view, A.thief_idle(n, view)), view=view, flip=flip)
            if cel_after is not None and st.get('stopped') and not st.get('cel_done') and k - st['k0'] >= cel_after:
                st['mode'] = 'cel'; st['k0'] = k; st['celE'] = 'D'; st['cel_done'] = True
                rec['events'] = rec['events'] + [['cashout', 'D']]
                vw, fl, ch = A.celebrate(0, 'D')
                rec.update(state='celebrate f0 (front)', pid=tpose(vw, ch), view=vw, flip=fl)
        elif m in ('breakA', 'breakB'):
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k
                rec.update(state='idle f0', pid=tpose('F', A.thief_idle(0, 'F')), view='F', flip=False)
            elif m == 'breakA':
                rec.update(state=f'idle-break A f{n}', pid=tpose('F', A.breakA(n, 'F')), view='F', flip=False)
            else:
                ch, draw = A.breakB(n, 'F')
                rec.update(state=f'idle-break B f{n}', pid=tpose('F', ch, draw), view='F', flip=False)
        elif m == 'walk':
            d = s - st['phase0']
            wf = int(math.floor(((d / cpc) % 1.0) * 16))
            st['last_wf'] = wf
            ch = A.thief_walk(wf, view)
            lab = f'walk {st["dir"]} wf{wf}'
            draw = ()
            ns = int(math.floor((k - st['start_k']) * 24 / FPS))
            nt = int(math.floor((k - st['turn_k']) * 24 / FPS)) if st['turn_k'] is not None else 99
            if nt < 6:
                ch = A.ch_add(ch, A.turn_overlay(nt, view)); lab = f'turn f{nt} + walk wf{wf}'
            elif ns < 5:
                to = A.ch_add(ch, A.start_overlay(ns, view))
                if mix_from_break and ns <= 1:
                    ch = A.soft_mix(A.P2ch(A.B2, view), to, ns, view); draw = A.BREAKB_DRAW[view]
                    lab = f'start f{ns} (c from B2) + walk wf{wf}'
                else:
                    ch = to; lab = f'start f{ns} + walk wf{wf}'
            if lead:
                nxt = [ci for ci in lane.corners if ci not in passed]
                if nxt and 0 < nxt[0] - s <= 1.0:
                    newd = lane.dir_at(nxt[0] + 0.01)
                    tgt = None
                    if view == 'S' and newd == 'D':
                        tgt = A.to_ch_thief({'visor': {'v': (0.0, -0.4), 'h': 0.5}}, 'S')['S_visor']
                    elif view == 'F' and newd in ('L', 'R'):
                        tgt = A.to_ch_thief({'visor': {'v': (-3.0 if newd == 'L' else 3.0, -1.0), 'h': 1.0}}, 'F')['F_visor']
                    if tgt is not None:
                        if nxt[0] not in st.setdefault('want_done', set()):
                            st['want_done'].add(nxt[0]); rec['events'] = rec['events'] + [['want', newd]]
                        u = A.ease('out', 1.0 - (nxt[0] - s) + T_SPEED / FPS)   # the want frame already shows 1 frame of lead
                        vb = f'{view}_visor'
                        ch = dict(ch); ch[vb] = A.ch_lerp({vb: ch[vb]}, {vb: tgt}, u, [vb])[vb]
                        lab += ' +Q0 visor lead'
            rec.update(state=lab, pid=tpose(view, ch, draw), view=view, flip=flip)
        elif m == 'stop':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            if n >= 6:
                st['mode'] = 'idle'; st['k0'] = k; st['stopped'] = True
                rec.update(state='idle f0 (clock reset)', pid=tpose(view, A.thief_idle(0, view)), view=view, flip=flip)
            else:
                to = A.thief_stop(n, view)
                if stop_mode == 'c':
                    bk, frm = A.walk_bucket_pose(st['last_wf'], view)
                    rec.update(state=f'stop f{n} (c, bucket {bk})', pid=tpose(view, A.soft_mix(frm, to, n, view)), view=view, flip=flip)
                else:
                    rec.update(state=f'stop f{n} (a)', pid=tpose(view, to), view=view, flip=flip)
        elif m == 'cel':
            n = int(math.floor((k - st['k0']) * 24 / FPS))
            if n >= 30:
                st['mode'] = 'idle'; st['k0'] = k; st['dir'] = 'D'; st['stopped'] = True
                rec.update(state='idle f0', pid=tpose('F', A.thief_idle(0, 'F')), view='F', flip=False)
            else:
                vw, fl, ch = A.celebrate(n, st['celE'])
                nm = 'side R' if fl else {'F': 'front', 'S': 'side L', 'B': 'back'}[vw]
                rec.update(state=f'celebrate E={st["celE"]} f{n} ({nm})', pid=tpose(vw, ch), view=vw, flip=fl)
        out.append(rec)
    return out


# ============================================================================================ CYAN simulator
def cpose(view, ch, deform=None):
    return STORE.add('cyan', SKIN[view], ch, (), deform)


def cyan_sim(wp, nframes, k_in=None, pre='perk', taunt_at=None, turn_mode='c', blink_after_stop=8, stop_at=None, virtual=False):
    lane = Lane(wp, virtual)
    out = []
    s = 0.0
    moving = False
    st = {'mode': 'idle', 'k0': 0, 'vdir': 'D', 'turn_k': None, 'start_k': None, 'taunt_k': None, 'pre': pre}
    trig = [c - 67.0 / 1000.0 * C_SPEED for c in lane.corners]   # GHOST_EYES_LEAD 67 ms: the turn clip starts 0.24 squares early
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
                        ev.append(['junction-in-taunt', st['vdir']])      # T12: view swap at the same taunt cell, no turn clip
                    else:
                        st['turn_k'] = k; st['turn_entry'] = (s_new / 1.5) % 1.0
                        ev.append(['turn', st['vdir']])
            if taunt_at is not None and st['taunt_k'] is None and s < taunt_at <= s_new + 1e-9:
                st['taunt_k'] = k; ev.append(['taunt', 'thief screen-right'])
            s = s_new
            if s >= end_s - 1e-9:
                s = end_s; moving = False; st['mode'] = 'stop'; st['k0'] = k; ev.append(['release', 'stop'])
        rec = {'k': k, 'pos': lane.pos(s), 's': round(s, 4), 'events': ev, 'rig': 'cyan'}
        m = st['mode']
        view, flip = view_of(st['vdir'], 'cyan')
        if m == 'idle':
            n = int(math.floor((k - st['k0']) * 30 / FPS))
            if st['pre'] == 'perk' and n < 51:
                ch, bf = A.cyan_perk(n, 'F'); lab = f'idle + perk f{n}' if n < 26 else f'idle f{n}'
            elif st['pre'] == 'scan' and n < 51:
                ch, bf = A.cyan_scan(n, 'F'); lab = f'idle scan f{n}'
            else:
                bl = st.get('blink')
                ch, bf = A.cyan_idle(n % 51, 'F', blink_at=bl)
                lab = f'idle f{n % 51}' + (' blink' if bl is not None and 0 <= n - bl < 5 else '')
            rec.update(state=lab, pid=cpose('F', ch, bf), view='F', flip=False)
        elif m == 'move':
            ff = int(math.floor(((s / 1.5) % 1.0) * 12))
            ns = int(math.floor((k - st['start_k']) * 30 / FPS))
            nt = int(math.floor((k - st['turn_k']) * 30 / FPS)) if st['turn_k'] is not None else 99
            nu = int(math.floor((k - st['taunt_k']) * 38 / (1.25 * FPS))) if st['taunt_k'] is not None else 99
            if nu < 38:
                rec.update(state=f'taunt f{nu}', pid=cpose(view, A.cyan_taunt(nu, view)), view=view, flip=flip)
            elif nt < 7:
                exit_ph = st['turn_entry'] + (7 * FPS / 30) * (C_SPEED / FPS) / 1.5
                exit_ff = int(math.floor((exit_ph % 1.0) * 12))
                rec.update(state=f'turn f{nt} ({turn_mode}, entry phase {st["turn_entry"]:.3f})',
                           pid=cpose(view, A.cyan_turn(nt, view, turn_mode, st['turn_entry'], exit_ff)), view=view, flip=flip)
            elif ns < 5:
                hs = (C_SPEED / FPS) * (int(math.ceil(5 * FPS / 30)) + 1)
                hff = int(math.floor(((hs / 1.5) % 1.0) * 12))
                rec.update(state=f'start f{ns}', pid=cpose(view, A.cyan_start(ns, view, hff / 12.0)), view=view, flip=flip)
            else:
                rec.update(state=f'float ff{ff}', pid=cpose(view, A.cyan_float(ff, view)), view=view, flip=flip)
        elif m == 'stop':
            n = int(math.floor((k - st['k0']) * 30 / FPS))
            if n >= 6:
                st['mode'] = 'idle'; st['k0'] = k; st['pre'] = None; st['blink'] = blink_after_stop
                ch, bf = A.cyan_idle(0, 'F')
                rec.update(state='idle f0', pid=cpose('F', ch, bf), view='F', flip=False)
            else:
                ch, _ = A.cyan_stop(n, view)
                rec.update(state=f'stop f{n}', pid=cpose(view, ch), view=view, flip=flip)
        out.append(rec)
    return out


def live_sim(wp, nframes, k_in, speed, cells_per_cycle, frames=12):
    """today's sheets on the same path: frame = floor(dist / cells_per_cycle * 12) % 12 while moving, frame 0 standing
    (engine squash / lean / breath / overshoot NOT emulated)."""
    lane = Lane(wp)
    out = []
    s = 0.0
    moving = False
    d = 'D'
    for k in range(nframes):
        if k == k_in:
            moving = True
        if moving:
            s = min(s + speed / FPS, lane.length)
            d = lane.dir_at(max(s - 1e-6, 0.0))
            if s >= lane.length:
                moving = False
        fr = int(math.floor((s / cells_per_cycle) * frames)) % frames if moving else 0
        out.append({'k': k, 'pos': lane.pos(s), 'dir': d, 'frame': fr, 'state': f'live sheet {d} f{fr}', 'events': []})
    return out


# ============================================================================================ control (first changed frame)
def control(actual, cfs):
    """for every thief event: the counterfactual run without it; first changed frame = first k >= event-3 where the pose
    or the root differs. Also records the cf pose ids at k-1, k so the compositor can confirm by pixels."""
    rows = []
    for rec in actual:
        for ev in rec['events']:
            if ev[0] not in cfs:
                continue
            cf = cfs[ev[0]]
            k = rec['k']
            first = None
            for j in range(max(0, k - 3), min(len(actual), len(cf), k + 10)):
                a, b = actual[j], cf[j]
                if a['pid'] != b['pid'] or abs(a['pos'][0] - b['pos'][0]) > 1e-6 or abs(a['pos'][1] - b['pos'][1]) > 1e-6:
                    first = j; break
            rows.append({'event': ev[0], 'detail': ev[1], 'input_frame': k, 'first_changed_frame': first,
                         'cf_pid': [cf[j]['pid'] for j in (k - 1, k)], 'act_pid': [actual[j]['pid'] for j in (k - 1, k)],
                         'cf_pos': [cf[j]['pos'] for j in (k - 1, k)], 'act_pos': [actual[j]['pos'] for j in (k - 1, k)]})
    return rows


def thief_with_control(wp, nframes, cpc, k_in, **kw):
    act = thief_sim(wp, nframes, cpc, k_in=k_in, **kw)
    cfs = {'input': thief_sim(wp, nframes, cpc, k_in=None, **kw)}
    kw2 = dict(kw); kw2.pop('cel_after', None)
    if kw.get('end', 'stop') == 'stop':
        cfs['release'] = thief_sim(extend(wp), nframes, cpc, k_in=k_in, virtual=True, **kw2)
    else:
        cfs['cashout'] = thief_sim(extend(wp), nframes, cpc, k_in=k_in, virtual=True, end='stop', **{a: b for a, b in kw2.items() if a != 'end'})
    if len(wp) > 2:
        cfs['want'] = thief_sim(straight(wp), nframes, cpc, k_in=k_in, virtual=True, **kw2)
    ctl = control(act, cfs)
    if kw.get('cel_after') is not None:            # the cash-out while standing: cf = idle continuing
        cf_c = thief_sim(wp, nframes, cpc, k_in=k_in, **kw2)
        ctl += [r for r in control(act, {'cashout': cf_c}) if r['event'] == 'cashout']
    # a turn cf is only valid for the FIRST turn (the straight lane has no second corner)
    seen = False; out = []
    for r in ctl:
        if r['event'] == 'want':
            if seen: r['first_changed_frame'] = 'n/a (2nd turn: no straight counterfactual; the lead starts on the want frame by construction)'
            seen = True
        out.append(r)
    for rec in act:                               # the body/view swap itself: on the turn-cell frame by construction
        for ev in rec['events']:
            if ev[0] == 'turn':
                out.append({'event': 'turn (view swap)', 'detail': ev[1], 'input_frame': rec['k'], 'first_changed_frame': rec['k'],
                            'note': 'the turn clip f0 is drawn on the frame the root crosses the turn cell'})
    return act, out


# ============================================================================================ scripts
def main():
    BUILD.mkdir(parents=True, exist_ok=True)
    TL, CTL = {}, {}
    K_IN = 68
    TW = [(52, 9), (42, 9), (42, 15)]
    n_main = K_IN + int(math.ceil(16 / T_SPEED * FPS)) + 15 + 68 + 75 + 34
    a, ca = thief_with_control(TW, n_main, 5.0, K_IN, stop_mode='c', cel_after=68)
    b, cb = thief_with_control(TW, n_main, 4.0, K_IN, stop_mode='c', cel_after=68)
    TL['thief-main'] = {'lane': Lane(TW).cells, 'panels': {'A': a, 'B': b, 'C': live_sim(TW, n_main, K_IN, T_SPEED, 4.0)},
                        'titles': {'A': 'A · NEW · walk 694 ms (5 cells/cycle)', 'B': 'B · NEW · walk 556 ms (4 cells/cycle)',
                                   'C': 'C · LIVE sheet today (player/walk_*)'}}
    CTL['thief-main'] = {'A': ca, 'B': cb}
    CW = [(36, 14), (42, 14), (42, 23)]
    CK_IN = 102
    n_cy = CK_IN + int(math.ceil(15 / C_SPEED * FPS)) + 12 + 51
    TL['cyan-main'] = {'lane': Lane(CW).cells, 'panels': {'A': cyan_sim(CW, n_cy, k_in=CK_IN, pre='perk', taunt_at=9.0, turn_mode='c'),
                                                           'C': live_sim(CW, n_cy, CK_IN, C_SPEED, 1.5)},
                       'titles': {'A': 'NEW cyan · SIZE PROPOSED 2.00 tiles', 'C': 'LIVE Blender ghost today (ghosts-small/cyan_*)'}}
    S = {}
    L1 = [(52, 9), (46, 9)]
    x, c = thief_with_control(L1, 90, 4.0, 33, stop_mode='a')
    S['I-1'] = ({'a': x}, {'a': c}, 'thief input L at idle f13 (I2 inhale top) -> start (a)')
    L2 = [(42, 9), (42, 14)]
    x, c = thief_with_control(L2, 96, 4.0, 38, pre=('breakB', 0), stop_mode='a')
    y, d = thief_with_control(L2, 96, 4.0, 38, pre=('breakB', 0), stop_mode='a', mix_from_break=True)
    S['I-2'] = ({'a': x, 'c': y}, {'a': c, 'c': d}, 'thief input D during idle-break B hold (f15): (a) cut | (c) soft-bone mix from B2 (input D keeps the start in the front skin)')
    x, c = thief_with_control(L1, 90, 4.0, 23, pre=('breakA', 0), stop_mode='a')
    S['I-3'] = ({'a': x}, {'a': c}, 'thief input L during idle-break A peek hold (f9) -> start (a)')
    L4 = [(48, 9), (42, 9), (42, 12)]
    x, c = thief_with_control(L4, 96, 4.0, 6, stop_mode='a')
    S['I-4'] = ({'a': x}, {'a': c}, 'thief turn L->D with the walk at W3 on the turn cell (556 ms walk, 6 cells = 1.5 cycles)')
    L5 = [(18, 6), (13, 6), (13, 7), (9, 7)]
    x, c = thief_with_control(L5, 96, 4.0, 6, stop_mode='a')
    S['I-5'] = ({'a': x}, {'a': c}, 'thief second turn 139 ms after the first: L->D at (13,6), D->L at (13,7)')
    L6 = [(46, 9), (42, 9), (42, 10)]
    x, c = thief_with_control(L6, 80, 4.0, 6, stop_mode='a')
    S['I-6'] = ({'a': x}, {'a': c}, 'thief stop during the turn: the stop lands on the first cell after the corner = turn f3 (f2 is between cells)')
    L7 = [(52, 9), (51, 9)]
    x, c = thief_with_control(L7, 60, 4.0, 12, stop_mode='a')
    S['I-7'] = ({'a': x}, {'a': c}, 'thief release inside the start: the stop lands on the first cell = start f3 (f2 is between cells)')
    L8 = [(52, 9), (47, 9)]
    x, c = thief_with_control(L8, 80, 4.0, 6, stop_mode='a')
    y, d = thief_with_control(L8, 80, 4.0, 6, stop_mode='c')
    S['I-8'] = ({'a': x, 'c': y}, {'a': c, 'c': d}, 'thief stop from walk W2 (556 ms walk: 5 cells = phase 0.25 = W2): (a) cut | (c) soft-bone mix, bucket W2')
    x, c = thief_with_control(L8, 110, 4.0, 6, end='cashout')
    S['I-9'] = ({'a': x}, {'a': c}, 'thief cash-out while walking L at W2 -> celebrate E = L (a)')
    S['I-10'] = ({'a': cyan_sim([(36, 14), (40, 14)], 76, k_in=20, pre='scan')}, None, 'cyan start during the scan hold (scan f10) (a)')
    rows = {}
    for tag, n in (('0.172', 2), ('0.506', 1), ('0.839', 3)):
        wp = [(42 - n, 14), (42, 14), (42, 16)]
        nf = 8 + int(math.ceil((n + 2) / C_SPEED * FPS)) + 20
        rows[f'{tag}-a'] = cyan_sim(wp, nf, k_in=8, pre=None, turn_mode='a')
        rows[f'{tag}-c'] = cyan_sim(wp, nf, k_in=8, pre=None, turn_mode='c')
    S['I-11'] = (rows, None, 'cyan turn R->D at each entry phase 0.172 / 0.506 / 0.839: (a) v1 cut | (c) hover carry (rows)')
    S['I-12'] = ({'a': cyan_sim([(39, 14), (42, 14), (42, 16)], 80, k_in=8, pre=None, stop_at=3.0)}, None,
                 'cyan stop during the turn: the corner cell arrives at turn f2 (67 ms); the stop fires there (f3 has no cell)')
    S['I-13'] = ({'a': cyan_sim([(42, 14), (42, 18)], 100, k_in=8, pre=None)}, None, 'cyan float -> stop at F3 (peak): 4 squares = phase 0.667 = ff8')
    S['I-14'] = ({'a': cyan_sim([(39, 14), (42, 14), (42, 17)], 110, k_in=6, pre=None, taunt_at=1.5)}, None,
                 'cyan junction during a taunt: the taunt continues; the view swaps at T-67 at the same taunt cell')
    for k, (panels, ctl, note) in S.items():
        TL[k] = {'panels': panels, 'note': note}
        if ctl:
            CTL[k] = ctl
    # rest poses (setup, every view) for the pinned-height gate, and the size-card cyan (idle f0)
    rest = {'thief': {v: STORE.add('thief', SKIN[v], {}) for v in 'FSB'}, 'cyan': {v: STORE.add('cyan', SKIN[v], {}) for v in 'FSB'}}
    (BUILD / 'rest-pids.json').write_text(json.dumps(rest))
    (BUILD / 'timeline.json').write_text(json.dumps(TL))
    (BUILD / 'control.json').write_text(json.dumps(CTL, indent=1))
    (BUILD / 'v2-changes-applied.json').write_text(json.dumps(A.LOG_V2, indent=1))
    write_rigs()
    print('timelines', len(TL), 'poses thief', len(STORE.poses['thief']), 'cyan', len(STORE.poses['cyan']))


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
            if rig == 'cyan':
                an['slots'] = {'eyelid-L': {'attachment': [{'time': 0, 'name': 'eyelid-L'}]}, 'eyelid-R': {'attachment': [{'time': 0, 'name': 'eyelid-R'}]}}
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
            anims['p_' + pid] = an
        doc['animations'] = anims
        (PROOF / 'rigs' / rig / f'{rig}-proof.json').write_text(json.dumps(doc), encoding='utf-8')
        (BUILD / f'poses-{rig}.json').write_text(json.dumps({pid: {'skin': r['skin'], 'deform': r['deform']} for pid, r in STORE.poses[rig].items()}))


if __name__ == '__main__':
    main()
