"""make_manifest.py -- manifest.json: sources + hashes (before/after), clock, views/scale, params, every output with ffprobe facts + hashes,
evidence index, known gaps pointer. Producer facts only; no acceptance verdict."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, time, subprocess
from render10 import FIXED, CSS, CW, CH

H = L.hash_all()
man = {'what': 'ONE livelier 10 s variant vs the unchanged isolated-r3 candidate, same clock/camera/cast/pellets/encode (user GO 2026-09-30)',
       'generated': time.strftime('%Y-%m-%d %H:%M:%S'), 'maker': 'codotty; session runtime reports claude-opus-5-5[1m] (environment string)',
       'jev_routing': json.loads((L.LV / 'jev-response.json').read_text(encoding='utf8'))['answers'],
       'candidate_hash_d2c94447_reproduced': L.candidate_hash(H), 'dependency_md5_now': H,
       'protected_game_md5_now': {k: H.get(k) for k in L.PROTECTED}, 'protected_game_md5_expected': L.PROTECTED,
       'protected_ok': all(H.get(k) == v for k, v in L.PROTECTED.items()),
       'frozen_5s_reference': {'path': str(L.FROZEN_5S.relative_to(L.GAME).as_posix()), 'sha256_now': L.sha256(L.FROZEN_5S), 'sha256_expected': L.FROZEN_5S_SHA256,
                               'unchanged': L.sha256(L.FROZEN_5S) == L.FROZEN_5S_SHA256,
                               'relation': 'NOT replaced or re-encoded. The 10 s "current" file is a NEW render of the same candidate at the same clock; its lossless '
                                           'frames 0-299 are pixel-identical to the validation-5s PNGs (evidence/verify-match5s.json). MP4 bytes differ by design '
                                           '(different encode run/length).'},
       'clock': {'frames': L.NF10, 'fps': L.FPS, 'clock_ms': 'frame k -> k*1000/60 (0 .. 9983.3); r3 cast/pellet schedule (12 s loop) frames 0-599; no reset/hold/loop',
                 'label_current': 'huidige instellingen, doorgetrokken tot 10 s (current isolated-r3 functions/settings, rendered on for 10 s; not two copies of the 5 s file, no frame holds)'},
       'views': {'desktop': {'px': [1568, 846], 'css_scale': 1.0, 'camera': 'desktop capture dpr 1, full board, fixed'},
                 'phonecrop': {'px': [CW, CH], 'source_desktop_px': list(FIXED), 'scale_css_px_per_desktop_px': round(CSS, 4), 'resample': 'Lanczos',
                               'label': 'FIXED phone-CSS-scale crop of the desktop frames (P1 steam, fB, E1 eruption, R-a). Not a device capture, not a live follow '
                                        'camera; the lower-left fE/R-c are outside this crop -> see the fE detail clip (1x labelled) and the full desktop view.'},
                 'details': {'detail-fE-cycle-current-vs-livelier-1x-x3.mp4': 'desktop px (20,524)-(154,678): current 1x | livelier 1x | current x3 | livelier x3 (nearest)',
                             'detail-steam-eruption-current-vs-livelier-x2.mp4': 'desktop px P1 (1280,6)-(1368,124) and E1 (1096,330)-(1192,446), x2 nearest; top current, bottom livelier'}},
       'composition': 'r3 ambient lava + r3 sparks (Ambient2) -> candidate layers (Cave3.apply, or CaveL = Cave3 + livelier patches) -> r3 pellets -> r1 cast composite; '
                      'reduced = r3 reduced board (no new layers, baked P1 plume visible) + the same cast/pellets, identical for both variants',
       'encode': json.loads((L.LV / 'evidence' / 'encode-recipe.json').read_text(encoding='utf8')),
       'lossless': 'media/lossless/*.ffv1.mkv (FFV1 level 3, bgr0, every frame intra) = the exact uint8 frames; their decoded md5 equals evidence/<v>-frames.json',
       'params_changed': json.loads((L.LV / 'evidence' / 'plants-rocks-steam-assets.json').read_text(encoding='utf8'))['params']}
files = {}
for f in sorted((L.LV / 'media').rglob('*')):
    if not f.is_file():
        continue
    e = {'bytes': f.stat().st_size, 'md5': L.md5(f) if f.stat().st_size < 2e8 else None}
    if f.suffix in ('.mp4', '.mkv'):
        o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
                            'stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_read_packets,color_range,color_space,color_transfer,color_primaries',
                            '-of', 'json', str(f)], capture_output=True, text=True)
        e['ffprobe'] = json.loads(o.stdout)['streams'][0]
        if f.suffix == '.mp4':
            e['sha256'] = L.sha256(f)
    files[f.relative_to(L.LV).as_posix()] = e
man['outputs'] = files
man['scripts_md5'] = {f.name: L.md5(f) for f in sorted((L.LV / 'scripts').glob('*.py'))}
man['masks_md5'] = {f.name: L.md5(f) for f in sorted((L.LV / 'masks').glob('*'))}
man['evidence'] = sorted(f.name for f in (L.LV / 'evidence').glob('*'))
man['known_gaps'] = 'KNOWN-LIMITATIONS.md'
(L.LV / 'manifest.json').write_text(json.dumps(man, indent=1, default=str), encoding='utf8')
print(json.dumps({k: man[k] for k in ('candidate_hash_d2c94447_reproduced', 'protected_ok', 'frozen_5s_reference')}, indent=1))
