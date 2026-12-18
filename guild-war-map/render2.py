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
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "GUILD-WAR-MAP-v2-visual.mp4"
BAR = 132  # cinematic letterbox

# ---- islands (clip coords) + guilds, in drop order
GUILDS = [
    ("MOONCAT|BETS",        (470, 600), 2.6),
    ("ROBIN|BOOKIES",       (640, 445), 4.0),
    ("WHITE|LOTUS",         (720, 252), 5.4),
    ("NS|BROOKLYN",         (1180, 350), 6.8),
    ("MIKE|CANT|MISS",      (930, 590), 8.2),
    ("SUITED|APES|SOCIETY", (300, 335), 9.6),
]
CITADEL = (370, 150)
BIG_RING_T = 10.9
DROP_DUR = 0.36
# flash cuts: (t_start, guild index) 0.36 s each, zoom 2.4 on that banner
CUTS = [(13.2, 2), (13.56, 3), (13.92, 4), (14.28, 0), (14.64, 1), (15.0, 5)]
MAP_END = 15.36        # hard cut to the card
CARD_T = 15.4
CARD_LINES = [("WHICH GUILD", 15.55), ("WILL CONQUER", 16.1), ("THE WORLD?", 16.65)]
NAMES_T = 17.6
TOTAL = 21.5

