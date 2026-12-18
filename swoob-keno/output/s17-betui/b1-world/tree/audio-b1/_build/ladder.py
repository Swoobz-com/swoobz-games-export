"""SWOOB KENO B1 audio: inventory + size/quality ladder. Encodes the APPROVED masters (audio-concept-s9/edit/*.wav, the files the
installed packs were built from; no gain, no limiting, no edit) at several bitrates and measures each rung against the CURRENT pack
cue (decoded) and against the master.

  python ladder.py <cur_dir> <work_dir> <out_json>
     cur_dir  = the current pack cues extracted byte for byte (opus/*.ogg|wav, aac/*.m4a|wav, meta.json)
"""
import json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import au_measure as M

HERE = os.path.dirname(os.path.abspath(__file__)); TREE = os.path.dirname(os.path.dirname(HERE))
EDIT = os.path.join(TREE, 'audio-concept-s9', 'edit')
CUR, WORK, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(WORK, exist_ok=True)
meta = json.load(open(os.path.join(CUR, 'meta.json')))
PRE = meta['wrap']['aac']['PRE']; POST = meta['wrap']['aac']['POST']
SFX = sorted(meta['sfx']); BEDS = list(meta['beds'])
OPUS_BED = [96, 64, 48, 40, 32]; OPUS_BED_MONO = [48, 32]; AAC_BED = [128, 112, 96, 80, 64]; OPUS_SFX = [96, 64, 48, 32, 24]


def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)


def wav_write(path, x):
    import soundfile as sf
    sf.write(path, x, M.SR, subtype='PCM_16' if x.dtype != np.float32 else 'FLOAT')


def enc_opus(src, dst, kbps, mono=False):
    a = ['-i', src] + (['-ac', '1'] if mono else []) + ['-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on', '-compression_level', '10',
                                                       '-application', 'audio', '-frame_duration', '20', '-map_metadata', '-1', dst]
    run(a)


def wrapped_master(bed):
    """the AAC loop wrap (audio-concept-s9/edit/aac/build_aac.py): last PRE + loop + first POST samples, 16-bit like the master"""
    import soundfile as sf
    x, sr = sf.read(os.path.join(EDIT, bed + '.wav'), dtype='int16', always_2d=True)
    assert sr == M.SR
    y = np.concatenate([x[-PRE:], x, x[:POST]])
    p = os.path.join(WORK, bed + '.wrapped.wav'); sf.write(p, y, sr, subtype='PCM_16'); return p


def enc_aac(src, dst, kbps):
    run(['-i', src, '-c:a', 'aac', '-aac_pns', '0', '-b:a', f'{kbps}k', '-movflags', '+faststart', '-map_metadata', '-1', dst])


def row(kind, cid, label, path, ref, master, extra=None):
    x = extra['dec'] if extra and 'dec' in extra else M.decode(path)
    r = {'cue': cid, 'kind': kind, 'step': label, 'file': os.path.basename(path), 'bytes': os.path.getsize(path)}
    win = extra.get('win') if extra else None          # (lo, hi) of the loop inside a wrapped decode
    xs = x[win[0]:win[1]] if win else x
    gated = kind.endswith('bed')
    r['decoded_samples'] = int(len(x)); r['channels'] = int(x.shape[1])
    r['lufs'] = round(M.loudness(xs if xs.shape[1] == master.shape[1] else np.repeat(xs, master.shape[1], 1), gated), 3)
    r['dbtp'] = round(M.true_peak(xs), 3)
    r['bw_hz'] = round(M.bandwidth(xs))
    nm, lagm = M.null_db(master, xs, lag=None)
    r['null_vs_master_db'] = round(nm, 2); r['lag_vs_master'] = lagm
    if ref is not None:
        nr, lagr = M.null_db(ref, xs)
        r['null_vs_current_db'] = round(nr, 2); r['lag_vs_current'] = lagr
    if gated:
        lo = win[0] if win else 0; hi = win[1] if win else len(x)
        st, hf = M.seam_ratio(x, lo, hi)
        r['seam_step_p999'] = round(st, 3); r['seam_hf_db'] = round(hf, 2)
        r['side_db'] = None if x.shape[1] < 2 else round(M.side_ratio_db(xs), 2)
    else:
        ons = meta['sfx'][cid]['onset_in_file_ms']
        # onset as measured on the master: first sample above -40 dBFS (the module's table value is kept; this is only for pre-echo)
        o = int(np.argmax(np.abs(master[:, 0]) > 10 ** (-40 / 20))) * 1000 / M.SR
        pe, pe_abs = M.preecho_db(master, x, max(o, ons), lagm)
        r['onset_ms_table'] = ons; r['onset_ms_master_m40'] = round(o, 2)
        r['preecho_db'] = None if pe is None else round(pe, 2); r['preecho_abs_dbfs'] = None if pe_abs is None else round(pe_abs, 1)
        r['hf_env_dev_db_p95'] = M.env_dev_db(master, x, lagm)
        if r['hf_env_dev_db_p95'] is not None: r['hf_env_dev_db_p95'] = round(r['hf_env_dev_db_p95'], 2)
    return r


