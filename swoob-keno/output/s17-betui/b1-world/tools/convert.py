"""B1 art conversion: source PNG/JPG -> WebP copies in tree/art-b1/{phone,desk,kit,masks}/<source path>.webp. Sources are never touched.
python tools/convert.py <tree> [--q-rgb 82] [--q-rgba 88]
Scale factors come from evidence-b1/dispscale-n3.json (largest device-px scale each image is drawn at, per viewport class):
  board tile art (art/s8/crop, art-s16/states): phone max 0.46 (430@3) -> 0.5 · desktop max 0.26 (1920@1) -> 0.35
  strips keep their frame count; frame width = round(fw * k), strip width = frames * frame width (the CSS sizes them in %)
  phone-s11 drawn 0.93-1.08 -> 1.0 (native) · UNDER (desktop-s11-half under the opaque phone plate, hidden) -> 0.25
  nau-backdrop-phone drawn 0.49-0.84 -> native · nau-backdrop-desktop drawn 0.60-0.71 -> native
  9-slice kit (border-image slices are in image px) -> native dims, no resize
  fire wheel / core drawn <= 0.40 -> 0.5 (background-size 100%) · flags drawn <= 0.39 -> 0.5 · ambient flag / crab (desktop) drawn <= 0.48 -> 0.5
  rig atlas page: native (region bounds unchanged; alpha read back by cannon-rig.js -> lossless alpha)
  water light masks (data URIs in js/s13-water-masks.js) -> lossless WebP files
RGBA: lossy colour + lossless alpha (alpha_quality 100), so masks, hit-alpha and edges keep their exact coverage."""
import sys, os, json, re, base64, io
from PIL import Image

TREE = sys.argv[1]
QRGB = int(sys.argv[sys.argv.index('--q-rgb') + 1]) if '--q-rgb' in sys.argv else 82
QRGBA = int(sys.argv[sys.argv.index('--q-rgba') + 1]) if '--q-rgba' in sys.argv else 88
OUT = os.path.join(TREE, 'art-b1')
# round-2 settings (payload): board tile art drawn <= 0.46 on a 430 @3 phone -> 0.46; lossy alpha (aq 70) on board tile art only (kit + rig keep lossless alpha)
TILE_K_PHONE, TILE_Q, TILE_AQ, PLATE_Q = 0.46, 80, 70, 78
RIG_Q = 80   # rig phone page colour quality (impact regions; lossless alpha)

def crop_frames():
    s = open(os.path.join(TREE, 'js/s8-art-data.js'), encoding='utf8').read()
    m = re.search(r'export const CROP = Object\.freeze\((\{.*?\})\);', s, re.S)
    return {k: v['frames'] for k, v in json.loads(m.group(1))['files'].items()}

FR = crop_frames()
def frames_of(name):
    base = os.path.basename(name)
    if base in FR: return FR[base]
    b2 = re.sub(r'_(a|d|0)\.png$', '.png', base)   # art-s16/states sail variants: boat_rig_a.png, boat_wreck_strip_d.png
    return FR.get(b2, 1)

