"""GUILD WAR MAP - compositor. Camera in post over the H3 Max ambient map clip; six war banners
(guild name rendered locally so spelling never depends on a model) slam onto six islands; red ink rings;
end card. Usage: python render.py [--preview] [--out file.mp4]"""
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import subprocess

W, H, FPS = 1920, 1080, 25
SW, SH = 1344, 768            # source clip
SRC_FPS, SRC_N = 24, 243
LOOP = 9.5                    # seconds of source used per cycle, 1 s crossfade at the seam
FONT = "fonts/Anton-Regular.ttf"
RED = (200, 24, 42)
CREAM = (236, 226, 200)
PREVIEW = "--preview" in sys.argv
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "GUILD-WAR-MAP-visual.mp4"

# ---- islands (clip coords) + guilds, in drop order
GUILDS = [
    ("MOONCAT|BETS",        (470, 600), 3.5),
    ("ROBIN|BOOKIES",       (640, 445), 6.0),
    ("WHITE|LOTUS",         (720, 252), 8.5),
    ("NS|BROOKLYN",         (1180, 350), 11.0),
    ("MIKE|CANT|MISS",      (930, 590), 13.5),
    ("SUITED|APES|SOCIETY", (300, 335), 16.0),
]
CITADEL = (370, 150)
BIG_RING_T = 17.6
MAP_END = 22.6        # fade to black finished at CARD_T
CARD_T = 23.0
CARD_LINES = [("WHICH GUILD", 23.4), ("WILL CONQUER", 24.4), ("THE WORLD?", 25.4)]
TOTAL = 31.0

# ---- camera keys: (t, cx, cy, zoom) in clip coords
CAM = [
    (0.0, 672, 384, 1.00),
    (3.5, 500, 540, 1.55),
    (6.0, 650, 420, 1.55),
    (8.5, 760, 250, 1.55),
    (11.0, 1100, 340, 1.55),
    (13.5, 930, 540, 1.55),
    (16.0, 330, 330, 1.55),
    (20.5, 672, 384, 1.00),
    (23.0, 672, 384, 1.00),
]


def smooth(p):
    return p * p * (3 - 2 * p)


def cam_at(t):
    for i in range(len(CAM) - 1):
        t0, x0, y0, z0 = CAM[i]
        t1, x1, y1, z1 = CAM[i + 1]
        if t0 <= t <= t1:
            p = smooth((t - t0) / (t1 - t0)) if t1 > t0 else 1
            return x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, z0 + (z1 - z0) * p
    return CAM[-1][1:]


# ---- banner plate + text
plate = Image.open("plates/banner-alpha.png").convert("RGBA")   # 440x1849, spike at bottom centre


def make_banner(label):
    b = plate.copy()
    cloth = Image.new("RGBA", b.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(cloth)
    lines = label.split("|")
    x0, x1, y0, y1 = 48, 392, 250, 1170
    size = 260
    while size > 40:
        f = ImageFont.truetype(FONT, size)
        bbs = [d.textbbox((0, 0), s, font=f) for s in lines]
        ws = [bb[2] - bb[0] for bb in bbs]
        hs = [bb[3] - bb[1] for bb in bbs]
        if max(ws) <= (x1 - x0) and sum(hs) * 1.18 <= (y1 - y0):
            break
        size -= 4
    total_h = sum(hs) * 1.18
    y = y0 + ((y1 - y0) - total_h) / 2
    for s, bb, w_, h_ in zip(lines, bbs, ws, hs):
        d.text(((x0 + x1) / 2 - w_ / 2 - bb[0], y - bb[1]), s, font=f, fill=(22, 16, 14, 255))
        y += h_ * 1.18
    bleed = cloth.filter(ImageFilter.GaussianBlur(3))
    bleed = Image.fromarray((np.asarray(bleed) * np.array([1, 1, 1, 0.55])).astype(np.uint8))
    seal = Image.new("RGBA", b.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(seal)
    cx, cy, r = 220, 1235, 34
    sd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(190, 30, 40, 235), width=6)
    sd.ellipse((cx - r + 12, cy - r + 12, cx + r - 12, cy + r - 12), fill=(190, 30, 40, 220))
    pa = np.asarray(b).astype(np.float32)
    for layer in (bleed, cloth, seal):
        la = np.asarray(layer).astype(np.float32).copy()
        la[..., 3] *= pa[..., 3] / 255.0
        b.alpha_composite(Image.fromarray(la.astype(np.uint8)))
    return b


BANNERS = [make_banner(g[0]) for g in GUILDS]
BANNER_H_CLIP = 235   # banner height in clip px (spike to finial)


def src_frame(t):
    base = t % LOOP
    fa = min(SRC_N - 1, int(round(base * SRC_FPS)))
    A = Image.open(f"frames-src/f{fa:04d}.png").convert("RGB")
    if base > LOOP - 1.0:
        k = base - (LOOP - 1.0)
        fb = min(SRC_N - 1, int(round(k * SRC_FPS)))
        B = Image.open(f"frames-src/f{fb:04d}.png").convert("RGB")
        A = Image.blend(A, B, k)
    return A


rng = random.Random(7)
SPARKS = [(rng.random(), rng.random(), rng.uniform(0.4, 1.6), rng.uniform(0, 6.28), rng.uniform(1.5, 3.5)) for _ in range(140)]


def draw_sparks(img, t, alpha=1.0):
    d = ImageDraw.Draw(img, "RGBA")
    for x, y, spd, ph, r in SPARKS:
        yy = (y - t * 0.03 * spd) % 1.0
        xx = (x + 0.02 * math.sin(t * spd + ph)) % 1.0
        a = int(255 * alpha * (0.5 + 0.5 * math.sin(t * 3 * spd + ph)))
        X, Y = xx * W, yy * H
        d.ellipse((X - r, Y - r, X + r, Y + r), fill=(255, 120, 50, a))


def ring(img, cx, cy, r, width, alpha, color=RED):
    if alpha <= 0 or r <= 0:
        return
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - r, cy - r * 0.62, cx + r, cy + r * 0.62), outline=color + (int(255 * alpha),), width=max(1, int(width)))
    layer = layer.filter(ImageFilter.GaussianBlur(1.2))
    img.alpha_composite(layer)


