"""build-skins.py -- assemble assets/skins/<who>/ for the Blender (Claude-app) session.

    python tools/build-skins.py

Per character: the approved 256 front sprite (canon), the fal turnaround keyed and sliced into
front / left / back at native res + 512 upscales (right = mirror of left: the fourth generated
view came back as a second back view for all three, and the board's light is from below so a
mirror is symmetric), a contact sheet, a material card (measured palette + emission hexes) and
material.json. Written 2026-09-05; see assets/skins/README-SKINS.md.
"""
import os, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
from keygreen import key

ROOT = 'assets/skins'
GEN = 'output/skins-gen'

CAST = {
    'thief': {
        'name': 'THE LITTLE THIEF', 'role': 'player (walks the lanes)',
        'front': 'output/template-v7/sprites/hero_thief.png',
        'material': {
            'cloak_mid': '#b06030', 'cloak_light': '#c07040', 'cloak_shadow': '#a05020',
            'face_void': '#0a0a0f', 'visor_emissive': '#40e0e0', 'visor_bloom': '#a0f0f0',
            'roughness': 0.9, 'specular': 0.1, 'emission_strength': 4.0,
        },
    },
    'warden': {
        'name': 'THE OBSIDIAN WARDEN', 'role': 'Buster / hunter (walks the lanes toward the player)',
        'front': 'output/template-v6/sprites/buster_warden.png',
        'material': {
            'glass_mid': '#202020', 'glass_reflection': '#201028', 'glass_shadow': '#0a0a0a',
            'hood_void': '#050508', 'visor_emissive': '#ff3030', 'visor_bloom': '#ff8060',
            'roughness': 0.45, 'specular': 0.3, 'emission_strength': 5.0,
        },
    },
    'ghost': {
        'name': 'THE GHOSTS (four colours, one mesh)', 'role': 'monsters (fly) — no engine entity yet',
        'front': 'output/template-v4/sprites/mon_cyan.png',
        'fronts': {'cyan': 'output/template-v4/sprites/mon_cyan.png', 'violet': 'output/template-v4/sprites/mon_violet.png',
                   'pink': 'output/template-v4/sprites/mon_pink.png', 'white': 'output/template-v4/sprites/mon_white.png'},
        'material': {
            'cyan': {'body_mid': '#60a0a0', 'body_shadow': '#408080', 'inner_hem_emissive': '#b0f0e0'},
            'violet': {'body_mid': '#907090', 'body_shadow': '#706070', 'inner_hem_emissive': '#d0b0f0'},
            'pink': {'body_mid': '#b07080', 'body_shadow': '#703040', 'inner_hem_emissive': '#ffb0c0'},
            'white': {'body_mid': '#a09090', 'body_shadow': '#908080', 'inner_hem_emissive': '#fff0d0'},
            'eye_white': '#f0ece0', 'pupil': '#202020',
            'roughness': 0.9, 'specular': 0.1, 'emission_strength': 1.5,
        },
    },
}


def slice_views(who):
    raw = f'{GEN}/{who}-turnaround-raw.png'
    keyed = f'{GEN}/{who}-turnaround-keyed.png'
    rep = key(raw, keyed)
    a = np.asarray(Image.open(keyed).convert('RGBA'))
    solid = a[..., 3] > 128
    lab, n = ndimage.label(solid)
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    comps = [(i + 1, s) for i, s in enumerate(sizes) if s > 0.002 * solid.size]
    cx = {i: ndimage.center_of_mass(solid, lab, i)[1] for i, _ in comps}
    order = sorted(cx, key=lambda i: cx[i])
    # merge components whose centroid x is within 8 % of the width (a bloom that keyed apart)
    W = a.shape[1]
    groups = []
    for i in order:
        if groups and abs(cx[i] - cx[groups[-1][0]]) < 0.08 * W:
            groups[-1].append(i)
        else:
            groups.append([i])
    names = ['front', 'left', 'back', 'back2']
    out = {}
    for nm, g in zip(names, groups):
        m = np.isin(lab, g)
        m = ndimage.binary_dilation(m, iterations=6)
        c = a.copy(); c[..., 3] = np.where(m, c[..., 3], 0)
        ys, xs = np.where(c[..., 3] > 8)
        x0, y0, x1, y1 = xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5
        out[nm] = Image.fromarray(c, 'RGBA').crop((max(0, x0), max(0, y0), x1, y1))
    return out, rep, len(groups)


def upscale(im, side):
    f = np.asarray(im).astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA')
    s = side / max(pre.size)
    pre = pre.resize((round(pre.size[0] * s), round(pre.size[1] * s)), Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
    un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
    return Image.fromarray(np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8), 'RGBA')


def card(who, spec, path):
    mat = spec['material']
    rows = []
    def flat(d, prefix=''):
        for k, v in d.items():
            if isinstance(v, dict): flat(v, k + '.')
            elif isinstance(v, str) and v.startswith('#'): rows.append((prefix + k, v))
    flat(mat)
    W, H = 720, 60 + 44 * len(rows)
    im = Image.new('RGB', (W, H), (40, 36, 44)); d = ImageDraw.Draw(im)
    try: font = ImageFont.truetype('arial.ttf', 20)
    except Exception: font = ImageFont.load_default()
    d.text((16, 14), f'{spec["name"]} — material card (flat colours, NO image textures)', fill=(230, 225, 235), font=font)
    for i, (k, v) in enumerate(rows):
        y = 56 + 44 * i
        d.rectangle((16, y, 96, y + 34), fill=v, outline=(200, 200, 200))
        d.text((110, y + 6), f'{k}   {v}', fill=(230, 225, 235), font=font)
    im.save(path)


def main():
    summary = {}
    for who, spec in CAST.items():
        d = f'{ROOT}/{who}'; os.makedirs(f'{d}/views', exist_ok=True)
        Image.open(spec['front']).save(f'{d}/front_approved_256.png')
        if 'fronts' in spec:
            for c, p in spec['fronts'].items(): Image.open(p).save(f'{d}/front_{c}_256.png')
        views, rep, ng = slice_views(who)
        views['right'] = views['left'].transpose(Image.FLIP_LEFT_RIGHT)
        Image.open(f'{GEN}/{who}-turnaround-raw.png').save(f'{d}/turnaround_raw_1024.png')
        sizes = {}
        for nm in ['front', 'left', 'back', 'right']:
            v = views[nm]
            v.save(f'{d}/views/{nm}_native.png')
            upscale(v, 512).save(f'{d}/views/{nm}_512.png')
            sizes[nm] = v.size
        # contact sheet: approved front + 4 views at 256 each on dark
        sheet = Image.new('RGB', (256 * 5, 256), (60, 56, 64))
        cells = [Image.open(spec['front']).convert('RGBA')] + [upscale(views[n], 230) for n in ['front', 'left', 'back', 'right']]
        for i, c in enumerate(cells):
            sheet.paste(c, (256 * i + (256 - c.size[0]) // 2, (256 - c.size[1]) // 2), c)
        sheet.save(f'{d}/views_contact.png')
        card(who, spec, f'{d}/material_card.png')
        json.dump({'name': spec['name'], 'role': spec['role'], 'canon_front': spec['front'],
                   'material': spec['material'], 'views_native_px': sizes,
                   'right_is_mirror_of_left': True, 'turnaround_components_found': ng,
                   'key_green_dominant_band_px': rep['green_dominant_band_px']},
                  open(f'{d}/material.json', 'w'), indent=2)
        summary[who] = {'views': sizes, 'components': ng, 'band': rep['green_dominant_band_px']}
    print(json.dumps(summary, indent=1))


if __name__ == '__main__':
    main()
