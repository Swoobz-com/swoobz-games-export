# -*- coding: utf-8 -*-
"""S49 r4: + v5.1 D3 rule (a): a release during a walking hit ends the carrier and plays the travel-view stop (release_rule 'a', the
default; 'r3' = the r3 rule, for the R3 | R4 lanes only). S49 r3 - the ENGINE EMULATOR for the new actions (spec v5 §2-§7, §10 E-11 / E-12 / E-13) and the two reference paths, at 60 fps.

Three paths per lane (spec §12):
  V5       what `?cast=s49` shows with these sheets and the §4.1 / §7 rules (the selectors below read ONLY facing / view, standing vs walking,
           the break index parity, the T4 entry frame, the clocks and the odometers - X13 greps them).
  S49-NOW  what `?cast=s49` shows today (r2 sheets): the missing clips fall back to idle (thief: idle when standing, the walk when walking;
           cyan: the idle cell on strike / spook).
  LIVE     the default game today (S38): thief `assets/player-clips` (hit 72 f, idle_break 30 f over CLIP_MS 1250, engine hit squash +
           120 ms white flash), cyan `assets/ghost-clips/cyan` (sprint loop 500 ms, strike 24 f / 500 ms, spook 48 f / 1000 ms) and the
           `assets/ghosts-small` walk, warden `assets/hunter-clips` (lunge 750 ms, caught loop 2000 ms). A FAITHFUL STILL SEQUENCE built from
           the shipped sheets with js/xlplay.js's frame rule (clipFrame) and blit rect (radius, lift, fit, squash, flash) - NOT a capture of
           the running game (that needs js/ hooks this round may not add). Left out: the lit-sprite screen pass, the breath, the ghost
           shockwave ring and the lava bounce (board work, not the character).
Positions are plate px (compose.py board geometry); every path shares the same positions and event frames.
"""
import math
import s49_lib as L

FPS = 60
T_SPEED, C_SPEED, CHASE = 7.2, 3.6, 28.0
CLIP_MS, TIK_STRIKE_MS, STRIKE_MS, SPOOK_MS, SPOOK_REC_MS = 1250.0, 180.0, 500.0, 1000.0, 967.0
HIT_EXIT_MS = 972.0
IDLE_FIRST_MS, IDLE_EVERY_MS = 2600.0, 4800.0
DV = {'L': (-1, 0), 'R': (1, 0), 'U': (0, -1), 'D': (0, 1)}


def ms(k):
    return k * 1000.0 / FPS


# ============================================================================================ SELECTORS (pure; X13 grep target)
def thief_view(d):
    return {'D': ('front', False), 'U': ('back', False), 'L': ('side', False), 'R': ('side', True)}[d]


def cyan_view(d):
    return {'D': ('front', False), 'U': ('back', False), 'L': ('side', True), 'R': ('side', False)}[d]


def pick_thief_v5(sn):
    """sn: snapshot {mode, dir, wf, since_input_k, since_turn_k, stop_n, stop_mode, bucket, idle_n, brk, bn, from_b, hit_dt, walkhit}.
    Priority (E-13): caught > hit > celebrate > stop > turn > start > walk > idle-break > idle."""
    skin, flip = thief_view(sn['dir'])
    if sn.get('caught_dt') is not None and sn['caught_dt'] >= 0:
        return ('caught', 'front', False, min(11, int(math.floor(24 * sn['caught_dt'] / 1000))))
    hd = sn.get('hit_dt')
    hit_on = hd is not None and 0 <= hd < CLIP_MS and not sn.get('hit_ended')      # r4 v5.1 D3: a walking-hit release ended the carrier
    if sn['mode'] == 'walk':
        if hit_on and sn.get('walkhit'):
            return ('move_hit', skin, flip, sn['wf'])                     # no LA / start / stop / turn overlay while the carrier shows
        if sn['since_turn_k'] is not None and int(math.floor(sn['since_turn_k'] * 24 / 60)) < 5:
            return ('turn', skin, flip, ('%d,%d' % (int(math.floor(sn['since_turn_k'] * 24 / 60)), sn['wf'])))
        if sn['since_input_k'] is not None and sn['since_input_k'] <= 12:
            return ('move_in_from_b' if sn.get('from_b') else 'move_in', skin, flip, sn['since_input_k'])
        return ('move', skin, flip, sn['wf'])
    if hit_on:                                                           # standing: FRONT, snapped on the hit frame
        return ('hit', 'front', False, min(29, int(math.floor(24 * hd / 1000))))
    if sn['mode'] == 'stop':
        return (('move_out_' + sn['bucket']) if sn['stop_mode'] == 'c' else 'move_out', skin, flip, sn['stop_n'])
    if sn.get('brk'):
        rec = 'idle_break_a' if (sn['brk'] == 'A' or skin == 'back') else 'idle_break_b'
        return (rec, skin, flip, sn['bn'])
    return ('idle', skin, flip, sn['idle_n'])


