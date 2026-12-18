"""Loudness match: WAV master vs the installed Ogg Opus bed (from web/audio-data.js) vs the AAC fallback (loop window).
ffmpeg ebur128 (integrated LUFS, true peak) + an alignment / null test of the decoded AAC against the master.
Run from this folder:  python measure.py  ->  measure.json"""
import base64, json, os, re, subprocess, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); EDIT = os.path.dirname(HERE)
DATA = os.path.join(os.path.dirname(EDIT), 'web', 'audio-data.js')
W = json.load(open(os.path.join(HERE, 'wrap.json'))); PRE = W['PRE']
src = open(DATA, encoding='utf-8').read()
opus = json.loads(re.search(r'window\.S9_AUDIO = (\{.*\});', src, re.S).group(1))

def measure(path, trim=None):
    af = (f'atrim=start_sample={trim[0]}:end_sample={trim[1]},' if trim else '') + 'ebur128=peak=true+sample'
    e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', af, '-f', 'null', '-'], capture_output=True, text=True).stderr
    t = e.split('Summary:')[-1]
    f = lambda pat: float(re.search(pat, t, re.S).group(1))
    return {'I_LUFS': f(r'I:\s+(-?[\d.]+) LUFS'), 'LRA': f(r'LRA:\s+(-?[\d.]+) LU'),
            'true_peak_dBTP': f(r'True peak:\s+Peak:\s+(-?[\d.]+)'), 'sample_peak_dBFS': f(r'Sample peak:\s+Peak:\s+(-?[\d.]+)')}

def pcm(path):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], capture_output=True).stdout
    return np.frombuffer(b, dtype='<f4').reshape(-1, 2)

res = {'method': 'ffmpeg ebur128 peak=true+sample; AAC measured on its loop window [PRE, PRE+LEN); Opus = the exact bytes in web/audio-data.js', 'beds': {}}
tmpd = tempfile.mkdtemp()
for bed, info in W['beds'].items():
    LEN = info['LEN']; wav = os.path.join(EDIT, bed + '.wav'); m4a = os.path.join(HERE, bed + '.m4a')
    ogg = os.path.join(tmpd, bed + '.ogg'); open(ogg, 'wb').write(base64.b64decode(opus[bed]))
    r = {'master_wav': measure(wav), 'opus_installed': measure(ogg), 'aac_fallback': measure(m4a, (PRE, PRE + LEN))}
    r['delta_aac_minus_opus_LU'] = round(r['aac_fallback']['I_LUFS'] - r['opus_installed']['I_LUFS'], 2)
    r['delta_aac_minus_master_LU'] = round(r['aac_fallback']['I_LUFS'] - r['master_wav']['I_LUFS'], 2)
    r['delta_opus_minus_master_LU'] = round(r['opus_installed']['I_LUFS'] - r['master_wav']['I_LUFS'], 2)
    # alignment + null test (ffmpeg's decoder; the browser check is in module-test.html / the headless probe)
    m = pcm(wav); a = pcm(m4a); o = pcm(ogg)
    ref = np.concatenate([m[-PRE:], m, m[:W['POST']]])
    seg = ref[PRE:PRE + 48000, 0]; best, lag = -1, 0
    for L in range(-3000, 3001):
        s = a[PRE + L:PRE + L + 48000, 0]
        if len(s) < 48000: continue
        c = float(np.dot(s, seg))
        if c > best: best, lag = c, L
    win = a[PRE + lag:PRE + lag + LEN]; d = win - m[:len(win)]
    rms = lambda v: 20 * np.log10(np.sqrt(np.mean(v ** 2)) + 1e-12)
    r['aac_decoded_samples_ffmpeg'] = int(len(a)); r['aac_expected_wrapped'] = info['wrapped_samples']
    r['aac_offset_vs_wrap_samples_ffmpeg'] = int(lag)
    r['aac_null_residual_dB_rel_master'] = round(float(rms(d) - rms(m)), 1)
    r['opus_decoded_samples_ffmpeg'] = int(len(o)); r['opus_expected'] = LEN
    res['beds'][bed] = r
    print(bed, json.dumps({k: v for k, v in r.items() if not isinstance(v, dict)}))
    for k in ('master_wav', 'opus_installed', 'aac_fallback'): print('  ', k, r[k])
json.dump(res, open(os.path.join(HERE, 'measure.json'), 'w'), indent=1)