RIG_ONLY = '--rig-only' in sys.argv
manifest = [m for m in json.load(open(os.path.join(OUT, 'manifest.json'))) if m['out'] != 'art-b1/phone/art/s13/rig/swoob_rig_v2_s13.webp'] if RIG_ONLY else []
def save(src_rel, cls, k=1.0, lossless=False, q=None, frames=1, aq=100):
    src = os.path.join(TREE, src_rel)
    im = Image.open(src); im.load()
    w0, h0 = im.size
    if k != 1.0:
        fw = max(1, round(w0 / frames * k)); w = fw * frames; h = max(1, round(h0 * k))
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB').resize((w, h), Image.LANCZOS)
    dst_rel = os.path.join('art-b1', cls, os.path.splitext(src_rel)[0] + '.webp').replace('\\', '/')
    dst = os.path.join(TREE, dst_rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
    rgba = im.mode in ('RGBA', 'LA', 'P') and ('A' in im.getbands() or im.mode == 'P')
    if im.mode == 'P': im = im.convert('RGBA')
    if lossless: im.save(dst, 'WEBP', lossless=True, method=6, quality=100, exact=True)
    elif rgba: im.save(dst, 'WEBP', quality=q or QRGBA, alpha_quality=aq, method=6, exact=False)
    else: im.convert('RGB').save(dst, 'WEBP', quality=q or QRGB, method=6)
    manifest.append({'src': src_rel, 'out': dst_rel, 'class': cls, 'k': k, 'frames': frames, 'srcBytes': os.path.getsize(src), 'outBytes': os.path.getsize(dst),
                     'srcDims': [w0, h0], 'outDims': list(Image.open(dst).size), 'mode': 'lossless' if lossless else ('rgba q%d+alpha%d' % (q or QRGBA, aq) if rgba else 'rgb q%d' % (q or QRGB))})

def bulk():
    # board tile art: every crop + state PNG
    tile = sorted([f'art/s8/crop/{f}' for f in os.listdir(os.path.join(TREE, 'art/s8/crop')) if f.endswith('.png')] +
                  [f'art-s16/states/{f}' for f in os.listdir(os.path.join(TREE, 'art-s16/states')) if f.endswith('.png')])
    for t in tile:
        n = frames_of(t)
        save(t, 'phone', TILE_K_PHONE, frames=n, q=TILE_Q, aq=TILE_AQ); save(t, 'desk', 0.35, frames=n, q=TILE_Q, aq=TILE_AQ)
    # backdrops
    save('art/s11/backdrop/phone-s11.png', 'phone', 1.0, q=PLATE_Q)
    save('art/s11/backdrop/desktop-s11-half.png', 'phone', 0.125, q=75)   # hidden under the opaque phone plate; also the pre-fit frame
    save('art-s17/nautilus/nau-backdrop-phone.jpg', 'phone', 0.85, q=PLATE_Q)
    save('art-s17/nautilus/nau-backdrop-desktop.jpg', 'desk', 1.0)
    # kit (shared; look-n.css)
    for f in sorted(os.listdir(os.path.join(TREE, 'art-s17/nautilus'))):
        if not f.endswith('.png'): continue
        rel = f'art-s17/nautilus/{f}'
        save(rel, 'kit', 0.42 if f in ('nau-fire-wheel.png', 'nau-fire-core.png') else 1.0)
    for f in ('kit-flag-plain.png', 'kit-flag-hit.png', 'kit-flag-miss.png'):
        save(f'art-s17/{f}', 'kit', 0.5)
    # ambient (desktop only)
    AMB = json.loads(re.search(r'"ambient":(\{"flag":\{[^}]*\},"crab":\{[^}]*\}\})', open(os.path.join(TREE, 'js/s8-art-data.js'), encoding='utf8').read()).group(1))
    for cls in ('desk', 'phone'):   # phone set: a portrait tablet (>= 480 px wide) uses the phone layout and shows the accents
        save('art/s13/ambient/ambient_flag_strip.png', cls, 0.5, frames=AMB['flag']['frames'])
        save('art/s13/ambient/ambient_crab_strip.png', cls, 0.5, frames=AMB['crab']['frames'])
    # rig page
    save('art/s13/rig/swoob_rig_v2_s13.png', 'kit', 1.0)
    # water light masks: data URIs -> lossless files
    s = open(os.path.join(TREE, 'js/s13-water-masks.js'), encoding='utf8').read()
    for name, fn in (('WATER_MASK_LIGHT', 'water-light-desktop'), ('WATER_MASK_LIGHT_PHONE', 'water-light-phone')):
        m = re.search(name + r' = "data:image/png;base64,([A-Za-z0-9+/=]+)"', s)
        if m: raw = base64.b64decode(m.group(1))
        else: raw = open(os.path.join(OUT, 'masks', fn + '.png'), 'rb').read()   # the module already points at the files: the source PNG saved on the first run (= the n3 data URI bytes)
        im = Image.open(io.BytesIO(raw)); im.load()
        os.makedirs(os.path.join(OUT, 'masks'), exist_ok=True)
        png = os.path.join(OUT, 'masks', fn + '.png'); open(png, 'wb').write(raw)
        dst = os.path.join(OUT, 'masks', fn + '.webp')   # a CSS mask-image: only alpha masks (RGB is flat white) -> lossy RGB + lossless alpha; alpha checked bit-exact
        im.convert('RGBA').save(dst, 'WEBP', quality=90, alpha_quality=100, method=6)
        import numpy as np
        assert (np.array(Image.open(dst).convert('RGBA'))[..., 3] == np.array(im.convert('RGBA'))[..., 3]).all(), 'mask alpha not exact'
        manifest.append({'src': f'js/s13-water-masks.js:{name}', 'out': f'art-b1/masks/{fn}.webp', 'class': 'mask', 'k': 1, 'frames': 1, 'srcBytes': len(raw), 'outBytes': os.path.getsize(dst),
                         'srcDims': list(im.size), 'outDims': list(im.size), 'mode': 'alpha bit-exact (lossless alpha), RGB q90 (flat white)'})
    # the LAYOUT mask (js/s8-art-data.js WATER_MASK; board-fx reads its pixels back for the board position): lossless + exact, RGBA bit-identical (no gamma chunk)
    s8 = open(os.path.join(TREE, 'js/s8-art-data.js'), encoding='utf8').read()
    m = re.search(r'WATER_MASK = "data:image/png;base64,([A-Za-z0-9+/=]+)"', s8)
    raw = base64.b64decode(m.group(1)) if m else open(os.path.join(OUT, 'masks', 'water-layout.png'), 'rb').read()
    im = Image.open(io.BytesIO(raw)); im.load(); open(os.path.join(OUT, 'masks', 'water-layout.png'), 'wb').write(raw)
    dst = os.path.join(OUT, 'masks', 'water-layout.webp'); im.save(dst, 'WEBP', lossless=True, method=6, quality=100, exact=True)
    import numpy as np
    assert (np.array(Image.open(dst).convert('RGBA')) == np.array(im.convert('RGBA'))).all(), 'layout mask not exact'
    manifest.append({'src': 'js/s8-art-data.js:WATER_MASK', 'out': 'art-b1/masks/water-layout.webp', 'class': 'mask', 'k': 1, 'frames': 1, 'srcBytes': len(raw), 'outBytes': os.path.getsize(dst),
                     'srcDims': list(im.size), 'outDims': list(im.size), 'mode': 'lossless exact (RGBA bit-identical)'})

if not RIG_ONLY: bulk()
json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
tot = {}
for m in manifest: tot.setdefault(m['class'], [0, 0]); tot[m['class']][0] += m['srcBytes']; tot[m['class']][1] += m['outBytes']
print(len(manifest), 'files', {k: (round(a / 1e6, 2), round(b / 1e6, 3)) for k, (a, b) in tot.items()})
for m in sorted(manifest, key=lambda m: -m['outBytes'])[:30]: print(f"{m['outBytes']:>8} {m['srcBytes']:>8} {m['outDims']} {m['out']}")

# ---- rig PHONE page (portrait phone, look N): the same 2048 x 1152 page and the same alpha everywhere (cannon-rig.js reads the gun alpha back for the
# gun pixel mask that cannon.js lays the phone bastion out with), RGB kept ONLY in the regions the impact skeleton draws (the splash / spray / hit / core
# flashes on the board: the only rig art a portrait phone draws while its gun stays hidden); every other region's RGB is flattened to its mean colour.
# cannon-rig.js swaps in the full page (art-b1/kit/...) before any gun is drawn (desktop / landscape layout, or a phone bastion that is not hidden).
def rig_phone():
    import numpy as np
    s = open(os.path.join(TREE, 'js/rig-data.js'), encoding='utf8').read(); j = json.loads(s[s.index('{'):s.rindex('}') + 1])
    imp = j['skeletons']['impact']; imp = json.loads(imp) if isinstance(imp, str) else imp
    keep = set()
    for sk in (imp['skins'] if isinstance(imp['skins'], list) else [imp['skins']]):
        for slot in sk['attachments'].values():
            for a, at in slot.items(): keep.add(at.get('path') or at.get('name') or a)
    regions = {}; name = None
    for line in j['atlas'].split('\n'):
        if line.startswith('bounds:') and name: regions[name] = [int(v) for v in line[7:].split(',')]
        elif line and ':' not in line and not line.endswith('.png'): name = line.strip()
    src = 'art/s13/rig/swoob_rig_v2_s13.png'; im = Image.open(os.path.join(TREE, src)).convert('RGBA'); A = np.array(im)
    flat = np.zeros(A.shape[:2], bool)
    for n, (x, y, w, h) in regions.items():
        if n not in keep: flat[y:y + h, x:x + w] = True
    for n, (x, y, w, h) in regions.items():   # a kept region is never flattened, even where a neighbour's box touches it
        if n in keep: flat[y:y + h, x:x + w] = False
    alpha_keep = set()   # carriage + barrel regions of the three guns: cannon-rig.js draws GUN_SLOTS (carriage, barrel) offscreen and reads their alpha back
    for g in ('cannon_bl', 'cannon_br', 'cannon_phone'):
        d = j['skeletons'][g]; d = json.loads(d) if isinstance(d, str) else d
        for sk in (d['skins'] if isinstance(d['skins'], list) else [d['skins']]):
            for slot in ('carriage', 'barrel'):
                for a, at in sk['attachments'].get(slot, {}).items(): alpha_keep.add(at.get('path') or at.get('name') or a)
    gone = np.zeros(A.shape[:2], bool)
    for n, (x, y, w, h) in regions.items():
        if n not in keep and n not in alpha_keep: gone[y:y + h, x:x + w] = True
    for n, (x, y, w, h) in regions.items():
        if n in keep or n in alpha_keep: gone[y:y + h, x:x + w] = False
    rgb = A[..., :3]; m = flat & (A[..., 3] > 0)
    rgb[flat] = rgb[m].mean(axis=0).astype(np.uint8) if m.any() else 128
    A[gone] = 0   # neither drawn nor read back on a portrait phone (bastion, base patch, shadow, occluder, muzzle flashes)
    print('alpha kept (read back):', sorted(alpha_keep))
    dst_rel = 'art-b1/phone/art/s13/rig/swoob_rig_v2_s13.webp'; dst = os.path.join(TREE, dst_rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.fromarray(A, 'RGBA').save(dst, 'WEBP', quality=RIG_Q, alpha_quality=100, method=6, exact=False)
    manifest.append({'src': src, 'out': dst_rel, 'class': 'phone', 'k': 1, 'frames': 1, 'srcBytes': os.path.getsize(os.path.join(TREE, src)), 'outBytes': os.path.getsize(dst),
                     'srcDims': list(im.size), 'outDims': list(im.size), 'mode': 'rgba q%d+alpha100, RGB kept in %s; alpha only in %s; rest transparent' % (RIG_Q, ','.join(sorted(keep)), ','.join(sorted(alpha_keep)))})
    print('rig phone page', os.path.getsize(dst), 'kept', sorted(keep))
rig_phone()
json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