def pick_thief_now(sn):
    """S49-NOW: no hit / break / caught records -> the idle (standing) or the walk (walking)."""
    s = dict(sn, hit_dt=None, brk=None, from_b=False, caught_dt=None, walkhit=False)
    return pick_thief_v5(s)


def pick_cyan_v5(sn):
    """sn: {mode, dir, strike_dt, spook_dt, thief_hit_on, ff, since_move_k, idle_n}. Priority: strike > sprint > spook > taunt > turn >
    stop > start > float > idle. The spook is not drawn while the thief's hit window runs (V5-7, orchestrator D1)."""
    skin, flip = cyan_view(sn['dir'])
    sd = sn.get('strike_dt')
    if sd is not None and 0 <= sd < STRIKE_MS:
        n = min(14, int(math.floor(30 * sd / 1000)))
        if not sn.get('departed'):
            return ('strike', 'front', False, n)
        return ('strike', skin, flip, n)
    if sn['mode'] == 'chase':
        return ('move', skin, flip, sn['ff'])                           # the sprint = the float (the bible's sprint pose is not in v5)
    pd = sn.get('spook_dt')
    if pd is not None and 0 <= pd < SPOOK_REC_MS and not sn.get('thief_hit_on'):
        return ('spook', skin, flip, min(28, int(math.floor(30 * pd / 1000))))
    if sn['mode'] == 'move':
        if sn.get('since_move_k') is not None and int(math.floor(sn['since_move_k'] * 30 / 60)) < 5:
            return ('move_in', skin, flip, int(math.floor(sn['since_move_k'] * 30 / 60)))
        return ('move', skin, flip, sn['ff'])
    return ('idle', 'front', False, sn['idle_n'])


def pick_cyan_now(sn):
    """S49-NOW: strike / spook -> the idle cell (the s49 fallback); the rest as V5."""
    sd, pd = sn.get('strike_dt'), sn.get('spook_dt')
    if (sd is not None and 0 <= sd < STRIKE_MS) or (pd is not None and 0 <= pd < SPOOK_MS and sn['mode'] != 'chase'):
        return ('idle', 'front', False, sn['idle_n'])
    return pick_cyan_v5(dict(sn, spook_dt=None))


# ============================================================================================ THIEF simulator
class Path:
    """a straight / L-shaped lane of board cells (compose CELL geometry)."""
    def __init__(self, CELL, cells):
        self.cells = cells
        self.pts = [CELL[c][:2] for c in cells]
        self.length = len(cells) - 1

    def pos(self, s):
        s = min(max(s, 0.0), self.length)
        i = min(int(math.floor(s)), max(0, self.length - 1))
        u = s - i
        if self.length == 0:
            return self.pts[0]
        (x0, y0), (x1, y1) = self.pts[i], self.pts[i + 1]
        return (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)

    def dir_at(self, s):
        i = min(max(int(math.floor(s)), 0), self.length - 1)
        (c0, r0), (c1, r1) = self.cells[i], self.cells[i + 1]
        return {(1, 0): 'R', (-1, 0): 'L', (0, 1): 'D', (0, -1): 'U'}[(c1 - c0, r1 - r0)]

    def corners(self):
        return [i for i in range(1, self.length) if self.dir_at(i - 0.5) != self.dir_at(i + 0.5)]