def splat(img, cx, cy, r, alpha):
    if alpha <= 0 or r <= 1:
        return
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - r, cy - r * 0.45, cx + r, cy + r * 0.45), fill=(15, 10, 10, int(200 * alpha)))
    for k in range(8):
        a = k * 0.785 + 0.3
        rr = r * (0.9 + 0.35 * ((k * 37) % 10) / 10)
        px, py = cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.45
        d.ellipse((px - r * 0.12, py - r * 0.08, px + r * 0.12, py + r * 0.08), fill=(15, 10, 10, int(160 * alpha)))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.08 + 1))
    img.alpha_composite(layer)


def to_screen(p, cam):
    cx, cy, z = cam
    cw, ch = SW / z, SH / z
    ox = min(max(cx - cw / 2, 0), SW - cw)
    oy = min(max(cy - ch / 2, 0), SH - ch)
    s = W / cw
    return (p[0] - ox) * s, (p[1] - oy) * s, s, (ox, oy, cw, ch)


def paste_alpha(dst, src, X, Y):
    """alpha-composite src onto dst at (X,Y), clipping at the edges."""
    layer = Image.new("RGBA", dst.size, (0, 0, 0, 0))
    layer.paste(src, (int(X), int(Y)), src)
    dst.alpha_composite(layer)


def render_map_frame(t):
    cam = cam_at(t)
    shk = 0.0
    for _, _, T in GUILDS:
        if 0 <= t - T < 0.5:
            shk = max(shk, 16 * (1 - (t - T) / 0.5) ** 2)
    if 0 <= t - BIG_RING_T < 0.6:
        shk = max(shk, 22 * (1 - (t - BIG_RING_T) / 0.6) ** 2)
    jx = shk * math.sin(t * 97.0)
    jy = shk * math.cos(t * 83.0)
    cam = (cam[0] + jx / 1.43, cam[1] + jy / 1.43, cam[2])
    _, _, s, (ox, oy, cw, ch) = to_screen((0, 0), cam)
    src = src_frame(t).crop((int(ox), int(oy), int(ox + cw), int(oy + ch))).resize((W, H), Image.LANCZOS).convert("RGBA")
    order = sorted(range(len(GUILDS)), key=lambda i: GUILDS[i][1][1])
    for i in order:
        label, pos, T = GUILDS[i]
        t0 = T - 0.6
        if t < t0:
            continue
        sx, sy, s, _ = to_screen(pos, cam)
        bh = BANNER_H_CLIP * s
        b = BANNERS[i]
        if t < T:
            p = (t - t0) / 0.6
            q = p * p
            scale = 1 + 1.3 * (1 - q)
            yoff = -1100 * (1 - q)
            alpha = min(1, p * 2.5)
            rot = -6 * (1 - q)
        else:
            u = t - T
            scale = 1 + 0.12 * math.exp(-u * 9) * math.sin(u * 40) if u < 0.45 else 1
            yoff = 0
            alpha = 1
            rot = 1.6 * math.sin(u * 2.6) * (1 if u > 0.4 else u / 0.4)
        h = int(bh * scale)
        w = int(b.width * h / b.height)
        if h < 8:
            continue
        bb = b.resize((w, h), Image.LANCZOS)
        if T <= t < T + 0.12:
            bb = ImageEnhance.Brightness(bb).enhance(1.5)
        bb = bb.rotate(rot, resample=Image.BICUBIC, expand=True, center=(w / 2, h))
        sa = np.asarray(bb)[..., 3:4]
        shadow = Image.fromarray(np.concatenate([np.zeros_like(sa).repeat(3, -1), (sa * 0.55).astype(np.uint8)], -1))
        shadow = shadow.filter(ImageFilter.GaussianBlur(6))
        X = sx - bb.width / 2
        Y = sy + yoff - bb.height + 6
        paste_alpha(src, shadow, X + 14 * s / 1.43, Y + 6 * s / 1.43)
        if alpha < 1:
            bb = Image.fromarray((np.asarray(bb) * np.array([1, 1, 1, alpha])).astype(np.uint8))
        paste_alpha(src, bb, X, Y)
        if t >= T:
            u = t - T
            splat(src, sx, sy, 90 * s / 1.43 * min(1, u / 0.25), max(0, 1 - u / 1.1))
            ring(src, sx, sy, 260 * s / 1.43 * (u / 0.7), 7 * (1 - u / 0.7) + 1, max(0, 1 - u / 0.7))
            ring(src, sx, sy, 260 * s / 1.43 * max(0, (u - 0.18) / 0.7), 4 * (1 - (u - 0.18) / 0.7) + 1, max(0, 1 - (u - 0.18) / 0.7) * 0.7)
    if t >= BIG_RING_T:
        u = t - BIG_RING_T
        cx, cy, s, _ = to_screen(CITADEL, cam)
        for k in range(3):
            uu = u - k * 0.3
            if uu > 0:
                ring(src, cx, cy, 1500 * s / 1.43 * (uu / 1.6), 10 * (1 - uu / 1.6) + 1, max(0, 1 - uu / 1.6) * 0.9)
    draw_sparks(src, t, 0.55)
    f = 1.0
    if t < 1.2:
        f = t / 1.2
    if t > MAP_END:
        f = max(0, 1 - (t - MAP_END) / (CARD_T - MAP_END))
    out = src.convert("RGB")
    if f < 1:
        out = ImageEnhance.Brightness(out).enhance(f)
    return out


