"""AUDIO CONCEPT S9: SFX edit. Modes: attack = first 5 ms RMS within 9 dB of the loudest 5 ms (transient cues; a soft
lead-in before it is cut with a 5 ms fade). onset = first sample where the 1 ms RMS exceeds max(floor + 20 dB, peak - 40 dB) inside the
search window, walked back to the previous zero crossing (<= 3 ms), then 1 ms of pre-roll. Swell cues (07, 08b) use a
peak-anchored start instead (documented per cue). Mono downmix, 48 kHz s16, peak-normalised to -3 dBFS."""
import numpy as np, json
from au import *
CUT = {  # id: (raw take, search window ms, max length ms, fade-out ms, mode)
 'sfx_01_raft_press':    ('sfx_01_raft_press_take1.wav',    (0, 300),    180, 60, 'attack'),
 'sfx_02_raft_break':    ('sfx_02_raft_break_take1.wav',    (0, 400),    330, 60, 'attack'),
 'sfx_03_boat_land':     ('sfx_03_boat_land_take1.wav',     (0, 300),    290, 60, 'attack'),
 'sfx_04_cannon':        ('sfx_04_cannon_take2.wav',        (0, 300),    300, 100, 'onset'),   # ends at 300 < 320 (hit) < 340 (next boom)
 'sfx_05_boat_hit':      ('sfx_05_boat_hit_take1.wav',      (0, 300),    320, 80, 'attack'),
 'sfx_06_boat_sink':     ('sfx_06_boat_sink_take1.wav',     (0, 300),    450, 150, 'onset'),
 'sfx_07_chest_surface': ('sfx_07_chest_surface_take1.wav', (600, 1300), 550, 180, 'peak130'),
 'sfx_08a_lid_hinge':    ('sfx_08_lid_open_take1.wav',      (0, 400),    120, 30, 'onset'),
 'sfx_08b_coin_jingle':  ('sfx_08_lid_open_take1.wav',      (420, 1480), 400, 140, 'onset'),
}
def zc_back(m, i, maxs):
    for j in range(i, max(0, i - maxs), -1):
        if m[j] == 0 or np.sign(m[j]) != np.sign(m[j - 1]): return j
    return i
def run():
    out = {}
    for cid, (src, (w0, w1), maxlen, fade, mode) in CUT.items():
        m = load('../raw/' + src).mean(1)
        a, b = int(w0 * 48), int(w1 * 48)

        w = 48; h = 12
        env = np.array([np.sqrt(np.mean(m[a + i:a + i + w] ** 2)) for i in range(0, b - a - w, h)])
        ed = db(env); peak = ed.max()
        full = db(np.array([np.sqrt(np.mean(m[i:i + w] ** 2)) for i in range(0, len(m) - w, h)]))
        floor = np.median(np.sort(full)[:200])   # quietest 50 ms of the WHOLE raw file
        thr = max(floor + 20, peak - 40)
        k40 = int(np.argmax(ed > thr)); onset40 = a + k40 * h
        if mode == 'onset':
            i0 = zc_back(m, onset40, 144)
        elif mode == 'attack':   # main transient: first 5 ms RMS (1 ms hop) within 9 dB of the loudest 5 ms; the softer lead-in before it is cut
            e5w = db(np.array([np.sqrt(np.mean(m[a + i:a + i + 240] ** 2)) for i in range(0, b - a - 240, 48)]))
            i0 = zc_back(m, a + int(np.argmax(e5w > e5w.max() - 9)) * 48, 144)
        else:  # swell: loudest 10 ms point in the window, start 130 ms before it
            e10 = np.array([np.sqrt(np.mean(m[a + i:a + i + 480] ** 2)) for i in range(0, b - a - 480, 48)])
            ip = a + int(np.argmax(e10)) * 48 + 240; i0 = zc_back(m, ip - 130 * 48, 144)
        s0 = max(0, i0 - (240 if mode == 'attack' else 48))   # 5 ms (attack) / 1 ms (onset) pre-roll, faded in
        seg = m[s0:s0 + maxlen * 48 + (i0 - s0)].copy()   # file time (i0 - s0) = onset; length counted from the onset
        pre = i0 - s0; seg[:pre] *= np.linspace(0, 1, pre) if pre else 1
        if mode != 'onset': seg[:480] *= np.linspace(0, 1, 480)   # 10 ms fade-in on a swell (not a transient)
        nf = fade * 48; seg[-nf:] *= np.cos(np.linspace(0, np.pi / 2, nf)) ** 2
        seg *= 10 ** (-3 / 20) / np.abs(seg).max()
        save_wav('../edit/%s.wav' % cid, seg[:, None])
        # second-event check: 5 ms RMS peaks after onset + 30 ms
        e5 = db(np.array([np.sqrt(np.mean(seg[i:i + 240] ** 2)) for i in range(0, len(seg) - 240, 48)]))
        pk = [i for i in range(1, len(e5) - 1) if e5[i] >= e5[i - 1] and e5[i] >= e5[i + 1] and e5[i] > e5.max() - 12]
        peaks = []
        for i in pk:
            if not peaks or i - peaks[-1] >= 30: peaks.append(i)
        last_above = np.where(e5 > e5.max() - 60)[0]
        out[cid] = {'raw': src, 'mode': mode, 'onset_raw_ms': round(i0 / 48, 2), 'first_audible_raw_ms_minus40': round(onset40 / 48, 2), 'trim_start_raw_ms': round(s0 / 48, 2),
                    'threshold_dB_1ms': round(thr, 1), 'floor_dB': round(floor, 1), 'length_ms': round(len(seg) / 48, 1),
                    'fade_out_ms': fade, 'peak_dBFS': -3.0, 'loudest_5ms_at_ms': int(np.argmax(e5)) + 2.5 - 1,
                    'peaks_ms_within_12dB': [p + 2.5 - 1 for p in peaks], 'channels_raw': 2, 'mono_downmix': True}
        json.dump(out[cid], open('../edit/%s.json' % cid, 'w'), indent=1, default=float)
        print(cid, out[cid]['onset_raw_ms'], out[cid]['length_ms'], 'loudest', out[cid]['loudest_5ms_at_ms'], 'peaks', out[cid]['peaks_ms_within_12dB'])
    return out
if __name__ == '__main__': run()
