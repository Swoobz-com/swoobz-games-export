import os, sys, json, hashlib, glob, subprocess
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vcommon import *
GAME = os.path.dirname(OUT)
man = json.load(open(os.path.join(VAL, 'MANIFEST.json'), encoding='utf8'))
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()
R = {'deps_total': 0, 'deps_mismatch': [], 'deps_missing': []}
for rel, h in man['dependency_md5_before'].items():
    p = os.path.join(GAME, rel.replace('/', os.sep)); R['deps_total'] += 1
    if not os.path.exists(p): R['deps_missing'].append(rel)
    elif md5(p) != h: R['deps_mismatch'].append([rel, h, md5(p)])
R['videos'] = {}
for n, v in man['videos'].items():
    p = os.path.join(VAL, 'video', n)
    pr = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries',
                         'stream=nb_read_frames,width,height,pix_fmt,color_space,color_transfer,color_primaries,color_range,r_frame_rate', '-of', 'json', p], capture_output=True, text=True)
    s = json.loads(pr.stdout)['streams'][0]
    R['videos'][n] = {'md5_match': md5(p) == v.get('md5'), **s}
# lossless PNG pixel md5 vs chunk json (sample every 25th frame, both views, full+reduced); try raw-array and file md5
chk = {}
for f in glob.glob(os.path.join(VAL, 'chunks', '*.json')):
    d = json.load(open(f)); chk.setdefault(d['view'], {}).update(d['pixel_md5'])
ok = bad = 0; how = None
for view, pm in chk.items():
    for key, h in list(pm.items())[::25]:
        mode, fk = key.split('/')
        p = os.path.join(VAL, 'frames', '%s-%s' % (view, mode), fk + '.png')
        a = rd(p); cands = {'raw_rgb': hashlib.md5(a.tobytes()).hexdigest(), 'file': md5(p)}
        m = [k for k, v in cands.items() if v == h]
        if m: ok += 1; how = m[0]
        else: bad += 1
R['png_pixel_md5_sampled'] = {'ok': ok, 'bad': bad, 'method': how}
R['png_counts'] = {d: len(glob.glob(os.path.join(VAL, 'frames', d, '*.png'))) for d in os.listdir(os.path.join(VAL, 'frames'))}
R['game_js'] = {f: md5(os.path.join(GAME, 'js', f)) for f in ('xlplay.js', 'boardxl.js', 'boardxl-map.js')}
json.dump(R, open(os.path.join(V, 'vh_hashes.json'), 'w'), indent=1); print(json.dumps(R, indent=0)[:3000])
