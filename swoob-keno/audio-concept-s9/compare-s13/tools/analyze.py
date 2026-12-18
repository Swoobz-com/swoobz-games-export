"""s13-T2 analysis: raw tap capture (float32, exactly what the master bus sent to the speakers) -> 24-bit WAV files + measurements.
No gain, no normalisation, no limiter. Cuts are plain slices; per-round files get a 10 ms raised-cosine fade at BOTH cut edges only (so a loop does not click):
a fade can only lower a sample, never raise it, and the interior is bit-identical to the session file (checked below).
usage: python analyze.py [raw_dir] [out_dir]"""
import json, os, re, subprocess, sys, wave, hashlib
import numpy as np
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
RAW = sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/Erstr/swoobz-archive/keno-s13/t2/raw'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.normpath(os.path.join(HERE, '..'))
FFMPEG = 'C:/Users/Erstr/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffmpeg.exe'
SEEDS = json.load(open(os.path.join(HERE, '..', 'seeds.json')))
PRE_S, FADE_MS, TAIL_S = 0.8, 10.0, 3.0
TEMPO = {'normal': 'normaal', 'turbo': 'turbo', 'turbo4x': 'turbo4x'}
SFXDUR = {}
for f in os.listdir(os.path.join(ROOT, 'audio-concept-s9', 'edit')):
    if f.startswith('sfx_') and f.endswith('.wav'):
        w = wave.open(os.path.join(ROOT, 'audio-concept-s9', 'edit', f)); SFXDUR[f[:-4]] = w.getnframes() / w.getframerate()

def db(x): return float(20 * np.log10(x)) if x > 0 else float('-inf')
def tp(a):                                         # 4x oversampled true peak (BS.1770 style), both channels
    return max(np.abs(resample_poly(a[:, c], 4, 1)).max() for c in range(a.shape[1]))
