"""SWOOB KENO B1: inventory of the CURRENT packs + the measured numbers of the BUILT B1 files against the current pack cue.

  python verify_b1.py <cur_dir> <evidence_dir>   ->  inventory.json, loudness-peak.json (+ a printed table)

Lines (per cue, per format): |LUFS(b1) - LUFS(current)| <= 0.5 LU; dBTP(b1) <= dBTP(current) + 0.1 dB; bed loops: the module-test seam rule
(|x[loopStart] - x[loopEnd-1]| / p99.9 of |dx| < 1, worst channel). SFX: byte-identical to the approved master (lossless by construction).
"""
import base64, json, os, re, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import au_measure as M

HERE = os.path.dirname(os.path.abspath(__file__)); B1 = os.path.dirname(HERE); TREE = os.path.dirname(B1)
EDIT = os.path.join(TREE, 'audio-concept-s9', 'edit'); CUR, EV = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(CUR, 'meta.json')))
s = open(os.path.join(TREE, 'js', 'keno-audio.js'), encoding='utf-8').read()
T = json.loads(re.search(r'var FILES = (\{.*?\});\n', s).group(1))
USE = {}
for m in re.finditer(r"(\w+):\s+F\(\{ file: '(\w+)'", s): USE.setdefault(m.group(2), []).append(m.group(1))
USE.setdefault('sfx_08c_lid_hinge_turbo', []).append('HINGE (turbo)')
USE['mus_a_cozy_harbour_loop'] = ['music A (bed)']; USE['mus_b_playful_adventure_loop'] = ['music B (bed)']; USE['amb_harbour_loop'] = ['ambience (bed)']
PRE = T['wrap']['aac']['PRE']

def probe(p):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,channels,sample_rate,bit_rate', '-show_entries', 'format=duration,bit_rate',
                        '-of', 'json', p], capture_output=True, text=True, check=True).stdout
    j = json.loads(o); st = j['streams'][0]; fm = j['format']
    return {'codec': st['codec_name'], 'channels': st['channels'], 'sr': int(st['sample_rate']), 'duration_s': round(float(fm['duration']), 3),
            'kbps': round(int(fm.get('bit_rate') or 0) / 1000, 1)}

inv = {'packs': {}, 'cues': []}
for f in ('opus', 'aac'):
    p = os.path.join(TREE, '..', '..', 'n3-world', 'tree', 'js', f'keno-audio-data-{f}.js')
    inv['packs'][f] = {'file': f'js/keno-audio-data-{f}.js (n3 reference)', 'bytes_js': os.path.getsize(p)}
for c in T['sfx']:
    p = os.path.join(CUR, 'opus', c + '.wav'); b = os.path.getsize(p)
    inv['cues'].append({'name': c, 'used_by': USE.get(c, []), **probe(p), 'codec': 'pcm_s16le (WAV)', 'bytes_in_pack': b, 'base64_bytes_in_each_pack': len(base64.b64encode(open(p, 'rb').read())), 'in_packs': ['opus', 'aac']})
for bname in T['beds']:
    for f, ext in (('opus', 'ogg'), ('aac', 'm4a')):
        p = os.path.join(CUR, f, bname + '.' + ext); b = os.path.getsize(p)
        inv['cues'].append({'name': bname, 'used_by': USE.get(bname, []), **probe(p), 'bytes_in_pack': b, 'base64_bytes_in_each_pack': len(base64.b64encode(open(p, 'rb').read())), 'in_packs': [f]})
for f in ('opus', 'aac'):
    rows = [r for r in inv['cues'] if f in r['in_packs']]; tot = sum(r['bytes_in_pack'] for r in rows)
    beds = sum(r['bytes_in_pack'] for r in rows if r['name'] in T['beds'])
    inv['packs'][f].update({'binary_bytes': tot, 'beds_bytes': beds, 'beds_share': round(beds / tot, 3), 'sfx_bytes': tot - beds})
json.dump(inv, open(os.path.join(EV, 'inventory.json'), 'w'), indent=1)