def run_thief(path, nframes, face='D', k_in=None, k_release=None, hits=(), breaks='schedule', sched=(IDLE_FIRST_MS, IDLE_EVERY_MS),
              parked_k=None, caught_k=None, stop_mode='c', release_rule='a'):
    """-> per frame snapshot + pos + events. breaks: 'schedule' (engine rule: first idle seam at/after first + every*k parked ms, A even /
    B odd, back always A), or a list [(k, 'A'|'B')] of forced starts (declared in the lane caption), or None."""
    out = []
    s, moving = 0.0, False
    mode, d = 'idle', face
    idle_k0 = 0
    parked_k = 0 if parked_k is None else parked_k
    brk, brk_k0, bk = None, None, 0
    phase0, k_in_, k_turn, stop_k, last_wf = 0.0, None, None, None, 0
    hit_at, walkhit, from_b = None, False, False
    hit_ended = False                                                     # r4 v5.1 D3 (a): the carrier ended by a walking-hit release
    hit_hold = False
    corners = path.corners() if path.length else []
    passed = set()
    for k in range(nframes):
        ev = []
        if k in hits:
            hit_at = k; ev.append('hit'); hit_ended = False
            walkhit = mode == 'walk'
            if mode != 'walk':
                brk = None
        hd = ms(k - hit_at) if hit_at is not None else None
        if k_in is not None and k == k_in:
            from_b = brk == 'B' and 5 <= int(math.floor((k - brk_k0) * 24 / 60)) <= 25
            moving, mode, k_in_, phase0, d, brk = True, 'walk', k, s, path.dir_at(s), None
            ev.append('input ' + d)
            if hd is not None and hd < CLIP_MS and not hit_ended:
                walkhit = hd < HIT_EXIT_MS                                   # input while standing-hit: move_hit at wf 0 (the phase resets)
                k_turn = None
        if moving:
            s_new = s + T_SPEED / FPS
            for ci in corners:
                if s < ci <= s_new and ci not in passed:
                    passed.add(ci); k_turn, phase0, d = k, float(ci), path.dir_at(ci + 0.01); ev.append('turn ' + d)
            s = min(s_new, path.length)
            if (k_release is not None and k >= k_release) or s >= path.length - 1e-9:
                moving = False
                if hd is not None and 0 <= hd < CLIP_MS and walkhit and release_rule == 'r3':
                    mode = 'idle'; ev.append('release (hit continues, front)')      # r3 rule: release while walking-hit -> hit front at the same n
                    idle_k0 = k; parked_k = k
                elif hd is not None and 0 <= hd < CLIP_MS and walkhit:        # r4 v5.1 D3 rule (a): the carrier ends, the travel-view stop plays
                    walkhit, hit_ended = False, True
                    mode, stop_k = 'stop', k; ev.append('release (walking hit: carrier ends, travel-view stop)')
                else:
                    mode, stop_k = 'stop', k; ev.append('release')
        sn = {'mode': mode, 'dir': d, 'wf': None, 'since_input_k': None, 'since_turn_k': None, 'stop_n': None, 'stop_mode': stop_mode,
              'bucket': None, 'idle_n': None, 'brk': None, 'bn': None, 'from_b': from_b, 'hit_dt': hd, 'walkhit': walkhit, 'hit_ended': hit_ended,
              'caught_dt': ms(k - caught_k) if caught_k is not None and k >= caught_k else None}
        if mode == 'walk':
            wf = int(math.floor((((s - phase0) / 4.0) % 1.0) * 16))
            if walkhit and hd is not None and hd >= HIT_EXIT_MS and wf in (0, 8):
                walkhit = False; ev.append('walking-hit exit')
            if walkhit and hd is not None and hd >= CLIP_MS:
                walkhit = False
            sn.update(wf=wf, walkhit=walkhit, since_input_k=k - k_in_, since_turn_k=(k - k_turn) if k_turn is not None else None)
            last_wf = wf
        elif mode == 'stop':
            n = int(math.floor((k - stop_k) * 24 / 60))
            if n >= 9:
                mode, idle_k0, parked_k = 'idle', k, stop_k
                sn['mode'] = 'idle'
            else:
                sn.update(stop_n=n, bucket=['w1', 'w2', 'w3', 'w4'][int(round(last_wf / 4.0)) % 4])
        if mode == 'idle':
            if hd is not None and 0 <= hd < CLIP_MS and not hit_ended:
                d = 'D'; sn['dir'] = 'D'                                     # post-hit facing D (the front snap)
                sn['idle_n'] = int(math.floor((k - idle_k0) * 24 / 60)) % 27   # (read only by the S49-NOW fallback)
                hit_hold = True
            else:
                if hit_hold:                                                 # the first frame after the standing hit: idle F f0, clock reset
                    idle_k0, hit_hold = k, False
                n_idle = int(math.floor((k - idle_k0) * 24 / 60))
                if brk is not None:
                    bn = int(math.floor((k - brk_k0) * 24 / 60))
                    if bn >= 30:
                        brk = None; idle_k0 = k; n_idle = 0; ev.append('break end (idle clock reset)')
                    else:
                        sn.update(brk=brk, bn=bn)
                if brk is None and caught_k is None:
                    start = None
                    if breaks == 'schedule':
                        T_k = sched[0] + sched[1] * bk
                        if n_idle % 27 == 0 and ms(k - parked_k) >= T_k:
                            start = 'A' if (bk % 2 == 0 or d == 'U') else 'B'
                    elif breaks:
                        for kb, kind in breaks:
                            if kb == k:
                                start = kind
                    if start:
                        brk, brk_k0 = start, k; bk += 1; ev.append(f'break {start} (index {bk - 1})')
                        sn.update(brk=brk, bn=0)
                sn['idle_n'] = n_idle % 27
        if sn['mode'] != 'walk':                                             # the S38 (LIVE) schedule: parked > first, every 'every'
            pk = ms(k - parked_k)
            if pk > sched[0] and (pk - sched[0]) % sched[1] < CLIP_MS:
                sn['live_break'] = (pk - sched[0]) % sched[1]
        out.append({'k': k, 'pos': path.pos(s), 's': s, 'sn': sn, 'ev': ev})
    return out