def write24(path, a):
    q = np.clip(np.round(a * 8388607.0), -8388608, 8388607).astype('<i4')
    b = q.reshape(-1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    w = wave.open(path, 'wb'); w.setnchannels(a.shape[1]); w.setsampwidth(3); w.setframerate(48000); w.writeframes(b); w.close()
def ebur(path):
    p = subprocess.run([FFMPEG, '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = p[p.rfind('Summary:'):]
    g = lambda pat: float(re.search(pat, tail).group(1))
    return {'ffmpeg_lufs_integrated': g(r'I:\s+(-?[\d.]+) LUFS'), 'ffmpeg_true_peak_dBTP': g(r'Peak:\s+(-?[\d.]+) dBFS')}
def fade(a):
    n = int(48000 * FADE_MS / 1000); r = 0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n)
    b = a.copy(); b[:n] *= r[:, None]; b[-n:] *= r[::-1][:, None]; return b

STAT = ['played', 'dropped-stale', 'dropped-burst', 'dropped-global', 'dropped-spacing', 'dropped-voices', 'dropped-suspended', 'dropped-queue', 'not-ready', 'silent-pre-gesture', 'silent-rm', 'once-per-round', 'cancelled', 'queued-resume']
CUES = ['PRESS', 'BREAK', 'LAND', 'UNPICK', 'CANNON', 'DRAWN', 'HIT', 'CHEST', 'SINK', 'HINGE', 'JINGLE']

def voices(recs):
    out = []
    for r in recs:
        if r.get('status') != 'played': continue
        dur = SFXDUR[r['file']]; end = r['when'] + (r['chokedAt'] / 1000.0 if r.get('chokedAt') is not None else dur)
        out.append((r['cue'], r['when'], end))
    return out
def overlap_stats(vs, cue):
    ev = []
    for c, s, e in vs:
        if c == cue: ev += [(s, 1), (e, -1)]
    ev.sort(key=lambda x: (x[0], x[1])); cur = mx = 0; t_ov = 0.0; last = None
    for t, d in ev:
        if last is not None and cur >= 2: t_ov += t - last
        cur += d; mx = max(mx, cur); last = t
    return mx, round(t_ov * 1000, 1)

res = {'method': 'tap on the real game page, see README', 'pre_roll_s': PRE_S, 'edge_fade_ms': FADE_MS, 'tail_s': TAIL_S, 'tempi': {}}
sessions = {}
for tag in [t for t in ['normal', 'turbo', 'turbo4x'] if os.path.exists(f'{RAW}/{t}.json')]:
    j = json.load(open(f'{RAW}/{tag}.json'))
    L = np.fromfile(f'{RAW}/{tag}.L.f32', '<f4').astype(np.float64); R = np.fromfile(f'{RAW}/{tag}.R.f32', '<f4').astype(np.float64)
    assert len(L) == len(R) == j['capture']['frames'] and j['capture']['firstFrame'] == 0
    a = np.stack([L, R], 1); sr = 48000
    commits = {m['nonce']: m['ctx'] for m in j['marks'] if m['type'] == 'commit'}
    settled = {m['nonce']: m['ctx'] for m in j['marks'] if m['type'] == 'round-settled'}
    firstcue = min(r['when'] for r in j['cueLog'] if r.get('status') == 'played')
    s0 = max(0.0, firstcue - 1.0); s1 = min(len(a) / sr, settled[3] + TAIL_S)
    full = a[int(s0 * sr):int(s1 * sr)]
    segs = []
    for r in range(4):
        b0 = commits[r] - PRE_S; b1 = (commits[r + 1] - PRE_S) if r < 3 else s1
        segs.append((b0, b1))
    # cue table per round (cues are assigned by their COMMIT marker: at >= COMMIT_r.at and < COMMIT_{r+1}.at)
    commit_at = [r for r in j['cueLog'] if r.get('cue') == 'COMMIT']; commit_at.sort(key=lambda r: r['at'])
    bounds = [c['at'] for c in commit_at] + [1e18]
    rounds = []
    for r in range(4):
        recs = [x for x in j['cueLog'] if x.get('cue') in CUES and 'status' in x and bounds[r] <= x['at'] < bounds[r + 1]]
        table = {}
        for c in CUES:
            cr = [x for x in recs if x['cue'] == c]
            if not cr: continue
            row = {s: sum(1 for x in cr if x['status'] == s) for s in STAT}; row = {k: v for k, v in row.items() if v}
            row['fired'] = len(cr)
            row['voices_choked(older voice faded)'] = sum(1 for x in cr if x.get('chokedAt') is not None)
            row['onsets_that_choked'] = sum(1 for x in cr if x.get('choked'))
            row['shifted_by_flam_floor'] = sum(1 for x in cr if x.get('shiftMs'))
            mx, tov = overlap_stats(voices(cr), c); row['max_simultaneous_voices'] = mx; row['ms_with_2plus_voices'] = tov
            row['late_ms_max'] = max([x.get('lateMs', 0) for x in cr if x['status'] == 'played'] or [0])
            table[c] = row
        rec = j['rounds'][r]['record']; o = json.loads(rec) if rec else {}
        rounds.append({'round': r + 1, 'settled_record': {k: o.get(k) for k in ['nonce', 'picks', 'drawn', 'hits', 'multBps', 'wager', 'payout', 'serverSeedHex', 'serverSeedHashHex', 'roundKeyHex', 'clientSeed']},
                       'settled_record_sha256': hashlib.sha256(rec.encode()).hexdigest() if rec else None, 'cue_table': table, 'visual_ms': j['rounds'][r]['visualMs'], 'turbo_root_class': j['rounds'][r]['turboRoot']})
    # files
    prefix = TEMPO[tag]
    write24(f'{OUT}/{prefix}_sessie.wav', full)
    files = {'sessie': {'file': f'{prefix}_sessie.wav', 'start_ctx_s': s0, 'end_ctx_s': s1, 'seconds': len(full) / sr, 'sample_peak_dBFS': db(np.abs(full).max()), 'true_peak_dBTP': db(tp(full)), **ebur(f'{OUT}/{prefix}_sessie.wav')}}
    n_fade = int(sr * FADE_MS / 1000)
    for r, (b0, b1) in enumerate(segs):
        i0, i1 = int(round(b0 * sr)), int(round(b1 * sr)); seg = a[i0:i1]
        # the cut BEFORE the fade: its interior must equal the session file sample for sample
        k0 = i0 - int(s0 * sr); inter = full[k0 + n_fade:k0 + len(seg) - n_fade] if k0 >= 0 else None
        cut = fade(seg); write24(f'{OUT}/{prefix}_ronde{r + 1}.wav', cut)
        back = np.stack([np.array(x) for x in [[0]]]) if False else None
        files[f'ronde{r + 1}'] = {'file': f'{prefix}_ronde{r + 1}.wav', 'start_ctx_s': b0, 'end_ctx_s': b1, 'seconds': len(seg) / sr, 'sample_peak_dBFS': db(np.abs(cut).max()), 'true_peak_dBTP': db(tp(cut)),
                                  'interior_equals_session_exactly': bool(inter is not None and np.array_equal(cut[n_fade:-n_fade], inter)), **ebur(f'{OUT}/{prefix}_ronde{r + 1}.wav')}
        rounds[r]['file'] = files[f'ronde{r + 1}']
    # what the WAV holds versus the float capture (24-bit rounding only): re-read and compare
    w = wave.open(f'{OUT}/{prefix}_sessie.wav'); raw = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3)
    v = (raw[:, 0].astype(np.int32) | (raw[:, 1].astype(np.int32) << 8) | (raw[:, 2].astype(np.int32) << 16)); v = np.where(v >= 1 << 23, v - (1 << 24), v)
    back = (v.reshape(-1, 2) / 8388607.0); wav_err = float(np.abs(back - full).max())
    res['tempi'][tag] = {'capture': j['capture'], 'chrome': j['chrome'], 'display': j.get('hz'), 'raf_hz_measured': j['rafHz'], 'cpu_before_after_percent': [j['cpuBefore'], j.get('cpuAfter')], 'cpu_waited_s': j.get('cpuWaitedS'), 'cpu_throttle': j.get('cpuThrottle'),
                         'ctx_state': j['state'], 'pin': j['pin'], 'files': files, 'rounds': rounds, 'page_errors': j['pageErrors'], 'wav24_vs_float_max_abs_error': wav_err, 'wav24_lsb': 1 / 8388607.0}
    sessions[tag] = j
# same gameplay in both tempi: settled records byte-identical?
same = []
for r, tg in [(r, tg) for tg in res['tempi'] if tg != 'normal' for r in range(4)]:
    n, t = res['tempi']['normal']['rounds'][r], res['tempi'][tg]['rounds'][r]
    exp = SEEDS['rounds'][r]
    same.append({'round': r + 1, 'normal_vs': tg, 'settled_record_identical': n['settled_record'] == t['settled_record'], 'settled_record_sha256_equal': n['settled_record_sha256'] == t['settled_record_sha256'],
                 'matches_seed_search_drawn_and_hits': n['settled_record']['drawn'] == exp['drawn'] and n['settled_record']['hits'] == exp['hits'], 'drawn': n['settled_record']['drawn'], 'hits': n['settled_record']['hits'], 'payout': n['settled_record']['payout'], 'wager': n['settled_record']['wager']})
res['same_gameplay'] = same
worst = max(f['true_peak_dBTP'] for t in res['tempi'].values() for f in t['files'].values())
res['worst_true_peak_dBTP_all_files'] = worst; res['peak_gate_minus_1_0_dBTP'] = bool(worst <= -1.0)
json.dump(res, open(f'{OUT}/results.json', 'w'), indent=1)
open(f'{OUT}/results.js', 'w', encoding='utf8').write('window.COMPARE = ' + json.dumps({'seeds': SEEDS, 'tempi': {k: {'files': v['files'], 'rounds': [{'round': r['round'], 'hits': r['settled_record']['hits'], 'visual_ms': r['visual_ms']} for r in v['rounds']]} for k, v in res['tempi'].items()}, 'same': same}) + ';\n')
print('worst dBTP', worst, 'gate', res['peak_gate_minus_1_0_dBTP'])
for t, v in res['tempi'].items():
    print(t, 'disc', v['capture']['discontinuities'], 'wav24 err', v['wav24_vs_float_max_abs_error'])
    for k, f in v['files'].items(): print('  ', f['file'], round(f['seconds'], 2), 's  sample', round(f['sample_peak_dBFS'], 2), ' dBTP', round(f['true_peak_dBTP'], 2), ' ffmpeg dBTP', f['ffmpeg_true_peak_dBTP'], ' LUFS', f['ffmpeg_lufs_integrated'], f.get('interior_equals_session_exactly'))
    for r in v['rounds']:
        print('  R%d hits %s' % (r['round'], r['settled_record']['hits']), {c: {k: x for k, x in row.items() if k in ('fired', 'played', 'voices_choked(older voice faded)', 'max_simultaneous_voices') or k.startswith('dropped')} for c, row in r['cue_table'].items() if c in ('DRAWN', 'HIT', 'CHEST', 'SINK', 'HINGE')})
for x in same: print(x['normal_vs'], 'R%d' % x['round'], 'record identical', x['settled_record_identical'], 'matches seed search', x['matches_seed_search_drawn_and_hits'], 'hits', x['hits'])