# ---- camera keys: (t, cx, cy, zoom) in clip coords
CAM = [
    (0.0, 672, 384, 1.00),
    (2.6, 500, 540, 1.7),
    (4.0, 650, 420, 1.7),
    (5.4, 760, 250, 1.7),
    (6.8, 1100, 340, 1.7),
    (8.2, 930, 540, 1.7),
    (9.6, 330, 330, 1.7),
    (10.8, 400, 250, 1.35),
    (13.2, 672, 384, 1.00),
    (16.0, 672, 384, 1.00),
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


def burst(img, cx, cy, r, alpha):
    """radial ember streaks from the spike"""
    if alpha <= 0 or r <= 2:
        return
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for k in range(22):
        a = k * 0.2856 + 0.1
        r0 = r * (0.25 + 0.15 * ((k * 7) % 5) / 5)
        r1 = r * (0.7 + 0.3 * ((k * 13) % 7) / 7)
        d.line((cx + math.cos(a) * r0, cy + math.sin(a) * r0 * 0.5, cx + math.cos(a) * r1, cy + math.sin(a) * r1 * 0.5),
               fill=(255, 150, 60, int(230 * alpha)), width=3)
    layer = layer.filter(ImageFilter.GaussianBlur(1.5))
    img.alpha_composite(layer)


def post(out, shk, fl, t):
    """chromatic split on shake frames, white flash, letterbox"""
    a = np.asarray(out).astype(np.float32)
    if shk > 6:
        k = int(min(14, shk * 0.5))
        r = a[..., 0].copy()
        bl = a[..., 2].copy()
        a[:, k:, 0] = r[:, :-k]
        a[:, :k, 0] = r[:, :1]
        a[:, :-k, 2] = bl[:, k:]
        a[:, -k:, 2] = bl[:, -1:]
    if fl > 0:
        a = a + (255 - a) * fl * 0.9
        a[..., 1:] *= (1 - fl * 0.15)
    a = np.clip(a, 0, 255).astype(np.uint8)
    out = Image.fromarray(a)
    d = ImageDraw.Draw(out)
    d.rectangle((0, 0, W, BAR), fill=(0, 0, 0))
    d.rectangle((0, H - BAR, W, H), fill=(0, 0, 0))
    return out


def render_map_frame(t):
    cam = cam_at(t)
    shk = 0.0
    for _, _, T in GUILDS:
        if 0 <= t - T < 0.45:
            shk = max(shk, 30 * (1 - (t - T) / 0.45) ** 2)
    if 0 <= t - BIG_RING_T < 0.6:
        shk = max(shk, 34 * (1 - (t - BIG_RING_T) / 0.6) ** 2)
    punch = 0.0
    for _, _, T in GUILDS:
        if 0 <= t - T < 0.35:
            punch = max(punch, 0.12 * (1 - (t - T) / 0.35) ** 2)
    cam = (cam[0], cam[1], cam[2] * (1 + punch))
    for c0, gi in CUTS:
        if c0 <= t < c0 + 0.36:
            px, py = GUILDS[gi][1]
            u = (t - c0) / 0.36
            cam = (px + 10, py - 70, 2.4 + 0.25 * u)
            shk = max(shk, 10)
    jx = shk * math.sin(t * 97.0)
    jy = shk * math.cos(t * 83.0)
    cam = (cam[0] + jx / 1.43, cam[1] + jy / 1.43, cam[2])
    _, _, s, (ox, oy, cw, ch) = to_screen((0, 0), cam)
    src = src_frame(t).crop((int(ox), int(oy), int(ox + cw), int(oy + ch))).resize((W, H), Image.LANCZOS).convert("RGBA")
    order = sorted(range(len(GUILDS)), key=lambda i: GUILDS[i][1][1])
    for i in order:
        label, pos, T = GUILDS[i]
        t0 = T - DROP_DUR
        if t < t0:
            continue
        sx, sy, s, _ = to_screen(pos, cam)
        bh = BANNER_H_CLIP * s
        b = BANNERS[i]
        if t < T:
            p = (t - t0) / DROP_DUR
            q = p * p * p
            scale = 1 + 1.8 * (1 - q)
            yoff = -1400 * (1 - q)
            alpha = min(1, p * 4)
            rot = -9 * (1 - q)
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
        if t < T:
            u = (T - t) / DROP_DUR
            ring(src, sx, sy, 90 * s / 1.43 * (0.4 + u * 2.2), 4, 0.9 * (1 - u), (255, 60, 60))
            ring(src, sx, sy, 90 * s / 1.43 * (0.4 + u * 2.2) * 0.6, 3, 0.7 * (1 - u), (255, 60, 60))
        if t >= T:
            u = t - T
            burst(src, sx, sy, 420 * s / 1.43 * min(1, u / 0.35), max(0, 1 - u / 0.45))
            splat(src, sx, sy, 90 * s / 1.43 * min(1, u / 0.25), max(0, 1 - u / 1.1))
            ring(src, sx, sy, 420 * s / 1.43 * (u / 0.6), 9 * (1 - u / 0.6) + 1, max(0, 1 - u / 0.6))
            ring(src, sx, sy, 420 * s / 1.43 * max(0, (u - 0.12) / 0.6), 5 * (1 - (u - 0.12) / 0.6) + 1, max(0, 1 - (u - 0.12) / 0.6) * 0.8)
    if t >= BIG_RING_T:
        u = t - BIG_RING_T
        cx, cy, s, _ = to_screen(CITADEL, cam)
        for k in range(4):
            uu = u - k * 0.22
            if uu > 0:
                ring(src, cx, cy, 1700 * s / 1.43 * (uu / 1.2), 12 * (1 - uu / 1.2) + 1, max(0, 1 - uu / 1.2) * 0.95)
    draw_sparks(src, t, 0.7)
    f = 1.0
    if t < 0.7:
        f = t / 0.7
    out = src.convert("RGB")
    if f < 1:
        out = ImageEnhance.Brightness(out).enhance(f)
    fl = 0.0
    for _, _, T in GUILDS:
        if 0 <= t - T < 0.12:
            fl = max(fl, 0.75 * (1 - (t - T) / 0.12))
    if 0 <= t - BIG_RING_T < 0.2:
        fl = max(fl, 0.9 * (1 - (t - BIG_RING_T) / 0.2))
    for c0, _ in CUTS:
        if 0 <= t - c0 < 0.08:
            fl = max(fl, 0.7)
    return post(out, shk, fl, t)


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
    fl = 0
    y = H / 2 - 1.5 * 230 + 30
    for line, T in CARD_LINES:
        if t >= T - 0.02:
            v = t - T
            sc = 1 + 1.4 * max(0, 1 - v / 0.16) ** 2 if v < 0.16 else 1
            if v < 0.45:
                shk = max(shk, 26 * (1 - v / 0.45) ** 2)
            if v < 0.1:
                fl = max(fl, 0.8 * (1 - v / 0.1))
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
    if t >= NAMES_T:
        v = t - NAMES_T
        if v < 0.1:
            fl = max(fl, 0.9 * (1 - v / 0.1))
        nf = ImageFont.truetype(FONT, 36)
        names = "MOONCAT BETS   |   ROBIN BOOKIES   |   WHITE LOTUS   |   NS BROOKLYN   |   MIKE CANT MISS   |   SUITED APES SOCIETY"
        d = ImageDraw.Draw(img)
        bb = d.textbbox((0, 0), names, font=nf)
        d.text((W / 2 - (bb[2] - bb[0]) / 2, H - BAR - 90), names, font=nf, fill=(200, 24, 42, 255))
        ring(img, W / 2, H / 2, 1300 * min(1, v / 1.0), 10 * (1 - min(1, v)) + 1, max(0, 1 - v) * 0.9)
    draw_sparks(img, t, 0.9)
    if shk:
        img = img.transform(img.size, Image.AFFINE, (1, 0, shk * math.sin(t * 97), 0, 1, shk * math.cos(t * 83)), resample=Image.BILINEAR)
    out = img.convert("RGB")
    if t > TOTAL - 1.0:
        out = ImageEnhance.Brightness(out).enhance(max(0, (TOTAL - t) / 1.0))
    return post(out, shk, fl, t)


def frame(t):
    return render_map_frame(t) if t < CARD_T else render_card_frame(t)


if __name__ == "__main__":
    if PREVIEW:
        for t in [0.5, 2.45, 2.62, 2.9, 5.45, 8.25, 9.66, 11.0, 12.8, 13.3, 14.0, 15.2, 15.6, 16.7, 17.7, 19.5]:
            frame(t).resize((960, 540)).save(f"qa/v2-{t:05.2f}.jpg", quality=88)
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
