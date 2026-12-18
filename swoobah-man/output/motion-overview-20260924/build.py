# Builds the per-clip frame strips + data.json for MOTION-OVERVIEW.html (2026-09-24).
# Reads the SAME sheets the engine loads (js/xlplay.js paths) plus the s41 Spine sheets and the approved S46 cyan idle.
import json, os, hashlib
from PIL import Image
OUT = 'output/motion-overview-20260924'
H = 112  # display cell height for every strip (px, 1x)
DIRS4 = [('D', 'voor'), ('L', 'links'), ('R', 'rechts'), ('U', 'achter')]
VIEWS3 = [('front', 'voor'), ('side', 'zij'), ('back', 'achter')]
clips_out = []

def grid_frames(path, cols, frames):
    im = Image.open(path).convert('RGBA'); box = im.width // cols
    return [im.crop(((i % cols) * box, (i // cols) * box, (i % cols + 1) * box, (i // cols + 1) * box)) for i in range(frames)], box

def strip_frames(path, frames):
    im = Image.open(path).convert('RGBA'); cw = im.width // frames
    return [im.crop((i * cw, 0, (i + 1) * cw, im.height)) for i in range(frames)], cw

def save(key, frames, src):
    w0, h0 = frames[0].size; s = H / h0; w = max(1, round(w0 * s))
    strip = Image.new('RGBA', (w * len(frames), H))
    for i, f in enumerate(frames):
        strip.paste(f.resize((w, H), Image.LANCZOS), (i * w, 0))
    fn = f'strips/{key}.webp'
    strip.save(f'{OUT}/{fn}', 'WEBP', quality=86, method=6)
    return {'file': fn, 'w': w, 'h': H, 'n': len(frames), 'src': src,
            'src_md5': hashlib.md5(open(src, 'rb').read()).hexdigest()[:8]}

def grid_clip(key, folder, prefix, man, dirs=DIRS4, override_frames=None):
    m = json.load(open(man)); out = {}
    for k, lab in dirs:
        p = f'{folder}/{prefix}{k}.png'
        fr, _ = grid_frames(p, m['cols'], override_frames or m['frames'])
        out[lab] = save(f'{key}-{k}', fr, p)
    return out, m['fps']

data = {}
def add(char, group, clip, views, fps, loop, note=''):
    data.setdefault(char, {}).setdefault(group, []).append({'clip': clip, 'views': views, 'fps': fps, 'loop': loop, 'note': note})

# THIEF (live)
v, fps = grid_clip('thief-walk', 'assets/player', 'walk_', 'assets/player/manifest.json'); add('thief', 'live', 'lopen', v, fps, True)
for c, lab in [('idle_break', 'idle-break'), ('hit', 'geraakt'), ('celebrate', 'juichen')]:
    v, fps = grid_clip(f'thief-{c}', f'assets/player-clips/{c}', 'walk_', f'assets/player-clips/{c}/manifest.json'); add('thief', 'live', lab, v, fps, False)
# WARDEN (live)
v, fps = grid_clip('warden-walk', 'assets/hunter', 'walk_', 'assets/hunter/manifest.json'); add('warden', 'live', 'lopen', v, fps, True)
v, fps = grid_clip('warden-loom', 'assets/hunter-loom', 'walk_', 'assets/hunter-loom/manifest.json'); add('warden', 'live', 'dreigen (loom)', v, fps, True, 'wordt ingemengd als hij dichtbij de dief komt')
for c, lab in [('search', 'zoeken'), ('lunge', 'uitval'), ('caught', 'gepakt'), ('withdraw', 'terugtrekken')]:
    v, fps = grid_clip(f'warden-{c}', f'assets/hunter-clips/{c}', 'walk_', f'assets/hunter-clips/{c}/manifest.json'); add('warden', 'live', lab, v, fps, False)
# GHOSTS (live: ghosts-small walk + small_ clips)
for g in ['cyan', 'violet', 'pink', 'white']:
    out = {}
    for k, lab in DIRS4:
        p = f'assets/ghosts-small/{g}_{k}.png'; fr, _ = grid_frames(p, 6, 12); out[lab] = save(f'{g}-walk-{k}', fr, p)
    add(g, 'live', 'zweven', out, 24, True)
    for c, lab, loop in [('taunt', 'uitdagen', False), ('sprint', 'sprint', True), ('strike', 'aanval', False), ('spook', 'schrikken', False)]:
        v, fps = grid_clip(f'{g}-{c}', f'assets/ghost-clips/{g}/{c}', 'small_', f'assets/ghost-clips/{g}/{c}/manifest.json'); add(g, 'live', lab, v, fps, loop)
# S41 SPINE CAST (behind ?cast=s41)
m41 = json.load(open('assets/cast-s41/manifest.json'))
names = {'idle': 'stilstaan', 'move': 'bewegen', 'move_in': 'start bewegen', 'move_out': 'stop bewegen', 'power': 'power-stand', 'turn': 'draaien', 'blink': 'knipperen'}
for g in ['cyan', 'violet']:
    for clip in ['idle', 'move', 'move_in', 'move_out', 'power', 'turn', 'blink']:
        views = {}
        for vw, lab in VIEWS3:
            e = m41['figures'][g]['clips'][clip].get(vw)
            if not e: continue
            p = 'assets/cast-s41/' + e['file']; fr, _ = strip_frames(p, e['frames']); views[lab] = save(f's41-{g}-{clip}-{vw}', fr, p); last = e
        add(g, 's41', names[clip], views, last['fps'], last['loop'])
# S46 CYAN IDLE (approved 2026-09-15, matte, not wired)
views = {}
for vw, lab in VIEWS3:
    p = f'output/spine-s46/cyan/idle-{vw}.png'; fr, _ = strip_frames(p, 51); views[lab] = save(f's46-cyan-idle-{vw}', fr, p)
add('cyan', 's46', 'stilstaan (nieuw, goedgekeurd)', views, 30, True, '1,70 s, mat, heupen leiden, hoofd 102 ms later, zoom in 6 lagen')
json.dump(data, open(f'{OUT}/data.json', 'w'), indent=1)
tot = sum(os.path.getsize(f'{OUT}/strips/' + f) for f in os.listdir(f'{OUT}/strips'))
print('files', len(os.listdir(f'{OUT}/strips')), 'MB', round(tot / 1e6, 2))