rows = []
import soundfile as sf
for cid in SFX:
    mp = os.path.join(EDIT, cid + '.wav'); master, _ = sf.read(mp, dtype='float64', always_2d=True)
    cur = os.path.join(CUR, 'opus', cid + '.wav')
    rows.append(row('sfx', cid, 'current wav', cur, master, master))
    for k in OPUS_SFX:
        d = os.path.join(WORK, f'{cid}.o{k}.opus'); enc_opus(mp, d, k, mono=True)
        rows.append(row('sfx', cid, f'opus mono {k}k', d, master, master))
for bed in BEDS:
    mp = os.path.join(EDIT, bed + '.wav'); master, _ = sf.read(mp, dtype='float64', always_2d=True)
    LEN = meta['beds'][bed]['LEN']; assert LEN == len(master), bed
    cur_o = os.path.join(CUR, 'opus', bed + '.ogg'); ref_o = M.decode(cur_o)
    rows.append(row('opus-bed', bed, 'current opus', cur_o, None, master, {'dec': ref_o}))
    for k in OPUS_BED:
        d = os.path.join(WORK, f'{bed}.o{k}.opus'); enc_opus(mp, d, k)
        rows.append(row('opus-bed', bed, f'opus stereo {k}k', d, ref_o, master))
    for k in OPUS_BED_MONO:
        d = os.path.join(WORK, f'{bed}.o{k}m.opus'); enc_opus(mp, d, k, mono=True)
        rows.append(row('opus-bed', bed, f'opus MONO {k}k', d, ref_o, master))
    wm = wrapped_master(bed)
    cur_a = os.path.join(CUR, 'aac', bed + '.m4a'); ref_a_full = M.decode(cur_a)
    off = len(ref_a_full) - (LEN + PRE + POST)        # >0 = the decoder left the priming in (window sits later)
    win = (PRE, PRE + LEN)
    rows.append(row('aac-bed', bed, 'current aac', cur_a, None, master, {'dec': ref_a_full, 'win': win}))
    rows[-1]['decoded_minus_wrapped'] = int(off)
    for k in AAC_BED:
        d = os.path.join(WORK, f'{bed}.a{k}.m4a'); enc_aac(wm, d, k)
        dec = M.decode(d)
        r = row('aac-bed', bed, f'aac-lc stereo {k}k', d, ref_a_full[win[0]:win[1]], master, {'dec': dec, 'win': win})
        r['decoded_minus_wrapped'] = int(len(dec) - (LEN + PRE + POST)); rows.append(r)
    print(bed, 'done', flush=True)

json.dump({'method': M.__doc__, 'pre': PRE, 'post': POST, 'rows': rows}, open(OUT, 'w'), indent=1)
print('rows', len(rows))