GLOW = None


def card_bg():
    global GLOW
    if GLOW is None:
        g = Image.new("RGB", (W, H), (6, 4, 5))
        d = ImageDraw.Draw(g)
        for k in range(40, 0, -1):
            r = k * 26
            a = int(70 * (1 - k / 40) ** 1.5)
            d.ellipse((W / 2 - r, H / 2 - r * 0.7, W / 2 + r, H / 2 + r * 0.7), fill=(60 + a, 8, 14))
        GLOW = g.filter(ImageFilter.GaussianBlur(40))
    return GLOW.copy()


CFONT = ImageFont.truetype(FONT, 190)


def render_card_frame(t):
    img = card_bg().convert("RGBA")
    u = t - CARD_T
    for k in range(6):
        rr = ((u * 140 + k * 130) % 780)
        ring(img, W / 2, H / 2, rr, 3, 0.35 * (1 - rr / 780), (150, 20, 30))
    shk = 0
    y = H / 2 - 1.5 * 230 + 30
    for line, T in CARD_LINES:
        if t >= T - 0.02:
            v = t - T
            sc = 1 + 0.9 * max(0, 1 - v / 0.22) ** 2 if v < 0.22 else 1
            if v < 0.5:
                shk = max(shk, 18 * (1 - v / 0.5) ** 2)
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ld = ImageDraw.Draw(layer)
            bb = ld.textbbox((0, 0), line, font=CFONT)
            tw = bb[2] - bb[0]
            ld.text((W / 2 - tw / 2 - bb[0], y - bb[1]), line, font=CFONT, fill=CREAM + (255,))
            if sc != 1:
                nw, nh = int(W * sc), int(H * sc)
                layer = layer.resize((nw, nh), Image.BILINEAR).crop(((nw - W) // 2, (nh - H) // 2, (nw - W) // 2 + W, (nh - H) // 2 + H))
            glow = layer.filter(ImageFilter.GaussianBlur(18))
            ga = np.asarray(glow).astype(np.float32).copy()
            ga[..., 0] = 220
            ga[..., 1] = 30
            ga[..., 2] = 40
            ga[..., 3] *= 0.9
            img.alpha_composite(Image.fromarray(ga.astype(np.uint8)))
            img.alpha_composite(layer)
            if v < 0.9:
                ring(img, W / 2, y + 110, 900 * (v / 0.9), 8 * (1 - v / 0.9) + 1, (1 - v / 0.9) * 0.9)
        y += 230
    draw_sparks(img, t, 0.7)
    if shk:
        img = img.transform(img.size, Image.AFFINE, (1, 0, shk * math.sin(t * 97), 0, 1, shk * math.cos(t * 83)), resample=Image.BILINEAR)
    out = img.convert("RGB")
    if t > TOTAL - 1.2:
        out = ImageEnhance.Brightness(out).enhance(max(0, (TOTAL - t) / 1.2))
    return out


def frame(t):
    return render_map_frame(t) if t < CARD_T else render_card_frame(t)


if __name__ == "__main__":
    if PREVIEW:
        for t in [0.6, 3.2, 3.55, 4.0, 8.6, 11.2, 16.4, 17.9, 21.0, 23.5, 25.6, 28.0]:
            frame(t).resize((960, 540)).save(f"qa/prev-{t:05.2f}.jpg", quality=88)
            print("prev", t)
        sys.exit()
    n = int(TOTAL * FPS)
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", OUT], stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(frame(i / FPS).tobytes())
        if i % 50 == 0:
            print(f"{i}/{n}", flush=True)
    p.stdin.close()
    p.wait()
    print("wrote", OUT)