out = []
def line(cid, fmt, cur_p, new_p, lo_cur=0, lo_new=0, n=None, gated=True):
    xc = M.decode(cur_p); xn = M.decode(new_p)
    n = n or min(len(xc), len(xn)); c = xc[lo_cur:lo_cur + n]; w = xn[lo_new:lo_new + n]
    master, _ = sf.read(os.path.join(EDIT, cid + '.wav'), dtype='float64', always_2d=True)
    r = {'cue': cid, 'format': fmt, 'step': None, 'bytes_current': os.path.getsize(cur_p), 'bytes_b1': os.path.getsize(new_p),
         'lufs_current': round(M.loudness(c, gated), 3), 'lufs_b1': round(M.loudness(w, gated), 3),
         'dbtp_current': round(M.true_peak(c), 3), 'dbtp_b1': round(M.true_peak(w), 3),
         'bw_hz_current': round(M.bandwidth(c)), 'bw_hz_b1': round(M.bandwidth(w)),
         'null_vs_current_db': round(M.null_db(c, w)[0], 2), 'null_vs_master_db_current': round(M.null_db(master, c)[0], 2), 'null_vs_master_db_b1': round(M.null_db(master, w)[0], 2)}
    r['d_lufs'] = round(r['lufs_b1'] - r['lufs_current'], 3); r['d_dbtp'] = round(r['dbtp_b1'] - r['dbtp_current'], 3)
    if gated:
        r['seam_current'] = round(M.seam_ratio(xc, lo_cur, lo_cur + n)[0], 3); r['seam_b1'] = round(M.seam_ratio(xn, lo_new, lo_new + n)[0], 3)
        r['seam_ok'] = bool(r['seam_b1'] < 1)
    r['loudness_ok'] = bool(abs(r['d_lufs']) <= 0.5); r['peak_ok'] = bool(r['d_dbtp'] <= 0.1)
    return r
for c, e in T['sfx'].items():
    p = os.path.join(B1, e['file']); r = line(c, 'both', os.path.join(CUR, 'opus', c + '.wav'), p, gated=False)
    r['step'] = 'WAV, the approved bytes'; r['bit_identical'] = open(p, 'rb').read() == open(os.path.join(EDIT, c + '.wav'), 'rb').read(); out.append(r)
for b, e in T['beds'].items():
    L = e['LEN']
    r = line(b, 'opus', os.path.join(CUR, 'opus', b + '.ogg'), os.path.join(B1, e['opus']['file']), 0, 0, L); r['step'] = e['opus']['step']; out.append(r)
    r = line(b, 'aac', os.path.join(CUR, 'aac', b + '.m4a'), os.path.join(B1, e['aac']['file']), PRE, PRE, L); r['step'] = e['aac']['step']; out.append(r)
tot = {f: {'current_binary': inv['packs'][f]['binary_bytes'], 'current_js_pack': inv['packs'][f]['bytes_js'],
           'b1': sum(e['bytes'] for e in T['sfx'].values()) + sum(e[f]['bytes'] for e in T['beds'].values())} for f in ('opus', 'aac')}
json.dump({'method': M.__doc__, 'totals_bytes': tot, 'rows': out, 'all_ok': all(r['loudness_ok'] and r['peak_ok'] and r.get('seam_ok', True) for r in out)},
          open(os.path.join(EV, 'loudness-peak.json'), 'w'), indent=1)
for r in out:
    print(f"{r['cue'][:28]:28s} {r['format']:5s} {r['step']:24s} {r['bytes_current']:8d}->{r['bytes_b1']:8d}  L {r['lufs_current']:7.2f}->{r['lufs_b1']:7.2f} ({r['d_lufs']:+.2f})"
          f"  TP {r['dbtp_current']:6.2f}->{r['dbtp_b1']:6.2f} ({r['d_dbtp']:+.2f})  bw {r['bw_hz_current']}->{r['bw_hz_b1']}  null {r['null_vs_current_db']}  seam {r.get('seam_b1', '-')}"
          f"  {'OK' if r['loudness_ok'] and r['peak_ok'] and r.get('seam_ok', True) else 'FAIL'}")
print(json.dumps(tot))