# ============================================================================================ CYAN simulator
def run_cyan(path, nframes, k_move=0, idle_until=None, thief_pos=None, thief_cell=None, chase_k=None, strike_depart=None,
             thief_hit_on=None, spook_rule=True, cooldown_ms=5200.0, extra_path=None, chaser_after_k=None):
    """cyan walks `path` at 3.6 c/s from k_move (float phase from its move start). chase_k: from this frame it runs at 28 c/s toward the
    thief along the path; contact when it reaches the thief's position (strike, 180 ms on the thief drawn AT the thief's position), then it
    departs along extra_path (a Path starting on the contact cell) at 3.6 c/s. spook: on stepping onto a new cell with Manhattan <= 1 from
    thief_cell(k) (not while chasing), cooldown 5200 ms; after the 967 ms record the float phase is set to 1/3.
    chaser_after_k: from this frame the ghost becomes the chaser (I-21)."""
    out = []
    s, origin = 0.0, 0.0
    mode = 'idle' if (k_move and k_move > 0) else 'move'
    cur = path
    strike_at = depart_k = None
    spook_at, last_spook = None, -1e9
    d = path.dir_at(0.0) if path.length else 'D'
    odo = 0.0
    for k in range(nframes):
        ev = []
        s_prev = s
        if mode == 'idle' and k == k_move:
            mode = 'move'; ev.append('move')
        chasing = chase_k is not None and k >= chase_k and strike_at is None
        if chaser_after_k is not None and k >= chaser_after_k and strike_at is None:
            chasing = True
        prev_cell = None if cur.length == 0 else cur.cells[min(int(math.floor(s + 1e-9)), cur.length)]
        if mode == 'move' and strike_at is None:
            sp = CHASE if chasing else C_SPEED
            s_new = min(s + sp / FPS, cur.length)
            if chasing and thief_pos is not None:
                tp = thief_pos(k)
                gp = cur.pos(s_new)
                if (gp[0] - tp[0]) * DV[d][0] + (gp[1] - tp[1]) * DV[d][1] >= 0:          # reached / passed the thief
                    strike_at = k; ev.append('contact (strike)')
            s = s_new
            if s >= cur.length and strike_at is None and not chasing:
                mode = 'stopped'
        if strike_at is not None and depart_k is None and ms(k - strike_at) >= TIK_STRIKE_MS:
            depart_k = k; cur, s, origin = extra_path, 0.0, 0.0; ev.append('departure')
            if cur.length:
                d = cur.dir_at(0.0)
        if depart_k is not None and k > depart_k:
            s = min(s + C_SPEED / FPS, cur.length)
        if cur.length:
            d = cur.dir_at(min(s, cur.length - 1e-6))
        # spook trigger: stepping onto a new cell near the thief (not while chasing, not during the strike hold)
        new_cell = None if cur.length == 0 else cur.cells[min(int(math.floor(s + 1e-9)), cur.length)]
        if spook_rule and thief_cell is not None and not chasing and (strike_at is None or depart_k is not None) and new_cell != prev_cell and new_cell is not None:
            tc = thief_cell(k)
            if abs(new_cell[0] - tc[0]) + abs(new_cell[1] - tc[1]) <= 1 and ms(k) - last_spook >= cooldown_ms:
                spook_at, last_spook = k, ms(k); ev.append('spook trigger')
        pd = ms(k - spook_at) if spook_at is not None else None
        if pd is not None and pd >= SPOOK_REC_MS and spook_at is not None and not (thief_hit_on and thief_hit_on(spook_at)):
            origin = s - 0.5; spook_at = None; ev.append('spook end: float phase 1/3')
        odo += abs(s - s_prev) if cur is not None else 0.0
        pos = thief_pos(k) if (strike_at is not None and depart_k is None) else cur.pos(s)
        ff = int(math.floor((((s - origin) / 1.5) % 1.0) * 12))
        sn = {'mode': 'chase' if chasing else ('move' if mode in ('move',) or depart_k is not None else 'idle'), 'dir': d, 'ff': ff,
              'strike_dt': ms(k - strike_at) if strike_at is not None else None, 'departed': depart_k is not None and k >= depart_k,
              'spook_dt': pd, 'thief_hit_on': bool(thief_hit_on(k)) if thief_hit_on else False,
              'since_move_k': (k - k_move) if (k_move is not None and strike_at is None and not chasing) else None,
              'idle_n': int(math.floor(k * 30 / 60)) % 51, 'odo': odo}
        if depart_k is not None:
            sn['since_move_k'] = None
        out.append({'k': k, 'pos': pos, 'sn': sn, 'ev': ev, 'layer': 'strike' if (chasing or (strike_at is not None and depart_k is None)) else 'idle',
                    'spook_at': spook_at})
    return out
