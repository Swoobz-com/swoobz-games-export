"""Compose the pose boards from the 16x renders (premultiplied box average): game size (1x), 4x nearest (from 1x),
4x clean (box 4), on the board's dark ground (#612c41, the lane shadow stone) and on mid-grey (#808080), plus a
black-fill silhouette row. Old-vs-new at rest from the live sheets. usage: python compose_boards.py <renderDir>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
GAME = ROOT.parents[2]           # swoobah-man/
RD = Path(sys.argv[1])
OUT = ROOT / 'boards'
OUT.mkdir(exist_ok=True)
DARK = (0x61, 0x2c, 0x41)
GREY = (0x80, 0x80, 0x80)
PAPER = (24, 20, 26)
INK = (235, 228, 232)
VIEWN = {'F': 'front', 'S': 'side', 'B': 'back'}
try:
    FONT = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 13)
    FONTS = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 9)
    FONTB = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 16)
except OSError:
    FONT = FONTS = FONTB = ImageFont.load_default()


def load(p):
    return np.array(Image.open(p).convert('RGBA')).astype(np.float64) / 255.0


def box(a, f):
    h, w = a.shape[0] // f, a.shape[1] // f
    p = a[:h * f, :w * f, :3] * a[:h * f, :w * f, 3:4]
    P = p.reshape(h, f, w, f, 3).mean((1, 3))
    A = a[:h * f, :w * f, 3].reshape(h, f, w, f).mean((1, 3))
    rgb = np.where(A[..., None] > 1e-6, P / np.maximum(A[..., None], 1e-6), 0)
    return np.dstack([np.clip(rgb, 0, 1), A])


def over(rgba, bg):
    return rgba[..., :3] * rgba[..., 3:4] + np.array(bg, float) / 255 * (1 - rgba[..., 3:4])


def sil(rgba, bg):
    z = np.zeros_like(rgba)
    z[..., 3] = rgba[..., 3]
    return over(z, bg)


def nn(img, f):
    return np.repeat(np.repeat(img, f, 0), f, 1)


def to8(x):
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


def cells_for(rig, view, flip=False):
    man = json.loads((ROOT / rig / 'poses.json').read_text())
    out = []
    for m in man:
        if view not in m['views']:
            continue
        if rig == 'cyan' and m['action'] == 'setup':
            continue
        p = RD / rig / f"{m['anim']}__{view}__full.png"
        hi = load(p)
        if flip:
            hi = hi[:, ::-1]
        out.append((m, hi))
    return out


def band_layout(cells):
    bands, cur, act = [], [], None
    for m, hi in cells:
        if m['action'] != act and cur:
            bands.append((act, cur)); cur = []
        act = m['action']; cur.append((m, hi))
    if cur:
        bands.append((act, cur))
    return bands


def text(draw, xy, s, font=FONT, fill=INK):
    draw.text(xy, s, font=font, fill=fill)


def make_board(rig, view, mode, flip=False, title=''):
    """mode: '1x' | '4x-nearest' | '4x-clean'. Rows per pose: dark, grey, silhouette(on grey)."""
    cells = cells_for(rig, view, flip)
    bands = band_layout(cells)
    f = 1 if mode == '1x' else 4
    h1, w1 = cells[0][1].shape[0] // 16, cells[0][1].shape[1] // 16
    cw, ch = w1 * f, h1 * f
    gap = 2 if mode == '1x' else 6
    lab = 13 if mode == '1x' else 20
    bandlab = 16 if mode == '1x' else 24
    ncols = max(len(c) for _, c in bands)
    rows = ['dark', 'grey', 'sil']
    W = 70 + ncols * (cw + gap)
    Hb = bandlab + lab + len(rows) * (ch + gap) + 10
    Ht = 34 + len(bands) * Hb
    board = Image.new('RGB', (W, Ht), PAPER)
    d = ImageDraw.Draw(board)
    text(d, (8, 6), title, FONTB)
    y = 34
    for act, cs in bands:
        text(d, (8, y), act, FONT if mode != '1x' else FONTS)
        for ri, rn in enumerate(rows):
            text(d, (8, y + bandlab + lab + ri * (ch + gap) + ch // 2 - 6), {'dark': 'dark', 'grey': 'grey', 'sil': 'silh.'}[rn], FONTS)
        for ci, (m, hi) in enumerate(cs):
            x = 70 + ci * (cw + gap)
            one = box(hi, 16)
            if mode == '4x-clean':
                src = box(hi, 4)
            for ri, rn in enumerate(rows):
                if mode == '4x-clean':
                    img = over(src, DARK) if rn == 'dark' else over(src, GREY) if rn == 'grey' else nn(sil(one, GREY), 4)
                else:
                    img = over(one, DARK) if rn == 'dark' else over(one, GREY) if rn == 'grey' else sil(one, GREY)
                    if f > 1:
                        img = nn(img, f)
                board.paste(Image.fromarray(to8(img)), (x, y + bandlab + lab + ri * (ch + gap)))
            if rig == 'cyan':   # outline of the 60x56 contract cell (renders carry 6 px headroom above it)
                for ri in range(len(rows)):
                    yy = y + bandlab + lab + ri * (ch + gap) + 6 * f
                    d.rectangle([x, yy, x + cw - 1, yy + 56 * f - 1], outline=(255, 214, 0) if mode != '1x' else (170, 150, 40))
            lbl = m['label'] if mode != '1x' else m['pose']
            text(d, (x, y + bandlab), lbl, FONTS if mode == '1x' else FONT)
        y += Hb
    return board


def live_thief(dirn, size_h, cell_w, cell_h, root_x, root_y):
    """live walk sheet frame 0 scaled so its alpha>128 figure is size_h px tall, bottom on root_y, centred on root_x."""
    im = Image.open(GAME / 'assets' / 'player' / f'walk_{dirn}.png').convert('RGBA')
    fr = np.array(im)[:128, :128].astype(np.float64) / 255
    a = fr[..., 3]
    ys, xs = np.nonzero(a > 0.5)
    y0, y1 = ys.min(), ys.max() + 1
    s = size_h / (y1 - y0)
    pm = fr.copy(); pm[..., :3] *= pm[..., 3:4]
    big = Image.fromarray(to8(pm)).resize((max(1, round(128 * s)), max(1, round(128 * s))), Image.BOX)
    b = np.array(big).astype(np.float64) / 255
    rgb = np.where(b[..., 3:4] > 1e-6, b[..., :3] / np.maximum(b[..., 3:4], 1e-6), 0)
    b = np.dstack([rgb, b[..., 3]])
    cx = (xs.min() + xs.max() + 1) / 2 * s
    ox, oy = int(round(root_x - cx)), int(round(root_y - y1 * s))
    canvas = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
    canvas.paste(Image.fromarray(to8(b)), (ox, oy))
    return np.array(canvas).astype(np.float64) / 255


def old_vs_new():
    """rows: thief D/L/U and cyan front/side/back. cols: live 4x-nearest | new rest 4x-nearest | new rest 4x-clean, + 1x strip."""
    tiles = []
    # thief: live walk frame 0 (45 px) | plate setup | idle I1
    for v, dirn in (('F', 'D'), ('S', 'L'), ('B', 'U')):
        for f in (1, 4):
            pass
        live1 = live_thief(dirn, 45, 56, 58, 28, 54)
        live4 = live_thief(dirn, 180, 224, 232, 112, 216)
        setup = load(RD / 'thief' / f'setup__{v}__full.png')
        i1 = load(RD / 'thief' / f'idle.I1__{v}__full.png')
        tiles.append(('thief', v, dirn, live1, live4, setup, i1))
    for v, sheet in (('F', 'idle-front'), ('S', 'idle-side'), ('B', 'idle-back')):
        sh = np.array(Image.open(GAME / 'assets' / 'cast-s41' / 'cyan' / f'{sheet}.png').convert('RGBA')).astype(np.float64) / 255
        cell = sh[:112, :120]
        live1 = box(cell, 2)
        live4 = np.array(Image.fromarray(to8(np.dstack([cell[..., :3] * cell[..., 3:4], cell[..., 3]]))).resize((240, 224), Image.BICUBIC)).astype(np.float64) / 255
        live4 = np.dstack([np.where(live4[..., 3:4] > 1e-6, live4[..., :3] / np.maximum(live4[..., 3:4], 1e-6), 0).clip(0, 1), live4[..., 3]])
        s46 = load(RD / 'cyan' / f's46idle.f0__{v}__full.png')[6 * 16:]    # crop the headroom: contract cell only
        c1 = load(RD / 'cyan' / f'idle.C1__{v}__full.png')[6 * 16:]
        tiles.append(('cyan', v, sheet, live1, live4, s46, c1))
    colw = [240, 240, 240, 240, 240]
    W = 150 + sum(colw) + 5 * 8
    rowh = 232 + 26
    Ht = 60 + len(tiles) * rowh + 40
    board = Image.new('RGB', (W, Ht), PAPER)
    d = ImageDraw.Draw(board)
    text(d, (8, 6), 'OLD vs NEW at rest (4x; dark ground #612c41). Old = the live sheet frame 0; new = the key-pose rig.', FONTB)
    heads = ['OLD live 4x-nearest', 'OLD live 4x (resampled)', 'NEW rest 4x-nearest', 'NEW rest 4x-clean', 'NEW 1x strip (old|new, dark|grey)']
    x = 150
    for hname, cwid in zip(heads, colw):
        text(d, (x, 36), hname, FONTS); x += cwid + 8
    y = 60
    for rig, v, src, live1, live4, ref, new in tiles:
        newhi = new
        n1 = box(newhi, 16)
        n4 = box(newhi, 4)
        lab = f"{rig} {VIEWN[v]}\n live: {src}\n new: {'idle I1' if rig=='thief' else 'idle C1'}"
        text(d, (8, y + 60), lab, FONT)
        imgs = [nn(over(live1, DARK), 4), over(live4, DARK), nn(over(n1, DARK), 4), over(n4, DARK)]
        x = 150
        for im in imgs:
            board.paste(Image.fromarray(to8(im)), (x, y)); x += 240 + 8
        strip = np.concatenate([over(live1, DARK), over(n1, DARK), over(live1, GREY), over(n1, GREY)], 1)
        board.paste(Image.fromarray(to8(strip)), (x, y))
        # the rig's setup/S46 reference, small, under the strip
        r1 = box(ref, 16)
        board.paste(Image.fromarray(to8(np.concatenate([over(r1, DARK), over(r1, GREY)], 1))), (x, y + 70))
        text(d, (x, y + 130), 'new rig at plate setup (neutral rest), dark | grey' if rig == 'thief' else 'S46 idle f0 (approved rig, not live), dark | grey', FONTS)
        y += rowh
    board.save(OUT / 'old-vs-new-rest.png')


def celebrate_strip():
    seq = {'E=D': [('K1', 'F'), ('spin', 'S'), ('spin', 'B'), ('K2', 'B'), ('spin', 'S*'), ('K3', 'F')],
           'E=L': [('K1', 'S'), ('spin', 'S'), ('spin', 'B'), ('K2', 'B'), ('spin', 'S*'), ('K3', 'F')],
           'E=U': [('K1', 'B'), ('spin', 'B'), ('K2', 'B'), ('spin', 'S*'), ('K3', 'F')]}
    cw, ch, gap = 224, 232, 6
    W = 80 + 6 * (cw + gap)
    board = Image.new('RGB', (W, 40 + 3 * (ch * 2 + 40)), PAPER)
    d = ImageDraw.Draw(board)
    text(d, (8, 6), 'THIEF celebrate by entry facing (view schedule A2.8; S* = side mirrored = game R); 4x clean, dark | grey', FONTB)
    y = 40
    for e, cells in seq.items():
        text(d, (8, y + ch // 2), e, FONT)
        for i, (p, v) in enumerate(cells):
            hi = load(RD / 'thief' / f"celebrate.{p}__{v.rstrip('*')}__full.png")
            if v.endswith('*'):
                hi = hi[:, ::-1]
            c4 = box(hi, 4)
            x = 80 + i * (cw + gap)
            board.paste(Image.fromarray(to8(over(c4, DARK))), (x, y + 18))
            board.paste(Image.fromarray(to8(over(c4, GREY))), (x, y + 18 + ch))
            text(d, (x, y), f"{p} ({VIEWN[v.rstrip('*')]}{' mirrored' if v.endswith('*') else ''})", FONT)
        y += ch * 2 + 40
    board.save(OUT / 'thief-celebrate-by-entry-4x.png')


def main():
    index = []
    for rig in ('thief', 'cyan'):
        for v in 'FSB':
            for mode in ('1x', '4x-nearest', '4x-clean'):
                t = f"{rig.upper()} {VIEWN[v]}{' (authored facing screen-left = game L)' if (rig=='thief' and v=='S') else ' (native screen-right = game R)' if (rig=='cyan' and v=='S') else ''} - {mode} - rows: dark ground / mid-grey / black silhouette"
                b = make_board(rig, v, mode, title=t)
                fn = f'{rig}-{VIEWN[v]}-{mode}.png'
                b.save(OUT / fn); index.append(fn)
        for mode in ('1x', '4x-clean'):
            b = make_board(rig, 'S', mode, flip=True, title=f"{rig.upper()} side MIRRORED ({'game R' if rig=='thief' else 'game L'}) - {mode}")
            fn = f'{rig}-side-mirrored-{mode}.png'
            b.save(OUT / fn); index.append(fn)
    celebrate_strip()
    old_vs_new()
    (OUT / 'index.json').write_text(json.dumps(index, indent=1))
    print('boards', len(index))


if __name__ == '__main__':
    main()
